// HU-2006 (ADR-025) · CP-232 · Pruebas del código del zip (anexo B de HU-1805), pasadas de node:test a Vitest.
import { describe, expect, it } from 'vitest';

import type { ColorKit } from '../../src/etapas/vectorial/paleta-svg.js';
import { distanciaProporciones, evaluarConsistencia, medirProporciones, type Proporciones } from '../../src/etapas/vectorial/proporciones.js';

const KIT: ColorKit[] = [
  { rol: 'fondo', hex: '#F6F1E7' },
  { rol: 'estructura', hex: '#14467F' },
  { rol: 'acento', hex: '#E2762D' },
  { rol: 'detalle', hex: '#2E3A46' },
];

/** Imagen sintética: n píxeles de cada color, en orden. */
function imagen(partes: [string, number][], alfa = 255): Uint8Array {
  const total = partes.reduce((s, [, n]) => s + n, 0);
  const px = new Uint8Array(total * 4);
  let i = 0;
  for (const [hex, n] of partes) {
    const v = parseInt(hex.slice(1), 16);
    for (let k = 0; k < n; k++, i += 4) px.set([(v >> 16) & 255, (v >> 8) & 255, v & 255, alfa], i);
  }
  return px;
}

describe('medirProporciones', () => {
  it('mide la superficie por rol', () => {
    const px = imagen([
      ['#F6F1E7', 50],
      ['#14467F', 25],
      ['#E2762D', 20],
      ['#2E3A46', 5],
    ]);
    expect(medirProporciones(px, KIT)).toEqual({ fondo: 0.5, estructura: 0.25, acento: 0.2, detalle: 0.05 });
  });

  it('asigna los bordes con antialias al color del kit más cercano', () => {
    const px = imagen([
      ['#14467F', 9],
      ['#17497F', 1], // mezcla de borde, casi azul
    ]);
    expect(medirProporciones(px, KIT).estructura).toBe(1);
  });

  it('usa mapaRoles para los tonos derivados', () => {
    // Un azul muy claro derivado, más cerca del crema que del azul.
    const px = imagen([['#C9D6EA', 10]]);
    expect(medirProporciones(px, KIT).fondo).toBe(1);
    const mapa = new Map([['#C9D6EA', 'estructura' as const]]);
    expect(medirProporciones(px, KIT, mapa).estructura).toBe(1);
  });

  it('ignora los píxeles transparentes', () => {
    const px = new Uint8Array([...imagen([['#14467F', 1]]), ...imagen([['#E2762D', 3]], 0)]);
    expect(medirProporciones(px, KIT).estructura).toBe(1);
  });
});

describe('evaluarConsistencia', () => {
  // Reparto medido en la tercera ilustración de la prueba (modo aplanar, 256 px).
  const muestra: Proporciones = { fondo: 0.4692, estructura: 0.2662, acento: 0.232, detalle: 0.0327 };

  it('acepta una imagen con reparto parecido', () => {
    const parecida: Proporciones = { fondo: 0.44, estructura: 0.3, acento: 0.23, detalle: 0.03 };
    const [r] = evaluarConsistencia(muestra, [{ id: 'p2', proporciones: parecida }]);
    expect(r!.estado).toBe('ok');
  });

  it('marca para revisar una inversión de roles', () => {
    // Lo que pasó entre la primera y la segunda imagen: el naranja pasa a ser estructura.
    const invertida: Proporciones = { fondo: 0.3, estructura: 0.15, acento: 0.5, detalle: 0.05 };
    const [r] = evaluarConsistencia(muestra, [{ id: 'p3', proporciones: invertida }]);
    expect(r!.estado).toBe('revisar');
    expect(r!.motivos[0]).toMatch(/acento 23\.2 % → 50\.0 %/);
  });

  it('aplica límites absolutos por rol', () => {
    const sinRiesgo: Proporciones = { fondo: 0.48, estructura: 0.49, acento: 0.01, detalle: 0.02 };
    const [r] = evaluarConsistencia(muestra, [{ id: 'p4', proporciones: sinRiesgo }], {
      umbral: 1,
      limites: { acento: { min: 0.03, max: 0.25 } },
    });
    expect(r!.estado).toBe('revisar');
    expect(r!.motivos[0]).toMatch(/acento ocupa 1\.0 %, por debajo del mínimo 3\.0 %/);
  });

  it('distancia 0 entre iguales y 1 entre opuestos', () => {
    const a: Proporciones = { fondo: 1, estructura: 0, acento: 0, detalle: 0 };
    const b: Proporciones = { fondo: 0, estructura: 0, acento: 1, detalle: 0 };
    expect(distanciaProporciones(a, a)).toBe(0);
    expect(distanciaProporciones(a, b)).toBe(1);
  });
});
