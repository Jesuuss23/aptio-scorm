// HU-1819 · Animación con intención (IA-22). La IA lee la pantalla y su narración con las palabras numeradas y propone,
// por elemento, cómo entra, con qué palabra aparece y con cuál se resalta (cuando la voz lo nombra), y la transición de
// la pantalla. Los segundos no los pone la IA: salen de las marcas de palabra de la voz (las mismas de la línea de
// tiempo, HU-0608), así que el elemento aparece y se resalta justo cuando suena su palabra. Reglas puras que usan el
// worker (validación extra de IA-22, con reintentos), la API (al aplicar) y la web (para mostrar la propuesta).
import { ESCALONADO_S, type MarcaPalabra, marcasPalabra, normalizarPalabra, retardoDeAncla } from './tiempos.js';

export const TAREA_ANIMACION = 'IA-22';
/** Tipo de la `Propuesta` que guarda la animación propuesta de una pantalla. */
export const TIPO_ANIMACION = 'animacion';
export const ENTRADAS = ['aparecer', 'deslizar', 'zoom', 'rebotar', 'ninguna'] as const;
export type Entrada = (typeof ENTRADAS)[number];
export const TRANSICIONES = ['ninguna', 'fundido', 'deslizar', 'zoom'] as const;
export type Transicion = (typeof TRANSICIONES)[number];
/** Más resaltes por pantalla distraen: la IA elige lo que de verdad importa. */
export const MAX_RESALTES = 3;
/** Criterio de aceptación de HU-1819: el resalte cae a menos de esto de su palabra. */
export const MARGEN_RESALTE_MS = 300;

/** Una palabra de la narración elegida por la IA: su índice y cómo la escribió (para comprobar que no se corrió). */
export interface PalabraElegida { indice: number; palabra: string }
export interface ElementoAnimado {
  elementoId: string;
  orden: number;
  entrada: Entrada;
  aparece: PalabraElegida | null;
  resaltar: PalabraElegida | null;
  motivo: string;
}
/** Salida de IA-22 v1. */
export interface SalidaAnimacion {
  pantallaId: string;
  transicion: Transicion;
  resumen: string;
  elementos: ElementoAnimado[];
}

/** El ajuste de un elemento que cambia la propuesta (lo demás del ajuste se conserva al aplicar). */
export interface AjusteAnimacion {
  animacion: Entrada;
  retardoS: number;
  anclaPalabra?: number;
  resaltarS?: number;
  resaltarPalabra?: number;
}
/** Lo que se guarda en `Propuesta.cambios`. */
export interface CambiosAnimacion {
  transicion: Transicion;
  elementos: ElementoAnimado[];
  ajustes: Record<string, AjusteAnimacion>;
  huella: string | null;
}

type ElementoPantalla = { id: string; tipo: string; rol?: string; contenido?: { es?: string }; alt?: { es?: string }; texto?: { es?: string } };
export type PantallaAnimable = {
  id: string;
  bloques: ElementoPantalla[];
  extras?: ElementoPantalla[];
  narracion?: { texto?: { es?: string }; porIdioma?: { es?: { duracionMs?: number } } };
};

/** Las marcas de palabra de la voz en español de la pantalla, o ninguna si todavía no tiene voz. */
export function marcasDePantalla(p: PantallaAnimable): MarcaPalabra[] {
  return marcasPalabra(p.narracion?.texto?.es ?? '', p.narracion?.porIdioma?.es?.duracionMs ?? 0);
}

/** La narración con cada palabra numerada, como la recibe la IA: «[0] Es [1] cualquier …». */
export const palabrasNumeradas = (marcas: readonly MarcaPalabra[]) => marcas.map((m) => `[${m.indice}] ${m.texto}`).join(' ');

/** Los elementos de la pantalla que se pueden animar, con lo que dicen (para el prompt). */
export function elementosAnimables(p: PantallaAnimable): { id: string; tipo: string; texto: string }[] {
  return [...p.bloques, ...(p.extras ?? [])].map((e) => ({
    id: e.id,
    tipo: e.tipo === 'texto' ? `texto (${e.rol ?? 'cuerpo'})` : e.tipo,
    texto: (e.tipo === 'imagen' ? e.alt?.es : (e.contenido?.es ?? e.texto?.es)) ?? '',
  }));
}

const redondear2 = (s: number) => Math.round(s * 100) / 100;

/** Los ajustes que resultan de la propuesta: los segundos salen de las marcas de la voz, no de la IA. */
export function ajustesAnimacion(d: SalidaAnimacion, marcas: readonly MarcaPalabra[]): Record<string, AjusteAnimacion> {
  const ajustes: Record<string, AjusteAnimacion> = {};
  for (const e of [...d.elementos].sort((a, b) => a.orden - b.orden)) {
    const aparece = e.aparece ? retardoDeAncla([...marcas], e.aparece.indice) : undefined;
    const resalte = e.resaltar ? retardoDeAncla([...marcas], e.resaltar.indice) : undefined;
    ajustes[e.elementoId] = {
      animacion: e.entrada,
      // Sin palabra: entra al empezar la pantalla, escalonado por su orden.
      retardoS: aparece ?? redondear2((e.orden - 1) * ESCALONADO_S),
      ...(aparece !== undefined ? { anclaPalabra: e.aparece!.indice } : {}),
      ...(resalte !== undefined ? { resaltarS: resalte, resaltarPalabra: e.resaltar!.indice } : {}),
    };
  }
  return ajustes;
}

/**
 * Reglas propias de la salida de IA-22 (además del esquema). Lista vacía = válida.
 * - Es de la pantalla pedida y cada elemento existe en ella, una sola vez, con órdenes distintos.
 * - Cada palabra elegida existe en la narración y es la que la IA escribió (sin tildes ni signos): así no se corre.
 * - El resalte no va antes de que el elemento aparezca, y hay a lo sumo 3 por pantalla.
 * - El orden coincide con el tiempo: un elemento no aparece antes que otro de orden menor.
 */
export function erroresAnimacion(d: SalidaAnimacion, p: PantallaAnimable, marcas: readonly MarcaPalabra[]): string[] {
  const errores: string[] = [];
  if (d.pantallaId !== p.id) errores.push(`pantallaId: la pantalla pedida es «${p.id}», no «${d.pantallaId}»`);
  if (!marcas.length) errores.push('La pantalla no tiene voz: no hay palabras a las que anclar');
  const ids = new Set(elementosAnimables(p).map((e) => e.id));
  const vistos = new Set<string>();
  const ordenes = new Set<number>();
  const palabra = (ruta: string, x: PalabraElegida | null) => {
    if (!x) return;
    const m = marcas[x.indice];
    if (!m) errores.push(`${ruta}: la narración no tiene la palabra ${x.indice} (tiene ${marcas.length})`);
    else if (normalizarPalabra(m.texto) !== normalizarPalabra(x.palabra)) errores.push(`${ruta}: la palabra ${x.indice} es «${m.texto}», no «${x.palabra}»`);
  };
  d.elementos.forEach((e, i) => {
    const ruta = `elementos/${i}`;
    if (!ids.has(e.elementoId)) errores.push(`${ruta}: la pantalla no tiene el elemento «${e.elementoId}»`);
    if (vistos.has(e.elementoId)) errores.push(`${ruta}: el elemento «${e.elementoId}» se repite`);
    vistos.add(e.elementoId);
    if (ordenes.has(e.orden)) errores.push(`${ruta}: el orden ${e.orden} se repite`);
    ordenes.add(e.orden);
    palabra(`${ruta}/aparece`, e.aparece);
    palabra(`${ruta}/resaltar`, e.resaltar);
    if (e.aparece && e.resaltar && e.resaltar.indice < e.aparece.indice) errores.push(`${ruta}: se resalta (palabra ${e.resaltar.indice}) antes de aparecer (palabra ${e.aparece.indice})`);
  });
  const resaltes = d.elementos.filter((e) => e.resaltar).length;
  if (resaltes > MAX_RESALTES) errores.push(`elementos: ${resaltes} resaltes; como mucho ${MAX_RESALTES} por pantalla`);
  if (errores.length) return errores;
  const ajustes = ajustesAnimacion(d, marcas);
  const enOrden = [...d.elementos].sort((a, b) => a.orden - b.orden);
  for (let i = 1; i < enOrden.length; i++) {
    const antes = enOrden[i - 1]!;
    const ahora = enOrden[i]!;
    if (ajustes[ahora.elementoId]!.retardoS < ajustes[antes.elementoId]!.retardoS) {
      errores.push(`elementos: «${ahora.elementoId}» (orden ${ahora.orden}) aparecería antes que «${antes.elementoId}» (orden ${antes.orden}); ordénalos como suenan sus palabras`);
    }
  }
  return errores;
}

type AjusteGuardado = Record<string, unknown>;

/**
 * Aplica la animación propuesta a los ajustes de la pantalla: cambia la entrada, el tiempo y el resalte de cada elemento
 * propuesto y conserva lo demás de su ajuste (tamaño, color, posición, salida, si sigue después de la entrada). Un elemento que ya no está se omite.
 * Devuelve los ajustes nuevos y los ids omitidos.
 */
export function aplicarAnimacion(
  ajustes: Record<string, AjusteGuardado | undefined> | undefined,
  propuestos: Record<string, AjusteAnimacion>,
  idsPantalla: ReadonlySet<string>,
): { ajustes: Record<string, AjusteGuardado>; omitidos: string[] } {
  const nuevos: Record<string, AjusteGuardado> = {};
  for (const [id, a] of Object.entries(ajustes ?? {})) if (a) nuevos[id] = { ...a };
  const omitidos: string[] = [];
  for (const [id, a] of Object.entries(propuestos)) {
    if (!idsPantalla.has(id)) {
      omitidos.push(id);
      continue;
    }
    const { anclaPalabra: _a, resaltarS: _r, resaltarPalabra: _p, animacion: _m, retardoS: _t, ...resto } = nuevos[id] ?? {};
    // Una salida que quedaría antes de la entrada nueva se quita: el elemento queda hasta el final de la pantalla.
    if (typeof resto.finS === 'number' && resto.finS <= a.retardoS) delete resto.finS;
    nuevos[id] = { ...resto, ...a };
  }
  return { ajustes: nuevos, omitidos };
}
