// HU-2001 (ADR-026) · CP-211 · Catálogo del nivel de calidad: el estándar conserva lo de hoy, el curso manda sobre el
// kit y el costo sube con el nivel.
import { describe, expect, it } from 'vitest';
import { CATALOGO_CALIDAD, COSTO_TEXTO_SCORM_ESTANDAR, costoTextoPorNivel, esNivelCalidad, NIVELES_CALIDAD, nivelEfectivo, origenNivel } from '../src/nivel-calidad.js';

describe('CP-211 · nivel de calidad', () => {
  it('el estándar no cambia nada: esfuerzo del entorno, 3 intentos y sin segunda pasada', () => {
    expect(CATALOGO_CALIDAD.estandar.texto).toEqual({ esfuerzo: null, intentos: 3, segundaPasada: false, maxTokensMinimo: 16_000 });
    expect(CATALOGO_CALIDAD.estandar.factorCostoTexto).toBe(1);
  });

  it('cada nivel pide más que el anterior en texto, imágenes y avatar', () => {
    const [e, a, m] = NIVELES_CALIDAD.map((n) => CATALOGO_CALIDAD[n]);
    expect(a!.texto.esfuerzo).toBe('high');
    expect(m!.texto).toMatchObject({ esfuerzo: 'max', intentos: 5, segundaPasada: true });
    expect(e!.texto.maxTokensMinimo).toBeLessThan(a!.texto.maxTokensMinimo);
    expect(a!.texto.maxTokensMinimo).toBeLessThan(m!.texto.maxTokensMinimo);
    expect([e!.ilustraciones.propuestas, a!.ilustraciones.propuestas, m!.ilustraciones.propuestas]).toEqual([1, 2, 3]);
    expect(m!.ilustraciones.resolucion).toBe('4K');
    expect([e!.avatar.modelo, a!.avatar.modelo]).toEqual(['standard', 'pro']);
  });

  it('el nivel del curso manda; si no tiene, el del kit; si no, el estándar', () => {
    expect(nivelEfectivo('maximo', 'alto')).toBe('maximo');
    expect(nivelEfectivo(null, 'alto')).toBe('alto');
    expect(nivelEfectivo(undefined, undefined)).toBe('estandar');
    // Un valor desconocido no se usa: se cae al siguiente.
    expect(nivelEfectivo('premium', 'alto')).toBe('alto');
    expect(origenNivel(null, 'alto')).toBe('cliente');
    expect(origenNivel('alto', 'alto')).toBe('curso');
    expect(origenNivel(null, null)).toBe('defecto');
    expect(esNivelCalidad('alto')).toBe(true);
    expect(esNivelCalidad('ALTO')).toBe(false);
  });

  it('el costo de texto por SCORM sube con el nivel y parte de las conexiones de texto', () => {
    expect(COSTO_TEXTO_SCORM_ESTANDAR).toBe(3.2);
    const c = costoTextoPorNivel();
    expect(c.estandar).toBe(3.2);
    expect(c.alto).toBeGreaterThan(c.estandar);
    expect(c.maximo).toBeGreaterThan(c.alto);
    expect(costoTextoPorNivel(1)).toEqual({ estandar: 1, alto: 1.6, maximo: 3.5 });
  });
});
