// HU-1816 · Video narrado del curso (ADR-023, SUP-385). Lo que no necesita navegador ni ffmpeg: el plan del video (las
// pantallas en el orden del curso, con su duración y su narración), los subtítulos de todo el video en un solo WebVTT,
// la página que el worker abre para grabar cada pantalla y los argumentos de ffmpeg. No llama a ninguna IA: reutiliza la
// voz, los subtítulos y los tiempos que ya tiene el curso. HU-1828 · Cada pantalla se graba cuadro a cuadro con el
// reproductor en marcha (gestos, entradas, resaltes y boca), con un reloj falso que avanza un cuadro a la vez.
import { aplanar, duracionDe, leerVtt, type CursoReproductor, type Idioma } from '@aptio/player';

/** Cómo sale el video: 16:9 en 1920 × 1080 a 25 cuadros por segundo. */
export const VIDEO = { ancho: 1920, alto: 1080, fps: 25, fundidoS: 0.3, audioHz: 44100 } as const;
/** Calidad JPEG de cada cuadro grabado (se vuelve a codificar en H.264). */
export const CALIDAD_CUADRO = 90;
/** El tamaño de la ventana donde se dibuja cada pantalla; cada cuadro se escala al tamaño del video. */
export const VENTANA_CAPTURA = { ancho: 1280, alto: 720 } as const;
/** Bits por segundo con que se estima el peso del video (H.264 más AAC de 128 kbps); queda por encima del real. */
export const TASA_ESTIMADA_BPS = 1_000_000;
export const MIME_VIDEO = 'video/mp4';
/** Idioma de los subtítulos en el MP4 (ISO 639-2). */
export const IDIOMA_PISTA: Record<Idioma, string> = { es: 'spa', en: 'eng' };

export interface SegmentoVideo {
  pantallaId: string;
  /** Número de la pantalla en el curso, desde 1. */
  numero: number;
  titulo: string;
  /** Lo que dura en el video, redondeado a cuadros completos. */
  duracionS: number;
  /** Segundo del video en que empieza. */
  inicioS: number;
  /** Ruta del audio de la narración dentro del contenido del paquete; null si la pantalla no tiene voz. */
  audio: string | null;
  /** HU-2011 · Lo que dura la voz de la pantalla (sin la pausa que la sigue); solo si tiene audio. La música baja mientras tanto. */
  vozS?: number;
  /** Con «ninguna» la pantalla entra y sale sin fundido. */
  fundido: boolean;
  /** HU-1901 · Video corto: una tarjeta con texto y los colores del kit en lugar de una pantalla (el gancho, el cierre o el llamado a la acción). */
  tarjeta?: { tipo: 'gancho' | 'cierre' | 'llamado'; texto: string; pie: string };
  /**
   * ADR-027 (fase 4, entrega 3) · Video corto: la escena que se ve en lugar de la pantalla del curso. `clip`: el clip
   * hablado del personaje del cliente, a pantalla completa (lo pone ffmpeg; la página solo dibuja el rótulo y los
   * subtítulos encima); `ilustracion`: la ilustración de la pantalla en grande con un acercamiento lento.
   */
  escena?: { tipo: 'clip' | 'ilustracion'; ruta: string; croma?: string };
  /** HU-1901 · Video corto: el texto corto sobre la pantalla. */
  rotulo?: string | null;
  /** HU-1901 · Video corto: los subtítulos de la pantalla, dibujados en el video (segundos desde que empieza). */
  frases?: FraseVideo[];
}

/** HU-1901 · Una frase de los subtítulos dibujada en el video. */
export interface FraseVideo { desdeS: number; hastaS: number; texto: string }

export interface PlanVideo {
  segmentos: SegmentoVideo[];
  duracionS: number;
  /** WebVTT de todo el video: las frases de cada pantalla corridas a su segundo de inicio. */
  subtitulos: string;
  /** Lo que se ve distinto en el video que en el paquete; no impide armarlo. */
  advertencias: string[];
}

/** Lo que el plan lee de `datos.js` (los mismos datos del paquete HTML). */
export interface DatosVideo {
  curso: CursoReproductor;
  idioma: Idioma;
  rutas: Record<string, string>;
  subtitulos: Record<string, string>;
}

const textoDe = (t: Partial<Record<string, string>> | undefined, idioma: string): string => t?.[idioma] ?? Object.values(t ?? {}).find(Boolean) ?? '';

/** Segundos a cuadros completos: así el plan, los subtítulos y los tramos de ffmpeg miden lo mismo. */
export const aCuadros = (s: number, fps: number = VIDEO.fps): number => Math.max(1, Math.round(s * fps)) / fps;

/** HU-2011 · `vozS` del segmento: lo que dura la narración, si la pantalla tiene su audio. */
export const vozDe = (ruta: string | null, duracionMs: number | undefined): { vozS?: number } => (ruta && duracionMs && duracionMs > 0 ? { vozS: duracionMs / 1000 } : {});

const ES_ACTIVIDAD = new Set(['interaccion', 'video']);

/** HU-1816 · El plan del video: una pantalla tras otra, cada una lo que dura su voz (+1 s) o 3 s sin voz (RN-06-7). */
export function planVideo(datos: DatosVideo): PlanVideo {
  const { curso, idioma } = datos;
  const segmentos: SegmentoVideo[] = [];
  const cues: string[] = [];
  const advertencias: string[] = [];
  const sinVoz: number[] = [];
  const quietas: number[] = [];
  const sinAudio: number[] = [];
  let inicioS = 0;
  for (const { pantalla: p, indice } of aplanar(curso)) {
    const numero = indice + 1;
    const voz = p.narracion?.porIdioma?.[idioma];
    const duracionS = aCuadros(duracionDe(p, idioma));
    const ruta = voz?.recursoAudioId ? datos.rutas[voz.recursoAudioId] ?? null : null;
    if (!voz?.recursoAudioId) sinVoz.push(numero);
    else if (!ruta) sinAudio.push(numero);
    if (p.bloques.some((b) => ES_ACTIVIDAD.has(b.tipo))) quietas.push(numero);
    const vtt = voz?.subtitulosId ? datos.subtitulos[voz.subtitulosId] : undefined;
    for (const c of vtt ? leerVtt(vtt) : []) {
      const desde = inicioS + c.inicioMs / 1000;
      const hasta = Math.min(inicioS + c.finMs / 1000, inicioS + duracionS);
      if (hasta > desde) cues.push(`${tiempoVtt(desde)} --> ${tiempoVtt(hasta)}\n${escaparVtt(c.texto)}`);
    }
    segmentos.push({ pantallaId: p.id, numero, titulo: textoDe(p.titulo, idioma) || p.id, duracionS, inicioS, audio: ruta, ...vozDe(ruta, voz?.duracionMs), fundido: p.transicion !== 'ninguna' });
    inicioS = Math.round((inicioS + duracionS) * 1000) / 1000;
  }
  const lista = (n: number[]) => n.join(', ');
  if (sinVoz.length) advertencias.push(`${sinVoz.length === 1 ? 'La pantalla' : 'Las pantallas'} ${lista(sinVoz)} no ${sinVoz.length === 1 ? 'tiene' : 'tienen'} narración en este idioma: en el video ${sinVoz.length === 1 ? 'queda' : 'quedan'} en silencio.`);
  if (sinAudio.length) advertencias.push(`Falta el audio de la narración de ${sinAudio.length === 1 ? 'la pantalla' : 'las pantallas'} ${lista(sinAudio)}: en el video ${sinAudio.length === 1 ? 'queda' : 'quedan'} en silencio.`);
  if (quietas.length) advertencias.push(`${quietas.length === 1 ? 'La pantalla' : 'Las pantallas'} ${lista(quietas)} ${quietas.length === 1 ? 'tiene' : 'tienen'} una actividad o un video: en el video se ${quietas.length === 1 ? 've' : 'ven'} quieta${quietas.length === 1 ? '' : 's'}, sin responder.`);
  return { segmentos, duracionS: inicioS, subtitulos: `WEBVTT\n\n${cues.join('\n\n')}${cues.length ? '\n' : ''}`, advertencias };
}

/** HU-1816 · Cuánto duraría y pesaría el video del curso, para la verificación antes de exportar. */
export function estimarVideo(curso: CursoReproductor, idioma: Idioma): { duracionS: number; bytes: number; pantallas: number } {
  const pantallas = aplanar(curso);
  const duracionS = pantallas.reduce((s, { pantalla }) => s + aCuadros(duracionDe(pantalla, idioma)), 0);
  return { duracionS: Math.round(duracionS * 100) / 100, bytes: Math.round((duracionS * TASA_ESTIMADA_BPS) / 8), pantallas: pantallas.length };
}

/** 75.5 → «00:01:15.500». */
export function tiempoVtt(s: number): string {
  const ms = Math.round(s * 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3_600_000))}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
}

const escaparVtt = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/-->/g, '--&gt;');

/** HU-1828 · La carpeta con los cuadros grabados de cada pantalla y el patrón de sus archivos (para ffmpeg). */
export const cuadrosDe = (s: Pick<SegmentoVideo, 'numero'>) => `cuadros-${String(s.numero).padStart(3, '0')}`;
export const PATRON_CUADRO = 'c-%05d.jpg';
export const cuadroDe = (n: number) => `c-${String(n).padStart(5, '0')}.jpg`;
/** ADR-027 (fase 4, entrega 3) · Sobre un clip, los cuadros son PNG transparentes (solo el rótulo y los subtítulos). */
export const PATRON_CAPA = 'c-%05d.png';
export const capaDe = (n: number) => `c-${String(n).padStart(5, '0')}.png`;
/** Cuántos cuadros tiene una pantalla en el video. */
export const cuadrosEn = (duracionS: number, fps: number = VIDEO.fps) => Math.max(1, Math.round(duracionS * fps));
export const tramoDe = (s: Pick<SegmentoVideo, 'numero'>) => `tramo-${String(s.numero).padStart(3, '0')}.mp4`;

/**
 * La página que abre el navegador del worker junto a los archivos del paquete HTML. `window.preparar(id)` dibuja esa
 * pantalla (sin botones ni marco) y espera fuentes e imágenes; `window.empezar()` corre la pantalla desde el segundo 0;
 * `window.sincronizar()` deja cada animación en el instante del reloj falso y dice si algo cambió desde el cuadro anterior.
 */
export function paginaCaptura(idioma: Idioma, hojaFuentes: string | null = null): string {
  return `<!doctype html>
<html lang="${idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Captura</title>
${hojaFuentes ? `<link rel="stylesheet" href="${hojaFuentes}">\n` : ''}<style>html,body{margin:0;padding:0;overflow:hidden;background:#fff}#curso{width:100vw;height:100vh;overflow:hidden}
#tarjeta,#rotulo,#frase{position:fixed;box-sizing:border-box;display:none;font-family:var(--cap-titulos);z-index:10}
#tarjeta{inset:0;align-items:center;justify-content:center;flex-direction:column;gap:4vmin;padding:9vmin;background:var(--cap-primario);color:var(--cap-blanco);text-align:center}
#tarjeta.ver{display:flex}
#tarjeta p{margin:0;font-weight:800;line-height:1.15;font-size:8.5vmin;max-width:24ch;animation:cap-entra .6s ease-out both}
#tarjeta small{font-size:3.6vmin;font-family:var(--cap-textos);opacity:.85;animation:cap-entra .6s .25s ease-out both}
#tarjeta::before{content:'';width:14vmin;height:1.6vmin;border-radius:1vmin;background:var(--cap-acento);animation:cap-entra .6s ease-out both}
#rotulo{top:max(32px,2.4vh);left:36px;max-width:calc(100% - 72px);padding:14px 26px;border-radius:16px;background:var(--cap-acento);color:var(--cap-texto);font-weight:800;font-size:40px;line-height:1.15;text-wrap:balance;animation:cap-entra .5s .2s ease-out both}
#frase{left:var(--frase-izq,36px);right:var(--frase-der,36px);bottom:0;height:var(--frase-alto,150px);display:none;align-items:center;justify-content:center;font-family:var(--cap-textos);font-weight:700;font-size:var(--frase-letra,34px);line-height:1.3;text-align:center;color:#fff}
#frase span{padding:14px 24px;border-radius:18px;background:rgba(12,20,34,.86);text-wrap:balance}
#rotulo.ver{display:block}#frase.ver{display:flex}
#escena{position:fixed;inset:0;display:none;overflow:hidden;background:var(--cap-primario);z-index:5}
#escena.ver{display:block}
#escena img{display:block;width:100%;height:100%;object-fit:cover;transform-origin:50% 40%;animation:cap-acerca 6s linear both}
html.transparente,html.transparente body{background:transparent}
html.transparente #curso{visibility:hidden}
@keyframes cap-acerca{from{transform:scale(1)}to{transform:scale(1.12)}}
@keyframes cap-entra{from{opacity:0;transform:translateY(3vmin)}to{opacity:1;transform:none}}
</style>
</head>
<body>
<div id="curso"></div>
<div id="escena" aria-hidden="true"></div>
<div id="tarjeta" aria-hidden="true"><p></p><small></small></div>
<div id="rotulo" aria-hidden="true"></div>
<div id="frase" aria-hidden="true"></div>
<script src="aptio-reproductor.js"></script>
<script src="datos.js"></script>
<script src="captura.js"></script>
</body>
</html>
`;
}

/**
 * El guion de la página de captura (texto fijo: nunca lleva contenido del curso). HU-1828: el worker instala un reloj
 * falso (performance.now, requestAnimationFrame y temporizadores) y lo avanza un cuadro a la vez. Las animaciones Web y
 * CSS no siguen ese reloj: `sincronizar` las pausa y las pone en su instante. Sin audio en la página (la voz la pone
 * ffmpeg), el reproductor mueve la boca, los gestos y las entradas con ese mismo reloj, así que todo queda en su segundo.
 */
export const CAPTURA_JS = `(function () {
  var datos = window.APTIO_DATOS;
  var curso = Object.assign({}, datos.curso, { navegacion: Object.assign({}, datos.curso.navegacion, { patron: 'clasico' }) });
  var contenedor = document.getElementById('curso');
  var actual = null;
  var inicios = new Map();
  var cambio = true;
  var observador = new MutationObserver(function () { cambio = true; });
  var AUDIO = /\\.(mp3|wav|ogg|m4a|aac|opus)$/i;
  // HU-1901 · Las capas del video corto (tarjeta, rótulo y subtítulos dibujados) con los colores y letras del kit.
  var tarjeta = document.getElementById('tarjeta');
  var rotulo = document.getElementById('rotulo');
  var frase = document.getElementById('frase');
  // ADR-027 (fase 4, entrega 3) · La escena en lugar de la pantalla: la ilustración en grande o, con el clip, nada (la
  // página queda transparente y ffmpeg pone el clip debajo).
  var escena = document.getElementById('escena');
  function sinEscena() {
    escena.textContent = '';
    escena.classList.remove('ver');
    document.documentElement.classList.remove('transparente');
  }
  var frases = [];
  // SUP-486 · El cuadro del video corto: lo que ocupan abajo el narrador y los subtítulos, y su letra (en px de la ventana);
  // el tercero es la franja de abajo cuando no hay narrador.
  var ABAJO = { '16:9': [150, 34, 150], '1:1': [280, 36, 180], '9:16': [370, 36, 240] };
  var formato = 'completo';
  var t0 = 0;
  var paleta = (datos.kit && datos.kit.paleta) || {};
  var letras = (datos.kit && datos.kit.tipografias) || {};
  var raiz = document.documentElement.style;
  raiz.setProperty('--cap-primario', paleta.primario || '#1f3a5f');
  raiz.setProperty('--cap-acento', paleta.acento || '#f2b134');
  raiz.setProperty('--cap-blanco', paleta.blanco || '#ffffff');
  raiz.setProperty('--cap-texto', paleta.texto || '#1a1a1a');
  raiz.setProperty('--cap-titulos', (letras.titulos ? '"' + letras.titulos + '", ' : '') + 'system-ui, sans-serif');
  raiz.setProperty('--cap-textos', (letras.textos ? '"' + letras.textos + '", ' : '') + 'system-ui, sans-serif');
  function capas(t, r, f) {
    tarjeta.classList.toggle('ver', Boolean(t));
    rotulo.textContent = r || '';
    rotulo.classList.toggle('ver', Boolean(r));
    frases = f || [];
    frase.textContent = '';
    frase.classList.remove('ver');
  }
  window.tarjeta = function (texto, pie) {
    sinEscena();
    if (actual) { actual.destruir(); actual = null; }
    observador.disconnect();
    inicios = new Map();
    tarjeta.querySelector('p').textContent = texto;
    tarjeta.querySelector('small').textContent = pie || '';
    capas(true, null, null);
    // Las animaciones de entrada vuelven a empezar.
    tarjeta.style.display = 'none'; void tarjeta.offsetWidth; tarjeta.style.display = '';
    return Promise.resolve(document.fonts ? document.fonts.ready : null).then(function () { return 'tarjeta'; });
  };
  // SUP-486 · El contenido empieza debajo del rótulo (mida una línea o dos) y los subtítulos van al lado del narrador.
  function acomodar() {
    var medida = ABAJO[formato] || ABAJO[innerWidth > innerHeight ? '16:9' : innerWidth === innerHeight ? '1:1' : '9:16'];
    raiz.setProperty('--frase-letra', medida[1] + 'px');
    raiz.setProperty('--frase-izq', '36px');
    raiz.setProperty('--frase-der', '36px');
    contenedor.style.setProperty('--ap-cuadro-arriba', (rotulo.classList.contains('ver') ? rotulo.offsetTop + rotulo.offsetHeight + 20 : 36) + 'px');
    var sombra = contenedor.shadowRoot;
    var narrador = actual && sombra && sombra.querySelector('.ap-escenario-personaje');
    var abajo = medida[narrador ? 0 : 2] + 'px';
    raiz.setProperty('--frase-alto', abajo);
    contenedor.style.setProperty('--ap-cuadro-abajo', abajo);
    if (!actual) return;
    actual.encajar();
    if (!narrador || sombra.querySelector('.ap-cuadro-fijo')) return;
    var caja = narrador.getBoundingClientRect();
    if (caja.left + caja.width / 2 < innerWidth / 2) raiz.setProperty('--frase-izq', Math.round(caja.right + 20) + 'px');
    else raiz.setProperty('--frase-der', Math.round(innerWidth - caja.left + 20) + 'px');
  }
  window.rotular = function (texto, lista) {
    capas(false, texto, lista);
    rotulo.style.display = 'none'; void rotulo.offsetWidth; rotulo.style.display = '';
    acomodar();
  };
  function esperarImagenes(raiz) {
    var imgs = Array.prototype.slice.call(raiz.querySelectorAll('img'));
    return Promise.all(imgs.map(function (img) {
      if (img.complete) return null;
      return new Promise(function (listo) { img.addEventListener('load', listo, { once: true }); img.addEventListener('error', listo, { once: true }); });
    }));
  }
  function animaciones() {
    var sombra = contenedor.shadowRoot;
    return document.getAnimations().concat(sombra && sombra.getAnimations ? sombra.getAnimations() : []);
  }
  window.escena = function (tipo, ruta, duracionS) {
    sinEscena();
    if (actual) { actual.destruir(); actual = null; }
    observador.disconnect();
    inicios = new Map();
    capas(false, null, null);
    if (tipo === 'clip') {
      document.documentElement.classList.add('transparente');
      return Promise.resolve(tipo);
    }
    var img = document.createElement('img');
    img.alt = '';
    img.style.animationDuration = Math.max(1, Number(duracionS) || 6) + 's';
    escena.append(img);
    escena.classList.add('ver');
    var cargada = new Promise(function (listo) { img.addEventListener('load', listo, { once: true }); img.addEventListener('error', listo, { once: true }); });
    img.src = ruta;
    return cargada.then(function () { return document.fonts ? document.fonts.ready : null; }).then(function () { return tipo; });
  };
  window.preparar = function (id, cuadro) {
    formato = ABAJO[cuadro] ? cuadro : 'completo';
    sinEscena();
    capas(false, null, null);
    if (actual) actual.destruir();
    observador.disconnect();
    inicios = new Map();
    actual = window.AptioReproductor.montar(contenedor, curso, {
      idioma: datos.idioma, kit: datos.kit || {}, revision: true, marco: false, cuadro: formato, inicio: id, sinAcciones: true, sinTiempos: true,
      urlRecurso: function (r) { var ruta = datos.rutas[r]; return ruta && AUDIO.test(ruta) ? undefined : ruta; },
      cargarSvg: function (r) { return Promise.resolve(datos.svgs[r]); },
      cargarSubtitulos: function (r) { return Promise.resolve(datos.subtitulos[r]); }
    });
    var sombra = contenedor.shadowRoot;
    if (sombra && !sombra.querySelector('style[data-captura]')) {
      var estilo = document.createElement('style');
      estilo.setAttribute('data-captura', '');
      estilo.textContent = '.ap-id{display:none!important}';
      sombra.append(estilo);
    }
    return Promise.resolve()
      .then(function () { return document.fonts ? document.fonts.ready : null; })
      .then(function () { return esperarImagenes(sombra || contenedor); })
      .then(function () { return actual.estado().pantallaId; });
  };
  window.empezar = function () {
    t0 = performance.now();
    if (!actual) { cambio = true; return; }
    actual.reproducir(0);
    var sombra = contenedor.shadowRoot;
    if (sombra) observador.observe(sombra, { subtree: true, childList: true, attributes: true, characterData: true });
    cambio = true;
  };
  window.sincronizar = function () {
    var ahora = performance.now();
    var activas = false;
    animaciones().forEach(function (a) {
      if (!inicios.has(a)) { inicios.set(a, ahora); a.pause(); }
      a.currentTime = ahora - inicios.get(a);
      var fin = a.effect && a.effect.getComputedTiming().endTime;
      if (!(Number(fin) <= a.currentTime)) activas = true;
    });
    observador.takeRecords();
    if (frases.length) {
      var s = (ahora - t0) / 1000;
      var texto = '';
      for (var i = 0; i < frases.length; i++) if (s >= frases[i].desdeS && s < frases[i].hastaS) { texto = frases[i].texto; break; }
      if (frase.textContent !== texto) { frase.textContent = ''; var linea = document.createElement('span'); linea.textContent = texto; frase.append(linea); frase.classList.toggle('ver', Boolean(texto)); cambio = true; }
    }
    var hubo = cambio || activas;
    cambio = false;
    return hubo;
  };
})();
`;

const n = (x: number) => String(Math.round(x * 1000) / 1000);

/**
 * ffmpeg de un tramo (HU-1828): los cuadros grabados de la pantalla (`carpeta/c-00000.jpg`…) al tamaño del video, la
 * narración (o silencio) completada hasta la duración, y fundido de entrada y salida. Todos los tramos salen con el mismo
 * códec, tamaño, cuadros y audio, para unirlos sin volver a codificar.
 */
export function argsTramo(s: Pick<SegmentoVideo, 'duracionS' | 'audio' | 'fundido'>, cuadros: string, audio: string | null, salida: string, video: { ancho: number; alto: number; fps: number } = VIDEO): string[] {
  const { ancho, alto, fps } = video;
  const total = cuadrosEn(s.duracionS, fps);
  const fundido = s.fundido ? Math.min(VIDEO.fundidoS, s.duracionS / 4) : 0;
  const filtrosVideo = [
    `scale=${ancho}:${alto}:flags=lanczos`,
    ...(fundido ? [`fade=t=in:st=0:d=${n(fundido)}`, `fade=t=out:st=${n(s.duracionS - fundido)}:d=${n(fundido)}`] : []),
    'format=yuv420p',
  ].join(',');
  const filtrosAudio = [
    `aresample=${VIDEO.audioHz}`, 'aformat=channel_layouts=stereo', 'apad', `atrim=0:${n(s.duracionS)}`,
    ...(fundido ? [`afade=t=in:st=0:d=${n(fundido)}`, `afade=t=out:st=${n(s.duracionS - fundido)}:d=${n(fundido)}`] : []),
  ].join(',');
  return [
    '-y', '-v', 'error',
    '-framerate', String(fps), '-start_number', '0', '-i', `${cuadros}/${PATRON_CUADRO}`,
    ...(audio ? ['-i', audio] : ['-f', 'lavfi', '-t', n(s.duracionS), '-i', `anullsrc=r=${VIDEO.audioHz}:cl=stereo`]),
    '-filter_complex', `[0:v]${filtrosVideo}[v];[1:a]${filtrosAudio}[a]`,
    '-map', '[v]', '-map', '[a]',
    '-frames:v', String(total),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-r', String(fps), '-g', String(fps * 2),
    '-c:a', 'aac', '-b:a', '128k', '-ar', String(VIDEO.audioHz), '-ac', '2',
    '-t', n(s.duracionS),
    salida,
  ];
}

/**
 * ADR-027 (fase 4, entrega 3) · ffmpeg de un tramo con el clip del personaje: el clip a pantalla completa (recortado
 * para llenar el formato y con su último cuadro quieto si dura menos), encima los cuadros transparentes con el rótulo y
 * los subtítulos, y la voz de la pantalla (la misma que dice el clip). El sonido del clip no se usa.
 */
export function argsTramoClip(
  s: Pick<SegmentoVideo, 'duracionS' | 'fundido'>, capas: string, clip: string, audio: string | null, salida: string, video: { ancho: number; alto: number; fps: number } = VIDEO,
  recorte: { croma: string; fondo: string } | null = null,
): string[] {
  const { ancho, alto, fps } = video;
  // ADR-031 · El clip «solo el personaje» viene sobre verde: se quita el verde y el personaje se para abajo, al centro,
  // sobre el color principal del kit (85 % del alto), en lugar de llenar el cuadro con su fondo.
  const altoPersonaje = Math.round((alto * 0.85) / 2) * 2;
  const base = recorte
    ? `color=c=${recorte.fondo.replace('#', '0x')}:s=${ancho}x${alto}:r=${fps}:d=${n(s.duracionS)}[fondo];[0:v]chromakey=${recorte.croma.replace('#', '0x')}:0.12:0.06,despill=type=green,scale=-2:${altoPersonaje}:flags=lanczos,setsar=1,fps=${fps},tpad=stop_mode=clone:stop_duration=${n(s.duracionS)}[personaje];[fondo][personaje]overlay=(W-w)/2:H-h:shortest=1[base]`
    : `[0:v]scale=${ancho}:${alto}:force_original_aspect_ratio=increase,crop=${ancho}:${alto},setsar=1,fps=${fps},tpad=stop_mode=clone:stop_duration=${n(s.duracionS)}[base]`;
  const total = cuadrosEn(s.duracionS, fps);
  const fundido = s.fundido ? Math.min(VIDEO.fundidoS, s.duracionS / 4) : 0;
  const fundidos = fundido ? `,fade=t=in:st=0:d=${n(fundido)},fade=t=out:st=${n(s.duracionS - fundido)}:d=${n(fundido)}` : '';
  const filtrosAudio = [
    `aresample=${VIDEO.audioHz}`, 'aformat=channel_layouts=stereo', 'apad', `atrim=0:${n(s.duracionS)}`,
    ...(fundido ? [`afade=t=in:st=0:d=${n(fundido)}`, `afade=t=out:st=${n(s.duracionS - fundido)}:d=${n(fundido)}`] : []),
  ].join(',');
  return [
    '-y', '-v', 'error',
    '-i', clip,
    '-framerate', String(fps), '-start_number', '0', '-i', `${capas}/${PATRON_CAPA}`,
    ...(audio ? ['-i', audio] : ['-f', 'lavfi', '-t', n(s.duracionS), '-i', `anullsrc=r=${VIDEO.audioHz}:cl=stereo`]),
    '-filter_complex', [
      base,
      `[1:v]scale=${ancho}:${alto}:flags=lanczos,format=rgba[capa]`,
      `[base][capa]overlay=0:0${fundidos},format=yuv420p[v]`,
      `[2:a]${filtrosAudio}[a]`,
    ].join(';'),
    '-map', '[v]', '-map', '[a]',
    '-frames:v', String(total),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-r', String(fps), '-g', String(fps * 2),
    '-c:a', 'aac', '-b:a', '128k', '-ar', String(VIDEO.audioHz), '-ac', '2',
    '-t', n(s.duracionS),
    salida,
  ];
}

/** La lista del demuxer concat de ffmpeg (rutas relativas a la carpeta de trabajo). */
export const listaConcat = (segmentos: Pick<SegmentoVideo, 'numero'>[]) => segmentos.map((s) => `file '${tramoDe(s)}'`).join('\n') + '\n';

/** ffmpeg que une los tramos sin volver a codificar y agrega los subtítulos como pista seleccionable (mov_text). */
export function argsUnir(lista: string, subtitulos: string | null, salida: string, idioma: Idioma, titulo: string): string[] {
  return [
    '-y', '-v', 'error',
    '-f', 'concat', '-safe', '0', '-i', lista,
    ...(subtitulos ? ['-i', subtitulos] : []),
    '-map', '0:v', '-map', '0:a', ...(subtitulos ? ['-map', '1:0'] : []),
    '-c:v', 'copy', '-c:a', 'copy', ...(subtitulos ? ['-c:s', 'mov_text', `-metadata:s:s:0`, `language=${IDIOMA_PISTA[idioma]}`] : []),
    '-metadata', `title=${titulo}`, '-metadata:s:a:0', `language=${IDIOMA_PISTA[idioma]}`,
    '-movflags', '+faststart',
    salida,
  ];
}
