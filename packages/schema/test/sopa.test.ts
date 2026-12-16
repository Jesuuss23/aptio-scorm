// ADR-029 · CP-325 · Sopa de letras (INT-10) en el esquema del curso: solo formativa, de 3 a 8 palabras de 3 a 12 letras,
// una sola palabra sin cifras ni espacios y sin repetir (por idioma). La comparten el validador, la API y el formulario.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { erroresActividad, esActividadEditable, NOMBRE_ACTIVIDAD, sopaNueva } from '../src/actividad.js';
import { validarCurso } from '../src/index.js';
import { erroresSopa, normalizarPalabraSopa } from '../src/sopa.js';

const leer = (ruta: string) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Libre = any;
const palabra = (id: string, es: string, en: string, pista?: string) => ({ id, texto: { es, en }, ...(pista ? { pista: { es: pista, en: pista } } : {}) });
const SOPA = { palabras: [palabra('w1', 'Candado', 'Padlock', 'Asegura el bloqueo'), palabra('w2', 'Energía', 'Energy'), palabra('w3', 'Señal', 'Signal')] };

/** El ejemplo del esquema con la memoria de p03 cambiada por una sopa de letras. */
function conSopa(modo: 'formativa' | 'sumativa' = 'formativa', datos: unknown = SOPA): Libre {
  const c = leer('../ejemplos/ejemplo-capsula.json');
  const p = c.modulos[0].capsulas[0].pantallas.find((x: Libre) => x.id === 'p03-memoria');
  p.bloques[0].interaccion = { tipo: 'INT-10', modo, instruccion: { es: 'Encuentra las palabras', en: 'Find the words' }, datos: structuredClone(datos) };
  return c;
}

describe('sopa de letras en el esquema (CP-325)', () => {
  it('normaliza igual que el reproductor', () => {
    expect(normalizarPalabraSopa(' Energía ')).toBe('ENERGIA');
    expect(normalizarPalabraSopa('señal')).toBe('SEÑAL');
  });

  it('una sopa formativa con 3 palabras es válida', () => {
    expect(validarCurso(conSopa()).errores).toEqual([]);
  });

  it('como sumativa no es válida (es práctica: no pone nota)', () => {
    expect(validarCurso(conSopa('sumativa')).valido).toBe(false);
  });

  it('rechaza pocas o demasiadas palabras, espacios, cifras, largos fuera de 3 a 12 y repetidas', () => {
    const r = (datos: unknown) => validarCurso(conSopa('formativa', datos)).errores;
    expect(r({ palabras: SOPA.palabras.slice(0, 2) }).join(' ')).toMatch(/minItems|al menos|fewer/i);
    const nueve = Array.from({ length: 9 }, (_, i) => palabra(`w${i}`, `Palabra${'abcdefghi'[i]}`, `Word${'abcdefghi'[i]}`));
    expect(r({ palabras: nueve }).some((e) => e.includes('hasta 8 palabras'))).toBe(true);
    expect(erroresSopa({ palabras: [palabra('a', 'Cero energía', 'Zero'), palabra('b', 'OK', 'Ok'), palabra('c', 'Inventariado2', 'Count'), palabra('d', 'Electromecánica', 'Abc'), palabra('e', 'Candado', 'Candado'), palabra('f', 'candado', 'Lock')] }))
      .toEqual([
        'La palabra 1 debe ser una sola palabra, solo con letras (sin espacios, guiones ni cifras)',
        'La palabra 2 debe tener de 3 a 12 letras',
        'La palabra 3 debe ser una sola palabra, solo con letras (sin espacios, guiones ni cifras)',
        'La palabra 4 debe tener de 3 a 12 letras',
        'La palabra 6 está repetida',
        'La palabra 2 en inglés debe tener de 3 a 12 letras',
      ]);
  });

  it('se edita con formulario: una sopa nueva pide sus palabras', () => {
    expect(esActividadEditable('INT-10')).toBe(true);
    expect(NOMBRE_ACTIVIDAD['INT-10']).toBe('Sopa de letras');
    const nueva = sopaNueva('p03');
    expect(nueva.palabras.map((p) => p.id)).toEqual(['p03-w1', 'p03-w2', 'p03-w3']);
    expect(erroresActividad('INT-10', nueva, { es: 'Encuentra' })).toEqual(['Falta la palabra 1', 'Falta la palabra 2', 'Falta la palabra 3']);
    expect(erroresActividad('INT-10', { palabras: SOPA.palabras.map((p) => ({ ...p, texto: { es: p.texto.es } })) }, { es: 'Encuentra' })).toEqual([]);
    expect(erroresActividad('INT-10', { palabras: [...SOPA.palabras.slice(0, 2), { ...SOPA.palabras[2]!, pista: { es: 'x'.repeat(501) } }] }))
      .toEqual(['La pista de la palabra 3 pasa de 500 caracteres']);
  });
});
