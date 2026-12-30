// HU-1816 · Video narrado del curso (ADR-023, SUP-385). Arma el MP4 desde los mismos archivos del paquete HTML: abre la
// página de captura en Chromium (playwright-core) con el reproductor único y el kit del cliente, y ffmpeg compone cada
// tramo (cuadros, narración y fundido), los une y agrega los subtítulos como pista seleccionable. No llama a ninguna IA.
// HU-1828 · Cada pantalla se graba con el reproductor en marcha, cuadro a cuadro con un reloj falso: los gestos, las
// entradas, los resaltes y la boca quedan en su segundo, igual que en la vista previa, aunque la máquina sea lenta.
// HU-1901 · Con `corto`, el video corto para redes: el guion revisado (tarjetas, pantallas con rótulo y subtítulos
// dibujados) en una ventana del formato pedido (9:16, 1:1 o 16:9). Todo se hace en una carpeta temporal que se borra al final.
// HU-2011 · Al final, la mezcla: la voz con la música en bucle (baja 12 dB mientras se habla), los efectos de la plantilla y
// el volumen de las redes (-14 LUFS, -1 dBTP) en dos pasadas. El video y los subtítulos se copian sin volver a codificar.
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import {
  argsAplicarMezcla, argsMedirMezcla, EFECTOS_VIDEO, MEZCLA, momentosEfectos, tramosVoz,
  argsTramo, argsTramoClip, argsUnir, CALIDAD_CUADRO, capaDe, CAPTURA_JS, type ContenidoPaquete, cuadroDe, cuadrosDe, cuadrosEn, type DatosVideo, FORMATOS_CORTO, listaConcat, paginaCaptura, type PlanVideo, planVideo,
  planVideoCorto, tramoDe, VENTANA_CAPTURA, VIDEO, HOJA_FUENTES,
} from '@aptio/exporters';
import type { GuionCorto, Relacion } from '@aptio/schema/video-corto';
import { leerMedicion } from './extraer/audio-paquete.js';
import type { Browser } from 'playwright-core';

const ejecutar = promisify(execFile);

export interface VideoArmado {
  mp4: Uint8Array;
  plan: PlanVideo;
  advertencias: string[];
  /** HU-2011 · Cómo quedó el audio: el volumen final (null si es silencio), si lleva música y cuántos efectos. */
  audio: AudioVideo;
}

/** HU-2011 · El informe del audio del video. */
export interface AudioVideo { lufs: number | null; picoDbtp: number; musica: boolean; duckingDb: number | null; efectos: number }

/** HU-2011 · La música y los efectos aprobados de la biblioteca que van en el video. */
export interface MezclaVideo {
  /** La pista de música; null: sin música. */
  musica: Uint8Array | null;
  /** El efecto de cada momento (según la plantilla); null: ese momento va sin efecto. */
  efectos: { transicion: Uint8Array | null; tarjeta: Uint8Array | null };
}

export interface OpcionesVideo {
  /** Abre el navegador; por defecto Chromium de playwright-core (`CHROMIUM_PATH` si se quiere otro binario). */
  navegador?: () => Promise<Browser>;
  /** Tamaño del video; por defecto 1920 × 1080 a 25 cuadros por segundo. Las pruebas usan uno chico. */
  video?: { ancho: number; alto: number; fps: number };
  /** Avisa cuánto lleva (0 a 1). */
  progreso?: (fraccion: number) => void | Promise<void>;
  /** HU-1901 · El video corto para redes: el guion revisado y el formato. */
  corto?: { guion: GuionCorto; relacion: Relacion };
  /** HU-2011 · Música y efectos; sin esto, solo la voz (igual se lleva a -14 LUFS). */
  mezcla?: MezclaVideo;
}

/** Chromium sin ventana; con `CHROMIUM_PATH`, ese binario. */
export async function abrirChromium(): Promise<Browser> {
  const { chromium } = await import('playwright-core');
  const ruta = process.env.CHROMIUM_PATH?.trim();
  return chromium.launch({ ...(ruta ? { executablePath: ruta } : {}), args: ['--no-sandbox', '--disable-gpu', '--mute-audio'] });
}

const conMotivo = (paso: string, e: unknown) => {
  const err = e as { stderr?: string | Buffer; message?: string };
  const detalle = (err.stderr ? String(err.stderr) : err.message ?? String(e)).trim().split('\n').slice(-3).join(' ');
  return new Error(`${paso}: ${detalle}`, { cause: e });
};

/** HU-1816 · El video del curso desde el contenido del paquete HTML (`armarContenido`). */
export async function construirVideo(contenido: ContenidoPaquete, opciones: OpcionesVideo = {}): Promise<VideoArmado> {
  const formato = opciones.corto ? FORMATOS_CORTO[opciones.corto.relacion] : null;
  const video = opciones.video ?? formato?.video ?? VIDEO;
  const ventana = formato?.ventana ?? VENTANA_CAPTURA;
  const datos = contenido.datos as unknown as DatosVideo;
  // ADR-031 · El fondo del clip recortado en el video corto: el color principal del kit.
  const primario = (datos as unknown as { kit?: { paleta?: { primario?: string } } }).kit?.paleta?.primario;
  const colorFondo = primario && /^#[0-9a-fA-F]{6}$/.test(primario) ? primario : '#1f3a5f';
  const plan = opciones.corto ? planVideoCorto(datos, opciones.corto.guion) : planVideo(datos);
  if (!plan.segmentos.length) throw new Error('El curso no tiene pantallas: no hay nada que poner en el video');
  const carpeta = await mkdtemp(join(tmpdir(), 'aptio-video-'));
  try {
    for (const [ruta, cuerpo] of contenido.contenido) {
      const destino = join(carpeta, ruta);
      await mkdir(dirname(destino), { recursive: true });
      await writeFile(destino, cuerpo);
    }
    // SUP-455 · Las tipografías del kit (si van en el paquete) también en la captura: el rótulo, los subtítulos y las tarjetas las usan.
    await writeFile(join(carpeta, 'captura.html'), paginaCaptura(contenido.idioma, contenido.contenido.has(HOJA_FUENTES) ? HOJA_FUENTES : null));
    await writeFile(join(carpeta, 'captura.js'), CAPTURA_JS);

    // 1. Cada pantalla, cuadro a cuadro, en una ventana del formato (16:9 en el video narrado) escalada al tamaño del video. El reloj de la página es falso:
    //    avanza exactamente un cuadro entre una foto y la siguiente. Si nada cambió, se repite el cuadro anterior.
    const totalCuadros = plan.segmentos.reduce((n, s) => n + cuadrosEn(s.duracionS, video.fps), 0);
    let hechos = 0;
    const navegador = await (opciones.navegador ?? abrirChromium)();
    try {
      const pagina = await navegador.newPage({
        viewport: { width: ventana.ancho, height: ventana.alto }, deviceScaleFactor: video.ancho / ventana.ancho, reducedMotion: 'no-preference',
      });
      const errores: string[] = [];
      pagina.on('pageerror', (e) => errores.push(e.message));
      // Reloj falso y quieto: solo avanza con runFor, un cuadro a la vez.
      await pagina.clock.install({ time: 0 });
      await pagina.clock.pauseAt(1000);
      await pagina.goto(pathToFileURL(join(carpeta, 'captura.html')).href, { waitUntil: 'load' });
      const msCuadro = 1000 / video.fps;
      type Captura = {
        preparar: (id: string, cuadro: string) => Promise<string>; tarjeta: (texto: string, pie: string) => Promise<string>; rotular: (texto: string | null, frases: unknown[]) => void;
        escena: (tipo: string, ruta: string, duracionS: number) => Promise<string>;
      };
      for (const s of plan.segmentos) {
        if (s.tarjeta) {
          // HU-1901 · El gancho o el cierre: una tarjeta con los colores y las letras del kit, sin voz.
          await pagina.evaluate((t) => (window as unknown as Captura).tarjeta(t.texto, t.pie), s.tarjeta)
            .catch((e: unknown) => { throw conMotivo(`No se pudo dibujar la tarjeta ${s.numero}`, e); });
        } else if (s.escena) {
          // ADR-027 (fase 4, entrega 3) · La escena en lugar de la pantalla: la ilustración en grande o, con el clip, la
          // página transparente con solo el rótulo y los subtítulos (ffmpeg pone el clip debajo).
          await pagina.evaluate((x) => (window as unknown as Captura).escena(x.tipo, x.ruta, x.duracionS), { ...s.escena, duracionS: s.duracionS })
            .catch((e: unknown) => { throw conMotivo(`No se pudo dibujar la escena de la pantalla ${s.numero}`, e); });
          await pagina.evaluate((x) => (window as unknown as Captura).rotular(x.rotulo, x.frases), { rotulo: s.rotulo ?? null, frases: s.frases ?? [] });
        } else {
          const vista = await pagina.evaluate((x) => (window as unknown as Captura).preparar(x.id, x.cuadro), { id: s.pantallaId, cuadro: opciones.corto?.relacion ?? 'completo' })
            .catch((e: unknown) => { throw conMotivo(`No se pudo dibujar la pantalla ${s.numero}`, e); });
          if (vista !== s.pantallaId) throw new Error(`No se pudo dibujar la pantalla ${s.numero}: el reproductor mostró «${vista}»${errores.length ? ` (${errores[0]})` : ''}`);
          if (opciones.corto) await pagina.evaluate((x) => (window as unknown as Captura).rotular(x.rotulo, x.frases), { rotulo: s.rotulo ?? null, frases: s.frases ?? [] });
        }
        const dir = join(carpeta, cuadrosDe(s));
        await mkdir(dir, { recursive: true });
        await pagina.evaluate(() => (window as unknown as { empezar: () => void }).empezar());
        const cuadros = cuadrosEn(s.duracionS, video.fps);
        for (let c = 0; c < cuadros; c++) {
          // El reloj avanza en milisegundos enteros sin acumular error: el cuadro c cae en su segundo exacto.
          if (c > 0) await pagina.clock.runFor(Math.round(c * msCuadro) - Math.round((c - 1) * msCuadro));
          const cambio = await pagina.evaluate(() => (window as unknown as { sincronizar: () => boolean }).sincronizar());
          const transparente = s.escena?.tipo === 'clip';
          const nombre = transparente ? capaDe : cuadroDe;
          const archivo = join(dir, nombre(c));
          if (c > 0 && !cambio) await copyFile(join(dir, nombre(c - 1)), archivo);
          else if (transparente) await pagina.screenshot({ path: archivo, type: 'png', omitBackground: true });
          else await pagina.screenshot({ path: archivo, type: 'jpeg', quality: CALIDAD_CUADRO });
          hechos++;
          if (hechos % video.fps === 0) await opciones.progreso?.((hechos / totalCuadros) * 0.8);
        }
        if (errores.length) throw new Error(`El reproductor falló en la pantalla ${s.numero}: ${errores[0]}`);
      }
    } finally {
      await navegador.close();
    }

    // 2. Un tramo por pantalla. Un audio que ffmpeg no lee no detiene el video: ese tramo queda en silencio y se avisa.
    const advertencias = [...plan.advertencias];
    const ilegibles: number[] = [];
    for (const s of plan.segmentos) {
      const captura = join(carpeta, cuadrosDe(s));
      const tramo = join(carpeta, tramoDe(s));
      const clip = s.escena?.tipo === 'clip' ? join(carpeta, s.escena.ruta) : null;
      const recorte = s.escena?.croma ? { croma: s.escena.croma, fondo: colorFondo } : null;
      const args = (audio: string | null) => (clip ? argsTramoClip(s, captura, clip, audio, tramo, video, recorte) : argsTramo(s, captura, audio, tramo, video));
      try {
        await ejecutar('ffmpeg', args(s.audio ? join(carpeta, s.audio) : null), { maxBuffer: 8 * 1024 * 1024 });
      } catch (e) {
        if (!s.audio) throw conMotivo(`ffmpeg no pudo armar la pantalla ${s.numero}`, e);
        ilegibles.push(s.numero);
        await ejecutar('ffmpeg', args(null), { maxBuffer: 8 * 1024 * 1024 })
          .catch((e2: unknown) => { throw conMotivo(`ffmpeg no pudo armar la pantalla ${s.numero}`, e2); });
      }
      // Los cuadros ya están en el tramo: se borran para no llenar el disco.
      await rm(captura, { recursive: true, force: true });
      await opciones.progreso?.(0.8 + (s.numero / plan.segmentos.length) * 0.15);
    }
    if (ilegibles.length) advertencias.push(`No se pudo leer el audio de ${ilegibles.length === 1 ? 'la pantalla' : 'las pantallas'} ${ilegibles.join(', ')}: en el video ${ilegibles.length === 1 ? 'queda' : 'quedan'} en silencio.`);

    // 3. Se unen sin volver a codificar y se agregan los subtítulos (si alguna pantalla los tiene).
    await writeFile(join(carpeta, 'tramos.txt'), listaConcat(plan.segmentos));
    const conSubtitulos = plan.subtitulos.includes('-->');
    if (conSubtitulos) await writeFile(join(carpeta, 'subtitulos.vtt'), plan.subtitulos);
    const unido = join(carpeta, 'video-voz.mp4');
    const titulo = opciones.corto?.guion.titulo ?? contenido.titulo;
    await ejecutar('ffmpeg', argsUnir(join(carpeta, 'tramos.txt'), conSubtitulos ? join(carpeta, 'subtitulos.vtt') : null, unido, contenido.idioma, titulo), { cwd: carpeta, maxBuffer: 8 * 1024 * 1024 })
      .catch((e: unknown) => { throw conMotivo('ffmpeg no pudo unir el video', e); });

    // 4. HU-2011 · La mezcla y el volumen de las redes.
    const { salida, audio } = await mezclarVideo(carpeta, unido, plan, contenido.idioma, opciones);
    await opciones.progreso?.(1);
    return { mp4: new Uint8Array(await readFile(salida)), plan, advertencias, audio };
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}

/**
 * HU-2011 · Mezcla la voz del video unido con la música (en bucle, baja mientras se habla) y los efectos de la plantilla,
 * y lleva todo a -14 LUFS y -1 dBTP en dos pasadas. Si el resultado es silencio (sin voz ni música), queda como está.
 */
export async function mezclarVideo(carpeta: string, unido: string, plan: PlanVideo, idioma: ContenidoPaquete['idioma'], opciones: OpcionesVideo): Promise<{ salida: string; audio: AudioVideo }> {
  const m = opciones.mezcla;
  let musica: string | null = null;
  if (m?.musica) {
    musica = join(carpeta, 'musica.audio');
    await writeFile(musica, m.musica);
  }
  const efectos: { archivo: string; enS: number }[] = [];
  if (m) {
    const archivos: Partial<Record<'transicion' | 'tarjeta', string>> = {};
    for (const tipo of ['transicion', 'tarjeta'] as const) {
      const datos = m.efectos[tipo];
      if (!datos) continue;
      archivos[tipo] = join(carpeta, `efecto-${tipo}.audio`);
      await writeFile(archivos[tipo], datos);
    }
    for (const x of momentosEfectos(plan, { transicion: Boolean(archivos.transicion), tarjeta: Boolean(archivos.tarjeta) })) efectos.push({ archivo: archivos[x.tipo]!, enS: x.enS });
  }
  const entrada = { video: unido, musica, efectos, duracionS: plan.duracionS, tramos: tramosVoz(plan), idioma };
  const { stderr } = await ejecutar('ffmpeg', argsMedirMezcla(entrada), { maxBuffer: 16 * 1024 * 1024 })
    .catch((e: unknown) => { throw conMotivo('ffmpeg no pudo medir el audio del video', e); });
  const medicion = leerMedicion(stderr);
  const medido = medicion ? Number.parseFloat(medicion.input_i) : Number.NaN;
  const normalizable = medicion !== null && Number.isFinite(medido) && medido > -70;
  const audio: AudioVideo = { lufs: normalizable ? MEZCLA.lufs : null, picoDbtp: MEZCLA.picoDbtp, musica: Boolean(musica), duckingDb: musica ? MEZCLA.duckingDb : null, efectos: efectos.length };
  // Solo voz en silencio (la voz simulada) y nada más: no hay nada que mezclar ni normalizar.
  if (!normalizable && !musica && !efectos.length) return { salida: unido, audio };
  const salida = join(carpeta, 'video.mp4');
  await ejecutar('ffmpeg', argsAplicarMezcla(entrada, normalizable ? medicion : null, salida), { maxBuffer: 16 * 1024 * 1024 })
    .catch((e: unknown) => { throw conMotivo('ffmpeg no pudo mezclar el audio del video', e); });
  return { salida, audio };
}

/** HU-2011 · Los efectos que pide el video: los de la plantilla del video corto o, en el video del curso, ninguno. */
export const efectosDelVideo = (corto: OpcionesVideo['corto']) => EFECTOS_VIDEO[corto ? (corto.guion.plantilla ?? 'libre') : 'curso'];
