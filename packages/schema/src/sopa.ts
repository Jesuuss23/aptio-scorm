// ADR-029 · Sopa de letras (INT-10), solo práctica formativa. Reglas que el esquema del curso no puede decir: cuántas
// palabras, cuántas letras y qué letras. Las comparten el validador del curso, la API y el formulario de la web. El
// reproductor (`@aptio/player`) normaliza igual al armar la cuadrícula; las dos copias tienen pruebas.

/** De 3 a 8 palabras por sopa: más no caben en una cuadrícula legible en el celular. */
export const PALABRAS_SOPA = { minimo: 3, maximo: 8 } as const;
/** Cada palabra, de 3 a 12 letras (la cuadrícula mide como máximo 12 por 12). */
export const LETRAS_SOPA = { minimo: 3, maximo: 12 } as const;

/**
 * La palabra como va en la cuadrícula: en mayúsculas, sin tildes ni diéresis y con la Ñ. Lo que no es letra (espacios,
 * guiones, cifras) se conserva para que la validación lo rechace.
 */
export function normalizarPalabraSopa(texto: string): string {
  return [...texto.trim().toUpperCase()]
    .map((letra) => (letra === 'Ñ' ? letra : letra.normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
    .join('');
}

const LETRAS = /^[A-ZÑ]+$/;

type Texto = { es?: string; en?: string };
export interface PalabraSopa { id: string; texto: Texto; pista?: Texto }
export interface DatosSopa { palabras: PalabraSopa[] }

/** Errores legibles de una sopa de letras; [] si sirve. Revisa cada idioma que traiga la palabra. */
export function erroresSopa(datos: unknown): string[] {
  const palabras = (datos as DatosSopa | null)?.palabras;
  if (!Array.isArray(palabras)) return ['La sopa de letras no tiene palabras'];
  const errores: string[] = [];
  if (palabras.length < PALABRAS_SOPA.minimo) errores.push(`La sopa de letras necesita al menos ${PALABRAS_SOPA.minimo} palabras`);
  if (palabras.length > PALABRAS_SOPA.maximo) errores.push(`La sopa de letras admite hasta ${PALABRAS_SOPA.maximo} palabras`);
  for (const idioma of ['es', 'en'] as const) {
    const vistas = new Set<string>();
    palabras.forEach((p, i) => {
      const crudo = p?.texto?.[idioma];
      if (crudo === undefined) return;
      const n = normalizarPalabraSopa(crudo);
      const donde = `La palabra ${i + 1}${idioma === 'en' ? ' en inglés' : ''}`;
      if (!n) errores.push(`Falta la palabra ${i + 1}${idioma === 'en' ? ' en inglés' : ''}`);
      else if (!LETRAS.test(n)) errores.push(`${donde} debe ser una sola palabra, solo con letras (sin espacios, guiones ni cifras)`);
      else if (n.length < LETRAS_SOPA.minimo || n.length > LETRAS_SOPA.maximo) errores.push(`${donde} debe tener de ${LETRAS_SOPA.minimo} a ${LETRAS_SOPA.maximo} letras`);
      else if (vistas.has(n)) errores.push(`${donde} está repetida`);
      vistas.add(n);
    });
  }
  return errores;
}
