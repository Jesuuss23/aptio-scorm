// ADR-017 · Fase 2 (IA-21): reglas propias de la verificación con un proveedor real.
import { numerarIndicaciones } from '@aptio/schema/generacion';
import { describe, expect, it } from 'vitest';
import { revisarVerificacion } from '../src/etapas/verificacion.js';

describe('verificación de las indicaciones (IA-21)', () => {
  const lista = numerarIndicaciones({ quitar: [{ ref: 't16', texto: 'registros' }], agregar: [{ texto: 'un ejemplo' }], comentario: 'Más corto' });

  it('numera en el orden del panel y el comentario cuenta como una más', () => {
    expect(lista.map((x) => `${x.numero}:${x.campo}`)).toEqual(['1:quitar', '2:agregar', '3:comentario']);
  });

  it('exige un veredicto por indicación, sin repetidos ni números de más', () => {
    const v = (indicaciones: { numero: number }[], contradicciones: { numero?: number }[] = []) =>
      revisarVerificacion(lista)({ indicaciones: indicaciones.map((x) => ({ ...x, estado: 'cumplida', explicacion: 'ok' })), contradicciones });
    expect(v([{ numero: 1 }, { numero: 2 }, { numero: 3 }])).toEqual([]);
    expect(v([{ numero: 1 }, { numero: 1 }, { numero: 4 }], [{ numero: 9 }])).toEqual([
      'Falta el veredicto de la indicación 2',
      'Falta el veredicto de la indicación 3',
      'La indicación 1 tiene 2 veredictos: deja uno',
      'La indicación 4 no existe: hay 3',
      'La contradicción cita la indicación 9, que no existe',
    ]);
  });
});
