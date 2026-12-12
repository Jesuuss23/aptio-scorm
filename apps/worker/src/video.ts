// HU-1816 · Video narrado del curso (ADR-023, SUP-385). Arma el MP4 desde los mismos archivos del paquete HTML: abre la
// página de captura en Chromium (playwright-core), toma una captura por pantalla con el reproductor único y el kit del
// cliente, y ffmpeg compone cada tramo (captura con acercamiento suave, narración y fundido), los une y agrega los
// subtítulos como pista seleccionable. No llama a ninguna IA. Todo se hace en una carpeta temporal que se borra al final.
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import {
  argsTramo, argsUnir, CAPTURA_JS, capturaDe, type ContenidoPaquete, type DatosVideo, listaConcat, paginaCaptura, type PlanVideo, planVideo, tramoDe, VENTANA_CAPTURA, VIDEO,
} from '@aptio/exporters';
import type { Browser } from 'playwright-core';

const ejecutar = promisify(execFile);

export interface VideoArmado {
  mp4: Uint8Array;
  plan: PlanVideo;
  advertencias: string[];
}

export interface OpcionesVideo {
  /** Abre el navegador; por defecto Chromium de playwright-core (`CHROMIUM_PATH` si se quiere otro binario). */
  navegador?: () => Promise<Browser>;
  /** Tamaño del video; por defecto 1920 × 1080 a 25 cuadros por segundo. Las pruebas usan uno chico. */
  video?: { ancho: number; alto: number; fps: number };
  /** Avisa cuántas pantallas lleva (0 a 1). */
  progreso?: (fraccion: number) => void | Promise<void>;
}

/** Chromium sin ventana; con `CHROMIUM_PATH`, ese binario. */
export async function abrirChromium(): Promise<Browser> {
  const { chromium } = await import('playwright-core');
  const ruta = process.env.CHROMIUM_PATH?.trim();
  return chromium.launch({ ...(ruta ? { executablePath: ruta } : {}), args: ['--no-sandbox', '--disable-gpu'] });
}

const conMotivo = (paso: string, e: unknown) => {
  const err = e as { stderr?: string | Buffer; message?: string };
  const detalle = (err.stderr ? String(err.stderr) : err.message ?? String(e)).trim().split('\n').slice(-3).join(' ');
  return new Error(`${paso}: ${detalle}`, { cause: e });
};

/** HU-1816 · El video del curso desde el contenido del paquete HTML (`armarContenido`). */
export async function construirVideo(contenido: ContenidoPaquete, opciones: OpcionesVideo = {}): Promise<VideoArmado> {
  const video = opciones.video ?? VIDEO;
  const datos = contenido.datos as unknown as DatosVideo;
  const plan = planVideo(datos);
  if (!plan.segmentos.length) throw new Error('El curso no tiene pantallas: no hay nada que poner en el video');
  const carpeta = await mkdtemp(join(tmpdir(), 'aptio-video-'));
  try {
    for (const [ruta, cuerpo] of contenido.contenido) {
      const destino = join(carpeta, ruta);
      await mkdir(dirname(destino), { recursive: true });
      await writeFile(destino, cuerpo);
    }
    await writeFile(join(carpeta, 'captura.html'), paginaCaptura(contenido.idioma));
    await writeFile(join(carpeta, 'captura.js'), CAPTURA_JS);

    // 1. Una captura por pantalla, en una ventana 16:9 escalada al tamaño del video.
    const navegador = await (opciones.navegador ?? abrirChromium)();
    try {
      const pagina = await navegador.newPage({
        viewport: { width: VENTANA_CAPTURA.ancho, height: VENTANA_CAPTURA.alto }, deviceScaleFactor: video.ancho / VENTANA_CAPTURA.ancho, reducedMotion: 'reduce',
      });
      const errores: string[] = [];
      pagina.on('pageerror', (e) => errores.push(e.message));
      await pagina.goto(pathToFileURL(join(carpeta, 'captura.html')).href, { waitUntil: 'load' });
      for (const s of plan.segmentos) {
        const vista = await pagina.evaluate((id) => (window as unknown as { capturar: (id: string) => Promise<string> }).capturar(id), s.pantallaId)
          .catch((e: unknown) => { throw conMotivo(`No se pudo dibujar la pantalla ${s.numero}`, e); });
        if (vista !== s.pantallaId) throw new Error(`No se pudo dibujar la pantalla ${s.numero}: el reproductor mostró «${vista}»${errores.length ? ` (${errores[0]})` : ''}`);
        await pagina.screenshot({ path: join(carpeta, capturaDe(s)), type: 'png' });
        await opciones.progreso?.((s.numero / plan.segmentos.length) * 0.5);
      }
    } finally {
      await navegador.close();
    }

    // 2. Un tramo por pantalla. Un audio que ffmpeg no lee no detiene el video: ese tramo queda en silencio y se avisa.
    const advertencias = [...plan.advertencias];
    const ilegibles: number[] = [];
    for (const s of plan.segmentos) {
      const captura = join(carpeta, capturaDe(s));
      const tramo = join(carpeta, tramoDe(s));
      try {
        await ejecutar('ffmpeg', argsTramo(s, captura, s.audio ? join(carpeta, s.audio) : null, tramo, video), { maxBuffer: 8 * 1024 * 1024 });
      } catch (e) {
        if (!s.audio) throw conMotivo(`ffmpeg no pudo armar la pantalla ${s.numero}`, e);
        ilegibles.push(s.numero);
        await ejecutar('ffmpeg', argsTramo(s, captura, null, tramo, video), { maxBuffer: 8 * 1024 * 1024 })
          .catch((e2: unknown) => { throw conMotivo(`ffmpeg no pudo armar la pantalla ${s.numero}`, e2); });
      }
      await opciones.progreso?.(0.5 + (s.numero / plan.segmentos.length) * 0.4);
    }
    if (ilegibles.length) advertencias.push(`No se pudo leer el audio de ${ilegibles.length === 1 ? 'la pantalla' : 'las pantallas'} ${ilegibles.join(', ')}: en el video ${ilegibles.length === 1 ? 'queda' : 'quedan'} en silencio.`);

    // 3. Se unen sin volver a codificar y se agregan los subtítulos (si alguna pantalla los tiene).
    await writeFile(join(carpeta, 'tramos.txt'), listaConcat(plan.segmentos));
    const conSubtitulos = plan.subtitulos.includes('-->');
    if (conSubtitulos) await writeFile(join(carpeta, 'subtitulos.vtt'), plan.subtitulos);
    const salida = join(carpeta, 'video.mp4');
    await ejecutar('ffmpeg', argsUnir(join(carpeta, 'tramos.txt'), conSubtitulos ? join(carpeta, 'subtitulos.vtt') : null, salida, contenido.idioma, contenido.titulo), { cwd: carpeta, maxBuffer: 8 * 1024 * 1024 })
      .catch((e: unknown) => { throw conMotivo('ffmpeg no pudo unir el video', e); });
    return { mp4: new Uint8Array(await readFile(salida)), plan, advertencias };
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}
