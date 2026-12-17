// ADR-027 · Modo del personaje, elegido en el kit del cliente. «Narrador animado» es el personaje SVG con bocas y
// gestos (ADR-024), el más económico. «Personaje del cliente» pone en cada pantalla narrada el clip de Kling AI Avatar
// (HU-2015) a pantalla completa, con su fondo, y el contenido en una capa sobre la zona libre del video; el SVG no se
// dibuja en ninguna pantalla. El costo del clip es por segundo de narración, así que se estima por minuto.
import { COSTO_SEG_KLING, type ModeloKling } from './avatar-hablado.js';

// ADR-032 · «animado»: el personaje del cliente dibujado y animado dentro del curso (sus cuadros), sin video ni clips.
export const MODOS_PERSONAJE = ['narrador', 'animado', 'cliente'] as const;
export type ModoPersonaje = (typeof MODOS_PERSONAJE)[number];
export const NOMBRE_MODO_PERSONAJE: Record<ModoPersonaje, string> = { narrador: 'Narrador animado', animado: 'Personaje del cliente animado', cliente: 'Personaje del cliente en video' };

/** Dónde va el contenido (título, texto y preguntas) sobre el clip. */
export const ZONAS_CONTENIDO = ['izquierda', 'arriba', 'abajo'] as const;
export type ZonaContenido = (typeof ZONAS_CONTENIDO)[number];
export const NOMBRE_ZONA: Record<ZonaContenido, string> = { izquierda: 'A la izquierda', arriba: 'Arriba', abajo: 'Abajo' };

/**
 * ADR-031 · El fondo del clip: «solo el personaje» (por defecto) lo recorta de una toma sobre verde y lo para en la
 * escena del kit, como el narrador; «con su fondo» lo pone a pantalla completa con el contenido encima (ADR-027).
 */
export const FONDOS_CLIP = ['recortado', 'video'] as const;
export type FondoClip = (typeof FONDOS_CLIP)[number];
export const NOMBRE_FONDO_CLIP: Record<FondoClip, string> = { recortado: 'Solo el personaje, en la escena del kit', video: 'Con su fondo, a pantalla completa' };

export type ModoPersonajeKit = {
  modo: ModoPersonaje;
  zona: ZonaContenido;
  fondo: FondoClip;
};

export const MODO_PERSONAJE_POR_DEFECTO: ModoPersonajeKit = { modo: 'narrador', zona: 'izquierda', fondo: 'recortado' };

/** El modo guardado, o el de siempre si falta o no tiene la forma esperada (un kit anterior no lo tiene). */
export function modoPersonajeDe(v: unknown): ModoPersonajeKit {
  const x = v as Partial<ModoPersonajeKit> | null | undefined;
  return {
    modo: MODOS_PERSONAJE.includes(x?.modo as ModoPersonaje) ? (x!.modo as ModoPersonaje) : MODO_PERSONAJE_POR_DEFECTO.modo,
    zona: ZONAS_CONTENIDO.includes(x?.zona as ZonaContenido) ? (x!.zona as ZonaContenido) : MODO_PERSONAJE_POR_DEFECTO.zona,
    fondo: FONDOS_CLIP.includes(x?.fondo as FondoClip) ? (x!.fondo as FondoClip) : MODO_PERSONAJE_POR_DEFECTO.fondo,
  };
}

/**
 * El modo con el que se arma el curso: con el personaje del cliente sin ficha aprobada (o quitado), el narrador; y el
 * animado (ADR-032) pide además sus cuadros listos.
 */
export function modoPersonajeEfectivo(guardado: unknown, fichaAprobada: boolean, animacionLista = false): ModoPersonajeKit {
  const m = modoPersonajeDe(guardado);
  if (m.modo === 'cliente' && !fichaAprobada) return { ...m, modo: 'narrador' };
  if (m.modo === 'animado' && !(fichaAprobada && animacionLista)) return { ...m, modo: 'narrador' };
  return m;
}

/** Lo que impide guardar el modo; [] si sirve. `fichaAprobada`: el personaje del cliente se puede usar (HU-2013). */
export function erroresModoPersonaje(v: unknown, fichaAprobada: boolean, animacionLista = false): string[] {
  const x = v as Partial<ModoPersonajeKit> | null;
  if (!x || typeof x !== 'object') return ['El modo del personaje no tiene la forma esperada'];
  const e: string[] = [];
  if (!MODOS_PERSONAJE.includes(x.modo as ModoPersonaje)) e.push('Elige el modo: narrador animado, personaje del cliente animado o personaje del cliente en video');
  if (!ZONAS_CONTENIDO.includes(x.zona as ZonaContenido)) e.push('Elige dónde va el contenido: a la izquierda, arriba o abajo');
  if (x.fondo !== undefined && !FONDOS_CLIP.includes(x.fondo as FondoClip)) e.push('Elige el fondo del clip: solo el personaje o con su fondo');
  if (x.modo === 'cliente' && !fichaAprobada) e.push('Para usar el personaje del cliente en video, primero aprueba su ficha');
  if (x.modo === 'animado' && !fichaAprobada) e.push('Para usar el personaje del cliente animado, primero aprueba su ficha');
  else if (x.modo === 'animado' && !animacionLista) e.push('Para usar el personaje del cliente animado, primero genera su animación');
  return e;
}

/** Costo orientativo de los clips por minuto de narración, por idioma. */
export const costoClipsPorMinutoUsd = (modelo: ModeloKling): number => Math.round(60 * COSTO_SEG_KLING[modelo] * 100) / 100;

/** Costo de los clips de un curso: la suma de lo que dura la narración de cada pantalla. */
export const costoClipsCursoUsd = (duracionesS: number[], modelo: ModeloKling): number =>
  Math.round(duracionesS.reduce((s, d) => s + Math.max(0, d), 0) * COSTO_SEG_KLING[modelo] * 100) / 100;
