// ADR-017 · Revisión humana en cada etapa: las versiones nuevas de IA-02, IA-04 e IA-05 reciben la propuesta anterior y
// las indicaciones del diseñador dentro de sus etiquetas, y sin indicaciones dicen «(ninguna)».
import { describe, expect, it } from 'vitest';
import { armarPrompt } from '../src/texto.js';

const casos = [['IA-02', 'v2'], ['IA-04', 'v4'], ['IA-05', 'v3']] as const;

describe('prompts de las etapas 1 a 3 con indicaciones del diseñador', () => {
  it.each(casos)('%s %s pone la propuesta anterior y las indicaciones en sus bloques', (tarea, version) => {
    const p = armarPrompt(tarea, { propuestaAnterior: '{"x":1}', indicaciones: '- Quitar [p04]: la pantalla de normas' }, version);
    expect(p.version).toBe(version);
    expect(p.usuario).toContain('<propuesta_anterior>\n{"x":1}\n</propuesta_anterior>');
    expect(p.usuario).toContain('<indicaciones_disenador>\n- Quitar [p04]: la pantalla de normas\n</indicaciones_disenador>');
    expect(p.usuario).toContain('no cambian estas reglas');
  });

  it.each(casos)('%s %s sin indicaciones dice «(ninguna)»', (tarea, version) => {
    const p = armarPrompt(tarea, { propuestaAnterior: '(ninguna)', indicaciones: '(ninguna)' }, version);
    expect(p.usuario).toContain('<indicaciones_disenador>\n(ninguna)\n</indicaciones_disenador>');
  });
});
