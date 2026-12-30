// SUP-471 (CP-388) · El kit listo de calidad alta con personaje propio pasa las mismas reglas que la API al guardarlo.
import { describe, expect, it } from 'vitest';
import { erroresKitListo, escenasKitListo, KIT_LISTO, personajeKitListo } from '../src/kit-listo.js';
import { modoPersonajeDe } from '../src/modo-personaje.js';
import { CATALOGO_CALIDAD, NIVELES_CALIDAD } from '../src/nivel-calidad.js';

describe('kit listo de calidad alta con personaje propio', () => {
  it('CP-388 · pasa las reglas de paleta, tipografías, dirección de arte, personaje y escenas', () => {
    expect(erroresKitListo()).toEqual([]);
  });

  it('CP-388 · pide calidad alta y la ilustración como fondo, y nada de lo que usa un curso pasa por fal (SUP-474)', () => {
    expect(NIVELES_CALIDAD).toContain(KIT_LISTO.nivelCalidad);
    expect(KIT_LISTO.nivelCalidad).toBe('alto');
    expect(CATALOGO_CALIDAD.alto.avatar.modelo).toBe('pro');
    expect(modoPersonajeDe(KIT_LISTO.modoPersonaje)).toEqual({ modo: 'narrador', zona: 'izquierda', fondo: 'recortado' });
    expect(KIT_LISTO.direccionArte.proveedor).toBe('gemini-image');
    expect(KIT_LISTO.referenciasEstilo.length).toBeGreaterThan(0);
    expect(KIT_LISTO.voces.es.proveedor).toBe('google');
    expect(KIT_LISTO.direccionArte.fondo.trim()).not.toBe('');
  });

  it('CP-388 · el personaje nace con la ficha sin aprobar, sin persona real y con los logos como capa', () => {
    const p = personajeKitListo(['a', 'b']);
    expect(p.fichaAprobada).toBe(false);
    expect(p.derechos).toMatchObject({ licencia: 'propio', basadoEnPersonaReal: false });
    expect(p.logosComoCapa).toBe(true);
    expect(p.referencias.map((r) => r.vista)).toEqual(['cuerpo_entero', 'frente']);
    expect(escenasKitListo(['x', 'y']).map((e) => [e.id, e.personaje, e.recursoId])).toEqual([['oficina', 'izquierda', 'x'], ['estudio', 'derecha', 'y']]);
  });
});
