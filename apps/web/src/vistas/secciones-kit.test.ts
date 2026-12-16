// SUP-439 · CP-285 · Las secciones del kit: cuáles empiezan abiertas y cómo se recuerdan.
import { describe, expect, it } from 'vitest';
import { abiertasPorDefecto, alternar, leerAbiertas, SECCIONES_KIT, todas, todasAbiertas } from './secciones-kit';

describe('secciones del kit de marca', () => {
  it('son 8 y solo «Identidad» empieza abierta', () => {
    expect(SECCIONES_KIT).toHaveLength(8);
    const a = abiertasPorDefecto();
    expect(
      Object.entries(a)
        .filter(([, v]) => v)
        .map(([k]) => k),
    ).toEqual(['identidad']);
  });

  it('recuerda lo guardado y descarta lo roto o desconocido', () => {
    expect(leerAbiertas(JSON.stringify({ voces: true, identidad: false, otra: true })).voces).toBe(true);
    expect(leerAbiertas(JSON.stringify({ identidad: false })).identidad).toBe(false);
    expect(leerAbiertas('{roto')).toEqual(abiertasPorDefecto());
    expect(leerAbiertas('[1]')).toEqual(abiertasPorDefecto());
    expect(leerAbiertas(JSON.stringify({ voces: 'sí' })).voces).toBe(false);
    expect(leerAbiertas(null)).toEqual(abiertasPorDefecto());
  });

  it('abre, cierra y abre o cierra todas', () => {
    const a = alternar(abiertasPorDefecto(), 'voces');
    expect(a.voces).toBe(true);
    expect(alternar(a, 'voces').voces).toBe(false);
    expect(alternar(a, 'voces', true).voces).toBe(true);
    expect(todasAbiertas(todas(true))).toBe(true);
    expect(todasAbiertas(a)).toBe(false);
    expect(Object.values(todas(false)).some(Boolean)).toBe(false);
  });
});
