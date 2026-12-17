// ADR-032 · Personaje del cliente animado dentro del curso, sin video. Un juego de cuadros del mismo personaje, de
// cuerpo entero y sin fondo: el cuadro base, tres bocas y un parpadeo (editados desde el base, para que solo cambie la
// cara) y tres gestos. El reproductor los alterna con la narración (las mismas marcas de boca que el narrador dibujado)
// y los gestos según la pantalla. Se generan una sola vez por personaje, con la ficha aprobada; el curso no paga nada
// por pantalla. Los cuadros viven como tomas `anim_*` de la ficha (FichaPersonajeToma).
import type { PersonajeKit } from './personaje-kit.js';
import { COSTO_TOMA_USD, VERDE_CROMA } from './ficha-personaje.js';

export const CUADROS_ANIMACION = ['neutral', 'boca_media', 'boca_abierta', 'boca_o', 'parpadeo', 'saluda', 'senala', 'piensa'] as const;
export type CuadroAnimacion = (typeof CUADROS_ANIMACION)[number];
export const NOMBRE_CUADRO: Record<CuadroAnimacion, string> = {
  neutral: 'Base, boca cerrada', boca_media: 'Boca entreabierta', boca_abierta: 'Boca abierta', boca_o: 'Boca redonda', parpadeo: 'Ojos cerrados',
  saluda: 'Saluda', senala: 'Señala el contenido', piensa: 'Piensa',
};
/** Los que salen del cuadro base editado (solo cambia la cara): necesitan que el base esté listo. */
export const CUADROS_DESDE_BASE: readonly CuadroAnimacion[] = ['boca_media', 'boca_abierta', 'boca_o', 'parpadeo', 'saluda', 'senala', 'piensa'];
/** Sin estos no hay personaje animado; los gestos son opcionales (si falta uno, se usa el base). */
export const CUADROS_OBLIGATORIOS: readonly CuadroAnimacion[] = ['neutral', 'boca_media', 'boca_abierta'];

const PREFIJO = 'anim_';
export const tomaDeCuadro = (c: CuadroAnimacion): string => `${PREFIJO}${c}`;
export const cuadroDeToma = (toma: string): CuadroAnimacion | null => {
  const c = toma.startsWith(PREFIJO) ? toma.slice(PREFIJO.length) : '';
  return (CUADROS_ANIMACION as readonly string[]).includes(c) ? (c as CuadroAnimacion) : null;
};
export const esTomaAnimacion = (toma: string): boolean => cuadroDeToma(toma) !== null;

export const COSTO_ANIMACION_USD = Math.round(CUADROS_ANIMACION.length * COSTO_TOMA_USD * 100) / 100;
/** El cuadro guardado: WebP con transparencia, de este alto (3:4). */
export const TAMANO_CUADRO = { ancho: 810, alto: 1080 } as const;

/** La boca del reconocedor (A–H, X) → el cuadro que se muestra. */
export function cuadroDeBoca(boca: string): CuadroAnimacion {
  switch (boca) {
    case 'A': case 'X': return 'neutral'; // cerrada (M, B, P) o en silencio
    case 'B': case 'G': case 'H': return 'boca_media'; // dientes juntos, F/V, L
    case 'E': case 'F': return 'boca_o'; // redondeadas (O, U)
    default: return 'boca_abierta'; // C, D: abiertas
  }
}

const FONDO = `Background: one flat, uniform chroma key green (${VERDE_CROMA}) filling the whole image, with no shadows, no gradients, no floor and no objects. Do not use that green on the character.`;
const SIN_TEXTO = 'No text, no letters, no logos.';
const MISMA = 'Edit the reference image. Keep everything exactly the same and in exactly the same position and size: the same character, pose, body, clothes, outline, colors, framing and flat green background. Change only this:';
const MISMO_SITIO = 'Redraw the same character from the reference image, in exactly the same style, size and position in the frame (feet and head at the same height), on the same flat green background. Only the pose changes:';

/** El prompt de cada cuadro (en inglés). El base sale de las referencias del personaje; los demás, del base. */
export function promptCuadro(c: CuadroAnimacion, p: Pick<PersonajeKit, 'descripcionPrompt'>): string {
  const cambio: Record<Exclude<CuadroAnimacion, 'neutral'>, string> = {
    boca_media: `${MISMA} the mouth is slightly open, as when saying "eh", mid-speech.`,
    boca_abierta: `${MISMA} the mouth is wide open, as when saying "ah", mid-speech.`,
    boca_o: `${MISMA} the mouth is small and rounded, as when saying "oh", mid-speech.`,
    parpadeo: `${MISMA} both eyes are closed, as in a blink. The mouth stays closed.`,
    saluda: `${MISMO_SITIO} one hand raised, waving hello to the viewer, smiling with the mouth closed.`,
    senala: `${MISMO_SITIO} one arm extended to the character's left side (the right side of the image), pointing with an open hand at something beside it, looking at the viewer, mouth closed.`,
    piensa: `${MISMO_SITIO} one hand on the chin, looking slightly up, thinking, mouth closed.`,
  };
  if (c !== 'neutral') return [cambio[c], SIN_TEXTO].join('\n');
  return [
    'Create a new illustration in exactly the same style as the reference images.',
    `The character must be the same one from the references. ${p.descripcionPrompt.trim()}`,
    'New shot: the whole character from head to feet, standing, facing the viewer, friendly expression with the mouth closed, arms relaxed at the sides. The whole body is inside the frame with a small margin on every side: nothing is cut off (ears, tail, hair, hands, feet, accessories). The character is centered and fills most of the height.',
    FONDO, SIN_TEXTO,
  ].join('\n');
}

/** La entrada de fal de un cuadro: el base con las referencias del personaje; los demás, con el base como única imagen. */
export function entradaCuadro(c: CuadroAnimacion, p: Pick<PersonajeKit, 'descripcionPrompt'>, urls: { personaje: string[]; base: string | null }) {
  return {
    endpoint: 'fal-ai/nano-banana-pro/edit',
    entrada: {
      prompt: promptCuadro(c, p), image_urls: c === 'neutral' ? urls.personaje.slice(0, 2) : [urls.base!],
      aspect_ratio: '3:4' as const, resolution: '2K' as const, output_format: 'png' as const, num_images: 1,
    },
  };
}

/** Distancia en el plano de croma (Cb, Cr) bajo la cual un píxel es fondo, y sobre la cual es personaje. */
export const UMBRAL_RECORTE = { desde: 0.11, hasta: 0.2 } as const;

/**
 * Quita el fondo verde de píxeles RGBA sin premultiplicar, en el sitio (el worker lo usa al guardar cada cuadro): el
 * fondo queda transparente, el borde suave y el verde que rebota en el borde baja.
 */
export function recortarVerde(datos: Uint8Array | Uint8ClampedArray, clave: string = VERDE_CROMA): void {
  const n = Number.parseInt(clave.replace('#', ''), 16);
  const [kr, kg, kb] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const cb0 = -0.168736 * kr - 0.331264 * kg + 0.5 * kb;
  const cr0 = 0.5 * kr - 0.418688 * kg - 0.081312 * kb;
  const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < datos.length; i += 4) {
    const r = datos[i]! / 255;
    const g = datos[i + 1]! / 255;
    const b = datos[i + 2]! / 255;
    const d = Math.hypot(-0.168736 * r - 0.331264 * g + 0.5 * b - cb0, 0.5 * r - 0.418688 * g - 0.081312 * b - cr0);
    const tope = Math.max(r, b);
    if (g > tope) datos[i + 1] = Math.round((tope + (g - tope) * suave(UMBRAL_RECORTE.hasta, UMBRAL_RECORTE.hasta + 0.15, d)) * 255);
    datos[i + 3] = Math.round(suave(UMBRAL_RECORTE.desde, UMBRAL_RECORTE.hasta, d) * datos[i + 3]!);
  }
}

/** El personaje animado como lo recibe el reproductor: el recurso de cada cuadro listo. */
export type CuadrosPersonaje = Partial<Record<CuadroAnimacion, string>>;
/** Los cuadros listos (su recurso) entre las tomas de una ficha. */
export function cuadrosDeTomas(tomas: readonly { toma: string; estado: string; recursoId: string | null }[]): CuadrosPersonaje {
  const cuadros: CuadrosPersonaje = {};
  for (const t of tomas) {
    const c = cuadroDeToma(t.toma);
    if (c && t.estado === 'LISTA' && t.recursoId) cuadros[c] = t.recursoId;
  }
  return cuadros;
}
/** El estado de la animación para la pantalla del kit, desde sus tomas. */
export const ESTADOS_ANIMACION = ['SIN_GENERAR', 'GENERANDO', 'LISTA', 'ERROR'] as const;
export type EstadoAnimacion = (typeof ESTADOS_ANIMACION)[number];
export function estadoAnimacion(tomas: readonly { toma: string; estado: string; recursoId: string | null }[]): EstadoAnimacion {
  const mias = tomas.filter((t) => esTomaAnimacion(t.toma));
  if (!mias.length) return 'SIN_GENERAR';
  if (mias.some((t) => t.estado === 'GENERANDO')) return 'GENERANDO';
  // Con el base y dos bocas ya se anima; un gesto que falló se puede rehacer, y mientras tanto se usa el base.
  return animacionLista(cuadrosDeTomas(mias)) ? 'LISTA' : 'ERROR';
}
/** ¿Están los cuadros mínimos para animarlo? */
export const animacionLista = (cuadros: CuadrosPersonaje | null | undefined): boolean => CUADROS_OBLIGATORIOS.every((c) => Boolean(cuadros?.[c]));
