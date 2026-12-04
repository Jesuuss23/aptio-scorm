// ADR-017 · Indicaciones del diseñador al rehacer una etapa: limpieza, límites, contradicciones exactas y texto para el prompt.
import { describe, expect, it } from 'vitest';
import {
  contradiccionesIndicaciones, erroresIndicaciones, indicacionesDePantalla, indicacionesParaPrompt, LARGO_MAX_INDICACION, MAX_INDICACIONES_POR_CAMPO,
  normalizarIndicaciones, pantallasARehacer,
} from '../src/generacion.js';

describe('indicaciones de una etapa', () => {
  it('normaliza: quita espacios, entradas vacías y campos sin nada', () => {
    expect(normalizarIndicaciones({ quitar: [{ ref: ' p04 ', texto: ' normas ' }, { texto: '  ' }], conservar: [], comentario: '  ' }))
      .toEqual({ quitar: [{ ref: 'p04', texto: 'normas' }] });
  });

  it('pide al menos una indicación y respeta los límites', () => {
    expect(erroresIndicaciones({})).toEqual(['Escribe al menos una indicación o un comentario']);
    expect(erroresIndicaciones({ comentario: 'ok' })).toEqual([]);
    const muchas = Array.from({ length: MAX_INDICACIONES_POR_CAMPO + 1 }, () => ({ texto: 'x' }));
    expect(erroresIndicaciones({ agregar: muchas, quitar: [{ texto: 'x'.repeat(LARGO_MAX_INDICACION + 1) }] })).toEqual([
      `Quitar 1: hasta ${LARGO_MAX_INDICACION} caracteres`,
      `Agregar o ampliar: hasta ${MAX_INDICACIONES_POR_CAMPO} indicaciones`,
    ]);
  });

  it('detecta el mismo elemento en Conservar y en Quitar, por referencia o por texto', () => {
    expect(contradiccionesIndicaciones({
      conservar: [{ ref: 'P04', texto: 'a' }, { texto: 'El  ejemplo del candado' }, { ref: 'p07', texto: 'b' }],
      quitar: [{ ref: 'p04', texto: 'c' }, { texto: 'el ejemplo del candado' }],
    })).toEqual(['«P04» está en Conservar y en Quitar', '«El  ejemplo del candado» está en Conservar y en Quitar']);
  });

  it('arma una línea por indicación para el prompt, sin saltos dentro de cada una', () => {
    expect(indicacionesParaPrompt(undefined)).toBe('(ninguna)');
    expect(indicacionesParaPrompt({})).toBe('(ninguna)');
    expect(indicacionesParaPrompt({ quitar: [{ ref: 'p04', texto: 'la pantalla\nde normas' }], contenidoAdicional: [{ texto: 'caso real' }], comentario: 'Más corto' }))
      .toBe('- Quitar [p04]: la pantalla de normas\n- Contenido adicional: caso real\n- Comentario: Más corto');
  });
});

describe('indicaciones por pantalla (fase 3)', () => {
  const ids = ['p01', 'p02', 'p03', 'p04'];
  it('sin indicaciones generales, rehace solo las pantallas citadas en Quitar, Agregar o Contenido adicional', () => {
    expect([...pantallasARehacer({ quitar: [{ ref: 'P02', texto: 'el ícono' }], agregar: [{ ref: 'p04', texto: 'una opción' }], conservar: [{ ref: 'p01', texto: 'todo' }] }, ids)])
      .toEqual(['p02', 'p04']);
  });
  it('con una indicación general o un comentario, rehace todas menos las que solo están en Conservar', () => {
    expect([...pantallasARehacer({ comentario: 'Menos texto', conservar: [{ ref: 'p01', texto: 'la portada' }] }, ids)]).toEqual(['p02', 'p03', 'p04']);
    expect([...pantallasARehacer({ agregar: [{ ref: 'obj-2', texto: 'más casos' }] }, ids)]).toEqual(ids);
    expect([...pantallasARehacer({ conservar: [{ ref: 'p01', texto: 'x' }], quitar: [{ ref: 'p01', texto: 'el ícono' }], comentario: 'ok' }, ids)]).toEqual(ids);
  });
  it('a cada pantalla le llegan las suyas, las generales y el comentario', () => {
    const i = { quitar: [{ ref: 'p02', texto: 'el ícono' }, { ref: 'p03', texto: 'la nota' }], agregar: [{ texto: 'más contraste' }], comentario: 'Menos texto' };
    expect(indicacionesDePantalla(i, 'p02', ids)).toEqual({ quitar: [{ ref: 'p02', texto: 'el ícono' }], agregar: [{ texto: 'más contraste' }], comentario: 'Menos texto' });
    expect(indicacionesDePantalla(i, 'p01', ids)).toEqual({ agregar: [{ texto: 'más contraste' }], comentario: 'Menos texto' });
  });
});
