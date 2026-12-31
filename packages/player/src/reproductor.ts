// HU-1101 · Reproductor único: el mismo código dibuja la vista previa del editor y el paquete exportado (decisión 3).
// Se monta en un Shadow DOM propio para que los estilos de la página que lo contiene (el editor o el LMS) no lo cambien.
// HU-1102 · Patrón Clásico: barra con temario y avance, la pantalla y un pie con Anterior, contador y Siguiente. Con
// «actividades obligatorias», Siguiente se deshabilita y dice por qué (RN-11-4, CP-086).
// HU-0702 · Narración con boca sincronizada: «Escuchar narración» reproduce el audio de la pantalla y el personaje mueve
// la boca según sus marcas (CP-072). Con «Siguiente se habilita al terminar la narración», se avanza al terminarla.
// HU-0801 · Subtítulos: con «CC», mientras suena el audio se ve la frase del WebVTT que se está diciendo; en pausa o
// sin audio, el texto completo de la narración. La preferencia se recuerda en el navegador (SUP-37).
// HU-0608 · Línea de tiempo: cada elemento aparece en su `retardoS` y sale en su `finS`; sin tiempo, entra escalonado de
// a 0,3 s (RN-06-9). El reloj de la pantalla es el audio de la narración si está sonando (o ya sonó) y, si no, el tiempo
// desde que se mostró. El editor monta con `sinTiempos` (todo a la vista) y mueve la aguja con `irA`, `reproducir`,
// `pausar` y `verTodo`: en ese segundo se ven solo los elementos activos, con la boca y el subtítulo de ese instante.
// HU-0804 · Bilingüe (RN-08-4, CP-079): si el curso trae español e inglés, la barra suma el botón de idioma. Cambiar de
// idioma vuelve a montar el reproductor en la misma pantalla con lo visto, los resultados y los puntos (como la
// reanudación de la HU-1105); una actividad a medio hacer vuelve a empezar. El foco queda en el botón de idioma.
// HU-1103 · Patrones de navegación (RN-11-1, RN-11-2): el mismo núcleo (reglas de avance, seguimiento, reanudación y
// teclado) con 7 marcos. Clásico; Historias (segmentos arriba, zonas ‹ › a los lados, deslizar y flechas, sin pie);
// Vertical («↑ Volver» y «Continuar ↓»); Mapa de misiones y Menú de temas (se elige una estación o un tema y «← Mapa» o
// «← Temas» vuelve); Ramificado (marco clásico sin temario: las ramas están dentro de cada decisión); Inmersivo (sin
// barras, con marcador y botones flotantes). El personalizado usa su patrón base. Siguiente bloqueado dice por qué.
import { colorLegible } from './contraste.ts';
import { abrirCreditos } from './creditos.ts';
import { abrirAccesibilidad, abrirAyuda, abrirGlosario, abrirRecursos, aplicarPreferencias, guardarPreferencias, leerPreferencias } from './paneles.ts';
import { animarBoca, bocaEn, mostrarBoca, parpadear } from './boca.ts';
import { h, vaciar } from './dom.ts';
import { ACTIVIDADES, type ContextoActividad } from './interacciones/index.ts';
import { pieResultado } from './interacciones/comun.ts';
import { aplanar, type Motivo, modoDe, motivoBloqueo } from './navegacion.ts';
import { AJUSTE_CUADRO, ajustarAlLienzo, colocarLienzo, type CuadroVideo, escenaDeColor, escenaPara, LIENZO_CUADRO, usaEscenario } from './lienzo.ts';
import { conMapa, entradaEstacion, estaciones, estadoEstacion, type Marco, marcoDe, type PatronBase } from './patrones.ts';
import { dibujarPantalla } from './pantalla.ts';
import { animadoListo } from './personaje-animado.ts';
import { type Cue, cueEn, leerVtt } from './subtitulos.ts';
import { type EstadoSeguimiento, seguimiento } from './seguimiento.ts';
import { ESTILOS } from './estilos.ts';
import { estadoReanudado, type Reanudacion } from './reanudacion.ts';
import { esArticulado, gestoBase, gestoOrientadoEn, movimientoReducido, ponerGesto } from './gestos.ts';
import { activoEn, DURACION_RESALTE_S, duracionDe, resaltadoEn, resaltesDe, tiemposDe, ultimoCambio } from './tiempos.ts';
import { cumplidos, elementosConDisparador, ultimoSegundo, visibilidad } from './disparadores.ts';
import { t, textos } from './textos.ts';
import { videoInteractivo } from './video.ts';
import type { AudioNarracion, BloqueInteraccion, BloqueVideo, Creditos, CursoReproductor, Idioma, KitReproductor, ModoNavegacion, Pantalla, ResultadoActividad, RolColor } from './tipos.ts';

/** Estilo base (el mismo de KIT_INICIAL en @aptio/schema/marca) más blanco y alerta. */
export const PALETA_BASE: Record<RolColor, string> = {
  primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033', blanco: '#FFFFFF', alerta: '#B42318',
};

/** HU-1103 · Distancia mínima (px) para que deslizar en Historias cuente como pasar de pantalla. */
const UMBRAL_DESLIZAR = 50;

/** Lo que se ve por defecto en el patrón Clásico si el curso no dice otra cosa. */
const MOSTRAR_BASE = ['temario', 'progreso', 'contador', 'botones'];

export interface OpcionesReproductor {
  idioma?: Idioma;
  /** HU-0804 · Idiomas que ofrece el botón de idioma; por defecto, los del curso. Con uno solo no hay botón. */
  idiomas?: Idioma[];
  /** HU-0804 · Se avisa después de cambiar de idioma, con el estado ya en el idioma nuevo. */
  alCambiarIdioma?: (idioma: Idioma, estado: EstadoReproductor) => void;
  kit?: KitReproductor;
  /** URL de un recurso del curso (imagen, personaje, video). Sin URL se dibuja un marco con su texto alternativo. */
  urlRecurso?: (id: string) => string | undefined;
  /** El SVG del personaje como texto; por defecto se descarga de `urlRecurso`. */
  cargarSvg?: (id: string) => Promise<string | undefined>;
  /** El WebVTT de una narración como texto (HU-0801); por defecto se descarga de `urlRecurso`. */
  cargarSubtitulos?: (id: string) => Promise<string | undefined>;
  /** HU-1406 · Créditos de IA del paquete: con ellos, la barra muestra «Créditos». */
  creditos?: Creditos;
  /** Modo revisión: se puede ir a cualquier pantalla y se ven los identificadores. */
  revision?: boolean;
  /** Id de la pantalla con la que empieza. */
  inicio?: string;
  /** false: solo la pantalla, sin barra ni botones (la usa la revisión para mostrar una pantalla a la vez). */
  marco?: boolean;
  /**
   * SUP-486 · La pantalla se graba en un video de esta proporción: siempre en el lienzo, que llena el cuadro, con el
   * contenido entre el rótulo y los subtítulos que pone quien graba (`--ap-cuadro-arriba`, en píxeles del lienzo).
   */
  cuadro?: CuadroVideo | undefined;
  /** HU-0606 · true en el editor: los botones agregados se eligen y se escriben, pero no navegan. */
  sinAcciones?: boolean;
  /**
   * HU-0610 · Editor: con ▶ Reproducir, un disparador «ir a otra pantalla» no navega; avisa a dónde saltaría y, si la
   * regla lo bloquea, por qué.
   */
  alSalto?: (salto: { pantallaId: string; bloqueado: string | null }) => void;
  /** HU-0608 · true en el editor: se ve todo, sin reloj ni entrada escalonada, hasta que se mueve la aguja. */
  sinTiempos?: boolean;
  /** SUP-491 · Con `sinTiempos`, las ilustraciones con movimiento se mueven igual (el lienzo del editor). */
  conMovimientos?: boolean;
  alCambiar?: (estado: EstadoReproductor) => void;
  /**
   * HU-1105 · Avance guardado con el que se vuelve al curso (no se usa en modo revisión). Con `preguntar`, antes de
   * mostrar la pantalla aparece «¿Continuar donde lo dejaste?» con Continuar (foco inicial) y Empezar de nuevo.
   */
  reanudar?: Reanudacion & { preguntar?: boolean };
  /** HU-1105 · Lo que eligió el participante (true: Continuar). Se avisa antes de mostrar la pantalla elegida. */
  alReanudar?: (continuar: boolean) => void;
  /**
   * ADR-029 · El nombre de pila que dio el LMS: «¡Hola, Ana!» arriba de la pantalla con la que se entra, hasta que se
   * cambia de pantalla. Solo se muestra; el reproductor no lo guarda ni lo envía.
   */
  nombreAlumno?: string | undefined;
  /** Interno · Al volver a montar por el cambio de idioma lejos de la pantalla de entrada: sin saludo ni campo del nombre. */
  sinSaludo?: boolean | undefined;
}

export interface EstadoReproductor extends EstadoSeguimiento {
  pantallaId: string;
  indice: number;
  total: number;
  puedeSiguiente: boolean;
  motivo: string | null;
  /** Patrón pedido por el curso y el que se dibuja (HU-1103: el personalizado usa su base). */
  patron: string;
  patronAplicado: PatronBase;
  /** HU-1104 · Las opciones del marco que se dibuja (las del patrón base o las del personalizado). */
  marco: Marco;
  /** HU-1103 · En Mapa de misiones o Menú de temas, true mientras se ve el mapa (no una pantalla). */
  enMapa: boolean;
  modo: ModoNavegacion;
  /** Actividades hechas, por id de pantalla. */
  resultados: Record<string, ResultadoActividad>;
  /** HU-1202 · Pantallas vistas, en el orden del curso (el paquete las guarda en `suspend_data`). */
  vistas: string[];
  /** HU-0610 · Disparadores de la pantalla actual que ya se cumplieron en esta visita, en orden. */
  disparados: string[];
}

export interface Reproductor {
  ir(destino: string | number): boolean;
  siguiente(): boolean;
  anterior(): boolean;
  reiniciar(): void;
  estado(): EstadoReproductor;
  /** HU-0608 · Deja la pantalla quieta en el segundo `s`: solo lo activo, con la boca y el subtítulo de ese instante. */
  irA(segundo: number): void;
  /** HU-0608 · Corre la pantalla desde `desde` (con la narración, si tiene) y avisa el segundo en cada cuadro. */
  reproducir(desde: number, alTiempo?: (segundo: number, terminado: boolean) => void): void;
  /** HU-0608 · Detiene la aguja donde está. */
  pausar(): void;
  /** HU-0608 · Vuelve a mostrar todo (■ en el editor). */
  verTodo(): void;
  /** HU-0608 · Duración de la pantalla actual en segundos (RN-06-7). */
  duracion(): number;
  /** SUP-486 · Vuelve a medir y encajar la pantalla en el lienzo (al grabar un video, cuando ya está el rótulo). */
  encajar(): void;
  destruir(): void;
}

/**
 * Monta el reproductor. Con español e inglés, el botón de idioma lo vuelve a montar en el otro idioma conservando el
 * avance; el objeto devuelto sigue sirviendo (siempre habla con el reproductor del idioma actual).
 */
export function montar(contenedor: HTMLElement, curso: CursoReproductor, opciones: OpcionesReproductor = {}): Reproductor {
  let r: Reproductor;
  const cambiar = (nuevo: Idioma) => {
    const e = r.estado();
    r.destruir();
    r = montarUno(contenedor, curso, {
      ...opciones, idioma: nuevo, inicio: e.pantallaId,
      // ADR-029 · El saludo sigue (en el idioma nuevo) solo si todavía no se cambió de pantalla.
      nombreAlumno: saludando ? opciones.nombreAlumno : undefined,
      sinSaludo: !saludando,
      reanudar: { pantallaId: e.pantallaId, vistas: e.vistas, resultados: e.resultados },
    }, cambiar);
    contenedor.shadowRoot?.querySelector<HTMLElement>('.ap-idioma')?.focus();
    opciones.alCambiarIdioma?.(nuevo, r.estado());
  };
  let saludando = Boolean(opciones.nombreAlumno) || curso.navegacion?.pedirNombre === true;
  r = montarUno(contenedor, curso, opciones, cambiar, () => { saludando = false; });
  return {
    ir: (d) => r.ir(d),
    siguiente: () => r.siguiente(),
    anterior: () => r.anterior(),
    reiniciar: () => r.reiniciar(),
    estado: () => r.estado(),
    irA: (s) => r.irA(s),
    reproducir: (desde, alTiempo) => r.reproducir(desde, alTiempo),
    pausar: () => r.pausar(),
    verTodo: () => r.verTodo(),
    duracion: () => r.duracion(),
    encajar: () => r.encajar(),
    destruir: () => r.destruir(),
  };
}

function montarUno(contenedor: HTMLElement, curso: CursoReproductor, opciones: OpcionesReproductor, cambiarIdioma: (idioma: Idioma) => void, alDejarSaludo: () => void = () => undefined): Reproductor {
  const sombra = contenedor.shadowRoot ?? contenedor.attachShadow({ mode: 'open' });
  const idioma: Idioma = opciones.idioma ?? curso.idiomas[0] ?? 'es';
  const tx = textos(idioma);
  const revision = opciones.revision === true;
  const paleta = { ...PALETA_BASE, ...opciones.kit?.paleta };
  const urlRecurso = opciones.urlRecurso ?? (() => undefined);
  // ADR-032 · El personaje del cliente animado: con el modo del kit y sus cuadros mínimos; si no, el narrador dibujado.
  const urlCuadro = (c: { recursoId?: string; url?: string }) => c.url ?? (c.recursoId ? urlRecurso(c.recursoId) : undefined);
  const conAnimado = opciones.kit?.modoPersonaje?.modo === 'animado' && animadoListo(opciones.kit.personajeAnimado, urlCuadro);
  const pantallas = aplanar(curso);
  const modo: ModoNavegacion = revision ? 'libre' : modoDe(curso);
  const mostrar = new Set(curso.navegacion?.mostrar?.length ? [...curso.navegacion.mostrar, 'botones'] : MOSTRAR_BASE);
  const conMarco = opciones.marco !== false;
  const marco = marcoDe(curso.navegacion);
  const patron = marco.base;
  const esMapa = conMapa(marco) && conMarco;
  const hub = marco.menu === 'temas';
  const tramos = esMapa ? estaciones(curso, pantallas) : [];
  /** Mapa de misiones o Menú de temas: true mientras se ve el mapa. */
  let enMapa = false;
  const atajos = conMarco && curso.navegacion?.atajosTeclado !== false;
  const mejor = curso.seguimiento.notaReportada !== 'ultima';

  let actual = 0;
  let maxima = 0;
  let vivo = true;
  let temarioAbierto = false;
  /** HU-1105 · true mientras se pregunta si se reanuda: no se puede navegar. */
  let pendiente = false;
  let conSubtitulos = preferenciaSubtitulos();
  const vistas = new Set<string>();
  const resultados = new Map<string, ResultadoActividad>();
  const dibujadas = new Map<string, HTMLElement>();
  /** Pantallas cuya narración se escuchó hasta el final. */
  const escuchadas = new Set<string>();

  // ---------- Narración y personaje (HU-0702) ----------
  const svgs = new Map<string, Promise<string | undefined>>();
  const cargarSvg = opciones.cargarSvg ?? ((id: string) => {
    if (!svgs.has(id)) {
      const url = urlRecurso(id);
      svgs.set(id, url ? fetch(url).then((r) => (r.ok ? r.text() : undefined), () => undefined) : Promise.resolve(undefined));
    }
    return svgs.get(id)!;
  });
  // ---------- Subtítulos (HU-0801) ----------
  const vtts = new Map<string, Promise<Cue[]>>();
  const cargarVtt = (id: string) => {
    if (!vtts.has(id)) {
      const texto = opciones.cargarSubtitulos
        ? opciones.cargarSubtitulos(id)
        : (() => { const url = urlRecurso(id); return url ? fetch(url).then((r) => (r.ok ? r.text() : undefined), () => undefined) : Promise.resolve(undefined); })();
      vtts.set(id, texto.then((x) => (x ? leerVtt(x) : []), () => []));
    }
    return vtts.get(id)!;
  };
  let cues: Cue[] = [];
  let siguiendo = 0;
  /** Lo que dice «CC»: la frase del momento mientras suena; si no, el texto completo de la narración. */
  const textoSubtitulos = () => {
    const p = pantallas[actual]?.pantalla;
    if (!p?.narracion) return '';
    if (fijo !== null && cues.length) return cueEn(cues, fijo * 1000)?.texto ?? '';
    if (!audio.paused && !audio.ended && cues.length) return cueEn(cues, audio.currentTime * 1000)?.texto ?? '';
    return t(p.narracion.texto, idioma);
  };
  const seguirSubtitulos = () => {
    cancelAnimationFrame(siguiendo);
    const paso = () => {
      if (!vivo) return;
      if (conSubtitulos) {
        const x = textoSubtitulos();
        if (subtitulos.textContent !== x) subtitulos.textContent = x;
      }
      if (!audio.paused && !audio.ended) siguiendo = requestAnimationFrame(paso);
    };
    paso();
  };
  // ADR-033 · La narración de la pantalla manda también cuando hay un clip hablado: el clip es el personaje y la sigue
  // en silencio (ver `tomarClip`). Antes (HU-2015) el clip sonaba por su cuenta, con su propio botón.
  const audioDe = (i: number): AudioNarracion | undefined => pantallas[i]?.pantalla?.narracion?.porIdioma?.[idioma];
  /** El bloque del clip hablado de la pantalla. Con el personaje animado (ADR-032) el clip no se muestra. */
  const bloqueClip = (i: number) => (conAnimado ? undefined : pantallas[i]?.pantalla?.bloques.find((b) => b.tipo === 'video' && (b as { narracionIncluida?: boolean }).narracionIncluida === true));
  const urlAudio = (i: number) => {
    const id = audioDe(i)?.recursoAudioId;
    return id ? urlRecurso(id) : undefined;
  };
  const pideNarracion = !revision && curso.navegacion?.siguienteSeHabilita === 'narracion';
  const audio = h('audio', { preload: 'auto' }) as HTMLAudioElement;
  // ADR-033 · El clip hablado de la pantalla, tomado por la narración: va mudo y sin controles, arranca, se pausa y se
  // mueve con ella, así que el personaje habla con «Escuchar narración» como el narrador dibujado. Sin audio de narración
  // en el idioma (un clip suelto), el clip queda como estaba, con su botón y su sonido.
  let clip: HTMLVideoElement | null = null;
  const DESFASE_CLIP_S = 0.3;
  const DESFASE_FINO_S = 0.04;
  const AJUSTE_RITMO = 0.15;
  const tomarClip = (conVoz: boolean) => {
    clip = null;
    const b = conVoz ? bloqueClip(actual) : undefined;
    if (!b) return;
    const videos = escena.querySelectorAll<HTMLVideoElement>(`[data-bloque="${b.id}"] video`);
    const v = videos[videos.length - 1];
    if (!v) return;
    v.muted = true;
    v.controls = false;
    v.loop = false;
    v.tabIndex = -1;
    v.setAttribute('aria-hidden', 'true');
    // Los subtítulos son los de la narración (botón CC): la pista del clip diría lo mismo dos veces.
    for (const pista of v.querySelectorAll('track')) pista.remove();
    (v.closest('.ap-personaje-clip') ?? v.closest('.ap-video'))?.classList.add('ap-clip-esclavo');
    clip = v;
  };
  // La boca se nota desfasada desde unas décimas: un desfase chico se corrige acelerando o frenando apenas el clip (sin
  // salto a la vista); uno grande, saltando al segundo de la narración.
  const alinearClip = () => {
    if (!clip) return;
    const falta = audio.currentTime - clip.currentTime;
    if (Math.abs(falta) > DESFASE_CLIP_S) {
      clip.currentTime = audio.currentTime;
      clip.playbackRate = 1;
    } else clip.playbackRate = Math.abs(falta) > DESFASE_FINO_S ? 1 + Math.max(-AJUSTE_RITMO, Math.min(AJUSTE_RITMO, falta)) : 1;
  };
  audio.addEventListener('play', () => { alinearClip(); void clip?.play()?.catch(() => undefined); });
  audio.addEventListener('pause', () => clip?.pause());
  audio.addEventListener('ended', () => clip?.pause());
  audio.addEventListener('seeked', alinearClip);
  audio.addEventListener('timeupdate', alinearClip);
  // ADR-038 · La narración empieza sola al llegar a una pantalla. Quien la pausa no la vuelve a oír sola hasta que pulse
  // «Escuchar narración». Si el navegador no la deja sonar (antes del primer toque), arranca
  // con el primer toque o tecla en cualquier parte del curso (SUP-497); el botón también queda. No en revisión ni en
  // el editor. El personaje hablado (ADR-033) arranca aunque el curso la tenga apagada.
  let vozPausada = false;
  const arrancarNarracion = () => {
    if (revision || opciones.sinTiempos || vozPausada || enMapa || !audio.getAttribute('src')) return;
    if (clip || curso.navegacion?.narracionAutomatica !== false) void audio.play()?.catch((e: unknown) => { if ((e as { name?: string } | null)?.name === 'NotAllowedError') esperarToque(); });
  };
  const alPrimerToque = (e: Event) => {
    // El botón de la narración ya hace lo suyo, y con «Siguiente» la pantalla nueva ya empezó a sonar.
    if (e.composedPath().includes(botonNarracion)) return;
    dejarDeEsperar();
    if (vivo && audio.paused && !audio.ended) arrancarNarracion();
  };
  const esperarToque = () => { if (vivo) for (const tipo of ['click', 'keydown']) document.addEventListener(tipo, alPrimerToque); };
  const dejarDeEsperar = () => { for (const tipo of ['click', 'keydown']) document.removeEventListener(tipo, alPrimerToque); };
  audio.addEventListener('play', dejarDeEsperar);
  // ADR-032 · El personaje del cliente animado (por cuadros) recibe las mismas bocas que el SVG del narrador.
  const personaje = () => escena.querySelector('.ap-personaje-animado, .ap-personaje svg:not(.ap-silueta)');
  const botonNarracion = h('button', { type: 'button', class: 'ap-boton', 'aria-pressed': 'false', onclick: () => { vozPausada = !audio.paused; if (vozPausada) audio.pause(); else void audio.play().catch(() => undefined); } }, tx.escuchar);
  const barraNarracion = h('div', { class: 'ap-narracion', hidden: true }, botonNarracion);
  let detenerBoca: (() => void) | null = null;
  const callar = () => {
    detenerBoca?.();
    detenerBoca = null;
    const svg = personaje();
    if (svg) mostrarBoca(svg, 'X');
  };
  audio.addEventListener('play', () => {
    seguirReloj();
    callar();
    detenerBoca = animarBoca(personaje, { ms: () => audio.currentTime * 1000, sonando: () => !audio.paused && !audio.ended }, () => audioDe(actual)?.bocas);
    refrescar();
    seguirSubtitulos();
  });
  audio.addEventListener('pause', () => {
    callar();
    // Con la aguja quieta (editor), la boca queda en la de ese instante.
    if (fijo !== null && !enReproduccion) quieta(fijo);
    refrescar();
  });
  audio.addEventListener('ended', () => {
    const p = pantallas[actual]?.pantalla;
    if (p) escuchadas.add(p.id);
    callar();
    refrescar();
    // HU-0610 · «Termina la voz» (fuera del editor: allí lo maneja ▶ Reproducir).
    vozTerminada = true;
    if (fijo === null && !enReproduccion && !opciones.sinTiempos && evaluarDisparadores(relojS(), true, false)) return;
  });
  const cargarNarracion = () => {
    callar();
    audio.pause();
    const url = urlAudio(actual);
    if (url) {
      if (audio.getAttribute('src') !== url) audio.src = url;
      audio.currentTime = 0;
    } else audio.removeAttribute('src');
    tomarClip(Boolean(url));
    // En el editor la narración suena con ▶ Reproducir de la línea de tiempo.
    barraNarracion.hidden = !url || opciones.sinTiempos === true;
    cues = [];
    const vttId = audioDe(actual)?.subtitulosId;
    const indice = actual;
    if (vttId) void cargarVtt(vttId).then((c) => { if (indice === actual) cues = c; });
  };

  const avance = () => {
    const p = pantallas[actual]?.pantalla;
    return { actual, maxima, resultados, narracionPendiente: pideNarracion && Boolean(p && urlAudio(actual)) && !escuchadas.has(p!.id) };
  };
  const textoMotivo = (m: Motivo | null) => (m === 'actividad' ? tx.motivoActividad : m === 'video' ? tx.motivoVideo : m === 'orden' ? tx.motivoOrden : m === 'narracion' ? tx.motivoNarracion : null);

  // ---------- Estructura del patrón Clásico ----------
  const variables = [
    ...Object.entries(paleta).map(([rol, color]) => `--ap-${rol}:${color}`),
    // HU-1401 · Variantes legibles del kit (SUP-63): texto de aciertos y errores a 4,5:1 y foco a 3:1 sobre las superficies claras.
    `--ap-bien-texto:${colorLegible(paleta.secundario, [paleta.blanco, paleta.fondo])}`,
    `--ap-mal-texto:${colorLegible(paleta.alerta, [paleta.blanco, paleta.fondo])}`,
    `--ap-foco:${colorLegible(paleta.acento, [paleta.blanco, paleta.fondo], 3)}`,
    `--ap-f-titulos:${JSON.stringify(opciones.kit?.tipografias?.titulos ?? 'Barlow Condensed')}`,
    `--ap-f-textos:${JSON.stringify(opciones.kit?.tipografias?.textos ?? 'Atkinson Hyperlegible')}`,
  ].join(';');
  const titulo = t(curso.metadatos.titulo, idioma);
  const barraAvance = h('div', { class: 'ap-avance', role: 'progressbar', 'aria-label': tx.progreso, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i'));
  const porcentaje = h('span', { class: 'ap-porcentaje' });
  const botonTemario = h('button', { type: 'button', class: 'ap-boton-barra', 'aria-expanded': 'false', onclick: () => { temarioAbierto = !temarioAbierto; refrescar(); } }, h('span', { 'aria-hidden': 'true' }, '☰ '), h('span', { class: 'ap-etiqueta-barra' }, tx.temario));
  const botonSubtitulos = h('button', { type: 'button', class: 'ap-boton-barra', 'aria-pressed': 'false', onclick: () => { conSubtitulos = !conSubtitulos; recordarSubtitulos(conSubtitulos); refrescar(); } }, 'CC', h('span', { class: 'ap-oculto' }, ` ${tx.subtitulos}`));
  // HU-1406 · Créditos de IA: solo si el paquete los trae (sin recursos de IA no hay botón).
  const botonCreditos: HTMLButtonElement | null = opciones.creditos && conMarco
    ? h('button', { type: 'button', class: 'ap-boton-barra ap-boton-creditos', 'aria-haspopup': 'dialog', onclick: () => abrirCreditos({ raiz, sombra, creditos: opciones.creditos!, tx, volver: botonCreditos! }) }, tx.creditos)
    : null;
  // SUP-104 · Glosario (si el curso trae términos), ayuda y accesibilidad, cuando la navegación los muestra.
  const glosario = curso.glosario ?? [];
  const conGlosario = conMarco && mostrar.has('glosario') && glosario.length > 0;
  const conAyuda = conMarco && mostrar.has('ayuda');
  const conAccesibilidad = conMarco && mostrar.has('accesibilidad');
  let preferencias = leerPreferencias();
  const herramienta = (glifoTexto: string, nombre: string, abrir: (b: HTMLButtonElement) => void, clase: string) => {
    const b: HTMLButtonElement = h('button', { type: 'button', class: `ap-boton-barra ${clase}`, 'aria-haspopup': 'dialog', title: nombre, onclick: () => abrir(b) },
      h('span', { 'aria-hidden': 'true' }, glifoTexto), h('span', { class: 'ap-oculto' }, nombre));
    return b;
  };
  // Recursos descargables: los PDF del curso con su URL (sin URL, por ejemplo un archivo que falta, no se ofrecen).
  const nombres = new Map((curso.recursos ?? []).map((r) => [r.id, r.nombre]));
  const descargables = conMarco && mostrar.has('recursos')
    ? (curso.descargables ?? [])
      .flatMap((d) => { const url = urlRecurso(d.recursoId); return url ? [{ id: d.id, titulo: d.titulo, url, nombre: nombres.get(d.recursoId) ?? `${d.id}.pdf` }] : []; })
    : [];
  const conRecursos = descargables.length > 0;
  const botonRecursos = conRecursos ? herramienta('⤓', tx.recursos, (b) => abrirRecursos({ raiz, tx, idioma, descargables, volver: b }), 'ap-boton-recursos') : null;
  const botonGlosario = conGlosario ? herramienta('A–Z', tx.glosario, (b) => abrirGlosario({ raiz, tx, idioma, terminos: glosario, volver: b }), 'ap-boton-glosario') : null;
  const botonAyuda = conAyuda
    ? herramienta('?', tx.ayuda, (b) => abrirAyuda({ raiz, tx, volver: b, atajos, conTemario: mostrar.has('temario') && marco.menu === 'temario', conAccesibilidad, conGlosario, conRecursos }), 'ap-boton-ayuda')
    : null;
  const botonAccesibilidad = conAccesibilidad
    ? herramienta('Aa', tx.accesibilidad, (b) => abrirAccesibilidad({
      raiz, tx, volver: b, preferencias,
      cambiar: (p) => { preferencias = p; guardarPreferencias(p); aplicarPreferencias(raiz, p); },
      subtitulos: { valor: conSubtitulos, cambiar: (si) => { conSubtitulos = si; recordarSubtitulos(si); refrescar(); } },
    }), 'ap-boton-accesibilidad')
    : null;
  // HU-0804 · Botón de idioma: muestra el otro idioma y lo dice completo para el lector de pantalla.
  const ofrecidos = opciones.idiomas ?? curso.idiomas;
  const otro: Idioma = idioma === 'es' ? 'en' : 'es';
  const botonIdioma = conMarco && ofrecidos.includes('es') && ofrecidos.includes('en')
    ? h('button', { type: 'button', class: 'ap-boton-barra ap-idioma', 'aria-label': tx.cambiarIdioma, 'data-idioma': idioma, onclick: () => { if (!pendiente) cambiarIdioma(otro); } }, otro.toUpperCase())
    : null;
  const temario = h('nav', { class: 'ap-temario', 'aria-label': tx.temario, hidden: true });
  // ADR-030 · Las pantallas van dentro del lienzo (`escena`); el marco (`.ap-escena`) lo escala entero si hay espacio.
  const escena = h('div', { class: 'ap-lienzo' });
  // ADR-038 · Un video con su propio sonido no compite con la narración: al darle reproducir, esta se detiene.
  escena.addEventListener('play', (e) => { const v = e.target; if (v instanceof HTMLVideoElement && !v.muted && v !== clip) audio.pause(); }, true);
  const marcoEscena = h('div', { class: 'ap-escena' }, escena);
  const subtitulos = h('p', { class: 'ap-subtitulos', lang: idioma, hidden: true });
  // HU-1103 · Anterior y Siguiente cambian de forma con el patrón; el nombre accesible sigue siendo el mismo.
  const glifo = (x: string) => h('span', { 'aria-hidden': 'true' }, x);
  const oculto = (x: string) => h('span', { class: 'ap-oculto' }, x);
  // HU-1104 · Anterior y Siguiente según dónde va la barra (zonas, flotantes o en una barra) y la forma de avanzar.
  const [claseAnterior, claseSiguiente, contenidoAnterior, contenidoSiguiente] =
    marco.barra === 'ninguna' ? ['ap-zona ap-zona-izq', 'ap-zona ap-zona-der', [glifo('‹'), oculto(tx.anterior)], [glifo('›'), oculto(tx.siguiente)]]
    : marco.barra === 'flotante' ? ['ap-fab ap-fab-izq', 'ap-fab ap-fab-der', [glifo('◀'), oculto(tx.anterior)], [glifo('▶'), oculto(tx.siguiente)]]
    : marco.avance === 'desplazar' ? ['ap-nav', 'ap-nav ap-primario', [glifo('↑ '), tx.volver], [tx.continuar, glifo(' ↓')]]
    : ['ap-nav', 'ap-nav ap-primario', [glifo('◀ '), tx.anterior], [tx.siguiente, glifo(' ▶')]];
  const anterior = h('button', { type: 'button', class: claseAnterior, onclick: () => irA(actual - 1, true) }, ...contenidoAnterior);
  const siguiente = h('button', { type: 'button', class: claseSiguiente, 'aria-describedby': 'ap-motivo', onclick: () => irA(actual + 1, true) }, ...contenidoSiguiente);
  const contador = h('span', { class: 'ap-contador' });
  const conPie = marco.barra === 'abajo';
  const motivo = h('span', { class: conPie ? 'ap-motivo' : 'ap-motivo ap-motivo-flotante', id: 'ap-motivo', role: 'status' });
  const puntos = mostrar.has('puntos') || marco.marcador ? h('span', { class: 'ap-puntos' }) : null;
  // Segmentos (uno por pantalla; las vistas se pintan) o puntos (los mismos, redondos); el valor accesible es el avance.
  const segmentos = h('div', { class: marco.progreso === 'puntos' ? 'ap-segmentos ap-segmentos-puntos' : 'ap-segmentos', role: 'progressbar', 'aria-label': tx.progreso, 'aria-valuemin': 0, 'aria-valuemax': 100 }, pantallas.map(() => h('i')));
  const tituloPantalla = h('span', { class: 'ap-titulo-curso' });
  // Mapa de misiones y Menú de temas: «← Mapa» o «← Temas» vuelve a elegir estación.
  const botonMapa = h('button', { type: 'button', class: 'ap-boton-barra ap-volver-mapa', onclick: () => verMapa(true) }, glifo('← '), hub ? tx.temas : tx.mapa);
  const conTemario = mostrar.has('temario') && marco.menu === 'temario';
  const herramientas = [botonSubtitulos, botonGlosario, botonRecursos, botonAyuda, botonAccesibilidad, botonIdioma, botonCreditos];
  const menu = esMapa ? botonMapa : conTemario ? botonTemario : null;
  const conProgreso = mostrar.has('progreso') && marco.progreso !== 'ninguno';
  const progresoEn = (fila: boolean) => !conProgreso ? null
    : marco.progreso === 'barra' ? [barraAvance, porcentaje]
    : marco.progreso === 'porcentaje' ? porcentaje
    : fila ? null : segmentos;
  const enBarra = marco.barra === 'arriba' ? [anterior, siguiente] : [];
  // La cabecera: con segmentos o puntos, en dos filas (el avance arriba y el título de la pantalla); si no, en una.
  const enDosFilas = conProgreso && (marco.progreso === 'segmentos' || marco.progreso === 'puntos');
  const barra = !marco.cabecera ? null
    : enDosFilas
      ? h('header', { class: 'ap-barra ap-barra-historias' },
        segmentos,
        h('div', { class: 'ap-barra-fila' }, menu, tituloPantalla, marco.marcador ? null : puntos, ...herramientas, ...enBarra))
      : h('header', { class: 'ap-barra' },
        menu,
        h('span', { class: 'ap-titulo-curso' }, titulo),
        progresoEn(true) ?? h('span', { class: 'ap-espacio' }),
        marco.marcador ? null : puntos,
        ...herramientas,
        ...enBarra);
  // El marcador flotante: sin cabecera lleva el menú, el progreso y las herramientas; con cabecera, solo los puntos.
  const hud = !marco.cabecera
    ? h('div', { class: 'ap-hud' }, menu, progresoEn(false), puntos, ...herramientas, ...enBarra)
    : marco.marcador ? h('div', { class: 'ap-hud' }, puntos) : null;
  const flotantes = [
    ...(hud ? [hud] : []),
    ...(marco.barra === 'ninguna' || marco.barra === 'flotante' ? [anterior, siguiente] : []),
    ...(conPie ? [] : [motivo]),
  ];
  // ADR-029 · Saludo con el nombre que dio el LMS (solo con marco y fuera de la revisión).
  const delLms = opciones.nombreAlumno?.trim();
  // SUP-469 · O con el nombre que escribe el participante («Ingresa tu nombre»): se queda en su navegador, vale también
  // fuera del LMS y se reutiliza donde un texto diga {nombre}. Si el LMS ya dio el nombre, no se pregunta.
  const pideNombre = curso.navegacion?.pedirNombre === true;
  const claveNombre = `${CLAVE_NOMBRE}:${curso.id}`;
  let nombre = delLms || (pideNombre && !revision ? nombreGuardado(claveNombre) : '');
  // Las pantallas se dibujan una vez y se reutilizan: de cada una se recuerdan sus textos con la marca, tal como venían.
  const conToken = new Map<HTMLElement, { nodo: Text; original: string }[]>();
  const pintarNombre = () => { for (const lista of conToken.values()) for (const x of lista) x.nodo.data = ponerNombre(x.original, nombre); };
  const anotarNombre = (el: HTMLElement) => {
    if (conToken.has(el)) return;
    const lista: { nodo: Text; original: string }[] = [];
    const paseo = document.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
    for (let n = paseo.nextNode(); n; n = paseo.nextNode()) if ((n as Text).data.includes(TOKEN_NOMBRE)) lista.push({ nodo: n as Text, original: (n as Text).data });
    conToken.set(el, lista);
    for (const x of lista) x.nodo.data = ponerNombre(x.original, nombre);
  };
  const conSaludo = conMarco && !revision && opciones.sinSaludo !== true;
  const saludo: HTMLElement | null = !conSaludo ? null
    : delLms ? h('p', { class: 'ap-saludo', role: 'status' }, tx.saludo(delLms))
      : pideNombre ? h('div', { class: 'ap-saludo ap-pide-nombre' }) : null;
  if (saludo && !delLms) {
    const pintarSaludo = (editar: boolean, enfocar = false) => {
      if (nombre && !editar) {
        const cambiar = h('button', { type: 'button', class: 'ap-cambiar-nombre', onclick: () => pintarSaludo(true, true) }, tx.cambiarNombre);
        vaciar(saludo, h('span', { role: 'status' }, tx.saludo(nombre)), cambiar);
        if (enfocar) cambiar.focus();
        return;
      }
      const campo = h('input', { type: 'text', id: 'ap-nombre', class: 'ap-campo-nombre', maxlength: String(MAX_NOMBRE), autocomplete: 'given-name', value: nombre });
      const formulario = h('form', {
        onsubmit: (e: Event) => {
          e.preventDefault();
          const v = campo.value.replace(/\s+/g, ' ').trim().slice(0, MAX_NOMBRE);
          if (!v) { campo.focus(); return; }
          nombre = v;
          recordarNombre(claveNombre, v);
          pintarSaludo(false, true);
          pintarNombre();
        },
      }, h('label', { for: 'ap-nombre' }, tx.ingresaNombre), campo, h('button', { type: 'submit', class: 'ap-boton' }, tx.guardarNombre));
      vaciar(saludo, formulario);
      if (enfocar) campo.focus();
    };
    pintarSaludo(false);
  }
  const pie = conPie ? h('footer', { class: marco.avance === 'desplazar' ? 'ap-pie ap-pie-vertical' : 'ap-pie' }, anterior, barraNarracion, h('span', { class: 'ap-centro' }, mostrar.has('contador') ? contador : null, motivo), siguiente) : null;
  const cuerpo = h('div', { class: 'ap-cuerpo' }, temario, marcoEscena, ...flotantes);
  const raiz = h('div', {
    class: conMarco ? 'ap-r' : 'ap-r ap-sin-marco', lang: idioma, style: variables, 'data-patron': patron, 'data-modo': modo,
    'data-barra': marco.barra, 'data-cabecera': String(marco.cabecera), 'data-marcador': String(marco.marcador || !marco.cabecera),
  },
    barra,
    saludo,
    cuerpo,
    // ADR-036 · Con pie, «Escuchar narración» va en él: no le quita una fila a la pantalla.
    pie ? null : barraNarracion,
    audio,
    subtitulos,
    pie);
  // SUP-104 · Las preferencias de accesibilidad guardadas valen desde que abre el curso (las respeta aunque no se muestre el panel).
  aplicarPreferencias(raiz, preferencias);

  if (atajos) {
    raiz.addEventListener('keydown', (e) => {
      const destino = e.target as HTMLElement;
      if (pendiente || enMapa || destino.closest('.ap-actividad, .ap-temario, .ap-reanudar, .ap-creditos, .ap-panel, .ap-pide-nombre') || e.altKey || e.ctrlKey || e.metaKey) return;
      // Vertical también con ↓ y ↑ (sin quitarle al navegador el desplazamiento dentro de la pantalla: solo en los botones).
      const vertical = marco.avance === 'desplazar' && destino.closest('.ap-pie');
      if (e.key === 'ArrowRight' || (vertical && e.key === 'ArrowDown')) { e.preventDefault(); irA(actual + 1, true); }
      else if (e.key === 'ArrowLeft' || (vertical && e.key === 'ArrowUp')) { e.preventDefault(); irA(actual - 1, true); }
    });
  }
  // HU-1103 · Historias: deslizar el dedo (o el puntero) a la izquierda avanza y a la derecha vuelve; las zonas ‹ › y las
  // flechas hacen lo mismo. Dentro de una actividad no se desliza, para no pelear con sus controles.
  if (marco.avance === 'deslizar-y-botones' && conMarco) {
    let inicio: { x: number; y: number } | null = null;
    cuerpo.addEventListener('pointerdown', (ev) => {
      const e = ev as PointerEvent;
      inicio = (e.target as HTMLElement).closest('.ap-actividad, .ap-temario') ? null : { x: e.clientX, y: e.clientY };
    });
    cuerpo.addEventListener('pointerup', (ev) => {
      const e = ev as PointerEvent;
      if (!inicio || pendiente) return;
      const dx = e.clientX - inicio.x;
      const dy = e.clientY - inicio.y;
      inicio = null;
      if (Math.abs(dx) < UMBRAL_DESLIZAR || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      irA(actual + (dx < 0 ? 1 : -1), true);
    });
    cuerpo.addEventListener('pointercancel', () => { inicio = null; });
  }
  vaciar(sombra, h('style', {}, ESTILOS), raiz);
  const dejarDeParpadear = parpadear(personaje);
  /** SUP-456 · Lo más que tarda en entrar una actividad, aunque su animación la ate a una palabra de la narración. */
  const ENTRADA_ACTIVIDAD_MAX_S = 1.2;

  // ---------- Actividades ----------
  const crearActividad = (b: BloqueInteraccion, p: Pantalla): HTMLElement => {
    const anuncio = h('p', { class: 'ap-oculto', 'aria-live': 'polite' });
    const previa = resultados.get(p.id);
    const ctx: ContextoActividad = {
      id: p.id, idioma, tx, modo: b.interaccion.modo,
      intentosMaximos: curso.seguimiento.intentosMaximos ?? null,
      intentosPrevios: previa?.intentos ?? 0,
      urlRecurso,
      anunciar: (texto) => { anuncio.textContent = texto; },
      activo: () => vivo,
      terminar: (r) => {
        const previo = resultados.get(p.id);
        const puntaje = mejor && previo?.puntaje != null && r.puntaje !== null ? Math.max(previo.puntaje, r.puntaje) : r.puntaje;
        resultados.set(p.id, { completada: r.completada || Boolean(previo?.completada), puntaje, intentos: (previo?.intentos ?? 0) + 1 });
        refrescar();
      },
    };
    // HU-1105 · Una sumativa que ya usó todos sus intentos (en esta sesión o en una anterior) muestra su resultado.
    if (ctx.modo === 'sumativa' && ctx.intentosMaximos !== null && (ctx.intentosPrevios ?? 0) >= ctx.intentosMaximos) {
      return h('div', { class: 'ap-juego' }, pieResultado(ctx, previa?.puntaje ?? null, false, () => undefined, false), anuncio);
    }
    const crear = ACTIVIDADES[b.interaccion.tipo];
    return h('div', { class: 'ap-juego' }, crear ? crear(b.interaccion.datos, ctx) : null, anuncio);
  };

  // HU-0901 · El video con sus preguntas: la pantalla queda completa al terminarlo con las obligatorias respondidas.
  const crearVideo = (b: BloqueVideo, p: Pantalla): HTMLElement => videoInteractivo(b, {
    id: p.id, idioma, tx, urlRecurso,
    terminar: () => {
      if (!vivo || resultados.get(p.id)?.completada) return;
      const previo = resultados.get(p.id);
      resultados.set(p.id, { completada: true, puntaje: null, intentos: (previo?.intentos ?? 0) + 1 });
      refrescar();
    },
  });

  // ---------- Escenario 16:9 (ADR-030) ----------
  // SUP-492 · También sin marco (editor, Revisión y miniaturas): la pantalla se ve ahí como en el paquete, a cualquier
  // ancho, porque es una imagen a escala; si la caja es vertical (en un celular), se apila.
  // Sin «adaptable» en el kit, el lienzo de 1280 × 720 se escala entero dentro del marco si el espacio es
  // horizontal y de al menos 560 px; si no, la pantalla se apila como siempre. Sin ResizeObserver (pruebas), se apila.
  const cuadro = opciones.cuadro ? LIENZO_CUADRO[opciones.cuadro] : null;
  const corto = Boolean(cuadro) && opciones.cuadro !== 'completo';
  if (cuadro) marcoEscena.className = `ap-escena ap-cuadro ${cuadro.clase}`;
  const conEscenario = (cuadro !== null || opciones.kit?.lienzo !== 'adaptable') && typeof ResizeObserver === 'function';
  let modoEscenario = false;
  const encajar = () => {
    const actualEl = escena.querySelector<HTMLElement>(':scope > .ap-pantalla');
    if (modoEscenario && actualEl) ajustarAlLienzo(actualEl, cuadro ? AJUSTE_CUADRO[corto ? 'corto' : 'completo'] : undefined);
  };
  const medir = () => {
    const cs = getComputedStyle(marcoEscena);
    const [pl, pr, pt, pb] = [cs.paddingLeft, cs.paddingRight, cs.paddingTop, cs.paddingBottom].map((v) => parseFloat(v) || 0) as [number, number, number, number];
    const ancho = marcoEscena.clientWidth - pl - pr;
    const alto = marcoEscena.clientHeight - pt - pb;
    // Con el texto agrandado (panel de accesibilidad) la pantalla se apila: el texto crece y fluye, el lienzo no lo encoge.
    const textoNormal = !raiz.dataset.texto || raiz.dataset.texto === 'normal';
    const usar = conEscenario && (cuadro ? ancho > 0 && alto > 0 : textoNormal && (conMarco ? usaEscenario(ancho, alto) : ancho > 0 && ancho >= alto));
    if (usar !== modoEscenario) {
      modoEscenario = usar;
      marcoEscena.classList.toggle('ap-modo-escenario', usar);
      raiz.toggleAttribute('data-escenario', usar);
      if (!usar) for (const x of ['transform', 'width', 'height']) escena.style.removeProperty(x);
    }
    if (usar) {
      // ADR-036 · Lo que se puso a mano en el editor (elementos sueltos o corridos) se ve en 16:9 exacto.
      const p = pantallas[actual]?.pantalla;
      const fijo = Boolean(p?.extras?.length) || Object.values(p?.ajustes ?? {}).some((a) => Boolean((a as { desplazamiento?: unknown }).desplazamiento));
      // En el video corto, lo puesto a mano va en 16:9 entre el rótulo y los subtítulos; lo demás llena el cuadro.
      const escalaCuadro = cuadro ? ancho / cuadro.ancho : 1;
      const [arriba, abajo] = corto && fijo ? ['--ap-cuadro-arriba', '--ap-cuadro-abajo'].map((v) => (parseFloat(cs.getPropertyValue(v)) || 0) * escalaCuadro) as [number, number] : [0, 0];
      if (cuadro) marcoEscena.classList.toggle('ap-cuadro-fijo', corto && fijo);
      const l = cuadro && !fijo ? { ancho: cuadro.ancho, alto: cuadro.alto, escala: escalaCuadro, x: 0, y: 0 } : colocarLienzo(ancho, alto - arriba - abajo, fijo);
      l.y += arriba;
      escena.style.width = `${l.ancho}px`;
      escena.style.height = `${l.alto}px`;
      escena.style.transform = `translate(${pl + l.x}px, ${pt + l.y}px) scale(${l.escala})`;
    }
    encajar();
  };
  const observador = conEscenario ? new ResizeObserver(() => medir()) : null;
  observador?.observe(marcoEscena);
  const vigiaTexto = conEscenario && typeof MutationObserver === 'function' ? new MutationObserver(() => medir()) : null;
  vigiaTexto?.observe(raiz, { attributes: true, attributeFilter: ['data-texto'] });
  /** Pone la pantalla en el lienzo y, en el escenario, la encaja cuando ya se dibujó. */
  const ponerPantalla = (el: HTMLElement) => {
    anotarNombre(el);
    vaciar(escena, el);
    if (cuadro) medir();
    else if (modoEscenario) requestAnimationFrame(medir);
  };
  if (conEscenario) {
    // Las imágenes, las letras y las respuestas de una actividad cambian el alto: se vuelve a encajar.
    escena.addEventListener('load', () => encajar(), true);
    escena.addEventListener('click', () => setTimeout(encajar, 60));
    escena.addEventListener('keyup', () => setTimeout(encajar, 60));
    void document.fonts?.ready.then(() => encajar());
  }

  // ADR-028 y ADR-030 · Las escenas del kit según el tipo de pantalla.
  // SUP-486 · El video corto siempre lleva fondo: si el kit no tiene escenas, uno con sus colores.
  const escenasKit = opciones.kit?.escenas?.length ? opciones.kit.escenas : corto ? [escenaDeColor(paleta)] : [];
  const escenaDe = (i: number) => escenaPara(pantallas[i]!.pantalla, i, escenasKit);
  const pantallaDe = (i: number): HTMLElement => {
    const p = pantallas[i]!.pantalla;
    let el = dibujadas.get(p.id);
    if (!el) {
      el = dibujarPantalla(p, { idioma, tx, paleta, urlRecurso, revision, actividad: crearActividad, video: crearVideo, cargarSvg, alSiguiente: opciones.sinAcciones ? undefined : () => irA(actual + 1, true), capasQuietas: opciones.sinTiempos === true, conMovimientos: opciones.conMovimientos === true, modoPersonaje: opciones.kit?.modoPersonaje ?? undefined, personajeAnimado: conAnimado ? opciones.kit!.personajeAnimado! : undefined, escena: escenaDe(i), globoEnTexto: corto });
      if (!opciones.sinTiempos) escalonar(el, p);
      dibujadas.set(p.id, el);
    }
    return el;
  };

  // ---------- Línea de tiempo (HU-0608) ----------
  /** El segundo en que el editor dejó la aguja; null: corre el reloj (o, con `sinTiempos`, se ve todo). */
  let fijo: number | null = null;
  /** true mientras el editor reproduce la pantalla con ▶. */
  let enReproduccion = false;
  let inicioReloj = 0;
  let latido = 0;
  const elementoDe = (id: string) => escena.querySelector<HTMLElement>(`[data-bloque="${CSS.escape(id)}"]`);
  /** RN-06-9 · Lo que no tiene tiempo entra escalonado: el retraso va en la animación, sin mover el resto. */
  /**
   * SUP-456 · La actividad no espera a la narración: está desde que se abre la pantalla (como mucho entra con un instante
   * de retraso) y no sale. Antes aparecía en el segundo de la voz que le puso la animación, y con la narración en pausa
   * o sin sonar no aparecía nunca, aunque el pie pedía completarla.
   */
  const esActividad = (p: Pantalla, id: string) => p.bloques.some((b) => b.id === id && b.tipo === 'interaccion');
  function escalonar(el: HTMLElement, p: Pantalla) {
    for (const x of tiemposDe(p)) {
      if (esActividad(p, x.id)) {
        const nodo = el.querySelector<HTMLElement>(`[data-bloque="${CSS.escape(x.id)}"]`);
        if (nodo && x.inicioS) {
          if (![...nodo.classList].some((c) => c.startsWith('ap-anim-'))) nodo.classList.add('ap-entra');
          nodo.style.animationDelay = `${Math.min(x.inicioS, ENTRADA_ACTIVIDAD_MAX_S)}s`;
        }
        continue;
      }
      if (x.definido || !x.inicioS) continue;
      const nodo = el.querySelector<HTMLElement>(`[data-bloque="${CSS.escape(x.id)}"]`);
      if (!nodo) continue;
      if (![...nodo.classList].some((c) => c.startsWith('ap-anim-'))) nodo.classList.add('ap-entra');
      nodo.style.animationDelay = `${x.inicioS}s`;
    }
  }
  /** HU-1824 · Los personajes de la pantalla que tienen línea de gestos. */
  const lineasGestos = (p: Pantalla) => Object.entries(p.ajustes ?? {}).flatMap(([id, ajuste]) => (ajuste.gestos?.length ? [{ id, ajuste }] : []));
  /** Muestra lo activo en el segundo `s`: todos los elementos (editor) o solo los que tienen tiempo (el reloj). */
  const aplicarTiempo = (s: number, todos: boolean) => {
    const p = pantallas[actual]?.pantalla;
    if (!p) return;
    // SUP-456 · Con el reloj (no con la aguja del editor), la actividad nunca queda fuera.
    for (const x of tiemposDe(p)) if (todos || (x.definido && !esActividad(p, x.id))) {
      // SUP-486 · En el lienzo lo que falta por entrar guarda su lugar; fuera del lienzo, y lo que ya salió, no ocupa.
      const el = elementoDe(x.id);
      const espera = modoEscenario && s < x.inicioS && Boolean(el?.closest('.ap-escenario-zona, .ap-contenido'));
      el?.classList.toggle('ap-fuera', !espera && !activoEn(x, s));
      el?.classList.toggle('ap-espera', espera);
    }
    // HU-1819 · El elemento se resalta un instante cuando la voz lo nombra.
    for (const r of resaltesDe(p)) elementoDe(r.id)?.classList.toggle('ap-resaltado', resaltadoEn(r, s));
    // HU-1824 · El personaje cambia de gesto según su línea; con la aguja quieta del editor, sin animar.
    for (const { id, ajuste } of lineasGestos(p)) {
      const figura = elementoDe(id);
      const svg = figura?.querySelector('svg:not(.ap-silueta)');
      if (!figura || !svg || !esArticulado(svg)) continue;
      const pose = (p.bloques.find((b) => b.id === id) as { pose?: string } | undefined)?.pose;
      // HU-1825 · Al señalar, el lado sale de dónde quedó el elemento en este dispositivo.
      const gesto = gestoOrientadoEn(gestoBase(ajuste, pose), ajuste.gestos, s, figura, (x) => elementoDe(x));
      ponerGesto(svg, gesto, { quieto: (fijo !== null && !enReproduccion) || movimientoReducido(svg) });
    }
  };
  /** El segundo de la pantalla: el del audio si está sonando o ya sonó; si no, desde que se mostró. */
  /** El audio manda solo si de verdad suena (o ya sonó): si no carga, el reloj sigue igual. */
  const sonando = () => !audio.paused && !audio.ended && audio.readyState >= 3;
  const relojS = () => (audio.getAttribute('src') && (sonando() || audio.currentTime > 0) ? audio.currentTime : (performance.now() - inicioReloj) / 1000);
  function seguirReloj() {
    // Con ▶ del editor, el que mueve la pantalla es `reproducir`.
    if (enReproduccion) return;
    cancelAnimationFrame(latido);
    const p = pantallas[actual]?.pantalla;
    if (!vivo || opciones.sinTiempos || fijo !== null || !p) return;
    const tiempos = tiemposDe(p);
    const conDisparadores = Boolean(p.disparadores?.length) && !enMapa;
    const resaltes = resaltesDe(p);
    const gestos = lineasGestos(p).flatMap((x) => x.ajuste.gestos ?? []);
    if (!tiempos.some((x) => x.definido) && !conDisparadores && !resaltes.length && !gestos.length) return;
    const hasta = Math.max(ultimoCambio(tiempos), conDisparadores ? ultimoSegundo(p.disparadores) : 0, ...resaltes.map((r) => r.s + DURACION_RESALTE_S), ...gestos.map((g) => g.s));
    const paso = () => {
      if (!vivo || fijo !== null) return;
      const s = relojS();
      aplicarTiempo(s, false);
      // HU-0610 · Los disparadores van con el mismo reloj; si uno salta de pantalla, el reloj nuevo ya arrancó.
      if (conDisparadores && evaluarDisparadores(s, vozTerminada, false)) return;
      if (s <= hasta || !audio.paused) latido = requestAnimationFrame(paso);
    };
    paso();
  }
  const empezarReloj = () => {
    fijo = null;
    inicioReloj = performance.now();
    // HU-0610 · Cada visita empieza de nuevo; sin audio en este idioma, «termina la voz» se cumple al entrar.
    restablecerDisparadores();
    vozTerminada = !urlAudio(actual);
    seguirReloj();
  };
  /** Editor: la aguja en `s`, con la boca de ese instante si no está sonando. */
  const quieta = (s: number) => {
    fijo = s;
    cancelAnimationFrame(latido);
    aplicarTiempo(s, true);
    restablecerDisparadores();
    const svg = personaje();
    if (svg && audio.paused) mostrarBoca(svg, bocaEn(audioDe(actual)?.bocas ?? [], s * 1000));
    if (conSubtitulos) subtitulos.textContent = textoSubtitulos();
  };
  const reproducir = (desde: number, alTiempo?: (s: number, terminado: boolean) => void) => {
    const p = pantallas[actual]?.pantalla;
    if (!vivo || !p) return;
    cancelAnimationFrame(latido);
    enReproduccion = true;
    const total = duracionDe(p, idioma);
    const conAudio = Boolean(audio.getAttribute('src'));
    const voz = (audioDe(actual)?.duracionMs ?? 0) / 1000;
    const salida = performance.now() - desde * 1000;
    restablecerDisparadores();
    if (conAudio && desde < voz) {
      audio.currentTime = desde;
      void audio.play().catch(() => undefined);
    }
    const paso = () => {
      if (!vivo) return;
      const s = sonando() ? audio.currentTime : (performance.now() - salida) / 1000;
      const terminado = s >= total;
      fijo = Math.min(s, total);
      aplicarTiempo(fijo, true);
      // HU-0610 · En el editor los disparadores se ven en vivo; un «ir a» solo se avisa.
      evaluarDisparadores(fijo, !conAudio || audio.ended || fijo >= voz, true);
      const svg = personaje();
      if (svg && (audio.paused || audio.ended)) mostrarBoca(svg, bocaEn(audioDe(actual)?.bocas ?? [], fijo * 1000));
      if (conSubtitulos) subtitulos.textContent = textoSubtitulos();
      alTiempo?.(fijo, terminado);
      if (!terminado) latido = requestAnimationFrame(paso);
      else {
        enReproduccion = false;
        audio.pause();
      }
    };
    paso();
  };

  // ---------- Disparadores (HU-0610) ----------
  /** Los disparadores cumplidos en esta visita a la pantalla, en el orden en que se cumplieron. */
  let disparados: string[] = [];
  /** true cuando terminó la voz de la pantalla en el idioma activo (o si no tiene audio). */
  let vozTerminada = false;
  /** El motivo por el que un «ir a» no saltó (RN-11-4); se borra al cambiar de pantalla. */
  let avisoDisparo: string | null = null;
  /** Pone cada elemento con disparador como manda el último cumplido; sin ninguno, como lo dejó el editor. */
  const pintarDisparadores = (p: Pantalla) => {
    const vista = visibilidad(p.disparadores, disparados);
    for (const id of elementosConDisparador(p.disparadores)) {
      const el = elementoDe(id);
      if (!el) continue;
      const v = vista.get(id);
      el.classList.toggle('ap-oculto-el', v === undefined && p.ajustes?.[id]?.oculto === true);
      if (v === 'mostrar') el.classList.remove('ap-fuera', 'ap-espera');
      el.classList.toggle('ap-disparo-oculto', v === 'ocultar');
    }
  };
  /** «Ir a otra pantalla»: respeta la regla (RN-11-4); si bloquea, no salta y dice por qué. En el editor solo avisa. */
  const saltar = (pantallaId: string, editor: boolean): boolean => {
    const destino = indiceDe(pantallaId);
    if (destino < 0) return false;
    const m = revision ? null : motivoBloqueo(pantallas, avance(), modo, destino);
    if (editor) {
      opciones.alSalto?.({ pantallaId, bloqueado: textoMotivo(m) });
      return false;
    }
    if (m !== null) {
      avisoDisparo = textoMotivo(m);
      refrescar();
      return false;
    }
    return irA(destino, true);
  };
  /** Cumple lo que toca en el segundo `s` y pinta. Devuelve true si saltó de pantalla. */
  const evaluarDisparadores = (s: number, vozFin: boolean, editor: boolean): boolean => {
    const p = pantallas[actual]?.pantalla;
    if (!p?.disparadores?.length || enMapa) return false;
    const nuevos = cumplidos(p.disparadores, new Set(disparados), s, vozFin);
    disparados.push(...nuevos.map((d) => d.id));
    pintarDisparadores(p);
    for (const d of nuevos) if (d.accion.tipo === 'ir-a' && d.accion.pantallaId && saltar(d.accion.pantallaId, editor)) return true;
    if (nuevos.length && !editor) refrescar();
    return false;
  };
  /** Vuelve la pantalla actual a como estaba antes de los disparadores. */
  const restablecerDisparadores = () => {
    disparados = [];
    avisoDisparo = null;
    const p = pantallas[actual]?.pantalla;
    if (p?.disparadores?.length) pintarDisparadores(p);
  };

  // ---------- Estado y refresco ----------
  const estado = (): EstadoReproductor => {
    const m = motivoBloqueo(pantallas, avance(), modo, actual + 1);
    const ultima = actual === pantallas.length - 1;
    return {
      ...seguimiento(pantallas, vistas, resultados, curso.seguimiento),
      pantallaId: pantallas[actual]?.pantalla.id ?? '', indice: actual, total: pantallas.length,
      puedeSiguiente: !ultima && m === null, motivo: ultima ? null : textoMotivo(m),
      patron: curso.navegacion?.patron ?? 'clasico', patronAplicado: patron, marco, enMapa, modo,
      resultados: Object.fromEntries(resultados),
      vistas: pantallas.filter((x) => vistas.has(x.pantalla.id)).map((x) => x.pantalla.id),
      disparados: [...disparados],
    };
  };

  function refrescar() {
    if (!vivo) return;
    const e = estado();
    barraAvance.setAttribute('aria-valuenow', String(e.progreso));
    (barraAvance.firstChild as HTMLElement).style.width = `${e.progreso}%`;
    porcentaje.textContent = `${e.progreso} %`;
    segmentos.setAttribute('aria-valuenow', String(e.progreso));
    pantallas.forEach((x, i) => segmentos.children[i]?.classList.toggle('ap-visto', vistas.has(x.pantalla.id)));
    tituloPantalla.textContent = t(pantallas[actual]?.pantalla.titulo, idioma);
    if (puntos) {
      vaciar(puntos, glifo('★ '), tx.puntos(e.puntos));
    }
    botonMapa.hidden = enMapa;
    if (pie) pie.hidden = enMapa;
    // HU-1104 · El marcador de puntos sigue a la vista en el mapa (sus botones de menú y avance se ocultan aparte).
    for (const x of flotantes) x.hidden = enMapa && x !== motivo && x !== hud;
    for (const x of enBarra) x.hidden = enMapa;
    if (enMapa) dibujarMapa();
    contador.textContent = tx.pantalla(actual + 1, pantallas.length);
    motivo.textContent = enMapa ? '' : avisoDisparo ?? e.motivo ?? '';
    anterior.disabled = actual === 0;
    siguiente.disabled = !e.puedeSiguiente;
    siguiente.title = e.motivo ?? '';
    const sonando = !audio.paused && !audio.ended;
    botonNarracion.setAttribute('aria-pressed', String(sonando));
    botonNarracion.textContent = sonando ? tx.pausar : tx.escuchar;
    botonSubtitulos.setAttribute('aria-pressed', String(conSubtitulos));
    subtitulos.hidden = !conSubtitulos || enMapa;
    subtitulos.textContent = textoSubtitulos();
    botonTemario.setAttribute('aria-expanded', String(temarioAbierto));
    temario.hidden = !temarioAbierto;
    if (temarioAbierto) dibujarTemario();
    opciones.alCambiar?.(e);
  }

  function dibujarTemario() {
    const grupos = curso.modulos.map((m) => h('div', { class: 'ap-modulo' },
      h('p', { class: 'ap-modulo-titulo' }, t(m.titulo, idioma)),
      h('ol', {}, pantallas.filter((x) => x.moduloId === m.id).map((x) => {
        const bloqueo = motivoBloqueo(pantallas, avance(), modo, x.indice);
        const hecha = vistas.has(x.pantalla.id) && (!x.conActividad || resultados.get(x.pantalla.id)?.completada);
        const nombre = t(x.pantalla.titulo, idioma);
        return h('li', {}, h('button', {
          type: 'button', class: x.indice === actual ? 'ap-entrada ap-actual' : 'ap-entrada', disabled: bloqueo !== null,
          'aria-current': x.indice === actual ? 'step' : null,
          'aria-label': `${x.indice + 1}. ${nombre}${hecha ? `, ${tx.hecha}` : bloqueo ? `, ${tx.bloqueada}` : ''}`,
          onclick: () => { temarioAbierto = false; irA(x.indice, true); },
        }, h('span', { class: 'ap-estado', 'aria-hidden': 'true' }, hecha ? '✓' : bloqueo ? '🔒' : String(x.indice + 1).padStart(2, '0')), nombre));
      }))));
    vaciar(temario, h('div', { class: 'ap-temario-cabeza' }, h('b', {}, tx.temario), h('button', { type: 'button', class: 'ap-boton', onclick: () => { temarioAbierto = false; refrescar(); botonTemario.focus(); } }, tx.cerrar)), ...grupos);
  }

  /** HU-1103 · Mapa de misiones o Menú de temas: las estaciones con su avance; se entra a las que deja la regla. */
  function dibujarMapa() {
    const a = avance();
    const titulo = h('h2', { class: 'ap-mapa-titulo', tabindex: '-1' }, hub ? tx.temasTitulo : tx.mapaTitulo);
    const lista = h('ol', { class: hub ? 'ap-temas' : 'ap-estaciones' }, tramos.map((e, i) => {
      const x = estadoEstacion(e, pantallas, a, modo, vistas);
      const nombre = t(e.titulo, idioma);
      // El nombre accesible sale del texto visible (WCAG 2.5.3) con el número y el estado como texto oculto:
      // «Misión 1: Bloqueo y etiquetado, 0 de 11 pantallas, bloqueada».
      const prefijo = hub ? tx.tema(i + 1, '') : tx.mision(i + 1, '');
      const estado = x.completa ? `, ${tx.hecha}` : x.abierta ? '' : `, ${tx.bloqueada}`;
      return h('li', {}, h('button', {
        type: 'button', class: `ap-estacion${x.completa ? ' ap-completa' : ''}`, disabled: !x.abierta,
        onclick: () => irA(entradaEstacion(e, pantallas, avance(), modo, vistas), true, true),
      }, h('span', { class: 'ap-estacion-num', 'aria-hidden': 'true' }, x.completa ? '✓' : x.abierta ? String(i + 1) : '🔒'),
      h('span', { class: 'ap-estacion-texto' }, h('b', {}, oculto(prefijo), nombre), oculto(', '), h('small', {}, tx.hechasDe(x.hechas, x.total)), estado ? oculto(estado) : null)));
    }));
    vaciar(escena, h('section', { class: 'ap-mapa', 'aria-labelledby': 'ap-mapa-titulo' }, Object.assign(titulo, { id: 'ap-mapa-titulo' }), lista));
  }

  function verMapa(enfocar: boolean) {
    if (!esMapa) return;
    enMapa = true;
    audio.pause();
    callar();
    barraNarracion.hidden = true;
    refrescar();
    if (enfocar) escena.querySelector<HTMLElement>('.ap-mapa-titulo')?.focus();
  }

  /**
   * HU-1819 · La transición de la pantalla al llegar a ella (fundido, deslizar o zoom), cada vez que se llega. En el editor
   * no corre; «reducir movimiento» la quita con la regla de los estilos.
   */
  function transicionar(el: HTMLElement, p: Pantalla) {
    for (const c of [...el.classList]) if (c.startsWith('ap-trans-')) el.classList.remove(c);
    if (!p.transicion || p.transicion === 'ninguna' || opciones.sinTiempos) return;
    void el.offsetWidth;
    el.classList.add(`ap-trans-${p.transicion}`);
  }

  function irA(destino: number, enfocar: boolean, desdeMapa = false): boolean {
    if (!vivo || (destino === actual && !(enMapa && desdeMapa)) || motivoBloqueo(pantallas, avance(), modo, destino) !== null) {
      if (destino === actual) refrescar();
      return false;
    }
    enMapa = false;
    actual = destino;
    maxima = Math.max(maxima, destino);
    if (saludo?.isConnected) { saludo.remove(); alDejarSaludo(); }
    vistas.add(pantallas[destino]!.pantalla.id);
    const el = pantallaDe(destino);
    ponerPantalla(el);
    transicionar(el, pantallas[destino]!.pantalla);
    cargarNarracion();
    arrancarNarracion();
    empezarReloj();
    refrescar();
    if (enfocar) escena.querySelector<HTMLElement>('.ap-titulo-pantalla')?.focus();
    return true;
  }

  const reiniciar = (inicio = 0) => {
    actual = inicio;
    maxima = inicio;
    vistas.clear();
    resultados.clear();
    dibujadas.clear();
    escuchadas.clear();
    temarioAbierto = false;
    // HU-1103 · Mapa de misiones y Menú de temas empiezan eligiendo estación (en revisión se va directo a la pantalla);
    // la primera pantalla cuenta como vista solo al entrar a ella.
    enMapa = esMapa && !(revision && inicio > 0);
    if (pantallas[inicio]) {
      if (!enMapa) vistas.add(pantallas[inicio].pantalla.id);
      ponerPantalla(pantallaDe(inicio));
    }
    cargarNarracion();
    arrancarNarracion();
    empezarReloj();
    if (enMapa) barraNarracion.hidden = true;
    refrescar();
  };
  const indiceDe = (d: string | number) => (typeof d === 'number' ? d : pantallas.findIndex((x) => x.pantalla.id === d));

  // ---------- Reanudación (HU-1105) ----------
  const mostrarActual = () => {
    enMapa = false;
    if (pantallas[actual]) ponerPantalla(pantallaDe(actual));
    cargarNarracion();
    arrancarNarracion();
    empezarReloj();
    refrescar();
  };
  const restaurar = (r: Reanudacion) => {
    const x = estadoReanudado(pantallas, r);
    actual = x.actual;
    maxima = x.maxima;
    vistas.clear();
    resultados.clear();
    dibujadas.clear();
    escuchadas.clear();
    for (const id of x.vistas) vistas.add(id);
    for (const [id, v] of x.resultados) resultados.set(id, v);
    // Las narraciones de lo ya visto no vuelven a frenar el avance; la de la pantalla actual, sí.
    for (const id of x.vistas) if (id !== pantallas[actual]?.pantalla.id) escuchadas.add(id);
  };
  /** Aviso accesible dentro del Shadow DOM: el resto del curso queda inerte hasta que se elige. */
  const preguntar = () => {
    pendiente = true;
    const fondo = [...raiz.children] as HTMLElement[];
    // `inert` saca el fondo del foco y de los clics; aria-hidden, del árbol de accesibilidad en lectores que no conocen inert.
    for (const el of fondo) { el.inert = true; el.setAttribute('aria-hidden', 'true'); }
    const elegir = (continuar: boolean) => {
      if (!pendiente) return;
      pendiente = false;
      dialogo.remove();
      for (const el of fondo) { el.inert = false; el.removeAttribute('aria-hidden'); }
      opciones.alReanudar?.(continuar);
      if (continuar) mostrarActual();
      else reiniciar(0);
      escena.querySelector<HTMLElement>('.ap-titulo-pantalla')?.focus();
    };
    const continuar = h('button', { type: 'button', class: 'ap-nav ap-primario', onclick: () => elegir(true) }, tx.continuar);
    const empezar = h('button', { type: 'button', class: 'ap-nav', onclick: () => elegir(false) }, tx.empezarDeNuevo);
    const nombre = t(pantallas[actual]?.pantalla.titulo, idioma);
    const dialogo = h('div', {
      class: 'ap-reanudar', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ap-reanudar-titulo', 'aria-describedby': 'ap-reanudar-detalle',
      onkeydown: (ev: Event) => {
        const e = ev as KeyboardEvent;
        if (e.key === 'Escape') { e.preventDefault(); elegir(true); }
        else if (e.key === 'Tab') {
          // El foco no sale del aviso: va y vuelve entre sus dos botones.
          e.preventDefault();
          (sombra.activeElement === continuar ? empezar : continuar).focus();
        }
      },
    }, h('div', { class: 'ap-reanudar-caja' },
      h('h2', { class: 'ap-reanudar-titulo', id: 'ap-reanudar-titulo' }, tx.reanudarPregunta),
      h('p', { id: 'ap-reanudar-detalle' }, tx.pantalla(actual + 1, pantallas.length), nombre ? h('span', { class: 'ap-reanudar-nombre' }, nombre) : null),
      h('div', { class: 'ap-reanudar-botones' }, continuar, empezar)));
    raiz.append(dialogo);
    refrescar();
    continuar.focus();
  };

  // En modo revisión se puede empezar en cualquier pantalla; como participante, desde la primera o donde lo dejó.
  const reanudar = revision ? undefined : opciones.reanudar;
  if (reanudar) {
    restaurar(reanudar);
    if (reanudar.preguntar) preguntar();
    else mostrarActual();
  } else reiniciar(revision && opciones.inicio ? Math.max(0, indiceDe(opciones.inicio)) : 0);

  return {
    ir: (d) => irA(indiceDe(d), false),
    siguiente: () => irA(actual + 1, false),
    anterior: () => irA(actual - 1, false),
    reiniciar: () => reiniciar(0),
    estado,
    irA: (s) => {
      enReproduccion = false;
      audio.pause();
      quieta(Math.max(0, s));
    },
    reproducir,
    pausar: () => {
      enReproduccion = false;
      cancelAnimationFrame(latido);
      audio.pause();
      if (fijo !== null) quieta(fijo);
    },
    verTodo: () => {
      enReproduccion = false;
      cancelAnimationFrame(latido);
      audio.pause();
      fijo = null;
      for (const el of escena.querySelectorAll('.ap-fuera, .ap-espera')) el.classList.remove('ap-fuera', 'ap-espera');
      restablecerDisparadores();
      callar();
      refrescar();
      if (!opciones.sinTiempos) empezarReloj();
    },
    duracion: () => {
      const p = pantallas[actual]?.pantalla;
      return p ? duracionDe(p, idioma) : 0;
    },
    encajar: () => { if (conEscenario) medir(); },
    destruir: () => {
      vivo = false;
      dejarDeEsperar();
      observador?.disconnect();
      vigiaTexto?.disconnect();
      cancelAnimationFrame(latido);
      cancelAnimationFrame(siguiendo);
      callar();
      audio.pause();
      dejarDeParpadear();
      sombra.replaceChildren();
    },
  };
}

// HU-0801 · La preferencia de subtítulos vive en el navegador del participante. Dentro de un LMS el almacenamiento puede
// estar bloqueado: entonces empieza sin subtítulos y no se recuerda.
const CLAVE_SUBTITULOS = 'aptio-subtitulos';
function preferenciaSubtitulos(): boolean {
  try {
    return globalThis.localStorage?.getItem(CLAVE_SUBTITULOS) === '1';
  } catch {
    return false;
  }
}
function recordarSubtitulos(si: boolean) {
  try {
    globalThis.localStorage?.setItem(CLAVE_SUBTITULOS, si ? '1' : '0');
  } catch {
    // Sin almacenamiento, la preferencia dura lo que dure la página.
  }
}

// SUP-469 · El nombre que escribe el participante: solo en su navegador (nunca al LMS ni a suspend_data).
const CLAVE_NOMBRE = 'aptio:nombre';
const MAX_NOMBRE = 40;
/** Donde un texto de la pantalla dice {nombre} va el nombre del participante; sin nombre, la marca se quita con su coma. */
export const TOKEN_NOMBRE = '{nombre}';
export function ponerNombre(texto: string, nombre: string): string {
  return nombre ? texto.replaceAll(TOKEN_NOMBRE, nombre) : texto.replace(/,?[ \t]*\{nombre\}/g, '');
}
function nombreGuardado(clave: string): string {
  try {
    return (globalThis.localStorage?.getItem(clave) ?? '').trim().slice(0, MAX_NOMBRE);
  } catch {
    return '';
  }
}
function recordarNombre(clave: string, nombre: string): void {
  try {
    globalThis.localStorage?.setItem(clave, nombre);
  } catch {
    // Sin almacenamiento (modo privado, file://): el nombre vale solo en esta visita.
  }
}
