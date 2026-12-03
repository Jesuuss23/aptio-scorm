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

describe('IA-21 · verificación de las indicaciones (fase 2)', () => {
  it('pone las indicaciones numeradas, las dos propuestas y el contexto en sus bloques', () => {
    const p = armarPrompt('IA-21', {
      cliente: { nombre: 'Minera Andina' }, etapa: 'Objetivos y estructura', indicaciones: '1. Quitar [p04]: la historia',
      propuestaAnterior: '{"a":1}', propuestaNueva: '{"a":2}', contexto: '{"objetivos":[]}',
    }, 'v1');
    expect(p).toMatchObject({ tarea: 'IA-21', version: 'v1', variableModelo: 'ANTHROPIC_MODEL_TEXTO', maxTokens: 4000 });
    expect(p.usuario).toContain('la etapa «Objetivos y estructura»');
    expect(p.usuario).toContain('<indicaciones_disenador>\n1. Quitar [p04]: la historia\n</indicaciones_disenador>');
    expect(p.usuario).toContain('<propuesta_anterior>\n{"a":1}\n</propuesta_anterior>');
    expect(p.usuario).toContain('<propuesta_nueva>\n{"a":2}\n</propuesta_nueva>');
    expect(p.usuario).toContain('{"objetivos":[]}');
    expect(p.sistema).toContain('Minera Andina');
  });
});
