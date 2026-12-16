// ADR-028 · CP-295 · Las escenas del kit: hasta 3, con nombre, licencia y una zona del contenido dentro de la imagen.
import { describe, expect, it } from 'vitest';
import { type EscenaKit, erroresEscenas, escenaDePantalla, escenasDe, MAX_ESCENAS, ZONAS_ESCENA_PREDEFINIDAS } from '../src/escenas-kit.js';

const escena = (n: number, c: Partial<EscenaKit> = {}): EscenaKit => ({
  id: `e${n}`, nombre: `Oficina ${n}`, recursoId: `00000000-0000-4000-8000-00000000000${n}`, licencia: 'Del cliente',
  personaje: ZONAS_ESCENA_PREDEFINIDAS.pizarra.personaje, zona: { ...ZONAS_ESCENA_PREDEFINIDAS.pizarra.zona }, ...c,
});

describe('escenas del kit (CP-295)', () => {
  it('acepta hasta 3 escenas válidas y las zonas predefinidas', () => {
    expect(erroresEscenas([])).toEqual([]);
    expect(erroresEscenas([escena(1), escena(2, ZONAS_ESCENA_PREDEFINIDAS.derecha), escena(3, ZONAS_ESCENA_PREDEFINIDAS.izquierda)])).toEqual([]);
    expect(erroresEscenas([1, 2, 3, 4].map((n) => escena(n)))).toContain(`El kit admite hasta ${MAX_ESCENAS} escenas`);
  });

  it('rechaza zonas fuera de la imagen o muy chicas, sin nombre, sin licencia o repetidas', () => {
    expect(erroresEscenas([escena(1, { zona: { x: 60, y: 0, ancho: 50, alto: 50 } })])).toEqual(['La zona del contenido de la escena 1 se sale de la imagen']);
    expect(erroresEscenas([escena(1, { zona: { x: 0, y: 0, ancho: 20, alto: 50 } })])[0]).toMatch(/muy chica/);
    expect(erroresEscenas([escena(1, { nombre: ' ' })])).toEqual(['La escena 1 necesita un nombre']);
    expect(erroresEscenas([escena(1, { licencia: '' })])).toEqual(['La escena 1 necesita la licencia: quién tiene los derechos de la imagen']);
    expect(erroresEscenas([escena(1), escena(2, { id: 'e1' })])).toContain('La escena 2 repite el identificador de otra escena');
    expect(erroresEscenas([escena(1), escena(2, { recursoId: escena(1).recursoId })])).toContain('La escena 2 repite la imagen de otra escena');
    expect(erroresEscenas([escena(1, { personaje: 'arriba' as never })])).toEqual(['La escena 1 tiene un lado del personaje no válido']);
  });

  it('las pantallas alternan las escenas en orden; sin escenas, ninguna', () => {
    const lista = ['a', 'b', 'c'];
    expect([0, 1, 2, 3, 4].map((i) => escenaDePantalla(lista, i))).toEqual(['a', 'b', 'c', 'a', 'b']);
    expect(escenaDePantalla([], 3)).toBeNull();
    expect(escenaDePantalla(null, 0)).toBeNull();
    expect(escenasDe(null)).toEqual([]);
  });
});
