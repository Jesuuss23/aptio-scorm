// HU-2007 (ADR-025) · CP-235 · Voces del kit con Eleven v4: las voces de Aptio por defecto y la cadena que se prueba en orden.
import { describe, expect, it } from 'vitest';
import { cadenaDeVoces, PROVEEDORES_VOZ_KIT, VOCES_APTIO } from '../src/voz.js';

describe('CP-235 · voces del kit', () => {
  it('Roxas, Mark y Aria por defecto, con 0,9 en cursos y 1 en videos', () => {
    expect(VOCES_APTIO).toMatchObject({ principal: { id: 's5zKfpvYZTWsQohmzZSj' }, respaldo: { id: 'ztwZnGFc2Casuvd49Dzj' }, ultimoRecurso: { id: 'Aria' }, velocidadCursos: 0.9, velocidadVideos: 1 });
    expect(PROVEEDORES_VOZ_KIT).toContain('eleven-v4');
  });
  it('la cadena va en orden, sin repetidas ni vacías', () => {
    expect(cadenaDeVoces({ voz: 'A', respaldo: 'B', ultimoRecurso: 'Aria' })).toEqual(['A', 'B', 'Aria']);
    expect(cadenaDeVoces({ voz: 'A', respaldo: 'A', ultimoRecurso: ' ' })).toEqual(['A']);
    expect(cadenaDeVoces({ voz: 'A' })).toEqual(['A']);
  });
});
