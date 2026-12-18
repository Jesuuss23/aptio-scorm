// SUP-461 · Etapas 9 «Versión en inglés» y 11 «Paquete de prueba» dentro de la generación, solo a pedido
// (`parametros.automatico`). No inventan un camino nuevo: la 9 corre el mismo traductor de Idiomas (IA-10, solo lo
// pendiente, con el glosario) y la 11 el mismo exportador de Entrega (SCORM 1.2, perfil genérico, un idioma). Lo que
// dejan se revisa donde siempre: las traducciones quedan «Traducido por IA» en Idiomas y el paquete, en Entrega.
import { randomUUID } from 'node:crypto';
import { TAREA_EXPORTAR } from '@aptio/colas';
import { erroresCurso } from '@aptio/schema';
import { TAREA_TRADUCIR } from '@aptio/schema/traduccion';
import type { EjecutorEtapa } from '../generar.js';
import type { TrabajoEnCola } from '../procesar.js';

type Traductor = (trabajo: TrabajoEnCola) => Promise<{ traducidos: number; lotes: number; desbordes: number; propuestas: number }>;
type Exportador = (trabajo: TrabajoEnCola) => Promise<{ recursoId: string }>;

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Etapa 9 · Traduce al inglés los textos pendientes. La voz en inglés no se genera aquí: cuesta y se pide en Idiomas. */
export function crearEtapaIngles({ traducir }: { traducir: Traductor }): EjecutorEtapa {
  return async (ctx) => {
    const curso = await ctx.bd.curso.findUnique({ where: { proyectoId: ctx.proyectoId }, select: { id: true, proyecto: { select: { idiomas: true } } } });
    if (!curso) throw new Error('La etapa 4 (Pantallas con el kit) debe terminar antes');
    if (!curso.proyecto.idiomas.includes('en')) {
      return { texto: 'El proyecto es solo en español: no hay versión en inglés que preparar', datos: { aplica: false } };
    }
    await ctx.comprobar();
    const inicio = new Date();
    const trabajo = await ctx.bd.trabajoIA.create({
      data: { organizacionId: ctx.organizacionId, proyectoId: ctx.proyectoId, generacionId: ctx.generacionId || null, tarea: TAREA_TRADUCIR, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    const r = await traducir({
      data: { trabajoId: trabajo.id, organizacionId: ctx.organizacionId, tarea: TAREA_TRADUCIR, traduccion: { cursoId: curso.id } },
      queueName: 'ia',
      updateProgress: async (progreso) => (progreso < 100 ? ctx.avance(`Traduciendo al inglés: ${progreso} %`, { progreso }) : undefined),
    });
    // Cada lote registró su consumo en TrabajoIA: se suma a la etapa para que el costo de la generación lo incluya.
    const gasto = await ctx.bd.trabajoIA.aggregate({ where: { organizacionId: ctx.organizacionId, proyectoId: ctx.proyectoId, tarea: TAREA_TRADUCIR, creadoEn: { gte: inicio } }, _sum: { costoUsd: true } });
    await ctx.gastar(Number(gasto._sum.costoUsd ?? 0));
    const partes = [
      r.traducidos ? `${plural(r.traducidos, 'texto traducido', 'textos traducidos')} al inglés por la IA` : 'No había textos pendientes de traducir',
      ...(r.desbordes ? [`${plural(r.desbordes, 'no cabe', 'no caben')} en su espacio`] : []),
      'revísalos en Idiomas, donde también se genera la voz en inglés',
    ];
    return { texto: partes.join('; '), datos: { aplica: true, ...r } };
  };
}

/** Etapa 11 · Arma el SCORM 1.2 de prueba de la versión actual del curso, como «Exportar» en Entrega. */
export function crearEtapaPaquete({ exportar }: { exportar: Exportador }): EjecutorEtapa {
  return async (ctx) => {
    const curso = await ctx.bd.curso.findUnique({ where: { proyectoId: ctx.proyectoId }, select: { id: true, version: true, documento: true } });
    if (!curso) throw new Error('La etapa 4 (Pantallas con el kit) debe terminar antes');
    // La misma regla de Entrega: en una prueba gratuita sin descarga no se arma el paquete.
    const prueba = await ctx.bd.pruebaGratuita.findUnique({ where: { organizacionId: ctx.organizacionId }, select: { estado: true, permiteDescarga: true } });
    if (prueba && prueba.estado !== 'CONVERTIDA' && !prueba.permiteDescarga) {
      return { texto: 'En tu prueba la cápsula se ve en la vista previa; el paquete se descarga al suscribirte', datos: { aplica: false } };
    }
    const errores = erroresCurso(curso.documento);
    if (errores.length) throw new Error(`El curso no cumple el esquema: corrígelo antes de exportar (${errores[0]})`);
    const generacion = await ctx.bd.generacion.findUnique({ where: { id: ctx.generacionId }, select: { iniciadoPorId: true } });
    if (!generacion) throw new Error('La generación ya no existe');
    await ctx.comprobar();
    const exp = await ctx.bd.exportacion.create({
      data: {
        id: randomUUID(), organizacionId: ctx.organizacionId, cursoId: curso.id, versionCurso: curso.version, formato: 'SCORM12', perfilLms: 'generico',
        modoIdioma: 'unico', incluirDiagnostico: true, creadoPorId: generacion.iniciadoPorId,
      },
    });
    await ctx.avance('Armando el paquete SCORM 1.2 de prueba', { exportacionId: exp.id });
    const { recursoId } = await exportar({ data: { trabajoId: exp.id, organizacionId: ctx.organizacionId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
    const [recurso, lista] = await Promise.all([
      ctx.bd.recurso.findUnique({ where: { id: recursoId }, select: { nombre: true, bytes: true } }),
      ctx.bd.exportacion.findUnique({ where: { id: exp.id }, select: { informe: true } }),
    ]);
    const mb = recurso ? (Number(recurso.bytes) / (1024 * 1024)).toFixed(1) : null;
    const faltantes = ((lista?.informe as { recursosFaltantes?: unknown[] } | null)?.recursosFaltantes ?? []).length;
    return {
      texto: `Paquete de prueba listo: ${recurso?.nombre ?? 'SCORM 1.2'}${mb ? ` (${mb} MB)` : ''}${faltantes ? `; ${plural(faltantes, 'recurso faltante', 'recursos faltantes')} en el informe` : ''}. Descárgalo en Entrega`,
      datos: { aplica: true, exportacionId: exp.id, recursoId, versionCurso: curso.version },
    };
  };
}
