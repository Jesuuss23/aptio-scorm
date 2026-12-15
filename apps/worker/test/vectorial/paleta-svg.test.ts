// HU-2006 (ADR-025) · CP-232 · Pruebas del código del zip (anexo B de HU-1805), pasadas de node:test a Vitest.
import { describe, expect, it } from 'vitest';

import { normalizarPaletaSvg, type ColorKit } from '../../src/etapas/vectorial/paleta-svg.js';

// Kit de ejemplo de la prueba del 12/12/2026, con los roles propuestos.
const KIT: ColorKit[] = [
  { rol: 'fondo', hex: '#F6F1E7' },
  { rol: 'estructura', hex: '#14467F' },
  { rol: 'acento', hex: '#E2762D' },
  { rol: 'detalle', hex: '#2E3A46' },
];

// Colores tal como los devolvió Recraft en la tercera ilustración.
const svgRecraft = (extra = '') => `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1170" width="1344" height="768" preserveAspectRatio="none">
<path fill="rgb(245,243,238)" d="M0 0h10v10z"/>
<path fill="rgb(22,74,138)" d="M0 0h10v10z"/>
<path fill="rgb(233,120,42)" d="M0 0h10v10z"/>
<path fill="rgb(25,25,26)" d="M0 0h10v10z"/>
<path fill="rgb(129,157,192)" d="M0 0h10v10z"/>
<path fill="rgb(142,71,30)" d="M0 0h10v10z"/>
${extra}</svg>`;

const fills = (svg: string) => [...svg.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]);

describe('normalizarPaletaSvg', () => {
  it('lleva los colores parecidos al hex exacto del kit', () => {
    const r = normalizarPaletaSvg(svgRecraft(), KIT);
    const [crema, azul, naranja] = fills(r.svg);
    expect(crema).toBe('#F6F1E7');
    expect(azul).toBe('#14467F');
    expect(naranja).toBe('#E2762D');
    expect(r.cambios.find((c) => c.original === '#164A8A')?.clase).toBe('ajustado');
  });

  it('manda el casi negro al grafito y lo reporta fuera de paleta', () => {
    const r = normalizarPaletaSvg(svgRecraft(), KIT);
    expect(fills(r.svg)[3]).toBe('#2E3A46');
    expect(r.fueraDePaleta).toEqual(['#19191A']);
  });

  it('en modo aplanar, conserva el contraste: contornos oscuros a grafito, brillos claros a crema', () => {
    // En distancia pura el azul claro iría al naranja. Y si cada sombra fuera a
    // su color de familia, los contornos naranja oscuro desaparecerían sobre el
    // naranja y la máquina quedaría como una mancha.
    const r = normalizarPaletaSvg(svgRecraft(), KIT, { tonos: 'aplanar' });
    const [, , , , azulClaro, naranjaOscuro] = fills(r.svg);
    expect(azulClaro).toBe('#F6F1E7');
    expect(naranjaOscuro).toBe('#2E3A46');
    // El rol sigue al color final, no a la familia de origen.
    expect(r.cambios.find((c) => c.original === '#8E471E')?.rol).toBe('detalle');
    expect(r.mapaRoles.get('#2E3A46')).toBe('detalle');
  });

  it('en modo aplanar, un tono cercano al color base se queda en el color base', () => {
    const extra = '<path fill="rgb(232,156,97)"/>'; // naranja claro de Recraft
    const r = normalizarPaletaSvg(svgRecraft(extra), KIT, { tonos: 'aplanar' });
    expect(fills(r.svg)[6]).toBe('#E2762D');
  });

  it('en modo derivar, conserva la luminosidad con el tono del kit', () => {
    const r = normalizarPaletaSvg(svgRecraft(), KIT, { tonos: 'derivar' });
    const azulClaro = fills(r.svg)[4];
    expect(azulClaro).not.toBe('#14467F');
    const cambio = r.cambios.find((c) => c.original === '#819DC0');
    expect(cambio?.clase).toBe('tono');
    expect(cambio?.rol).toBe('estructura');
    // Todo color resultante está en el kit o en mapaRoles.
    for (const f of fills(r.svg)) expect(r.mapaRoles.has(f!)).toBeTruthy();
  });

  it('no toca none, currentColor ni referencias a degradados', () => {
    const extra = '<path fill="none" stroke="currentColor"/><rect fill="url(#g)"/>';
    const r = normalizarPaletaSvg(svgRecraft(extra), KIT);
    expect(r.svg.includes('fill="none"')).toBeTruthy();
    expect(r.svg.includes('stroke="currentColor"')).toBeTruthy();
    expect(r.svg.includes('fill="url(#g)"')).toBeTruthy();
  });

  it('normaliza también colores en style y en stop-color', () => {
    const extra = '<rect style="fill:#164a8a;opacity:1"/><stop stop-color="rgb(233,120,42)"/>';
    const r = normalizarPaletaSvg(svgRecraft(extra), KIT);
    expect(r.svg.includes('style="fill:#14467F;opacity:1"')).toBeTruthy();
    expect(r.svg.includes('stop-color="#E2762D"')).toBeTruthy();
  });

  it('retira el manifiesto C2PA, porque la edición invalida su firma', () => {
    const conC2pa = svgRecraft()
      .replace('<svg ', '<svg xmlns:c2pa="http://c2pa.org/manifest" ')
      .replace('>\n', '><metadata><c2pa:manifest>AAAA</c2pa:manifest></metadata>\n');
    const r = normalizarPaletaSvg(conC2pa, KIT);
    expect(r.c2pa).toBe('retirado');
    expect(!r.svg.includes('c2pa')).toBeTruthy();
  });

  it('cambia preserveAspectRatio none por slice y reporta el aspecto', () => {
    const r = normalizarPaletaSvg(svgRecraft(), KIT);
    expect(r.svg.includes('preserveAspectRatio="xMidYMid slice"')).toBeTruthy();
    expect(r.aspecto).toBe(1.75);
    const sin = normalizarPaletaSvg(svgRecraft(), KIT, { ajustarAspecto: false });
    expect(sin.svg.includes('preserveAspectRatio="none"')).toBeTruthy();
  });

  it('es idempotente', () => {
    const una = normalizarPaletaSvg(svgRecraft(), KIT, { tonos: 'derivar' }).svg;
    const dos = normalizarPaletaSvg(una, KIT, { tonos: 'derivar' }).svg;
    expect(dos).toBe(una);
  });

  it('rechaza un kit vacío o con colores inválidos', () => {
    expect(() => normalizarPaletaSvg(svgRecraft(), [])).toThrow('El kit no tiene colores');
    expect(() => normalizarPaletaSvg(svgRecraft(), [{ rol: 'fondo', hex: 'crema' }])).toThrow('Color de kit inválido: crema');
  });
});
