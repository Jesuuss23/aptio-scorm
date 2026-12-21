// HU-2013 · Ficha del personaje del cliente (ADR-025, docs/ia-multimedia/06-avatar-del-cliente.md §3.A y §4). Nano Banana
// Pro genera 4 imágenes desde las referencias del kit: de frente de cuerpo entero, en plano medio a punto de hablar (la
// que luego anima Kling), de perfil y en su escenario. El cliente la aprueba y desde ahí esas imágenes, más la principal
// original, son las referencias del personaje. Sin ficha aprobada no se genera nada con el personaje.
import type { PersonajeKit } from './personaje-kit.js';

/** Las 4 tomas de la ficha, en orden. */
export const TOMAS_FICHA = ['frente', 'plano_medio', 'perfil', 'escenario'] as const;
/**
 * ADR-031 · La toma para el clip «solo el personaje»: de cuerpo entero (SUP-467; antes era un plano medio y cortaba al
 * personaje en la cintura) sobre verde croma liso, centrado y sin tocar los bordes. No es parte de la
 * ficha que se aprueba: se pide aparte, también sobre una ficha ya aprobada, cuando el kit usa el personaje recortado.
 */
export const TOMA_VERDE = 'plano_verde' as const;
export type TomaFicha = (typeof TOMAS_FICHA)[number] | typeof TOMA_VERDE;
/** El verde croma de la toma y del clip (el reproductor lo quita). */
export const VERDE_CROMA = '#00b140';
export const NOMBRE_TOMA: Record<TomaFicha, string> = {
  frente: 'De frente, cuerpo entero', plano_medio: 'Plano medio, a punto de hablar', perfil: 'De perfil', escenario: 'En su escenario',
  plano_verde: 'Cuerpo entero sobre verde, para recortar',
};
/** El orden de cada toma en la ficha (la verde, al final; los cuadros de la animación, ADR-032, después). */
export const ordenToma = (t: string): number => {
  if (t === TOMA_VERDE) return TOMAS_FICHA.length;
  const i = TOMAS_FICHA.indexOf(t as (typeof TOMAS_FICHA)[number]);
  return i < 0 ? TOMAS_FICHA.length + 1 : i;
};

export const ESTADOS_TOMA = ['GENERANDO', 'LISTA', 'ERROR'] as const;
export type EstadoToma = (typeof ESTADOS_TOMA)[number];
export const ESTADOS_FICHA = ['GENERANDO', 'PROPUESTA', 'APROBADA', 'ERROR', 'REEMPLAZADA'] as const;
export type EstadoFicha = (typeof ESTADOS_FICHA)[number];

/** Endpoint de Nano Banana Pro (edición con referencias) y su precio por imagen a 2K (docs/ia-multimedia, dic. 2026). */
export const ENDPOINT_FICHA = 'fal-ai/nano-banana-pro/edit';
export const COSTO_TOMA_USD = 0.15;
export const COSTO_FICHA_USD = Math.round(TOMAS_FICHA.length * COSTO_TOMA_USD * 100) / 100;

/** La proporción de cada toma: las de cuerpo entero y perfil en vertical; el plano medio y el escenario en 16:9. */
export const RELACION_TOMA: Record<TomaFicha, '3:4' | '16:9'> = { frente: '3:4', plano_medio: '16:9', perfil: '3:4', escenario: '16:9', plano_verde: '16:9' };

const ESTILO = 'Create a new illustration in exactly the same flat vector style as the reference images.';
const SIN_TEXTO = 'No text, no letters, no logos. Any ID badge is blank.';

/**
 * El prompt de cada toma (en inglés, §4): el estilo de las referencias, el bloque del personaje (sus rasgos fijos) y la
 * toma. El plano medio va con la boca cerrada, porque Kling la anima desde ese estado; el escenario se pide de forma
 * explícita, porque sin esa frase el modelo inventa otro.
 */
export function promptToma(toma: TomaFicha, p: Pick<PersonajeKit, 'descripcionPrompt'>, conEscenario: boolean): string {
  const bloque = `The main character must be the same person from the references. ${p.descripcionPrompt.trim()}`;
  const fondo = conEscenario ? 'Background: the same setting as the setting reference, simple and slightly softer.' : 'Plain light background.';
  const toma_ = {
    frente: 'New shot: full body, standing, facing the viewer, neutral friendly expression, arms relaxed. Plain light background.',
    plano_medio: `New shot: medium close-up from the waist up, facing the viewer directly, smiling warmly with the mouth closed, as if about to speak, one hand slightly raised in a friendly gesture. The face is large and clearly visible. The character stands on the right third of the image. ${fondo} Leave clean empty space on the left for text.`,
    perfil: 'New shot: full body side profile view, facing left, standing naturally. Plain light background.',
    plano_verde: `New shot: full body, standing, facing the viewer directly, smiling warmly with the mouth closed, as if about to speak, one hand slightly raised in a friendly gesture. The entire character is visible from the top of the head to the feet, including ears, hands, tail and anything it wears or holds: nothing is cut by the edges of the image. The character is centered and there is empty green space above, below and on both sides of it. Background: one flat, uniform chroma key green (${VERDE_CROMA}) filling the whole image, with no shadows, no gradients, no floor and no objects. Do not use that green on the character.`,
    escenario: conEscenario
      ? 'New scene: the character inside the same setting as the setting reference, keeping its elements, doing a typical task of the job. Place the character on the right two thirds of the image.'
      : 'New scene: the character in a typical workplace for the job, doing a typical task. Place the character on the right two thirds of the image.',
  }[toma];
  return [ESTILO, bloque, toma_, SIN_TEXTO].join('\n');
}

/** La entrada de fal de una toma: el prompt, las referencias (el personaje y, si hay, el escenario), su proporción y 2K. */
export function entradaToma(toma: TomaFicha, p: Pick<PersonajeKit, 'descripcionPrompt'>, urls: { personaje: string[]; escenario: string | null }) {
  const conEscenario = Boolean(urls.escenario) && (toma === 'plano_medio' || toma === 'escenario');
  return {
    endpoint: ENDPOINT_FICHA,
    entrada: {
      prompt: promptToma(toma, p, conEscenario),
      image_urls: [...urls.personaje.slice(0, 2), ...(conEscenario ? [urls.escenario!] : [])],
      aspect_ratio: RELACION_TOMA[toma], resolution: '2K', output_format: 'png', num_images: 1,
    },
  };
}

/** El estado de la ficha a partir de sus tomas (la aprobación se guarda aparte). */
export function estadoDeTomas(tomas: { estado: string }[]): Exclude<EstadoFicha, 'APROBADA' | 'REEMPLAZADA'> {
  if (tomas.some((t) => t.estado === 'GENERANDO')) return 'GENERANDO';
  if (tomas.some((t) => t.estado === 'ERROR')) return 'ERROR';
  return 'PROPUESTA';
}

/** HU-2013/HU-2014 · Si el personaje del kit se puede usar: tiene su ficha aprobada. */
export const puedeUsarPersonaje = (p: Pick<PersonajeKit, 'fichaAprobada'> | null | undefined): boolean => p?.fichaAprobada === true;
