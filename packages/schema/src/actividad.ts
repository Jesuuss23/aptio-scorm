// HU-1814 (ADR-020, SUP-384) · La actividad de una pantalla se edita a mano: enunciado, opciones, respuesta correcta y
// retroalimentación. El esquema del curso valida la forma al guardar; aquí van las reglas que el esquema no dice con
// palabras claras (textos vacíos, una sola correcta en selección única, decisiones o diálogos que apuntan a nodos que no existen)
// y el marcado de lo que una persona revisó. Lo comparten la API y el formulario de la web.
// ADR-029 · La sopa de letras (INT-10) se escribe a mano: la IA no la propone. Una actividad formativa se cambia por una sopa.
import { erroresSopa, type DatosSopa } from './sopa.js';

export type { DatosSopa } from './sopa.js';

/** Actividades con formulario de edición: las que tienen enunciado, opciones o afirmaciones con su retroalimentación. */
export const TIPOS_ACTIVIDAD_EDITABLES = ['INT-03', 'INT-04', 'INT-05', 'INT-07', 'INT-08', 'INT-09', 'INT-10'] as const;
export type TipoActividadEditable = (typeof TIPOS_ACTIVIDAD_EDITABLES)[number];
export const esActividadEditable = (tipo: unknown): tipo is TipoActividadEditable => TIPOS_ACTIVIDAD_EDITABLES.includes(tipo as TipoActividadEditable);

export const NOMBRE_ACTIVIDAD: Record<TipoActividadEditable, string> = { 'INT-03': 'Ordenar pasos', 'INT-04': 'Tarjetas', 'INT-05': 'Quiz', 'INT-07': 'Verdadero o falso', 'INT-08': 'Decisión con consecuencias', 'INT-09': 'Diálogo con el personaje', 'INT-10': 'Sopa de letras' };

/** ADR-029 · Una sopa de letras nueva, para escribir sus palabras (se parte de una actividad formativa). */
export function sopaNueva(prefijo: string): DatosSopa {
  return { palabras: [1, 2, 3].map((n) => ({ id: `${prefijo}-w${n}`, texto: { es: '' } })) };
}

type Contenido = { texto?: Texto; recursoId?: string; alt?: Texto };
export interface DatosOrdenarPasos { pasos: { id: string; contenido: Contenido }[] }
export interface DatosTarjetas { tarjetas: { id: string; frente: Contenido; reverso: Contenido }[] }
/** Cuántos pasos o tarjetas admite el esquema del curso (docs/05-interacciones.md). */
export const CANTIDAD_PASOS = { minimo: 3, maximo: 8 } as const;
export const CANTIDAD_TARJETAS = { minimo: 2, maximo: 8 } as const;

/**
 * SUP-475 · Las tarjetas (INT-04) como pasos por ordenar (INT-03): cada frente es un paso. Si todos los reversos dicen su
 * lugar («Paso 3», «3.º»: 1 a n, sin repetir), quedan en ese orden; si no, en el que estaban y la persona los acomoda.
 */
export function tarjetasAPasos(d: DatosTarjetas): DatosOrdenarPasos {
  const todas = d.tarjetas ?? [];
  const lugares = todas.map((t) => Number(/\d+/.exec(t.reverso.texto?.es ?? '')?.[0]));
  const dicen = new Set(lugares).size === todas.length && lugares.every((n) => Number.isInteger(n) && n >= 1 && n <= todas.length);
  const orden = dicen ? todas.map((_, i) => todas[lugares.indexOf(i + 1)]!) : todas;
  return { pasos: orden.map((t) => ({ id: t.id, contenido: t.frente })) };
}

/** Largo máximo de cada texto de la actividad (enunciado, opción, retroalimentación, situación). */
export const LARGO_MAX_TEXTO_ACTIVIDAD = 500;

type Texto = { es?: string; en?: string };
type Origen = { tipo: string; revisado: boolean; [k: string]: unknown };
export interface PreguntaActividad {
  id: string;
  enunciado: Texto;
  seleccionMultiple?: boolean;
  opciones: { id: string; contenido: { texto?: Texto; recursoId?: string; alt?: Texto }; correcta: boolean }[];
  retroalimentacion: { correcta: Texto; incorrecta: Texto };
  origen?: Origen;
  [k: string]: unknown;
}
export interface DatosQuiz { preguntas: PreguntaActividad[]; [k: string]: unknown }
export interface DatosDeslizar { afirmaciones: { id: string; texto: Texto; verdadera: boolean; retroalimentacion: Texto }[] }
export interface DatosDecision {
  inicioId: string;
  nodos: { id: string; situacion: Texto; opciones: { id: string; texto: Texto; consecuencia: Texto; puntaje: number; siguienteId?: string; recursoId?: string }[] }[];
}

/** HU-1829 · Diálogo con el personaje (INT-09): el personaje dice, el alumno responde y el personaje reacciona. */
export interface DatosDialogo {
  personajeId?: string;
  nombre?: string;
  inicioId: string;
  nodos: { id: string; dice: Texto; gesto?: string; respuestas: { id: string; texto: Texto; reaccion: Texto; puntaje: number; gesto?: string; siguienteId?: string }[] }[];
}

/**
 * HU-1829 · Convierte una decisión con consecuencias (INT-08) en un diálogo con el personaje (INT-09): cada situación
 * pasa a ser lo que dice el personaje y cada consecuencia, su reacción. Las imágenes de las opciones no pasan.
 */
export function decisionADialogo(d: DatosDecision, personajeId?: string): DatosDialogo {
  return {
    ...(personajeId ? { personajeId } : {}),
    inicioId: d.inicioId,
    nodos: (d.nodos ?? []).map((n) => ({
      id: n.id,
      dice: n.situacion,
      respuestas: n.opciones.map((o) => ({
        id: o.id, texto: o.texto, reaccion: o.consecuencia, puntaje: o.puntaje,
        ...(o.siguienteId ? { siguienteId: o.siguienteId } : {}),
      })),
    })),
  };
}

const vacio = (t: Texto | undefined) => !t?.es?.trim();
const largo = (t: Texto | undefined) => (t?.es?.length ?? 0) > LARGO_MAX_TEXTO_ACTIVIDAD || (t?.en?.length ?? 0) > LARGO_MAX_TEXTO_ACTIVIDAD;

/** Errores legibles de la actividad editada; [] si sirve. El esquema del curso la valida además al guardar. */
export function erroresActividad(tipo: string, datos: unknown, instruccion?: Texto): string[] {
  const errores: string[] = [];
  const texto = (t: Texto | undefined, donde: string) => {
    if (vacio(t)) errores.push(`Falta ${donde}`);
    else if (largo(t)) errores.push(`${donde.charAt(0).toUpperCase()}${donde.slice(1)} pasa de ${LARGO_MAX_TEXTO_ACTIVIDAD} caracteres`);
  };
  if (instruccion !== undefined) texto(instruccion, 'la instrucción');
  if (!datos || typeof datos !== 'object') return [...errores, 'La actividad no tiene datos'];
  if (tipo === 'INT-03') {
    const pasos = (datos as DatosOrdenarPasos).pasos ?? [];
    if (pasos.length < CANTIDAD_PASOS.minimo || pasos.length > CANTIDAD_PASOS.maximo) errores.push(`Ordenar lleva de ${CANTIDAD_PASOS.minimo} a ${CANTIDAD_PASOS.maximo} pasos`);
    pasos.forEach((p, i) => { if (!p.contenido?.recursoId) texto(p.contenido?.texto, `el paso ${i + 1}`); });
  } else if (tipo === 'INT-04') {
    const tarjetas = (datos as DatosTarjetas).tarjetas ?? [];
    if (tarjetas.length < CANTIDAD_TARJETAS.minimo || tarjetas.length > CANTIDAD_TARJETAS.maximo) errores.push(`Van de ${CANTIDAD_TARJETAS.minimo} a ${CANTIDAD_TARJETAS.maximo} tarjetas`);
    tarjetas.forEach((t, i) => {
      if (!t.frente?.recursoId) texto(t.frente?.texto, `el frente de la tarjeta ${i + 1}`);
      if (!t.reverso?.recursoId) texto(t.reverso?.texto, `el reverso de la tarjeta ${i + 1}`);
    });
  } else if (tipo === 'INT-05') {
    const preguntas = (datos as DatosQuiz).preguntas ?? [];
    preguntas.forEach((p, i) => {
      const n = `la pregunta ${i + 1}`;
      texto(p.enunciado, `el enunciado de ${n}`);
      p.opciones.forEach((o, j) => {
        if (!o.contenido.recursoId) texto(o.contenido.texto, `la opción ${j + 1} de ${n}`);
      });
      const correctas = p.opciones.filter((o) => o.correcta).length;
      if (!correctas) errores.push(`Marca la respuesta correcta de ${n}`);
      else if (!p.seleccionMultiple && correctas > 1) errores.push(`${n.charAt(0).toUpperCase()}${n.slice(1)} es de una sola respuesta: marca solo una correcta`);
      texto(p.retroalimentacion.correcta, `la retroalimentación al acertar ${n}`);
      texto(p.retroalimentacion.incorrecta, `la retroalimentación al fallar ${n}`);
    });
  } else if (tipo === 'INT-07') {
    ((datos as DatosDeslizar).afirmaciones ?? []).forEach((a, i) => {
      texto(a.texto, `la afirmación ${i + 1}`);
      texto(a.retroalimentacion, `la retroalimentación de la afirmación ${i + 1}`);
    });
  } else if (tipo === 'INT-08') {
    const d = datos as DatosDecision;
    const ids = new Set((d.nodos ?? []).map((x) => x.id));
    if (!ids.has(d.inicioId)) errores.push('La decisión no tiene situación de inicio');
    (d.nodos ?? []).forEach((nodo, i) => {
      texto(nodo.situacion, `la situación ${i + 1}`);
      nodo.opciones.forEach((o, j) => {
        texto(o.texto, `la opción ${j + 1} de la situación ${i + 1}`);
        texto(o.consecuencia, `la consecuencia de la opción ${j + 1} de la situación ${i + 1}`);
        if (o.siguienteId && !ids.has(o.siguienteId)) errores.push(`La opción ${j + 1} de la situación ${i + 1} lleva a una situación que no existe`);
      });
    });
  } else if (tipo === 'INT-09') {
    const d = datos as DatosDialogo;
    const ids = new Set((d.nodos ?? []).map((x) => x.id));
    if (!ids.has(d.inicioId)) errores.push('El diálogo no tiene un primer turno');
    (d.nodos ?? []).forEach((nodo, i) => {
      texto(nodo.dice, `lo que dice el personaje en el turno ${i + 1}`);
      nodo.respuestas.forEach((r, j) => {
        texto(r.texto, `la respuesta ${j + 1} del turno ${i + 1}`);
        texto(r.reaccion, `la reacción a la respuesta ${j + 1} del turno ${i + 1}`);
        if (r.siguienteId && !ids.has(r.siguienteId)) errores.push(`La respuesta ${j + 1} del turno ${i + 1} lleva a un turno que no existe`);
      });
    });
  } else if (tipo === 'INT-10') {
    const palabras = (datos as DatosSopa).palabras ?? [];
    palabras.forEach((p, i) => {
      if (vacio(p.texto)) errores.push(`Falta la palabra ${i + 1}`);
      if (p.pista && largo(p.pista)) errores.push(`La pista de la palabra ${i + 1} pasa de ${LARGO_MAX_TEXTO_ACTIVIDAD} caracteres`);
    });
    for (const e of erroresSopa(datos)) if (!errores.includes(e)) errores.push(e);
  } else {
    errores.push('Esta actividad todavía no se edita con formulario');
  }
  return errores;
}

/**
 * Marca como revisadas por una persona las preguntas del quiz que cambiaron (HU-1002 las dejaba «sin revisar» si las
 * tocó la IA). Las que no cambiaron conservan su origen. Devuelve los datos nuevos, sin modificar los recibidos.
 */
export function marcarRevisadas(tipo: string, antes: unknown, despues: unknown): unknown {
  if (tipo !== 'INT-05') return despues;
  const previas = new Map(((antes as DatosQuiz | null)?.preguntas ?? []).map((p) => [p.id, p]));
  const d = structuredClone(despues) as DatosQuiz;
  d.preguntas = d.preguntas.map((p) => {
    const previa = previas.get(p.id);
    const { origen: _o, ...sin } = p;
    const igual = previa && JSON.stringify({ ...previa, origen: undefined }) === JSON.stringify({ ...sin, origen: undefined });
    if (igual) return previa.origen ? { ...sin, origen: previa.origen } : sin;
    return { ...sin, origen: { ...(previa?.origen ?? {}), tipo: 'manual', revisado: true } } as PreguntaActividad;
  });
  return d;
}

/** Ids nuevos para lo que se agrega en el formulario (únicos dentro de la lista). */
export function idNuevo(prefijo: string, usados: readonly string[]): string {
  for (let n = usados.length + 1; ; n++) {
    const id = `${prefijo}${n}`;
    if (!usados.includes(id)) return id;
  }
}
