// HU-1814 (ADR-020, SUP-384) · Reglas de la actividad editada a mano y marcado de lo revisado.
import { describe, expect, it } from 'vitest';
import { type DatosDecision, type DatosQuiz, erroresActividad, esActividadEditable, idNuevo, marcarRevisadas } from '../src/actividad.js';

const pregunta = (id: string, extra: object = {}) => ({
  id, enunciado: { es: '¿Qué se hace primero?' }, opciones: [{ id: 'a', contenido: { texto: { es: 'Avisar' } }, correcta: true }, { id: 'b', contenido: { texto: { es: 'Cortar' } }, correcta: false }],
  retroalimentacion: { correcta: { es: 'Bien' }, incorrecta: { es: 'Primero se avisa' } }, origen: { tipo: 'ia', revisado: false }, ...extra,
});

describe('actividad editable', () => {
  it('solo el quiz, verdadero o falso y la decisión tienen formulario', () => {
    expect(['INT-05', 'INT-07', 'INT-08'].every(esActividadEditable)).toBe(true);
    expect(esActividadEditable('INT-01')).toBe(false);
    expect(erroresActividad('INT-01', {})).toEqual(['Esta actividad todavía no se edita con formulario']);
  });

  it('en el quiz pide textos, una correcta y retroalimentación; en selección única, solo una correcta', () => {
    const quiz: DatosQuiz = { preguntas: [pregunta('q1'), pregunta('q2')] };
    expect(erroresActividad('INT-05', quiz, { es: 'Responde' })).toEqual([]);
    const mal = structuredClone(quiz);
    mal.preguntas[0]!.enunciado = { es: '  ' };
    mal.preguntas[0]!.opciones.forEach((o) => (o.correcta = false));
    mal.preguntas[1]!.opciones.forEach((o) => (o.correcta = true));
    mal.preguntas[1]!.retroalimentacion.incorrecta = { es: 'x'.repeat(501) };
    expect(erroresActividad('INT-05', mal, { es: '' })).toEqual([
      'Falta la instrucción',
      'Falta el enunciado de la pregunta 1',
      'Marca la respuesta correcta de la pregunta 1',
      'La pregunta 2 es de una sola respuesta: marca solo una correcta',
      'La retroalimentación al fallar la pregunta 2 pasa de 500 caracteres',
    ]);
    mal.preguntas[1]!.seleccionMultiple = true;
    expect(erroresActividad('INT-05', mal)).not.toContain('La pregunta 2 es de una sola respuesta: marca solo una correcta');
  });

  it('en verdadero o falso pide la afirmación y su retroalimentación; en la decisión, que cada opción lleve a una situación que existe', () => {
    expect(erroresActividad('INT-07', { afirmaciones: [{ id: 'a1', texto: { es: '' }, verdadera: true, retroalimentacion: { es: 'Sí' } }] })).toEqual(['Falta la afirmación 1']);
    const decision: DatosDecision = {
      inicioId: 'n1',
      nodos: [{ id: 'n1', situacion: { es: 'Llega un técnico' }, opciones: [{ id: 'o1', texto: { es: 'Bloquear' }, consecuencia: { es: 'Bien' }, puntaje: 100 }, { id: 'o2', texto: { es: 'Seguir' }, consecuencia: { es: 'Riesgo' }, puntaje: 0, siguienteId: 'n9' }] }],
    };
    expect(erroresActividad('INT-08', decision)).toEqual(['La opción 2 de la situación 1 lleva a una situación que no existe']);
    expect(erroresActividad('INT-08', { ...decision, inicioId: 'zz' })[0]).toBe('La decisión no tiene situación de inicio');
  });

  it('las preguntas que cambiaron quedan revisadas por una persona; las demás conservan su origen', () => {
    const antes: DatosQuiz = { preguntas: [pregunta('q1'), pregunta('q2')] };
    const despues = structuredClone(antes);
    despues.preguntas[1]!.enunciado = { es: '¿Quién bloquea?' };
    delete despues.preguntas[1]!.origen;
    const r = marcarRevisadas('INT-05', antes, despues) as DatosQuiz;
    expect(r.preguntas[0]!.origen).toEqual({ tipo: 'ia', revisado: false });
    expect(r.preguntas[1]!.origen).toEqual({ tipo: 'manual', revisado: true });
    // Una pregunta nueva también.
    despues.preguntas.push(pregunta('q3', { origen: undefined }));
    expect((marcarRevisadas('INT-05', antes, despues) as DatosQuiz).preguntas[2]!.origen).toEqual({ tipo: 'manual', revisado: true });
    expect(idNuevo('q', ['q1', 'q2', 'q3'])).toBe('q4');
    expect(idNuevo('q', ['q4'])).toBe('q2');
  });
});
