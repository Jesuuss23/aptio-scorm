// HU-1814 (ADR-020, SUP-384) · Reglas de la actividad editada a mano y marcado de lo revisado.
import { describe, expect, it } from 'vitest';
import { type DatosDecision, type DatosQuiz, decisionADialogo, erroresActividad, esActividadEditable, idNuevo, marcarRevisadas, tarjetasAPasos } from '../src/actividad.js';

const pregunta = (id: string, extra: object = {}) => ({
  id, enunciado: { es: '¿Qué se hace primero?' }, opciones: [{ id: 'a', contenido: { texto: { es: 'Avisar' } }, correcta: true }, { id: 'b', contenido: { texto: { es: 'Cortar' } }, correcta: false }],
  retroalimentacion: { correcta: { es: 'Bien' }, incorrecta: { es: 'Primero se avisa' } }, origen: { tipo: 'ia', revisado: false }, ...extra,
});

describe('actividad editable', () => {
  it('solo el quiz, verdadero o falso, la decisión, el diálogo y la sopa de letras tienen formulario', () => {
    expect(['INT-05', 'INT-07', 'INT-08', 'INT-09', 'INT-10'].every(esActividadEditable)).toBe(true);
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

  it('HU-1829 · la decisión se convierte en diálogo: la situación es lo que dice el personaje y la consecuencia, su reacción', () => {
    const decision: DatosDecision = {
      inicioId: 'n1',
      nodos: [
        { id: 'n1', situacion: { es: 'Llega un técnico' }, opciones: [{ id: 'o1', texto: { es: 'Bloquear' }, consecuencia: { es: 'Bien' }, puntaje: 100, siguienteId: 'n2' }, { id: 'o2', texto: { es: 'Seguir' }, consecuencia: { es: 'Riesgo' }, puntaje: 0, recursoId: 'img' }] },
        { id: 'n2', situacion: { es: '¿Y ahora?' }, opciones: [{ id: 'o3', texto: { es: 'Probar' }, consecuencia: { es: 'Eso' }, puntaje: 100 }, { id: 'o4', texto: { es: 'Irse' }, consecuencia: { es: 'No' }, puntaje: 0 }] },
      ],
    };
    const dialogo = decisionADialogo(decision, 'p-ana');
    expect(dialogo).toEqual({
      personajeId: 'p-ana', inicioId: 'n1',
      nodos: [
        { id: 'n1', dice: { es: 'Llega un técnico' }, respuestas: [{ id: 'o1', texto: { es: 'Bloquear' }, reaccion: { es: 'Bien' }, puntaje: 100, siguienteId: 'n2' }, { id: 'o2', texto: { es: 'Seguir' }, reaccion: { es: 'Riesgo' }, puntaje: 0 }] },
        { id: 'n2', dice: { es: '¿Y ahora?' }, respuestas: [{ id: 'o3', texto: { es: 'Probar' }, reaccion: { es: 'Eso' }, puntaje: 100 }, { id: 'o4', texto: { es: 'Irse' }, reaccion: { es: 'No' }, puntaje: 0 }] },
      ],
    });
    expect(erroresActividad('INT-09', dialogo)).toEqual([]);
    dialogo.nodos[0]!.respuestas[1]!.reaccion = { es: '' };
    dialogo.nodos[1]!.respuestas[0]!.siguienteId = 'n9';
    expect(erroresActividad('INT-09', dialogo)).toEqual([
      'Falta la reacción a la respuesta 2 del turno 1',
      'La respuesta 1 del turno 2 lleva a un turno que no existe',
    ]);
    expect(erroresActividad('INT-09', { ...dialogo, inicioId: 'zz' })[0]).toBe('El diálogo no tiene un primer turno');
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

describe('SUP-475 · CP-393 · ordenar pasos y tarjetas', () => {
  const t = (n: number, reverso: string) => ({ id: `t${n}`, frente: { texto: { es: `Etapa ${n}` } }, reverso: { texto: { es: reverso } } });

  it('las tarjetas pasan a pasos: en el orden que dicen sus reversos o, si no lo dicen todos, en el que estaban', () => {
    expect(tarjetasAPasos({ tarjetas: [t(5, 'Paso 3: anticipo'), t(1, 'Paso 1'), t(7, 'Es el paso 2 de 3')] }).pasos.map((p) => p.id)).toEqual(['t1', 't7', 't5']);
    for (const reversos of [['Paso 1', 'Paso 1', 'Paso 2'], ['Paso 1', 'Paso 2', 'Sin número'], ['Paso 1', 'Paso 2', 'Paso 9']]) {
      expect(tarjetasAPasos({ tarjetas: reversos.map((r, i) => t(i + 1, r)) }).pasos.map((p) => p.id)).toEqual(['t1', 't2', 't3']);
    }
  });

  it('avisa lo que falta y la cantidad, también con datos incompletos', () => {
    const datos = tarjetasAPasos({ tarjetas: [t(1, 'a'), t(2, 'b'), t(3, 'c')] });
    expect(erroresActividad('INT-03', datos)).toEqual([]);
    datos.pasos[1]!.contenido.texto = { es: ' ' };
    expect(erroresActividad('INT-03', datos)).toEqual(['Falta el paso 2']);
    expect(erroresActividad('INT-03', { pasos: datos.pasos.slice(0, 1) })[0]).toBe('Ordenar lleva de 3 a 8 pasos');
    expect(erroresActividad('INT-04', { tarjetas: [t(1, 'a'), t(2, '')] })).toEqual(['Falta el reverso de la tarjeta 2']);
    expect(erroresActividad('INT-04', { tarjetas: [{}, {}] })).toHaveLength(4);
  });
});
