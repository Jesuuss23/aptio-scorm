// HU-1825 · Gestos según el contenido (IA-23, ADR-024). La IA lee la pantalla y su narración con las palabras numeradas
// y arma la línea de gestos del personaje: qué gesto hace y con qué palabra empieza, a qué elemento señala cuando la
// voz lo nombra y cuándo advierte. Como en IA-22, la IA elige palabras y no segundos: los segundos salen de las marcas
// de la voz. Al señalar no elige el lado: dice a qué elemento apunta (`hacia`) y el reproductor elige izquierda o
// derecha según dónde quedó ese elemento en el dispositivo. Reglas puras que usan el worker (validación extra de IA-23),
// la API (al aplicar), la web (la pista «Gestos» de la línea de tiempo) y la API simulada de las pruebas.
import { elementosAnimables, type PantallaAnimable, type PalabraElegida } from './animacion.js';
import { IMAN_PALABRA_S, type MarcaPalabra, normalizarPalabra, retardoDeAncla } from './tiempos.js';

export const TAREA_GESTOS = 'IA-23';
/** Tipo de la `Propuesta` que guarda la línea de gestos propuesta de una pantalla. */
export const TIPO_GESTOS = 'gestos';

/** El catálogo del personaje articulado (el mismo que `GESTOS` del reproductor, HU-1824). */
export const GESTOS_CATALOGO = [
  'reposo', 'explicar', 'celebrar', 'pensar', 'advertir', 'saludar', 'senalar_izquierda', 'senalar_derecha', 'enumerar',
  'asentir', 'negar', 'encogerse', 'mirar_pantalla',
] as const;
export type GestoCatalogo = (typeof GESTOS_CATALOGO)[number];
/** Lo que elige la IA: el catálogo, con un solo «senalar» (el lado lo pone el reproductor). */
export const GESTOS_IA = ['reposo', 'explicar', 'celebrar', 'pensar', 'advertir', 'saludar', 'senalar', 'enumerar', 'asentir', 'negar', 'encogerse', 'mirar_pantalla'] as const;
export type GestoIA = (typeof GESTOS_IA)[number];

/** Más gestos distraen y no dejan ver ninguno. */
export const MAX_GESTOS = 8;
/** Entre un gesto y el siguiente: el paso (0,4 s) y un momento para que se vea. */
export const MIN_ENTRE_GESTOS_S = 0.8;
/** Paso de las flechas en la pista de gestos: 0,1 s (con Mayús, 1 s), como las barras de los elementos. */
export const PASO_GESTO_S = 0.1;
/** Los gestos que el equipo elige en la línea de tiempo, en el orden del menú. */
export const NOMBRE_GESTO: Record<GestoCatalogo, string> = {
  reposo: 'Reposo', explicar: 'Explicar', celebrar: 'Celebrar', pensar: 'Pensar', advertir: 'Advertir', saludar: 'Saludar',
  senalar_izquierda: 'Señalar a la izquierda', senalar_derecha: 'Señalar a la derecha', enumerar: 'Enumerar', asentir: 'Asentir',
  negar: 'Negar', encogerse: 'Encogerse de hombros', mirar_pantalla: 'Mirar la pantalla',
};

export interface GestoPropuesto {
  gesto: GestoIA;
  /** La palabra con que empieza, o null para el gesto con que abre la pantalla (solo el primero). */
  palabra: PalabraElegida | null;
  /** Al señalar, el id del elemento al que apunta; null en los demás gestos. */
  hacia: string | null;
  motivo: string;
}
/** Salida de IA-23 v1. */
export interface SalidaGestos {
  pantallaId: string;
  personajeId: string;
  resumen: string;
  gestos: GestoPropuesto[];
}
/** Un paso de la línea de gestos tal como se guarda en `ajustes[personaje].gestos` (esquema del curso). */
export interface PasoGesto { gesto: GestoCatalogo; s: number; hacia?: string; palabra?: number }
/** Lo que se guarda en `Propuesta.cambios`. */
export interface CambiosGestos {
  personajeId: string;
  gestos: GestoPropuesto[];
  linea: PasoGesto[];
  huella: string | null;
}

type ConPersonaje = PantallaAnimable & { bloques: { id: string; tipo: string }[]; extras?: { id: string; tipo: string }[] };

/** Los personajes de la pantalla (bloques y extras), en orden. */
export const personajesDe = (p: ConPersonaje): string[] =>
  [...p.bloques, ...(p.extras ?? [])].filter((e) => e.tipo === 'personaje').map((e) => e.id);

const redondear2 = (s: number) => Math.round(s * 100) / 100;

/** La línea que resulta de la propuesta: los segundos salen de las marcas de la voz; «senalar» queda con su elemento. */
export function lineaGestos(d: SalidaGestos, marcas: readonly MarcaPalabra[]): PasoGesto[] {
  return d.gestos.map((g) => {
    const s = g.palabra ? (retardoDeAncla([...marcas], g.palabra.indice) ?? 0) : 0;
    const gesto: GestoCatalogo = g.gesto === 'senalar' ? 'senalar_derecha' : g.gesto;
    return { gesto, s, ...(g.gesto === 'senalar' && g.hacia ? { hacia: g.hacia } : {}), ...(g.palabra ? { palabra: g.palabra.indice } : {}) };
  });
}

/**
 * Reglas propias de la salida de IA-23 (además del esquema). Lista vacía = válida.
 * - Es de la pantalla y del personaje pedidos.
 * - Cada palabra existe en la narración y es la que la IA escribió; solo el primer gesto puede empezar sin palabra.
 * - Los gestos van en el orden de la voz, con al menos 0,8 s entre uno y otro, y como mucho 8.
 * - «senalar» apunta a un elemento de la pantalla que no es el personaje; los demás gestos no apuntan a nada.
 */
export function erroresGestos(d: SalidaGestos, p: ConPersonaje, personajeId: string, marcas: readonly MarcaPalabra[]): string[] {
  const errores: string[] = [];
  if (d.pantallaId !== p.id) errores.push(`pantallaId: la pantalla pedida es «${p.id}», no «${d.pantallaId}»`);
  if (d.personajeId !== personajeId) errores.push(`personajeId: el personaje de la pantalla es «${personajeId}», no «${d.personajeId}»`);
  if (!marcas.length) errores.push('La pantalla no tiene voz: no hay palabras a las que anclar');
  if (d.gestos.length > MAX_GESTOS) errores.push(`gestos: ${d.gestos.length} gestos; como mucho ${MAX_GESTOS} por pantalla`);
  const ids = new Set(elementosAnimables(p).map((e) => e.id));
  d.gestos.forEach((g, i) => {
    const ruta = `gestos/${i}`;
    if (!g.palabra) {
      if (i > 0) errores.push(`${ruta}/palabra: solo el primer gesto puede empezar sin palabra`);
    } else {
      const m = marcas[g.palabra.indice];
      if (!m) errores.push(`${ruta}/palabra: la narración no tiene la palabra ${g.palabra.indice} (tiene ${marcas.length})`);
      else if (normalizarPalabra(m.texto) !== normalizarPalabra(g.palabra.palabra)) errores.push(`${ruta}/palabra: la palabra ${g.palabra.indice} es «${m.texto}», no «${g.palabra.palabra}»`);
    }
    if (g.gesto === 'senalar') {
      if (!g.hacia) errores.push(`${ruta}/hacia: al señalar, indica el elemento al que apunta`);
      else if (g.hacia === personajeId) errores.push(`${ruta}/hacia: el personaje no se señala a sí mismo`);
      else if (!ids.has(g.hacia)) errores.push(`${ruta}/hacia: la pantalla no tiene el elemento «${g.hacia}»`);
    } else if (g.hacia) errores.push(`${ruta}/hacia: solo «senalar» apunta a un elemento`);
  });
  if (errores.length) return errores;
  const linea = lineaGestos(d, marcas);
  for (let i = 1; i < linea.length; i++) {
    const hueco = redondear2(linea[i]!.s - linea[i - 1]!.s);
    if (hueco < MIN_ENTRE_GESTOS_S) {
      errores.push(`gestos/${i}: empieza ${hueco < 0 ? 'antes que el' : `${hueco} s después del`} gesto anterior; deja al menos ${MIN_ENTRE_GESTOS_S} s y ordénalos como suenan sus palabras`);
    }
  }
  return errores;
}

type AjusteGuardado = Record<string, unknown>;

/**
 * Aplica la línea propuesta al personaje: reemplaza su línea de gestos y conserva lo demás de su ajuste (tamaño,
 * posición, gesto de base). Si el personaje ya no está en la pantalla no cambia nada y se dice.
 */
export function aplicarGestos(
  ajustes: Record<string, AjusteGuardado | undefined> | undefined,
  personajeId: string,
  linea: readonly PasoGesto[],
  personajes: readonly string[],
): { ajustes: Record<string, AjusteGuardado>; omitido: boolean } {
  const nuevos: Record<string, AjusteGuardado> = {};
  for (const [id, a] of Object.entries(ajustes ?? {})) if (a) nuevos[id] = { ...a };
  if (!personajes.includes(personajeId)) return { ajustes: nuevos, omitido: true };
  nuevos[personajeId] = { ...nuevos[personajeId], gestos: linea.map((x) => ({ ...x })) };
  return { ajustes: nuevos, omitido: false };
}

// ── Ajustes del equipo en la pista «Gestos» de la línea de tiempo ─────────────────────────────────────────────────

const ordenar = (l: PasoGesto[]) => [...l].sort((a, b) => a.s - b.s);
const limitar = (s: number, duracion: number) => redondear2(Math.max(0, Math.min(Math.max(duracion, 0), s)));

/**
 * Mueve el paso `i` a `s` (recortado a la pantalla). Se imanta a la palabra más cercana, salvo con `libre` (Alt), y
 * entonces recuerda esa palabra; si no cae en una, la olvida. La línea vuelve ordenada.
 */
export function moverGesto(linea: readonly PasoGesto[], i: number, s: number, marcas: readonly MarcaPalabra[], duracion: number, libre = false): PasoGesto[] {
  const paso = linea[i];
  if (!paso) return [...linea];
  let nuevoS = limitar(s, duracion);
  let palabra: number | undefined;
  if (!libre) {
    const cerca = marcas.reduce<MarcaPalabra | undefined>((m, x) => (Math.abs(x.inicioS - nuevoS) <= IMAN_PALABRA_S && (!m || Math.abs(x.inicioS - nuevoS) < Math.abs(m.inicioS - nuevoS)) ? x : m), undefined);
    if (cerca) { nuevoS = redondear2(cerca.inicioS); palabra = cerca.indice; }
  }
  const { palabra: _p, ...resto } = paso;
  const movido: PasoGesto = { ...resto, s: nuevoS, ...(palabra !== undefined ? { palabra } : {}) };
  return ordenar(linea.map((x, j) => (j === i ? movido : x)));
}

/** Cambia el gesto del paso `i`. Un gesto que ya no señala olvida su elemento. */
export function cambiarGesto(linea: readonly PasoGesto[], i: number, gesto: GestoCatalogo): PasoGesto[] {
  return linea.map((x, j) => {
    if (j !== i) return x;
    const { hacia, ...resto } = x;
    return { ...resto, gesto, ...(hacia && gesto.startsWith('senalar_') ? { hacia } : {}) };
  });
}

/** Agrega un gesto en el segundo `s` (por ejemplo, donde está la aguja). */
export function agregarGesto(linea: readonly PasoGesto[], gesto: GestoCatalogo, s: number, duracion: number): PasoGesto[] {
  return ordenar([...linea, { gesto, s: limitar(s, duracion) }]);
}

export const quitarGesto = (linea: readonly PasoGesto[], i: number): PasoGesto[] => linea.filter((_, j) => j !== i);
