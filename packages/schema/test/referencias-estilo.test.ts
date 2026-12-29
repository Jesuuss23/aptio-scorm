// HU-2004 (ADR-025) · CP-225 · Referencias de estilo del kit y prompt base de Nano Banana Pro (anexo HU-1805).
import { describe, expect, it } from 'vitest';
import {
  DIRECCION_BASE, erroresDireccion, erroresReferencias, MAX_REFERENCIAS_ACTIVAS, normalizarDireccion, promptNanoBanana, promptRehacerNanoBanana, referenciasActivas,
} from '../src/ilustraciones.js';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const ref = (n: number, activa = true) => ({ recursoId: id(n), origen: 'cliente', licencia: 'Del cliente', activa });

describe('CP-225 · referencias de estilo', () => {
  it('acepta hasta 3 activas con su licencia y rechaza lo demás con mensajes claros', () => {
    expect(MAX_REFERENCIAS_ACTIVAS).toBe(3);
    expect(erroresReferencias([ref(1), ref(2), ref(3), ref(4, false)])).toEqual([]);
    expect(erroresReferencias([ref(1), ref(2), ref(3), ref(4)])).toEqual(['Puede haber hasta 3 referencias activas']);
    expect(erroresReferencias([ref(1), { ...ref(1), activa: false }])).toEqual(['La referencia 2 repite una imagen']);
    expect(erroresReferencias([{ ...ref(1), licencia: ' ' }, { ...ref(2), origen: 'internet' }, { recursoId: 'x', origen: 'cliente', licencia: 'a', activa: 'si' }])).toEqual([
      'La referencia 1 necesita su licencia: quién tiene los derechos de la imagen',
      'La referencia 2 debe venir del cliente o de una ilustración aprobada',
      'La referencia 3 no indica su imagen',
      'La referencia 3 debe decir si está activa',
    ]);
    expect(erroresReferencias('x')).toEqual(['Las referencias de estilo deben ser una lista']);
    expect(referenciasActivas([ref(1), ref(2, false)]).map((r) => r.recursoId)).toEqual([id(1)]);
    expect(referenciasActivas(null)).toEqual([]);
  });

  it('la dirección admite Nano Banana Pro con fondo y suelo, y los normaliza', () => {
    const d = { ...DIRECCION_BASE, proveedor: 'nano-banana', fondo: ' light beige ', suelo: 'soil' };
    expect(erroresDireccion(d)).toEqual([]);
    expect(normalizarDireccion(d as never)).toMatchObject({ proveedor: 'nano-banana', fondo: 'light beige', suelo: 'soil' });
    expect(normalizarDireccion({ ...DIRECCION_BASE, fondo: '  ' } as never)).not.toHaveProperty('fondo');
    expect(erroresDireccion({ ...d, suelo: 'x'.repeat(61) })).toEqual(['El suelo debe ser un texto de hasta 60 caracteres']);
    expect(erroresDireccion({ ...d, proveedor: 'midjourney' })).toEqual(['El proveedor de imágenes debe ser Nano Banana Pro, Gemini 3 Pro Image, GPT Image, Recraft o Adobe Firefly']);
  });
});

describe('CP-225 · prompt base', () => {
  it('es el del anexo, con el asunto, el fondo libre a la izquierda, el suelo y sin texto ni personas', () => {
    expect(promptNanoBanana({ asunto: 'A corn kernel (Zea mays) cut in half,\nshowing the embryo.', fondo: 'white', suelo: 'soil' })).toBe(
      'Create a new educational illustration in exactly the same visual style as the reference image(s) (same hand-painted digital texture, same palette, same level of detail), but do not copy their composition. '
      + 'New subject: A corn kernel (Zea mays) cut in half, showing the embryo. Place the subject on the right two thirds of the image and leave clean empty white space on the left for text. '
      + 'Keep the same soil strip at the bottom as the reference. No text, no letters, no numbers, no labels, no people.',
    );
    const sinSuelo = promptNanoBanana({ asunto: 'a valve', notas: ['Remove: the yellow ray'] });
    expect(sinSuelo).not.toContain('strip');
    expect(sinSuelo).toContain('empty white space');
    expect(sinSuelo.endsWith('Art director notes: Remove: the yellow ray.')).toBe(true);
    expect(promptRehacerNanoBanana(['make the ear larger', 'warmer light'])).toBe('Edit the first image: make the ear larger; warmer light. Keep everything else, the same style and composition. No text, no letters, no numbers, no labels, no people.');
  });
});
