// HU-1002 · Corregir la alineación con IA (IA-17 v3, CP-084, RN-10-3): con las alertas vigentes del informe (calculado
// sin IA), la IA propone preguntas o pantallas nuevas y se guarda como `Propuesta` de tipo `alineacion` del curso entero
// (sin pantalla), con la versión base. El curso no cambia hasta que alguien la aplica. Cola ia, tarea IA-17; el trabajo
// es el TrabajoIA que creó la API. La salida se valida con Ajv y con `erroresCorreccion` (rutas permitidas, curso
// válido y 0 alertas en los objetivos tratados); si no, se reintenta con los errores (3 intentos en total).
import { esquemaCurso, neutralizar, type ProveedorTexto } from '@aptio/ai';
import { type EventoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import { erroresCurso } from '@aptio/schema';
import { type CorreccionAlineacion, elementosAlineacion, erroresCorreccion, informeAlineacion, TAREA_CORRECCION } from '@aptio/schema/alineacion';
import type { CursoDoc } from '@aptio/schema/revision';
import type { Redis } from 'ioredis';
import { tareaRegistrada } from './ia.js';
import type { TrabajoEnCola } from './procesar.js';

export const VERSION_PROMPT = 'v3';
export const TIPO_ALINEACION = 'alineacion';

type Pregunta = { id: string; objetivoId?: string; nivelBloom?: string; enunciado?: { es?: string } };

/** Lo que IA-17 lee de cada pantalla que cuenta: su ruta en el curso, su rol y nivel, y sus preguntas con su ruta. */
export function pantallasParaPrompt(doc: CursoDoc) {
  const elementos = elementosAlineacion(doc);
  const salida: unknown[] = [];
  doc.modulos.forEach((m, mi) => m.capsulas.forEach((c, ci) => c.pantallas.forEach((p, pi) => {
    const mios = elementos.filter((x) => x.pantallaId === p.id);
    if (!mios.length) return;
    const ruta = `/modulos/${mi}/capsulas/${ci}/pantallas/${pi}`;
    const preguntas = p.bloques.flatMap((b, bi) => ((b.interaccion as { datos?: { preguntas?: Pregunta[] } } | undefined)?.datos?.preguntas ?? []).map((q, qi) => ({
      id: q.id, ruta: `${ruta}/bloques/${bi}/interaccion/datos/preguntas/${qi}`, enunciado: q.enunciado?.es ?? '',
      objetivoId: q.objetivoId ?? null, nivelBloom: mios.find((x) => x.preguntaId === q.id)?.nivelBloom ?? q.nivelBloom ?? null,
    })));
    salida.push({
      id: p.id, numero: mios[0]!.numero, ruta, titulo: mios[0]!.titulo, tipo: p.tipo, disposicion: p.disposicion ?? null,
      rol: mios[0]!.rol, nivelBloom: mios[0]!.preguntaId ? null : mios[0]!.nivelBloom, objetivoIds: p.objetivoIds ?? [],
      ...(preguntas.length ? { preguntas } : {}),
    });
  })));
  return salida;
}

/** El número más alto de los ids con ese prefijo (p09 → 9), para proponer el siguiente libre. */
const siguiente = (ids: string[], prefijo: string) => {
  const n = Math.max(0, ...ids.map((id) => new RegExp(`^${prefijo}(\\d+)$`).exec(id)).filter(Boolean).map((m) => Number(m![1])));
  return `${prefijo}${String(n + 1).padStart(2, '0')}`;
};

/**
 * SUP-372 · Los ids que ya usa el curso (todas las pantallas, no solo las que cuentan para la alineación, y todas las
 * preguntas) y los siguientes libres: sin esto la IA proponía crear «p09» aunque ya existía.
 */
export function idsParaPrompt(doc: CursoDoc) {
  const pantallas = doc.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas.map((p) => p.id)));
  const preguntas = doc.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas.flatMap((p) => p.bloques.flatMap((b) =>
    ((b.interaccion as { datos?: { preguntas?: { id: string }[] } } | undefined)?.datos?.preguntas ?? []).map((q) => q.id)))));
  return {
    pantallas, siguientePantalla: siguiente(pantallas, 'p'),
    preguntas, siguientePregunta: siguiente(preguntas, 'bq-'),
  };
}

/**
 * SUP-372 · Una pantalla de evaluación del curso (con su cuestionario INT-05) como modelo de forma para crear otra, sin
 * la narración ni los retoques del editor, y con 3 preguntas. null si el curso no tiene ninguna.
 */
export function pantallaModelo(doc: CursoDoc): unknown {
  const todas = doc.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
  const quiz = (p: (typeof todas)[number], modo?: string) => p.bloques.some((b) => {
    const i = b.interaccion as { tipo?: string; modo?: string } | undefined;
    return i?.tipo === 'INT-05' && (!modo || i.modo === modo);
  });
  // Mejor una evaluación sumativa; si no hay, cualquier cuestionario.
  const conQuiz = todas.find((p) => quiz(p, 'sumativa')) ?? todas.find((p) => quiz(p));
  if (!conQuiz) return null;
  const { narracion: _n, ajustes: _a, ...resto } = conQuiz as typeof conQuiz & { narracion?: unknown; ajustes?: unknown };
  return {
    ...resto,
    bloques: conQuiz.bloques.map((b) => {
      const i = b.interaccion as { tipo?: string; datos?: { preguntas?: unknown[] } } | undefined;
      return i?.tipo === 'INT-05' && i.datos?.preguntas ? { ...b, interaccion: { ...i, datos: { ...i.datos, preguntas: i.datos.preguntas.slice(0, 3) } } } : b;
    }),
  };
}

export function crearCorrecciones({ bd, redis, proveedor }: { bd: PrismaClient; redis: Redis; proveedor: ProveedorTexto }) {
  return async function corregir(trabajo: TrabajoEnCola): Promise<{ propuestaId: string }> {
    const { trabajoId, organizacionId, tarea, propuesta: pedido } = trabajo.data;
    const emitir = (estado: EventoTrabajo['estado'], progreso: number, mensaje?: string) =>
      publicarEvento(redis, { tipo: 'estado', trabajoId, organizacionId, cola: 'ia', tarea, estado, progreso, ...(mensaje ? { mensaje } : {}), en: new Date().toISOString() });
    try {
      if (!pedido) throw new Error('El trabajo no trae el pedido de la corrección');
      // El curso se busca con la organización del trabajo: nunca se corrige el de otra.
      const curso = await bd.curso.findFirst({
        where: { id: pedido.cursoId, organizacionId },
        include: { proyecto: { include: { cliente: { include: { kit: { include: { pantallasModelo: { where: { activa: true } } } } } } } } },
      });
      if (!curso) throw new Error(`El curso ${pedido.cursoId} no existe en la organización`);
      const doc = curso.documento as unknown as CursoDoc;
      const informe = informeAlineacion(doc);
      const conAlertas = informe.objetivos.filter((o) => o.alertas.length);
      if (!conAlertas.length) throw new Error('El curso no tiene alertas de alineación que corregir');
      await emitir('EN_CURSO', 10);
      const disposiciones = [...new Set((curso.proyecto.cliente.kit?.pantallasModelo ?? []).map((m) => m.disposicion))];
      const r = await tareaRegistrada<CorreccionAlineacion>(
        bd, { organizacionId, proyectoId: curso.proyectoId, trabajoId }, proveedor, TAREA_CORRECCION,
        {
          versionBase: curso.version,
          objetivos: informe.objetivos.map((o) => ({ id: o.id, texto: o.texto, nivelBloom: o.nivelBloom })),
          alertas: conAlertas.map((o) => ({ objetivoId: o.id, nivelBloom: o.nivelBloom, alertas: o.alertas })),
          // Los textos de las pantallas salen del documento del cliente: van neutralizados dentro de <material_cliente>.
          pantallas: neutralizar(JSON.stringify(pantallasParaPrompt(doc), null, 2)),
          disposiciones: disposiciones.join(', ') || 'las que ya usa el curso',
          ids: JSON.stringify(idsParaPrompt(doc)),
          // El modelo de pantalla también sale del curso del cliente: va neutralizado, como las pantallas.
          pantallaModelo: neutralizar(JSON.stringify(pantallaModelo(doc) ?? '(el curso no tiene una evaluación con cuestionario)')),
          // Sin la narración ni los retoques: una pantalla nueva no los lleva.
          esquemaPantalla: JSON.stringify(esquemaCurso('pantalla', ['narracion', 'ajustes'])),
        },
        { version: VERSION_PROMPT, validarExtra: (d) => erroresCorreccion(doc, d as CorreccionAlineacion, erroresCurso) },
      );
      await emitir('EN_CURSO', 90);
      const n = informe.totalAlertas;
      const p = await bd.propuesta.create({
        data: {
          cursoId: curso.id, pantallaId: null, tipo: TIPO_ALINEACION, titulo: `Corregir ${n === 1 ? '1 alerta' : `${n} alertas`} de alineación`,
          descripcion: r.datos.resumen,
          cambios: { patch: r.datos.patch, correcciones: r.datos.cambios, huella: null } as unknown as Prisma.InputJsonValue,
          versionBase: curso.version, trabajoIAId: trabajoId,
        },
      });
      await trabajo.updateProgress(100);
      await emitir('COMPLETADO', 100);
      return { propuestaId: p.id };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      // tareaRegistrada ya guardó el error de la IA; esto cubre lo que falla antes (curso inexistente o sin alertas).
      await bd.trabajoIA.updateMany({ where: { id: trabajoId, organizacionId, estado: { not: 'ERROR' } }, data: { estado: 'ERROR', error: mensaje } });
      await emitir('ERROR', 0, mensaje);
      throw e;
    }
  };
}
