// HU-1829 · Diálogo con el personaje (INT-09): el esquema del curso lo acepta en una pantalla con personaje y las
// reglas adicionales rechazan los diálogos sin personaje, con nodos que no existen, con vueltas o demasiado largos.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { erroresCurso, erroresDialogo, MAX_NODOS_DIALOGO, type DatosDialogoRevisar } from '../src/index.js';

type Libre = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const curso: Libre = JSON.parse(readFileSync(new URL('../../ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));
const pantallas = (c: Libre): Libre[] => c.modulos.flatMap((m: Libre) => m.capsulas.flatMap((k: Libre) => k.pantallas));

const turno = (id: string, siguientes: (string | undefined)[]) => ({
  id, dice: { es: `Turno ${id}` },
  respuestas: siguientes.map((s, i) => ({ id: `${id}-${i}`, texto: { es: `Respuesta ${i}` }, reaccion: { es: 'Bien' }, puntaje: i ? 0 : 100, ...(s ? { siguienteId: s } : {}) })),
});
const dialogo = (extra: object = {}) => ({ personajeId: 'p09-ana', nombre: 'Ana', inicioId: 't1', nodos: [turno('t1', ['t2', 't2']), turno('t2', [undefined, undefined])], ...extra });

/** El curso LOTO con un diálogo en la pantalla de Ana (p09). */
function conDialogo(datos: object, sinPersonaje = false): Libre {
  const c = structuredClone(curso);
  const p = pantallas(c).find((x) => x.id === 'p09');
  if (sinPersonaje) p.bloques = p.bloques.filter((b: Libre) => b.tipo !== 'personaje');
  p.bloques.push({ id: 'p09-dialogo', tipo: 'interaccion', interaccion: { tipo: 'INT-09', modo: 'formativa', instruccion: { es: 'Conversa con Ana' }, datos } });
  return c;
}
const conPantalla = (bloques: { id: string; tipo: string }[]) => ({ bloques });
const ANA = conPantalla([{ id: 'ana', tipo: 'personaje' }]);

describe('HU-1829 · diálogo con el personaje en el esquema del curso', () => {
  it('el curso con un diálogo en una pantalla con personaje es válido', () => {
    expect(erroresCurso(conDialogo(dialogo()))).toEqual([]);
  });

  it('rechaza un diálogo sin personaje en la pantalla, con un personaje de otra pantalla o con una sola respuesta', () => {
    expect(erroresCurso(conDialogo(dialogo(), true)).join(' ')).toContain('el diálogo necesita un personaje en la pantalla');
    expect(erroresCurso(conDialogo(dialogo({ personajeId: 'p03-ana' }))).join(' ')).toContain('personajeId "p03-ana" no es un personaje de la pantalla');
    const corta = dialogo();
    corta.nodos[1]!.respuestas = corta.nodos[1]!.respuestas.slice(0, 1);
    expect(erroresCurso(conDialogo(corta)).length).toBeGreaterThan(0);
  });

  it('rechaza un inicio o un siguiente que no existen', () => {
    const d: DatosDialogoRevisar = { inicioId: 'x', nodos: [turno('t1', ['t9', undefined])] };
    expect(erroresDialogo(d, ANA, 'r')).toEqual(['inicioId inexistente en r', 'siguienteId inexistente "t9" en r']);
  });

  it('rechaza las vueltas a un turno ya dicho', () => {
    const d: DatosDialogoRevisar = { inicioId: 't1', nodos: [turno('t1', ['t2', undefined]), turno('t2', ['t1', undefined])] };
    expect(erroresDialogo(d, ANA, 'r')).toEqual(['el diálogo vuelve a la situación "t1" en r']);
  });

  it(`cabe en ${MAX_NODOS_DIALOGO} turnos y 4 de profundidad`, () => {
    const cadena = (n: number) => Array.from({ length: n }, (_, i) => turno(`t${i + 1}`, [i + 1 < n ? `t${i + 2}` : undefined, undefined]));
    expect(erroresDialogo({ inicioId: 't1', nodos: cadena(4) }, ANA, 'r')).toEqual([]);
    expect(erroresDialogo({ inicioId: 't1', nodos: cadena(5) }, ANA, 'r')).toEqual(['el diálogo tiene 5 de profundidad; como mucho 4 en r']);
    expect(erroresDialogo({ inicioId: 't1', nodos: cadena(9) }, ANA, 'r')[0]).toBe('el diálogo tiene 9 situaciones; como mucho 8 en r');
  });
});
