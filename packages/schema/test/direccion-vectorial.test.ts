// HU-2006 (ADR-025) · CP-232 · La dirección propuesta: Nano Banana Pro con referencias de estilo activas, Recraft en SVG
// sin ellas; Recraft guarda cómo se ajustan los colores del SVG (aplanar o derivar).
import { describe, expect, it } from 'vitest';
import { DIRECCION_BASE, direccionDesdeKit, erroresDireccion, normalizarDireccion } from '../src/ilustraciones.js';

const REF = { recursoId: '00000000-0000-4000-8000-000000000001', origen: 'cliente', licencia: 'Del cliente' };

describe('CP-232 · dirección con el estilo vectorial opcional', () => {
  it('SUP-431 · propone Nano Banana Pro por fal.ai con o sin referencias activas; Recraft solo se elige a mano', () => {
    expect(direccionDesdeKit({ estilo: 'Industrial' }).proveedor).toBe('nano-banana');
    expect(direccionDesdeKit({ estilo: 'Industrial', referenciasEstilo: [{ ...REF, activa: false }] }).proveedor).toBe('nano-banana');
    expect(direccionDesdeKit({ estilo: 'Industrial', referenciasEstilo: [{ ...REF, activa: true }] }).proveedor).toBe('nano-banana');
  });
  it('guarda el modo de tonos del SVG y rechaza uno que no existe', () => {
    expect(normalizarDireccion({ ...DIRECCION_BASE, proveedor: 'recraft', tonos: 'derivar' })).toMatchObject({ tonos: 'derivar' });
    expect(normalizarDireccion({ ...DIRECCION_BASE, proveedor: 'recraft' })).not.toHaveProperty('tonos');
    expect(erroresDireccion({ ...DIRECCION_BASE, tonos: 'pastel' })).toEqual(['Los tonos del SVG deben ser «aplanar» o «derivar»']);
    expect(erroresDireccion({ ...DIRECCION_BASE, tonos: 'aplanar' })).toEqual([]);
  });
});
