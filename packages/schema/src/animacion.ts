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

// ---------- Animación base del generador (QA 2026-12-31) ----------

/** Lo más tarde que entra un elemento, como parte de la voz: así queda tiempo para leerlo antes de que termine. */
export const TOPE_ENTRADA = 0.75;
/** Palabras que no sirven para encontrar a un elemento en la narración (aparecen en cualquier frase). */
const COMUNES = new Set(['para', 'como', 'cada', 'esta', 'este', 'estos', 'estas', 'porque', 'cuando', 'donde', 'todo', 'todos', 'todas', 'tiene', 'tienen', 'antes', 'despues', 'sobre', 'entre', 'hasta', 'desde', 'pero', 'tambien', 'solo', 'siempre', 'nunca', 'puede', 'puedes', 'debes', 'debe', 'hace', 'haces', 'that', 'with', 'your', 'this', 'from', 'have', 'when', 'each', 'they', 'what', 'will']);
const raiz = (w: string) => (w.length >= 5 ? w.slice(0, 5) : w);
const significativas = (texto: string) => (texto.match(/\S+/g) ?? []).map(normalizarPalabra).filter((w) => w.length >= 4 && !COMUNES.has(w));

type PantallaBase = PantallaAnimable & { tipo?: string; disposicion?: string; bloques: (ElementoPantalla & { interaccion?: unknown })[] };

function entradaDe(e: ElementoPantalla): Entrada {
  if (e.tipo === 'imagen') return 'zoom';
  if (e.rol === 'titulo' || e.tipo === 'titulo') return 'deslizar';
  if (/-(dato|dato-grande|numero)$/.test(e.id) || e.rol === 'dato') return 'rebotar';
  if (/-item-\d+$/.test(e.id)) return 'deslizar';
  return 'aparecer';
}

function transicionDe(p: PantallaBase): Transicion {
  if (p.tipo === 'portada') return 'fundido';
  if (p.disposicion === 'seccion' || p.tipo === 'cierre') return 'zoom';
  return 'deslizar';
}

/** Lo más que espera la primera entrada: con solo el título a la vista, la pantalla parece vacía. */
export const ESPERA_MAXIMA_S = 3;
/** Separación mínima entre dos entradas que caerían juntas en el tope. */
const SEPARACION_S = 0.4;
/** Palabras de la narración que se miran juntas para decidir de qué elemento habla la voz. */
const VENTANA = 8;

/** Está desde el inicio: el título, los rótulos, el globo (es lo que la voz está diciendo), las imágenes y el personaje. */
const alInicio = (e: ElementoPantalla) => e.tipo === 'personaje' || e.tipo === 'imagen' || e.tipo === 'titulo'
  || e.rol === 'titulo' || e.rol === 'subtitulo' || /-(subtitulo|numero|burbuja)$/.test(e.id);

/**
 * Con qué palabra de la voz va cada texto, sin cambiar su orden: entre todas las formas de repartirlos gana la que suma más
 * coincidencias en las palabras que siguen (un término que comparten varios textos o que la voz repite pesa menos, y el
 * rótulo antes de «:» pesa el doble). Así «candado», que está en toda la pantalla, no decide solo. Sin coincidencia, null.
 */
function repartir(textos: readonly string[], dichas: readonly string[]): (number | null)[] {
  const voz = dichas.map((w) => (w.length >= 4 && !COMUNES.has(w) ? raiz(w) : ''));
  const raices = textos.map((x) => new Set(significativas(x).map(raiz)));
  const rotulos = textos.map((x) => new Set(x.includes(':') ? significativas(x.split(':')[0]!).map(raiz) : []));
  const peso = (r: string) => 1 / (raices.filter((x) => x.has(r)).length * voz.filter((w) => w === r).length);
  const puntaje = (e: number, i: number) => {
    if (!raices[e]!.has(voz[i]!)) return 0;
    const cerca = new Set(voz.slice(i, i + VENTANA).filter((r) => raices[e]!.has(r)));
    return [...cerca].reduce((n, r) => n + peso(r) * (rotulos[e]!.has(r) ? 2 : 1), 0);
  };
  // mejor[i]: el mejor reparto de los textos ya vistos usando solo palabras anteriores a `i`.
  let mejor: { total: number; indices: (number | null)[] }[] = Array.from({ length: voz.length + 1 }, () => ({ total: 0, indices: [] }));
  textos.forEach((_, e) => {
    const siguiente = [{ total: mejor[0]!.total, indices: [...mejor[0]!.indices, null] as (number | null)[] }];
    for (let i = 0; i < voz.length; i++) {
      let m = siguiente[i]!;
      const sinEste = mejor[i + 1]!;
      if (sinEste.total > m.total) m = { total: sinEste.total, indices: [...sinEste.indices, null] };
      const p = puntaje(e, i);
      if (p > 0 && mejor[i]!.total + p > m.total) m = { total: mejor[i]!.total + p, indices: [...mejor[i]!.indices, i] };
      siguiente.push(m);
    }
    mejor = siguiente;
  });
  // Entra con la primera palabra que es solo suya, no con la frase donde más coincide.
  let anterior = -1;
  return mejor.at(-1)!.indices.map((indice, e) => {
    if (indice === null) return null;
    const suya = voz.findIndex((r, i) => i > anterior && i < indice && raices[e]!.has(r) && raices.every((x, k) => k === e || !x.has(r)));
    anterior = suya === -1 ? indice : suya;
    return anterior;
  });
}

/**
 * La animación que el generador pone sola en cada pantalla con voz, sin IA y sin costo: lo que se ve sigue a lo que se
 * dice. El título, los rótulos, las imágenes y el personaje están desde el inicio, y en una pantalla con actividad o video,
 * todo (la instrucción no puede llegar después de la actividad). Cada otro texto entra cuando la voz habla de él
 * (`repartir`); el que no se nombra entra repartido entre sus vecinos. El primero no espera más de 3 s y nada entra después
 * del 75 % de la voz. La salida tiene la forma de IA-22 y pasa sus mismas reglas (`erroresAnimacion`), así se guarda, se
 * aplica y se reancla igual que una propuesta de IA-22, que el diseñador puede seguir pidiendo en el editor para afinarla.
 */
export function animacionBase(p: PantallaBase, marcas: readonly MarcaPalabra[]): SalidaAnimacion | null {
  if (!marcas.length) return null;
  const tope = marcas.at(-1)!.finS * TOPE_ENTRADA;
  /** La última palabra que empieza en ese segundo o antes. */
  const palabraHasta = (s: number) => marcas.reduce((n, m) => (m.inicioS <= s ? m.indice : n), 0);
  const actividades = new Set(p.bloques.filter((b) => b.tipo === 'interaccion' || b.tipo === 'video').map((b) => b.id));
  const originales = new Map([...p.bloques, ...(p.extras ?? [])].map((x) => [x.id, x]));
  const elementos = elementosAnimables(p);
  const esperan = actividades.size ? [] : elementos.filter((e) => !alInicio(originales.get(e.id)!));

  const segundos: (number | null)[] = repartir(esperan.map((e) => e.texto), marcas.map((m) => normalizarPalabra(m.texto)))
    .map((i) => (i === null ? null : marcas[i]!.inicioS));
  // Lo que la voz no nombra se reparte entre el anterior y el siguiente.
  for (let i = 0; i < segundos.length; i++) {
    if (segundos[i] !== null) continue;
    let fin = i;
    while (fin < segundos.length && segundos[fin] === null) fin++;
    const desde = i ? segundos[i - 1]! : 0;
    const hasta = fin < segundos.length ? segundos[fin]! : Math.max(tope, desde);
    const paso = (hasta - desde) / (fin - i + 1);
    for (let k = i; k < fin; k++) segundos[k] = desde + paso * (k - i + 1);
  }
  if (segundos.length) segundos[0] = Math.min(segundos[0]!, ESPERA_MAXIMA_S);
  // De atrás hacia adelante: nada pasa del tope y lo que caería junto se separa.
  let limite = tope;
  for (let i = segundos.length - 1; i >= 0; i--) {
    segundos[i] = Math.max(0, Math.min(segundos[i]!, limite));
    limite = segundos[i]! - SEPARACION_S;
  }
  const indiceDe = new Map(esperan.map((e, i) => [e.id, palabraHasta(segundos[i]!)]));

  const crudos = elementos.map((e, i) => ({ e, original: originales.get(e.id)!, i, indice: indiceDe.get(e.id) ?? null }));
  // El orden sigue al tiempo: primero lo que está desde el inicio, luego por la palabra con que entra.
  const enOrden = [...crudos].sort((a, b) => (a.indice ?? -1) - (b.indice ?? -1) || a.i - b.i);
  // Lo que está desde el inicio entra escalonado de a 0,3 s: una palabra que suena antes de su turno no lo adelanta.
  enOrden.forEach((x, k) => { if (x.indice !== null && marcas[x.indice]!.inicioS < k * ESCALONADO_S) x.indice = null; });
  return {
    pantallaId: p.id,
    transicion: transicionDe(p),
    resumen: 'Animación base del generador: cada elemento entra cuando la voz lo nombra.',
    elementos: enOrden.map((x, k) => ({
      elementoId: x.e.id,
      orden: k + 1,
      // Las actividades no esperan ni se mueven al entrar: se usan desde el primer instante (SUP-456).
      entrada: actividades.has(x.e.id) ? 'ninguna' : entradaDe(x.original),
      aparece: x.indice === null ? null : { indice: x.indice, palabra: marcas[x.indice]!.texto },
      resaltar: null,
      motivo: x.indice === null ? 'Está desde el inicio de la pantalla' : `Entra cuando la voz dice «${marcas[x.indice]!.texto}»`,
    })),
  };
}

/** ¿La pantalla ya tiene tiempos o entradas puestos por una persona o por IA-22? Entonces la animación base no la toca. */
export function tieneAnimacion(p: { transicion?: unknown; ajustes?: Record<string, { retardoS?: unknown; animacion?: unknown; finS?: unknown } | undefined> }): boolean {
  if (p.transicion) return true;
  return Object.values(p.ajustes ?? {}).some((a) => a && (typeof a.retardoS === 'number' || typeof a.finS === 'number' || (a.animacion !== undefined && a.animacion !== 'auto')));
}
