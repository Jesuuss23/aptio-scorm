import { describe, expect, it } from 'vitest';
import type { EtapaGeneracion } from '../api';
import { avisoGeneracionDetenida, avisoMaterialDetenido, claveEspera, enEspera, textoSubida } from './progreso';

const T0 = Date.parse('2026-12-15T20:00:00.000Z');
const min = (n: number) => T0 + n * 60_000;
const etapa = (orden: number, estado: EtapaGeneracion['estado']) => ({ etapa: 'ILUSTRACIONES', orden, estado, detalle: null, inicio: null, fin: null, costoUsd: 0 }) as EtapaGeneracion;

describe('avance visible (SUP-434, SUP-435)', () => {
  it('CP-281 · la subida dice el archivo, cuál de cuántos y el porcentaje; luego verifica y agrega', () => {
    expect(textoSubida({ nombre: 'manual.pdf', indice: 1, total: 1, paso: 'subiendo', fraccion: null })).toBe('Subiendo «manual.pdf»…');
    expect(textoSubida({ nombre: 'manual.pdf', indice: 2, total: 3, paso: 'subiendo', fraccion: 0.456 })).toBe('Subiendo «manual.pdf» (2 de 3) · 46 %');
    expect(textoSubida({ nombre: 'manual.pdf', indice: 1, total: 1, paso: 'verificando', fraccion: null })).toBe('Verificando «manual.pdf»…');
    expect(textoSubida({ nombre: 'manual.pdf', indice: 1, total: 2, paso: 'agregando', fraccion: null })).toBe('Agregando «manual.pdf» al proyecto (1 de 2)…');
  });

  it('CP-281 · el material en cola más de 2 minutos avisa qué hacer; leyendo o listo, no', () => {
    const creadoEn = new Date(T0).toISOString();
    expect(avisoMaterialDetenido({ estado: 'pendiente', creadoEn }, min(1))).toBeNull();
    expect(avisoMaterialDetenido({ estado: 'pendiente', creadoEn }, min(5))).toMatch(/^Lleva 5 minutos en cola sin empezar.*quítalo y vuelve a subirlo/);
    expect(avisoMaterialDetenido({ estado: 'procesando', creadoEn }, min(30))).toBeNull();
    expect(avisoMaterialDetenido({ estado: 'listo', creadoEn }, min(30))).toBeNull();
  });

  it('CP-280 · la generación en espera sin etapa trabajando avisa a los 2 minutos que se cancele y continúe', () => {
    const atascada = { estado: 'EN_COLA' as const, etapas: [etapa(4, 'COMPLETADO'), etapa(5, 'EN_COLA')] };
    expect(enEspera(atascada)).toBe(true);
    expect(avisoGeneracionDetenida(atascada, T0, min(1))).toBeNull();
    expect(avisoGeneracionDetenida(atascada, T0, min(3))).toMatch(/^La generación lleva 3 minutos en espera sin arrancar\. Pulsa Cancelar y luego Continuar/);
    // Trabajando o esperando una revisión no es estar detenida.
    const trabajando = { estado: 'EN_CURSO' as const, etapas: [etapa(5, 'EN_CURSO')] };
    expect(avisoGeneracionDetenida(trabajando, T0, min(30))).toBeNull();
    expect(avisoGeneracionDetenida({ estado: 'EN_REVISION', etapas: [etapa(5, 'EN_REVISION')] }, T0, min(30))).toBeNull();
    // Si cambia el estado, el tiempo vuelve a contar.
    expect(claveEspera({ id: 'g', ...atascada })).not.toBe(claveEspera({ id: 'g', ...atascada, etapas: [etapa(4, 'COMPLETADO'), etapa(5, 'COMPLETADO')] }));
  });
});
