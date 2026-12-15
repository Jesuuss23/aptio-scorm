// HU-1901 · Guion de video corto (IA-24, ADR-023): con el título y los objetivos del curso, la duración pedida y las
// pantallas que pueden ir en un video (sin actividades, sin videos y con voz en español; su texto sale del documento del
// cliente y va neutralizado dentro de <material_cliente>), la IA arma el gancho, las pantallas en el orden del video con
// un rótulo cada una y el cierre. Se valida con Ajv y con `erroresGuionCorto` (3 intentos en total) y se guarda como
// `Propuesta` de tipo `video-corto` del curso. El curso no cambia: el guion se ajusta y se exporta en Entrega.
// HU-1902 · Con una plantilla (IA-24 v2), el prompt lleva sus reglas y `erroresPlantilla` las comprueba.
import { neutralizar, type ProveedorTexto } from '@aptio/ai';
import { type EventoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import { type CursoDoc } from '@aptio/schema/revision';
import {
  type CambiosVideoCorto, DURACION_CORTO, NOMBRE_PLANTILLA, type PlantillaCorto, PLANTILLAS, REGLAS_PLANTILLA, DURACIONES_OBJETIVO, duracionEscena, duracionGuion, erroresGuionCorto, formatoSegundos, guionDe, pantallasElegibles,
  type SalidaVideoCorto, TAREA_VIDEO_CORTO, TARJETA_S, TIPO_VIDEO_CORTO,
} from '@aptio/schema/video-corto';
import type { Redis } from 'ioredis';
import { tareaRegistrada } from './ia.js';
import type { TrabajoEnCola } from './procesar.js';

export const VERSION_PROMPT = 'v3';

/** La duración pedida, si es una de las que se ofrecen; si no, 45 s. */
export const duracionPedida = (s: number | undefined): number => ((DURACIONES_OBJETIVO as readonly number[]).includes(s ?? 0) ? s! : DURACION_CORTO.porDefecto);

/** HU-1902 · La plantilla pedida, si existe; si no, «libre». */
export const plantillaPedida = (p: string | undefined): PlantillaCorto => ((PLANTILLAS as readonly string[]).includes(p ?? '') ? p as PlantillaCorto : 'libre');

/** Lo que la IA lee de cada pantalla: `id · duración · título · narración`, con el texto del cliente neutralizado. */
export function lineasPantallas(doc: CursoDoc): string {
  return pantallasElegibles(doc).map((p) => `${p.id} · ${duracionEscena(p).toFixed(1)} s · ${neutralizar(p.titulo.es ?? p.id)} · ${neutralizar(p.narracion?.texto.es ?? '')}`).join('\n');
}

export function crearVideoCorto({ bd, redis, proveedor }: { bd: PrismaClient; redis: Redis; proveedor: ProveedorTexto }) {
  return async function proponerVideoCorto(trabajo: TrabajoEnCola): Promise<{ propuestaId: string }> {
    const { trabajoId, organizacionId, tarea, propuesta: pedido } = trabajo.data;
    const emitir = (estado: EventoTrabajo['estado'], progreso: number, mensaje?: string) =>
      publicarEvento(redis, { tipo: 'estado', trabajoId, organizacionId, cola: 'ia', tarea, estado, progreso, ...(mensaje ? { mensaje } : {}), en: new Date().toISOString() });
    try {
      if (!pedido) throw new Error('El trabajo no trae el curso');
      // El curso se busca con la organización del trabajo: nunca se propone sobre el de otra.
      const curso = await bd.curso.findFirst({ where: { id: pedido.cursoId, organizacionId } });
      if (!curso) throw new Error(`El curso ${pedido.cursoId} no existe en la organización`);
      const doc = curso.documento as unknown as CursoDoc & { metadatos?: { titulo?: { es?: string } } };
      const lineas = lineasPantallas(doc);
      if (pantallasElegibles(doc).length < 2) throw new Error('El curso no tiene al menos 2 pantallas con voz y sin actividades: genera la narración primero');
      const objetivo = duracionPedida(pedido.duracionObjetivoS);
      const plantilla = plantillaPedida(pedido.plantilla);
      await emitir('EN_CURSO', 10);
      const r = await tareaRegistrada<SalidaVideoCorto>(
        bd, { organizacionId, proyectoId: curso.proyectoId, trabajoId }, proveedor, TAREA_VIDEO_CORTO,
        {
          titulo: neutralizar(doc.metadatos?.titulo?.es ?? 'el curso'),
          objetivos: (doc.objetivos ?? []).map((o) => `- ${neutralizar(o.texto.es ?? '')}`).join('\n') || '- (sin objetivos)',
          duracionObjetivoS: objetivo,
          segundosPantallas: Math.round(objetivo - TARJETA_S.gancho - TARJETA_S.cierre),
          pantallas: lineas,
          plantilla, nombrePlantilla: NOMBRE_PLANTILLA[plantilla], reglasPlantilla: REGLAS_PLANTILLA[plantilla].map((r) => `  - ${r}`).join('\n'),
        },
        { version: VERSION_PROMPT, validarExtra: (d) => erroresGuionCorto(guionDe(d as SalidaVideoCorto, plantilla), doc) },
      );
      await emitir('EN_CURSO', 90);
      const d = r.datos;
      const guion = guionDe(d, plantilla);
      const duracionS = duracionGuion(guion, doc);
      const cambios: CambiosVideoCorto = { duracionObjetivoS: objetivo, plantilla, guion, motivos: Object.fromEntries(d.escenas.map((e) => [e.pantallaId, e.motivo])), duracionS, huella: null };
      const p = await bd.propuesta.create({
        data: {
          cursoId: curso.id, pantallaId: null, tipo: TIPO_VIDEO_CORTO,
          titulo: `Video corto${plantilla === 'libre' ? '' : ` · ${NOMBRE_PLANTILLA[plantilla]}`}: ${guion.escenas.length} pantallas, ${formatoSegundos(duracionS)}`,
          descripcion: d.resumen,
          cambios: cambios as unknown as Prisma.InputJsonValue, versionBase: curso.version, trabajoIAId: trabajoId,
        },
      });
      await trabajo.updateProgress(100);
      await emitir('COMPLETADO', 100);
      return { propuestaId: p.id };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      await bd.trabajoIA.updateMany({ where: { id: trabajoId, organizacionId, estado: { not: 'ERROR' } }, data: { estado: 'ERROR', error: mensaje } });
      await emitir('ERROR', 0, mensaje);
      throw e;
    }
  };
}
