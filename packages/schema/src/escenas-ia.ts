// ADR-028, entrega 2 · Escenas del kit generadas con IA. Nano Banana Pro dibuja la escena en 16:9 con la dirección de
// arte y la paleta del kit (y sus referencias de estilo activas, si las hay), dejando libre la zona del contenido y el
// suelo del lado del narrador, sin personas ni texto. La escena generada queda como propuesta: la persona la revisa y,
// si le sirve, la agrega a las escenas del kit con su zona y su lado. Nada se usa sin revisión humana.
import { LADOS_PERSONAJE_ESCENA, LIMITES_ESCENA, type LadoPersonajeEscena, type ZonaEscena } from './escenas-kit.js';
import { type DireccionArte, ENDPOINT_NANO_BANANA, ENDPOINT_NANO_BANANA_TEXTO } from './ilustraciones.js';
import type { Paleta } from './marca.js';

/** Precio de una imagen de Nano Banana Pro a 2K en fal (la de 4K cuesta el doble), dic. 2026. */
export const COSTO_ESCENA_IA_USD = 0.15;
export const costoEscenaIa = (resolucion: '2K' | '4K') => (resolucion === '4K' ? COSTO_ESCENA_IA_USD * 2 : COSTO_ESCENA_IA_USD);
export const LICENCIA_ESCENA_IA = 'Nano Banana Pro en fal.ai · uso comercial (plan de pago); generada para el cliente';
export const ESTADOS_ESCENA_IA = ['GENERANDO', 'LISTA', 'ERROR', 'DESCARTADA'] as const;
export type EstadoEscenaIa = (typeof ESTADOS_ESCENA_IA)[number];
/** Escenas que pueden generarse a la vez por cliente, para no gastar de más por un doble clic. */
export const MAX_ESCENAS_IA_EN_CURSO = 3;
export const LIMITE_DESCRIPCION_ESCENA = 300;

export interface PedidoEscenaIa {
  /** Qué se ve en la escena, en palabras del equipo («oficina de atención con una pizarra»). */
  descripcion: string;
  zona: ZonaEscena;
  personaje: LadoPersonajeEscena;
}

const limpio = (t: string) => t.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
const redondo = (n: number) => Math.round(n);

/** La zona en palabras para el modelo: un rectángulo en % del ancho y del alto. */
export function zonaEnPalabras(z: ZonaEscena): string {
  return `from ${redondo(z.x)}% to ${redondo(z.x + z.ancho)}% of the width and from ${redondo(z.y)}% to ${redondo(z.y + z.alto)}% of the height`;
}

/** Errores del pedido (descripción, zona y lado); [] si sirve. */
export function erroresPedidoEscena(p: Partial<PedidoEscenaIa> | null | undefined): string[] {
  const errores: string[] = [];
  if (!p || typeof p !== 'object') return ['El pedido de la escena no tiene la forma esperada'];
  if (typeof p.descripcion !== 'string' || !limpio(p.descripcion)) errores.push('Describe qué se ve en la escena');
  else if (limpio(p.descripcion).length > LIMITE_DESCRIPCION_ESCENA) errores.push(`La descripción de la escena pasa de ${LIMITE_DESCRIPCION_ESCENA} caracteres`);
  if (!(LADOS_PERSONAJE_ESCENA as readonly string[]).includes(p.personaje as string)) errores.push('El lado del narrador no es válido');
  const z = p.zona;
  const numeros = z && [z.x, z.y, z.ancho, z.alto].every((v) => typeof v === 'number' && Number.isFinite(v));
  if (!numeros) errores.push('Falta la zona del contenido');
  else if (z.x < 0 || z.y < 0 || z.x + z.ancho > 100 || z.y + z.alto > 100) errores.push('La zona del contenido se sale de la imagen');
  else if (z.ancho < LIMITES_ESCENA.zonaMin || z.alto < LIMITES_ESCENA.zonaMin) errores.push(`La zona del contenido es muy chica: al menos ${LIMITES_ESCENA.zonaMin} % de ancho y de alto`);
  return errores;
}

/**
 * El prompt (en inglés, lo escribe el código): la escena del equipo, el estilo de la dirección de arte y la paleta del
 * kit, la zona libre para el contenido como una superficie lisa y clara, el suelo libre del lado del narrador, y sin
 * personas, texto ni logos. Con referencias, copia su estilo sin copiar su composición.
 */
export function promptEscena(p: PedidoEscenaIa, d: Pick<DireccionArte, 'tecnica' | 'luz'>, paleta: Paleta, conReferencias: boolean): string {
  const lado = p.personaje === 'izquierda' ? 'left' : 'right';
  return [
    conReferencias
      ? 'Create a new wide background scene in exactly the same visual style as the reference image(s) (same technique, texture, palette and level of detail), but do not copy their composition.'
      : 'Create a wide background scene for an e-learning course.',
    `Scene: ${limpio(p.descripcion).replace(/\.$/, '')}.`,
    `Technique: ${limpio(d.tecnica)}. Lighting: ${limpio(d.luz)}.`,
    `Exact palette only: primary ${paleta.primario}, secondary ${paleta.secundario}, accent ${paleta.acento}, background ${paleta.fondo}, ink ${paleta.texto}.`,
    `Keep a large calm empty area ${zonaEnPalabras(p.zona)}, such as a blank board, wall or panel in a light plain color, because text will be placed there.`,
    `Leave open floor space on the ${lado} side, in front of the scene, for a presenter who will be added later.`,
    'No people, no characters, no text, no letters, no numbers, no labels, no logos. Fill the whole frame edge to edge.',
  ].join(' ');
}

/** La entrada de fal: con referencias, el endpoint de edición; sin ellas, el de texto. 16:9 y PNG. */
export function entradaEscena(prompt: string, referencias: string[], resolucion: '2K' | '4K') {
  return {
    endpoint: referencias.length ? ENDPOINT_NANO_BANANA : ENDPOINT_NANO_BANANA_TEXTO,
    entrada: {
      prompt, ...(referencias.length ? { image_urls: referencias.slice(0, 3) } : {}),
      aspect_ratio: '16:9', resolution: resolucion, output_format: 'png', num_images: 1,
    },
  };
}
