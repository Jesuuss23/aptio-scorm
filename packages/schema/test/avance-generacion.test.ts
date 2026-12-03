// SUP-373 · El avance de la generación cuenta solo las etapas habilitadas: con Ilustraciones sin ejecutor llega a 100 %.
import { describe, expect, it } from 'vitest';
import { avanceGeneracion, DETALLE_PROXIMAMENTE, ETAPAS } from '../src/generacion.js';

const etapas = (hechas: number, proximamente: string[] = []) =>
  ETAPAS.map((etapa, i) => ({
    etapa,
    estado: i < hechas && !proximamente.includes(etapa) ? 'COMPLETADO' : 'EN_COLA',
    detalle: proximamente.includes(etapa) ? { texto: DETALLE_PROXIMAMENTE } : null,
  }));

describe('avanceGeneracion', () => {
  it('con Ilustraciones en espera y el resto hecho llega a 100 % (antes se quedaba en 91 % o en 73 %)', () => {
    expect(avanceGeneracion(etapas(11, ['ILUSTRACIONES']))).toBe(100);
  });

  it('8 de las 10 habilitadas dan 80 %; sin etapas en espera divide entre las 11', () => {
    expect(avanceGeneracion(etapas(9, ['ILUSTRACIONES']))).toBe(80);
    expect(avanceGeneracion(etapas(8))).toBe(73);
  });

  it('cuenta solo COMPLETADO y acepta etapas sin detalle', () => {
    expect(avanceGeneracion([{ estado: 'COMPLETADO' }, { estado: 'ERROR', detalle: { texto: 'falló' } }, { estado: 'EN_CURSO' }])).toBe(33);
  });

  it('sin etapas habilitadas da 0', () => {
    expect(avanceGeneracion([])).toBe(0);
    expect(avanceGeneracion([{ estado: 'EN_COLA', detalle: { texto: DETALLE_PROXIMAMENTE } }])).toBe(0);
  });
});
