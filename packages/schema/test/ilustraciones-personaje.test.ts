// HU-2014 (ADR-025) · CP-258 · El prompt de Nano Banana Pro con el personaje del cliente: pide la misma persona de las
// referencias, agrega sus rasgos y el escenario, pide sin texto ni logos con la credencial en blanco; al rehacer, lo conserva. Sin
// personaje, el prompt no cambia.
import { describe, expect, it } from 'vitest';
import { promptNanoBanana, promptRehacerNanoBanana } from '../src/ilustraciones.js';

describe('prompt con el personaje del cliente (CP-258)', () => {
  it('con el personaje, las primeras referencias son suyas y van sus rasgos, sin logos', () => {
    const p = promptNanoBanana({ asunto: 'The main character checks a padlock on a panel.', fondo: 'light beige', personaje: { rasgos: ' Same woman: dark wavy hair,\nbeige blazer. ', conEscenario: true } });
    expect(p).toContain('The main character must be the same person as in the reference images (same face, hair, clothes and proportions). Same woman: dark wavy hair, beige blazer. Use the same setting as the reference scene, keeping its elements.');
    expect(p).toContain('New subject: The main character checks a padlock on a panel.');
    expect(p).toContain('No text, no letters, no numbers, no labels, no logos. The main character is the only person; any ID badge is blank.');
    expect(p).not.toContain('no people');
    expect(promptNanoBanana({ asunto: 'x', personaje: { rasgos: 'y', conEscenario: false } })).not.toContain('reference scene');
  });

  it('sin personaje el prompt es el de siempre', () => {
    const base = promptNanoBanana({ asunto: 'A padlock' });
    expect(base).toMatch(/^Create a new educational illustration in exactly the same visual style as the reference image\(s\)/);
    expect(base).toContain('no people.');
  });

  it('al rehacer, conserva al personaje', () => {
    expect(promptRehacerNanoBanana(['make her smile'], { conPersonaje: true })).toBe('Edit the first image: make her smile. Keep everything else, the same style and composition. Keep the main character exactly the same person as in the character references. No text, no letters, no numbers, no labels, no logos; no other people.');
    expect(promptRehacerNanoBanana(['larger'])).toContain('no people.');
  });
});
