// ADR-027 · CP-287 · El modo del personaje en el kit: lo de siempre, qué impide guardarlo y su costo.
import { describe, expect, it } from 'vitest';
import { costoClipsCursoUsd, costoClipsPorMinutoUsd, erroresModoPersonaje, MODO_PERSONAJE_POR_DEFECTO, modoPersonajeDe } from '../src/modo-personaje.js';

describe('modo del personaje (ADR-027)', () => {
  it('un kit sin modo usa el narrador animado con el contenido a la izquierda', () => {
    expect(modoPersonajeDe(null)).toEqual(MODO_PERSONAJE_POR_DEFECTO);
    expect(modoPersonajeDe({ modo: 'otro', zona: 'centro' })).toEqual({ modo: 'narrador', zona: 'izquierda', fondo: 'recortado' });
    expect(modoPersonajeDe({ modo: 'cliente', zona: 'arriba' })).toEqual({ modo: 'cliente', zona: 'arriba', fondo: 'recortado' });
    // ADR-031 · El clip con su fondo se conserva; un valor desconocido vuelve a «solo el personaje».
    expect(modoPersonajeDe({ modo: 'cliente', zona: 'arriba', fondo: 'video' }).fondo).toBe('video');
    expect(modoPersonajeDe({ modo: 'cliente', zona: 'arriba', fondo: 'otro' }).fondo).toBe('recortado');
    expect(erroresModoPersonaje({ modo: 'cliente', zona: 'izquierda', fondo: 'otro' }, true)).toEqual(['Elige el fondo del clip: solo el personaje o con su fondo']);
  });

  it('el personaje del cliente en video pide su ficha aprobada', () => {
    expect(erroresModoPersonaje({ modo: 'cliente', zona: 'izquierda' }, false)).toEqual(['Para usar el personaje del cliente en video, primero aprueba su ficha']);
    expect(erroresModoPersonaje({ modo: 'cliente', zona: 'izquierda' }, true)).toEqual([]);
    expect(erroresModoPersonaje({ modo: 'narrador', zona: 'abajo' }, false)).toEqual([]);
    expect(erroresModoPersonaje({ modo: 'x', zona: 'y' }, true)).toHaveLength(2);
    expect(erroresModoPersonaje('nada', true)).toHaveLength(1);
  });

  it('el costo es por segundo de narración, según el modelo', () => {
    expect(costoClipsPorMinutoUsd('standard')).toBe(3.37);
    expect(costoClipsPorMinutoUsd('pro')).toBe(6.9);
    // Un curso de 6 minutos narrados (360 s) en Standard y en Pro.
    expect(costoClipsCursoUsd([120, 120, 120], 'standard')).toBe(20.23);
    expect(costoClipsCursoUsd([120, 120, 120], 'pro')).toBe(41.4);
    expect(costoClipsCursoUsd([-3, 10], 'standard')).toBe(0.56);
  });
});
