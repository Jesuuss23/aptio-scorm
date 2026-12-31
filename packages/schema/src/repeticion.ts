// QA 2026-12-31 · Textos que dicen lo mismo con otras palabras: la instrucción de la actividad que repite el texto de la
// cabecera. Control de calidad lo avisa; el reproductor (`packages/player/src/repeticion.ts`, la misma regla, sin
// dependencias) deja la instrucción repetida solo para el lector de pantalla. Las dos tienen pruebas.

/** Palabras que aparecen en cualquier instrucción y no dicen de qué trata. */
const COMUNES = new Set(['para', 'como', 'cada', 'esta', 'este', 'sobre', 'entre', 'luego', 'todas', 'todos', 'with', 'each', 'your', 'then', 'that', 'this']);
/** Raíces (5 letras, sin tildes) de las palabras de 4 letras o más: «energía» y «energías» cuentan como una. */
function raices(texto: string): Set<string> {
  const palabras = (texto.match(/\S+/g) ?? []).map((w) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''));
  return new Set(palabras.filter((w) => w.length >= 4 && !COMUNES.has(w)).map((w) => w.slice(0, 5)));
}
/** Parte de las raíces del texto más corto que también están en el otro: desde 0,4 se lee como el mismo pedido. */
export const UMBRAL_REPETICION = 0.4;

/** ¿El texto corto ya está dicho en el largo? Compara raíces y pide al menos 2 en común. */
export function dicenLoMismo(a: string | undefined, b: string | undefined): boolean {
  const x = raices(a ?? '');
  const y = raices(b ?? '');
  const [corto, largo] = x.size <= y.size ? [x, y] : [y, x];
  if (corto.size < 2) return false;
  const comunes = [...corto].filter((r) => largo.has(r)).length;
  return comunes >= 2 && comunes / corto.size >= UMBRAL_REPETICION;
}
