import { KIT_INICIAL } from '@aptio/schema/marca';
import type { DisenoPersonaje } from '@aptio/schema/personaje-ia';
import { describe, expect, it } from 'vitest';
import { imagenPersonajeKit } from './personaje-kit';

const paleta = { ...KIT_INICIAL.paleta, primario: '#0B3D91', secundario: '#2E7D6B', acento: '#F2B705' };
const MARTIN: DisenoPersonaje = { nombre: 'Martín', papel: 'Supervisor', estilo: 'plano', piel: 'muy-oscura', cabeza: { pieza: 'cabello-corto', color: 'canoso' }, ropa: { principal: 'secundario', detalle: 'primario' }, accesorio: 'lentes' };
const svg = (url: string | undefined) => decodeURIComponent(url!.replace('data:image/svg+xml,', ''));

describe('imagen del personaje del kit (SUP-432)', () => {
  it('CP-277 · el personaje armado con piezas se ve con los colores del kit, no con los marcadores', () => {
    const s = svg(imagenPersonajeKit({ url: 'https://almacen/personaje-ia.svg', diseno: MARTIN }, paleta));
    expect(s).not.toMatch(/#(0000FE|00FE00|FE0000)/i);
    // Ropa con el secundario, cuello con el primario y franja con el acento, como en la vista previa del editor.
    expect(s).toContain('fill="#2E7D6B"/><rect x="31" y="52" width="10" height="16" fill="#0B3D91"/><rect x="16" y="78" width="40" height="3" fill="#F2B705"/>');
  });

  it('CP-277 · el personaje base también toma los colores del kit; el SVG subido se muestra desde su archivo', () => {
    const s = svg(imagenPersonajeKit({ url: 'https://almacen/ana.svg', baseId: 'ana' }, paleta));
    expect(s).not.toMatch(/#(0000FE|00FE00|FE0000)/i);
    expect(s).toContain('fill="#0B3D91"');
    expect(imagenPersonajeKit({ url: 'https://almacen/propio.svg' }, paleta)).toBe('https://almacen/propio.svg');
    expect(imagenPersonajeKit({ url: 'https://almacen/x.svg', baseId: 'no-existe' }, paleta)).toBe('https://almacen/x.svg');
  });
});
