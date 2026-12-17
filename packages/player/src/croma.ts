// ADR-031 · El clip del personaje del cliente «solo el personaje»: Kling lo anima sobre verde liso y el reproductor
// quita el verde en el navegador, para que el personaje quede parado en la escena como el narrador. El video sigue
// sonando y llevando el avance (está en la página, transparente); lo que se ve es un lienzo con el personaje recortado.
// Con WebGL el recorte va en la tarjeta de video; sin WebGL, con el lienzo 2D. Si el navegador no deja leer los
// cuadros (otro origen sin CORS), se ve el video tal cual: con su fondo, pero nunca vacío.
import { h } from './dom.ts';

/** Color en 0–1. */
export interface Rgb { r: number; g: number; b: number }

/** Bajo `desde`, el píxel es fondo (transparente); sobre `hasta`, es personaje; en medio, el borde suave. */
export const UMBRAL_CROMA = { desde: 0.11, hasta: 0.2 } as const;

/** `#00b140` → { r, g, b } en 0–1. */
export function rgbDeHex(hex: string): Rgb {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

/** Croma (Cb, Cr) de un color: la distancia en este plano no depende del brillo, así una sombra suave del verde sigue siendo verde. */
export const croma = (c: Rgb): [number, number] => [-0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b, 0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b];

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** La opacidad (0–1) de un píxel según su distancia al color de la clave. */
export function alfaCroma(c: Rgb, clave: Rgb): number {
  const [cb, cr] = croma(c);
  const [kb, kr] = croma(clave);
  return suave(UMBRAL_CROMA.desde, UMBRAL_CROMA.hasta, Math.hypot(cb - kb, cr - kr));
}

/**
 * Quita el verde de los píxeles RGBA (lienzo 2D, sin premultiplicar), en el sitio. Cerca del fondo además baja el verde
 * que rebota en el borde del personaje (no más que el mayor entre rojo y azul).
 */
export function quitarCroma(datos: Uint8ClampedArray, clave: Rgb): void {
  const [kb, kr] = croma(clave);
  for (let i = 0; i < datos.length; i += 4) {
    const r = datos[i]! / 255;
    const g = datos[i + 1]! / 255;
    const b = datos[i + 2]! / 255;
    const d = Math.hypot(-0.168736 * r - 0.331264 * g + 0.5 * b - kb, 0.5 * r - 0.418688 * g - 0.081312 * b - kr);
    const a = suave(UMBRAL_CROMA.desde, UMBRAL_CROMA.hasta, d);
    const tope = Math.max(r, b);
    const derrame = suave(UMBRAL_CROMA.hasta, UMBRAL_CROMA.hasta + 0.15, d);
    datos[i + 1] = Math.round((g > tope ? tope + (g - tope) * derrame : g) * 255);
    datos[i + 3] = Math.round(a * (datos[i + 3]! / 255) * 255);
  }
}

const VERTICES = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)/2.,(1.-p.y)/2.);gl_Position=vec4(p,0.,1.);}';
const FRAGMENTOS = `precision mediump float;uniform sampler2D t;uniform vec2 k;uniform vec2 u;varying vec2 uv;
void main(){vec4 c=texture2D(t,uv);vec2 q=vec2(-.168736*c.r-.331264*c.g+.5*c.b,.5*c.r-.418688*c.g-.081312*c.b);float d=distance(q,k);
float a=smoothstep(u.x,u.y,d);float m=max(c.r,c.b);float g=c.g>m?m+(c.g-m)*smoothstep(u.y,u.y+.15,d):c.g;gl_FragColor=vec4(c.r*a,g*a,c.b*a,a);}`;

type Fuente = HTMLVideoElement | HTMLImageElement;
type Dibujar = (fuente: Fuente, ancho: number, alto: number) => void;

/** El recorte con WebGL; null si el navegador no lo tiene. */
function recorteGl(lienzo: HTMLCanvasElement, clave: Rgb): Dibujar | null {
  const gl = lienzo.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const sombreador = (tipo: number, codigo: string) => {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, codigo);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERTICES));
  gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAGMENTOS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, n, v);
  const [kb, kr] = croma(clave);
  gl.uniform2f(gl.getUniformLocation(prog, 'k'), kb, kr);
  gl.uniform2f(gl.getUniformLocation(prog, 'u'), UMBRAL_CROMA.desde, UMBRAL_CROMA.hasta);
  return (fuente, ancho, alto) => {
    if (lienzo.width !== ancho || lienzo.height !== alto) { lienzo.width = ancho; lienzo.height = alto; }
    gl.viewport(0, 0, ancho, alto);
    // Lanza SecurityError si el cuadro es de otro origen sin CORS: quien llama vuelve al video tal cual.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** El recorte con el lienzo 2D (más lento, pero en cualquier navegador). */
function recorte2d(lienzo: HTMLCanvasElement, clave: Rgb): Dibujar | null {
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  return (fuente, ancho, alto) => {
    if (lienzo.width !== ancho || lienzo.height !== alto) { lienzo.width = ancho; lienzo.height = alto; }
    ctx.drawImage(fuente, 0, 0, ancho, alto);
    const cuadro = ctx.getImageData(0, 0, ancho, alto);
    quitarCroma(cuadro.data, clave);
    ctx.putImageData(cuadro, 0, 0);
  };
}

export interface TextosCroma { escuchar: string; pausar: string }

/**
 * Envuelve la figura del clip (la del bloque de video) como presentador recortado: el video queda transparente debajo,
 * encima el lienzo con el personaje sin fondo, un botón para escucharlo o pausarlo y los subtítulos del clip.
 */
export function presentadorCroma(figura: HTMLElement, colorClave: string, tx: TextosCroma): HTMLElement {
  const video = figura.querySelector('video');
  const envoltura = h('div', { class: 'ap-personaje ap-personaje-clip', 'data-croma': colorClave });
  envoltura.append(figura);
  if (!video) return envoltura;
  const clave = rgbDeHex(colorClave);
  const lienzo = h('canvas', { class: 'ap-croma-lienzo', 'aria-hidden': 'true' });
  const leyenda = h('p', { class: 'ap-clip-subtitulos', 'aria-hidden': 'true' });
  const boton = h('button', { type: 'button', class: 'ap-clip-control', 'aria-pressed': 'false', 'aria-label': tx.escuchar, title: tx.escuchar }, h('span', { 'aria-hidden': 'true' }, '▶'));
  video.controls = false;
  video.crossOrigin = 'anonymous';
  envoltura.classList.add('ap-croma-activo');
  envoltura.append(lienzo, leyenda, boton);

  let dibujar: Dibujar | null = null;
  let roto = false;
  /** Sin poder recortar: el video se ve tal cual, con sus controles. */
  const rendirse = () => {
    roto = true;
    envoltura.classList.remove('ap-croma-activo');
    video.controls = true;
  };
  const pintar = (fuente: Fuente) => {
    if (roto) return;
    const ancho = fuente instanceof HTMLVideoElement ? fuente.videoWidth : fuente.naturalWidth;
    const alto = fuente instanceof HTMLVideoElement ? fuente.videoHeight : fuente.naturalHeight;
    if (!ancho || !alto) return;
    try {
      dibujar ??= recorteGl(lienzo, clave) ?? recorte2d(lienzo, clave);
      if (!dibujar) return rendirse();
      dibujar(fuente, ancho, alto);
      envoltura.dataset.recortado = '';
    } catch {
      rendirse();
    }
  };

  // El póster primero (recortado), hasta que el video tenga su primer cuadro.
  const urlPoster = video.getAttribute('poster');
  if (urlPoster) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { if (video.readyState < 2 || video.currentTime === 0) pintar(img); };
    img.src = urlPoster;
  }
  const cuadro = () => pintar(video);
  const rvfc = (video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback?.bind(video);
  const latir = () => {
    if (video.paused || video.ended || roto) return;
    cuadro();
    if (rvfc) rvfc(latir);
    else requestAnimationFrame(latir);
  };
  video.addEventListener('loadeddata', () => { if (video.currentTime > 0) cuadro(); });
  video.addEventListener('seeked', cuadro);
  video.addEventListener('play', () => {
    boton.setAttribute('aria-pressed', 'true');
    boton.setAttribute('aria-label', tx.pausar);
    boton.title = tx.pausar;
    boton.firstElementChild!.textContent = '❚❚';
    latir();
  });
  const enPausa = () => {
    boton.setAttribute('aria-pressed', 'false');
    boton.setAttribute('aria-label', tx.escuchar);
    boton.title = tx.escuchar;
    boton.firstElementChild!.textContent = '▶';
  };
  video.addEventListener('pause', enPausa);
  video.addEventListener('ended', enPausa);
  boton.addEventListener('click', () => (video.paused ? void video.play()?.catch(() => undefined) : video.pause()));

  // Los subtítulos del clip: el video no se ve, así que el texto va aparte.
  const pista = video.querySelector('track');
  const seguirPista = () => {
    const tt = video.textTracks?.[0];
    if (!tt) return;
    tt.mode = 'hidden';
    tt.oncuechange = () => {
      const activas = [...(tt.activeCues ?? [])] as (TextTrackCue & { text?: string })[];
      leyenda.textContent = activas.map((c) => c.text ?? '').join('\n');
    };
  };
  if (pista) {
    seguirPista();
    video.textTracks?.addEventListener?.('addtrack', seguirPista);
  }
  return envoltura;
}
