// HU-2013 (ADR-025) · CP-254 · Las tomas de la ficha del personaje: 4 tomas con su proporción, el escenario solo en el
// plano medio y en su escenario, sin texto, a 2K; el estado sale de las tomas y el personaje solo se usa con la ficha
// aprobada.
import { describe, expect, it } from 'vitest';
import { COSTO_FICHA_USD, ENDPOINT_FICHA, entradaToma, estadoDeTomas, promptToma, puedeUsarPersonaje, TOMAS_FICHA } from '../src/ficha-personaje.js';

const p = { descripcionPrompt: ' Same woman: dark wavy hair, beige blazer. ' };
const urls = { personaje: ['https://a/1.png', 'https://a/2.png', 'https://a/3.png'], escenario: 'https://a/escena.png' };

describe('ficha del personaje (CP-254)', () => {
  it('son 4 tomas de Nano Banana Pro a 2K; el escenario va solo en el plano medio y en su escenario', () => {
    expect(TOMAS_FICHA).toEqual(['frente', 'plano_medio', 'perfil', 'escenario']);
    expect(COSTO_FICHA_USD).toBe(0.6);
    const e = Object.fromEntries(TOMAS_FICHA.map((t) => [t, entradaToma(t, p, urls)]));
    for (const t of TOMAS_FICHA) {
      expect(e[t]!.endpoint).toBe(ENDPOINT_FICHA);
      expect(e[t]!.entrada).toMatchObject({ resolution: '2K', num_images: 1, output_format: 'png' });
      expect(e[t]!.entrada.prompt).toContain('Same woman: dark wavy hair, beige blazer.');
      expect(e[t]!.entrada.prompt).toContain('No text, no letters, no logos.');
    }
    expect(e.frente!.entrada.image_urls).toEqual(['https://a/1.png', 'https://a/2.png']);
    expect(e.perfil!.entrada.aspect_ratio).toBe('3:4');
    expect(e.plano_medio!.entrada.image_urls).toEqual(['https://a/1.png', 'https://a/2.png', 'https://a/escena.png']);
    expect(e.plano_medio!.entrada.aspect_ratio).toBe('16:9');
    expect(e.plano_medio!.entrada.prompt).toContain('mouth closed');
    expect(e.escenario!.entrada.prompt).toContain('same setting as the setting reference');
  });

  it('sin escenario en el kit, no se pide el del modelo', () => {
    const sin = entradaToma('escenario', p, { personaje: ['https://a/1.png'], escenario: null });
    expect(sin.entrada.image_urls).toEqual(['https://a/1.png']);
    expect(sin.entrada.prompt).not.toContain('setting reference');
    expect(promptToma('plano_medio', p, false)).toContain('Plain light background.');
  });

  it('el estado sale de las tomas y el personaje solo se usa con la ficha aprobada', () => {
    expect(estadoDeTomas([{ estado: 'LISTA' }, { estado: 'GENERANDO' }, { estado: 'ERROR' }])).toBe('GENERANDO');
    expect(estadoDeTomas([{ estado: 'LISTA' }, { estado: 'ERROR' }])).toBe('ERROR');
    expect(estadoDeTomas([{ estado: 'LISTA' }, { estado: 'LISTA' }])).toBe('PROPUESTA');
    expect(puedeUsarPersonaje(null)).toBe(false);
    expect(puedeUsarPersonaje({ fichaAprobada: false })).toBe(false);
    expect(puedeUsarPersonaje({ fichaAprobada: true })).toBe(true);
  });
});
