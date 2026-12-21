// HU-2015 (ADR-025) · Clips hablados del personaje del cliente con Kling AI Avatar v2 en fal: la imagen en plano medio
// de su ficha aprobada y la narración de la pantalla. Pro o Standard según el nivel de calidad; si Pro falla, Standard.
// La duración la marca el audio; un clip de más de 30 s pide confirmar su costo. En el posproceso se descarta el audio
// de Kling (llega 3 dB más bajo) y se usa la narración original normalizada, a 720p con `+faststart`
// (docs/ia-multimedia/06-avatar-del-cliente.md §6).
import { VERDE_CROMA } from './ficha-personaje.js';
import type { NivelCalidad } from './nivel-calidad.js';

export const MODELOS_KLING = ['pro', 'standard'] as const;
export type ModeloKling = (typeof MODELOS_KLING)[number];
export const ENDPOINT_KLING: Record<ModeloKling, string> = {
  pro: 'fal-ai/kling-video/ai-avatar/v2/pro',
  standard: 'fal-ai/kling-video/ai-avatar/v2/standard',
};
export const NOMBRE_KLING: Record<ModeloKling, string> = { pro: 'Kling Avatar v2 Pro', standard: 'Kling Avatar v2 Standard' };
/** Se cobra por segundo de salida (tarifas de diciembre de 2026). */
export const COSTO_SEG_KLING: Record<ModeloKling, number> = { pro: 0.115, standard: 0.0562 };
/** Más de esto pide confirmar el costo; lo recomendado es de 10 a 30 s. */
export const MAX_SEG_SIN_CONFIRMAR = 30;
/** El clip del SCORM debe pesar menos de esto por segundo (criterio de aceptación de HU-2015). */
export const MAX_KB_POR_SEG = 100;
export const ESTADOS_CLIP = ['GENERANDO', 'LISTO', 'ERROR'] as const;
export type EstadoClip = (typeof ESTADOS_CLIP)[number];

/** Estándar usa Standard; alto y máximo, Pro (ADR-026: la calidad la elige el cliente). */
export const modeloKlingDe = (nivel: NivelCalidad): ModeloKling => (nivel === 'estandar' ? 'standard' : 'pro');

export const costoClipUsd = (segundos: number, modelo: ModeloKling): number => Math.round(Math.max(0, segundos) * COSTO_SEG_KLING[modelo] * 100) / 100;

/**
 * ADR-033 · Por qué un clip ya no corresponde a su pantalla: `texto` si la narración cambió y su voz todavía no se
 * generó de nuevo (o ya no existe), `voz` si la voz se generó de nuevo después del clip. Un clip se hace con un audio:
 * si la pantalla ya no suena con ese audio, la boca del personaje no coincide con lo que se oye.
 */
export const MOTIVOS_CLIP_VIEJO = ['texto', 'voz'] as const;
export type MotivoClipViejo = (typeof MOTIVOS_CLIP_VIEJO)[number];
export function clipDesactualizado(clip: { audioRecursoId: string }, narracion: { estado: string; audioRecursoId: string | null } | null | undefined): MotivoClipViejo | null {
  if (!narracion || narracion.estado !== 'ACTUALIZADA' || !narracion.audioRecursoId) return 'texto';
  return narracion.audioRecursoId === clip.audioRecursoId ? null : 'voz';
}
/** Lo que hay que hacer, para el aviso. */
export const avisoClipViejo = (pantallaId: string, motivo: MotivoClipViejo): string =>
  motivo === 'texto'
    ? `Cambió el texto que dice el personaje en ${pantallaId}: genera su voz de nuevo y después vuelve a generar el personaje de esa pantalla.`
    : `La voz de ${pantallaId} se generó de nuevo: vuelve a generar el personaje de esa pantalla.`;

/** El id del bloque de video del clip en su pantalla (uno por pantalla: rehacerlo lo reemplaza). */
export const bloqueClipId = (pantallaId: string): string => `${pantallaId}-avatar`;

/** El retrato del clip recortado y de su póster. */
export const TAMANO_RETRATO = { ancho: 540, alto: 720 } as const;

/** Una caja dentro de la toma, en fracciones (0–1) de su ancho y de su alto. */
export interface CajaToma { x: number; y: number; ancho: number; alto: number }

/** Distancia en el plano de croma (Cb, Cr) desde la que un píxel ya es personaje: la misma del reproductor. */
const UMBRAL_PERSONAJE = 0.2;
const cromaDe = (r: number, g: number, b: number): [number, number] => [-0.168736 * r - 0.331264 * g + 0.5 * b, 0.5 * r - 0.418688 * g - 0.081312 * b];

/**
 * SUP-467 · Dónde está el personaje en la toma sobre verde: la caja que encierra todo lo que no es verde (con su cola,
 * sus orejas y sus manos). Antes el clip se recortaba a un retrato centrado de ancho fijo y cortaba lo que quedaba
 * fuera. `datos` son píxeles RGB o RGBA en filas. Null si la imagen no es una toma sobre verde (sin verde o sin personaje).
 */
export function cajaPersonaje(datos: ArrayLike<number>, ancho: number, alto: number, canales: 3 | 4 = 4, clave: string = VERDE_CROMA): CajaToma | null {
  const n = Number.parseInt(clave.replace('#', ''), 16);
  const [kb, kr] = cromaDe(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  const porColumna = new Array<number>(ancho).fill(0);
  const porFila = new Array<number>(alto).fill(0);
  let total = 0;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * canales;
      const [cb, cr] = cromaDe(datos[i]! / 255, datos[i + 1]! / 255, datos[i + 2]! / 255);
      if (Math.hypot(cb - kb, cr - kr) <= UMBRAL_PERSONAJE) continue;
      porColumna[x]!++;
      porFila[y]!++;
      total++;
    }
  }
  // Una fila o columna cuenta con al menos 2 píxeles: un punto suelto de ruido no agranda la caja.
  const primero = (v: number[]) => v.findIndex((c) => c >= 2);
  const ultimo = (v: number[]) => v.length - 1 - [...v].reverse().findIndex((c) => c >= 2);
  const x0 = primero(porColumna);
  const y0 = primero(porFila);
  if (x0 < 0 || y0 < 0 || total > ancho * alto * 0.95) return null;
  return { x: x0 / ancho, y: y0 / alto, ancho: (ultimo(porColumna) - x0 + 1) / ancho, alto: (ultimo(porFila) - y0 + 1) / alto };
}

/** Aire alrededor del personaje: a los lados más, porque al hablar mueve las manos; abajo casi nada, para que pise el suelo. */
export const MARGEN_CAJA = { lados: 0.12, arriba: 0.06, abajo: 0.01 } as const;

/** La caja con su aire, sin salirse de la toma. */
export function cajaConMargen(c: CajaToma): CajaToma {
  const x0 = Math.max(0, c.x - c.ancho * MARGEN_CAJA.lados);
  const x1 = Math.min(1, c.x + c.ancho * (1 + MARGEN_CAJA.lados));
  const y0 = Math.max(0, c.y - c.alto * MARGEN_CAJA.arriba);
  const y1 = Math.min(1, c.y + c.alto * (1 + MARGEN_CAJA.abajo));
  const r = (v: number) => Math.round(v * 10_000) / 10_000;
  return { x: r(x0), y: r(y0), ancho: r(x1 - x0), alto: r(y1 - y0) };
}

/**
 * ADR-031 · «Solo el personaje»: el clip sobre verde queda en un retrato de 540 × 720 con el personaje entero, apoyado
 * abajo y centrado; lo que sobra se rellena de verde. Con la caja del personaje se recorta a ella (con su aire); sin
 * caja no se recorta nada. Nunca corta al personaje. El verde se queda: el reproductor lo quita en el navegador.
 */
export function filtroRecorte(caja?: CajaToma | null): string {
  const { ancho, alto } = TAMANO_RETRATO;
  const c = caja ? cajaConMargen(caja) : null;
  const recorte = c ? `crop=trunc(iw*${c.ancho}/2)*2:trunc(ih*${c.alto}/2)*2:trunc(iw*${c.x}):trunc(ih*${c.y}),` : '';
  return `${recorte}scale=${ancho}:${alto}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad=${ancho}:${alto}:(ow-iw)/2:oh-ih:color=0x${VERDE_CROMA.slice(1)},setsar=1`;
}

/** El prompt de Kling (§4): habla con naturalidad, sin salir del estilo, con el fondo quieto. */
export function promptKling(opciones: { verde?: boolean } = {}): string {
  return opciones.verde
    ? 'The character talks naturally and warmly to the viewer, clear lip movements matching the speech, small friendly hand gestures. The mouth keeps the same drawn shape and colors of the character and closes when it is not speaking. The whole character stays inside the frame, in the same place and at the same size: no zoom, no camera movement. Keep the same flat illustrated style. The flat green background stays exactly the same, still and uniform, with no shadows.'
    : 'The character talks naturally and warmly to the viewer, clear lip movements matching the speech, small friendly hand gestures. The mouth keeps the same drawn shape and colors of the character and closes when it is not speaking. No zoom, no camera movement. Keep the same flat illustrated style, the background stays still.';
}

/** La entrada de fal: la imagen en plano medio, la narración (marca la duración) y el prompt. */
export function entradaKling(modelo: ModeloKling, urls: { imagen: string; audio: string }, opciones: { verde?: boolean } = {}) {
  return { endpoint: ENDPOINT_KLING[modelo], entrada: { image_url: urls.imagen, audio_url: urls.audio, prompt: promptKling(opciones) } };
}

/**
 * El posproceso para el SCORM (§6, probado con ffmpeg 6.1): el video de Kling a 1280 × 720 (corrige el 1072 de Pro),
 * con la narración original normalizada a -16 LUFS en lugar del audio de Kling, `apad` + `-shortest` para conservar la
 * duración del video y `+faststart` para que empiece a verse antes de descargarse entero.
 */
export function argsPosprocesoClip(video: string, narracion: string, salida: string, opciones: { recortado?: boolean; caja?: CajaToma | null } = {}): string[] {
  return [
    '-y', '-i', video, '-i', narracion, '-map', '0:v', '-map', '1:a',
    '-vf', opciones.recortado ? filtroRecorte(opciones.caja) : 'scale=1280:720:flags=lanczos,setsar=1', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-maxrate', '450k', '-bufsize', '900k', '-pix_fmt', 'yuv420p',
    '-af', 'loudnorm=I=-16:TP=-1:LRA=11,apad', '-shortest', '-ar', '48000', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', salida,
  ];
}
