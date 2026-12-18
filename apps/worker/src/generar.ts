// HU-0401 y HU-0408 · Orquestador de la generación (cola ia, tarea GENERAR): corre las 11 etapas en orden, salta las
// terminadas (continuar no repite trabajo), revisa la cancelación entre etapas y publica cada cambio por SSE.
// Un error deja la etapa y la generación en ERROR sin relanzar: BullMQ no la reintenta sola, se continúa a mano.
// ADR-017 · Cada etapa que termina queda EN_REVISION y la generación se detiene hasta que una persona la aprueba o pide
// rehacerla con indicaciones (la API vuelve a encolar). Las regeneraciones de voz (`parametros.regenerarVoz`) no se detienen.
import { type ProveedorTexto, type ResultadoTarea, SalidaNoValida } from '@aptio/ai';
import { type EstadoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import {
  avanceGeneracion, DETALLE_PROXIMAMENTE, ETAPAS, ETAPAS_VERIFICADAS, type Etapa, type IndicacionesEtapa, NOMBRE_ETAPA, TAREA_GENERAR,
  type VerificacionEtapa, etapaPedida,
} from '@aptio/schema/generacion';
import type { Redis } from 'ioredis';
import { verificarIndicaciones } from './etapas/verificacion.js';
import { tareaRegistrada } from './ia.js';
import type { TrabajoEnCola } from './procesar.js';

export interface ContextoEtapa {
  generacionId: string;
  organizacionId: string;
  proyectoId: string;
  parametros: Record<string, unknown>;
  /** Datos guardados por las etapas ya terminadas de esta generación. */
  anteriores: Partial<Record<Etapa, unknown>>;
  /**
   * Lo último que guardó `avance` en esta misma etapa antes de que la cancelaran, fallara o se cayera el worker. La
   * etapa decide qué reutiliza (la 4 conserva las pantallas ya compuestas si su guion no cambió); `undefined` si no hay.
   */
  parcial?: unknown;
  /**
   * ADR-017 · Al rehacer: lo que pidió la persona (conservar, quitar, agregar, contenido adicional, comentario) y la
   * propuesta anterior que hay que corregir. La etapa los pasa al prompt como datos, dentro de etiquetas.
   */
  indicaciones?: IndicacionesEtapa;
  anterior?: unknown;
  bd: PrismaClient;
  /** Nombre del proveedor de texto (`simulado` responde siempre el caso LOTO). */
  proveedor: string;
  /**
   * Ejecuta una tarea de IA registrada en TrabajoIA y suma su costo a la etapa. Antes de cada llamada revisa si
   * cancelaron la generación: así una etapa larga no sigue gastando (lanza GeneracionCancelada).
   */
  ia<T = unknown>(tarea: string, variables: Record<string, unknown>, opciones?: Parameters<typeof tareaRegistrada>[5]): Promise<ResultadoTarea<T>>;
  /**
   * Guarda un resultado parcial mientras la etapa corre y lo avisa por SSE (CP-043: las pantallas listas se ven sin
   * esperar al resto). Si la etapa ya no está en curso no guarda nada.
   */
  avance(texto: string, datos: unknown): Promise<void>;
  /**
   * Para las llamadas que no son de texto (voz, imagen): revisa si cancelaron la generación antes de gastar y suma su
   * costo a la etapa (lanza GeneracionCancelada si ya no está en curso).
   */
  gastar(usd: number): Promise<void>;
  /** Lanza GeneracionCancelada si la etapa ya no está en curso. */
  comprobar(): Promise<void>;
}

export interface ResultadoEtapa {
  /** Resumen legible para la pantalla de avance. */
  texto: string;
  /** Lo que reciben las etapas siguientes (`anteriores`). */
  datos?: unknown;
}

export class GeneracionCancelada extends Error {
  constructor() {
    super('La generación se canceló');
  }
}

export type EjecutorEtapa = (ctx: ContextoEtapa) => Promise<ResultadoEtapa>;

export interface DependenciasGenerador {
  bd: PrismaClient;
  redis: Redis;
  proveedor: ProveedorTexto;
  ejecutores: Partial<Record<Etapa, EjecutorEtapa>>;
  /**
   * ADR-017 · Detenerse después de cada etapa para la revisión humana. Siempre es true en el worker; solo las pruebas
   * del orquestador que no tratan de la revisión lo apagan (la API no permite apagarlo).
   */
  revisionHumana?: boolean;
  /** ADR-017 · Fase 2: verificar con IA-21 las indicaciones después de rehacer una etapa (por defecto, sí). */
  verificacionIA?: boolean;
}

const redondear = (usd: number) => Math.round(usd * 10_000) / 10_000;

export function crearGenerador({ bd, redis, proveedor, ejecutores, revisionHumana = true, verificacionIA = true }: DependenciasGenerador) {
  return async function generar(trabajo: TrabajoEnCola): Promise<{ estado: EstadoTrabajo }> {
    const { trabajoId: generacionId, organizacionId } = trabajo.data;
    // La generación se busca con la organización del trabajo: nunca se procesa la de otra.
    const g = await bd.generacion.findFirst({ where: { id: generacionId, organizacionId }, include: { etapas: { orderBy: { orden: 'asc' } } } });
    if (!g) throw new Error(`Generación ${generacionId} no existe en la organización`);

    // El avance no cuenta las etapas sin ejecutor (SUP-373: con Ilustraciones en espera se quedaba en 73 %).
    const avance = async () =>
      avanceGeneracion(await bd.generacionEtapa.findMany({ where: { generacionId }, select: { estado: true, detalle: true } }));
    /** El proyecto pasa a revisión solo con las 11 etapas hechas, no con el 100 % de las habilitadas. */
    const todasHechas = async () => (await bd.generacionEtapa.count({ where: { generacionId, estado: 'COMPLETADO' } })) === ETAPAS.length;
    const emitir = async (tarea: string, estado: EstadoTrabajo, mensaje?: string) =>
      publicarEvento(redis, {
        tipo: 'estado', trabajoId: generacionId, organizacionId, cola: 'ia', tarea, estado, progreso: await avance(),
        ...(mensaje ? { mensaje } : {}), en: new Date().toISOString(),
      });

    // Solo arranca si sigue activa: si la cancelaron antes de empezar, no se hace nada. EN_CURSO cubre el reintento de
    // BullMQ cuando el worker se cayó a mitad.
    const arranque = await bd.generacion.updateMany({ where: { id: generacionId, estado: { in: ['EN_COLA', 'EN_CURSO'] } }, data: { estado: 'EN_CURSO' } });
    if (!arranque.count) return { estado: g.estado };
    await emitir(TAREA_GENERAR, 'EN_CURSO');

    /** La etapa cancelada a mitad no guarda su resultado, pero sí lo que ya costó. */
    const cancelada = async (etapaId: string, costo: number) => {
      await bd.generacionEtapa.update({ where: { id: etapaId }, data: { fin: new Date(), costoUsd: costo } });
      return { estado: 'CANCELADO' as const };
    };

    // Las regeneraciones de voz (HU-0703, HU-0804) las pide una persona sobre un curso ya revisado: no se detienen.
    const conRevision = revisionHumana && !(g.parametros as { regenerarVoz?: unknown } | null)?.regenerarVoz;
    const anteriores: Partial<Record<Etapa, unknown>> = {};
    for (const e of g.etapas) {
      if (e.estado === 'COMPLETADO') anteriores[e.etapa as Etapa] = (e.detalle as { datos?: unknown } | null)?.datos;
    }

    const ejecutorDe = (etapa: Etapa) => (etapaPedida(etapa, g.parametros) ? ejecutores[etapa] : undefined);
    for (const e of g.etapas) {
      if (e.estado === 'COMPLETADO') continue;
      const etapa = e.etapa as Etapa;
      // SUP-461 · Las etapas a pedido (inglés y paquete) sin pedir se tratan como sin ejecutor: se hacen aparte.
      const ejecutor = ejecutorDe(etapa);
      if (!ejecutor) {
        // Una etapa sin ejecutor (sprint siguiente) queda en cola con el aviso. Si alguna posterior ya existe, la
        // generación sigue con ella (SUP-24: Ilustraciones, del S9, no frena la voz del S4); si no, termina aquí.
        const siguen = g.etapas.some((x) => x.orden > e.orden && x.estado !== 'COMPLETADO' && ejecutorDe(x.etapa as Etapa));
        const pendientes = siguen ? [e.id] : g.etapas.filter((x) => x.orden >= e.orden && x.estado !== 'COMPLETADO').map((x) => x.id);
        await bd.generacionEtapa.updateMany({ where: { id: { in: pendientes } }, data: { estado: 'EN_COLA', detalle: { texto: DETALLE_PROXIMAMENTE } } });
        if (siguen) continue;
        break;
      }

      const empezo = await bd.generacionEtapa.updateMany({ where: { id: e.id, estado: { in: ['EN_COLA', 'EN_CURSO'] } }, data: { estado: 'EN_CURSO', inicio: new Date(), fin: null } });
      if (!empezo.count) return { estado: 'CANCELADO' };
      await emitir(etapa, 'EN_CURSO');

      let costo = 0;
      // Lo que esta etapa ya había avanzado en un intento anterior (continuar o reintento de BullMQ).
      const parcial = (e.detalle as { datos?: unknown } | null)?.datos;
      let ultimoAvance: unknown = parcial;
      // ADR-017 · Si la última decisión de una persona sobre esta etapa fue «rehacer», se rehace con sus indicaciones y
      // lo guardado es la propuesta anterior (no un avance a reutilizar).
      const ultima = await bd.revisionEtapa.findFirst({ where: { etapaId: e.id }, orderBy: { ronda: 'desc' }, select: { id: true, decision: true, indicaciones: true } });
      const indicaciones = ultima?.decision === 'REHACER' ? ((ultima.indicaciones ?? {}) as IndicacionesEtapa) : undefined;
      const comprobar = async () => {
        const actual = await bd.generacionEtapa.findUnique({ where: { id: e.id }, select: { estado: true } });
        if (actual?.estado !== 'EN_CURSO') throw new GeneracionCancelada();
      };
      const ctx: ContextoEtapa = {
        generacionId, organizacionId, proyectoId: g.proyectoId, parametros: g.parametros as Record<string, unknown>, anteriores, bd,
        ...(indicaciones ? { indicaciones, ...(parcial !== undefined ? { anterior: parcial } : {}) } : parcial !== undefined ? { parcial } : {}),
        proveedor: proveedor.nombre,
        comprobar,
        async gastar(usd: number) {
          costo = redondear(costo + usd);
          await comprobar();
        },
        async ia<T = unknown>(tarea: string, variables: Record<string, unknown>, opciones?: Parameters<typeof tareaRegistrada>[5]) {
          await comprobar();
          try {
            const r = await tareaRegistrada<T>(bd, { organizacionId, proyectoId: g.proyectoId, generacionId }, proveedor, tarea, variables, opciones);
            costo = redondear(costo + r.costoUsd);
            return r;
          } catch (err) {
            if (err instanceof SalidaNoValida) costo = redondear(costo + err.registro.costoUsd);
            throw err;
          }
        },
        async avance(texto: string, datos: unknown) {
          const r = await bd.generacionEtapa.updateMany({
            where: { id: e.id, estado: 'EN_CURSO' }, data: { costoUsd: costo, detalle: { texto, datos } as Prisma.InputJsonValue },
          });
          if (r.count) {
            ultimoAvance = datos;
            await emitir(etapa, 'EN_CURSO', texto);
          }
        },
      };

      let resultado: ResultadoEtapa | undefined;
      let fallo: string | undefined;
      let verificacion: VerificacionEtapa | undefined;
      try {
        resultado = await ejecutor(ctx);
        // ADR-017 · Fase 2: la IA revisora compara la propuesta rehecha con lo pedido. Su informe no bloquea.
        if (indicaciones && verificacionIA && ETAPAS_VERIFICADAS.includes(etapa)) {
          await emitir(etapa, 'EN_CURSO', 'Revisando que se cumplieron tus indicaciones');
          verificacion = await verificarIndicaciones(ctx, etapa, indicaciones, parcial, resultado.datos, (x) => x instanceof GeneracionCancelada);
        }
      } catch (err) {
        fallo = err instanceof Error ? err.message : String(err);
      }
      // El costo se paga aunque la etapa falle o la cancelen mientras corría.
      if (costo > 0) await bd.generacion.update({ where: { id: generacionId }, data: { costoUsd: { increment: costo } } });

      if (fallo !== undefined) {
        const marcada = await bd.generacionEtapa.updateMany({
          where: { id: e.id, estado: 'EN_CURSO' }, // El avance se conserva con el error: al continuar, la etapa reutiliza lo que ya estaba hecho.
          data: { estado: 'ERROR', fin: new Date(), costoUsd: costo, detalle: { texto: fallo, ...(ultimoAvance !== undefined ? { datos: ultimoAvance } : {}) } as Prisma.InputJsonValue },
        });
        if (!marcada.count) return cancelada(e.id, costo);
        await bd.generacion.updateMany({ where: { id: generacionId, estado: 'EN_CURSO' }, data: { estado: 'ERROR', terminadoEn: new Date() } });
        await bd.proyecto.update({ where: { id: g.proyectoId }, data: { estado: 'BORRADOR' } });
        await emitir(etapa, 'ERROR', fallo);
        await emitir(TAREA_GENERAR, 'ERROR', fallo);
        return { estado: 'ERROR' };
      }

      // CP-045: si la cancelaron mientras corría, la API ya marcó la etapa CANCELADO y su resultado no se guarda.
      const detalle = { texto: resultado!.texto, ...(resultado!.datos !== undefined ? { datos: resultado!.datos } : {}) } as Prisma.InputJsonValue;
      const guardada = await bd.generacionEtapa.updateMany({
        where: { id: e.id, estado: 'EN_CURSO' }, data: { estado: conRevision ? 'EN_REVISION' : 'COMPLETADO', fin: new Date(), costoUsd: costo, detalle },
      });
      if (!guardada.count) return cancelada(e.id, costo);
      if (verificacion && ultima) await bd.revisionEtapa.update({ where: { id: ultima.id }, data: { verificacion: verificacion as unknown as Prisma.InputJsonValue } });
      if (conRevision) {
        // ADR-017 · La generación se detiene hasta que una persona apruebe o pida rehacer (POST …/etapas/{etapa}/aprobar|rehacer).
        const detenida = await bd.generacion.updateMany({ where: { id: generacionId, estado: 'EN_CURSO' }, data: { estado: 'EN_REVISION' } });
        if (!detenida.count) return { estado: 'CANCELADO' };
        await emitir(etapa, 'EN_REVISION', resultado!.texto);
        await emitir(TAREA_GENERAR, 'EN_REVISION', `${NOMBRE_ETAPA[etapa]}: lista para tu revisión`);
        await trabajo.updateProgress(await avance());
        return { estado: 'EN_REVISION' };
      }
      anteriores[etapa] = resultado!.datos;
      await emitir(etapa, 'COMPLETADO');
      await trabajo.updateProgress(await avance());
    }

    const fin = await bd.generacion.updateMany({ where: { id: generacionId, estado: 'EN_CURSO' }, data: { estado: 'COMPLETADO', terminadoEn: new Date() } });
    if (!fin.count) return { estado: 'CANCELADO' };
    // El proyecto pasa a revisión solo con las 11 etapas hechas; si faltan etapas por habilitar, vuelve a borrador.
    const completas = await todasHechas();
    await bd.proyecto.update({ where: { id: g.proyectoId }, data: { estado: completas ? 'REVISION' : 'BORRADOR' } });
    await emitir(TAREA_GENERAR, 'COMPLETADO');
    return { estado: 'COMPLETADO' };
  };
}
