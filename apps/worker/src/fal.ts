// HU-2002 (ADR-025) · Peticiones a fal por la cola, con webhook y consulta de respaldo (docs/ia-multimedia/
// 03-integracion-fal.md). Cada petición queda en PeticionIA:
//   enviar → ENVIADA (con request_id) → el webhook o la consulta de respaldo traen la salida → se copian los archivos a
//   nuestro almacén (las URLs de fal caducan) → se registra el costo → COMPLETADA → la etapa que la pidió sigue.
// Un error temporal se reintenta 2 veces (30 s y 2 min); el contenido rechazado va a revisión humana; un error de
// validación es de programación y alerta; agotados los reintentos, la etapa puede pasar al respaldo (HU-2005).
// El manejador es idempotente: fal puede entregar el mismo request_id más de una vez.
import { createHash } from 'node:crypto';
import {
  archivosDeSalidaFal, type ClienteFal, clasificarErrorFal, costoFal, extensionDeMime, leerWebhookFal, politicaErrorFal, type TarifaFal, type TipoErrorFal,
} from '@aptio/ai';
import { COLA_FAL, type DatosFalReenviar, type DatosFalResultado, TAREA_FAL_CONCILIAR, TAREA_FAL_REENVIAR, TAREA_FAL_RESULTADO, TAREA_FAL_REVISAR, TAREA_FAL_TARIFAS } from '@aptio/colas';
import { Prisma, type PrismaClient } from '@aptio/db';
import { type ConnectionOptions, Worker } from 'bullmq';
import { actualizarTarifasFal, conciliarFal, type DependenciasTarifas, previstoPeticion, tarifasVigentesFal, vigilarLimitePlanIa } from './tarifas-fal.js';

export type PeticionFal = Prisma.PeticionIAGetPayload<object>;

export interface ArchivoGuardado { clave: string; mime: string; tipo: string; bytes: number; ancho?: number; alto?: number; /** HU-2010 · sha256 del archivo copiado. */ hash?: string }

/** Lo que hace la etapa cuando su petición termina; se registra por etapa. */
export type AlCompletarFal = (bd: PrismaClient, p: PeticionFal, archivos: ArchivoGuardado[]) => Promise<void>;
export type AlFallarFal = (bd: PrismaClient, p: PeticionFal, motivo: { tipo: TipoErrorFal; accion: 'revision' | 'respaldo' | 'alerta'; error: string }) => Promise<void>;

export interface DependenciasFal {
  cliente: ClienteFal;
  subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void>;
  /** URL pública con HTTPS del webhook de la API (FAL_WEBHOOK_URL). Sin ella, solo la consulta de respaldo. */
  webhookUrl?: string | undefined;
  /** Para descargar los archivos de fal (pruebas: un doble). */
  descargar?: (url: string) => Promise<Uint8Array>;
  /** Programa el reenvío tras un error temporal. Sin cola (pruebas), el reenvío lo hace quien llame. */
  programarReenvio?: (peticionId: string, esperaMs: number) => Promise<void>;
  /** Tarifas fijas (pruebas). Sin ellas, las vigentes de `TarifaIA` con la referencia de respaldo (HU-2003). */
  tarifas?: TarifaFal[];
  /** HU-2003 · Comprobar el tope de IA del plan antes de enviar (por defecto, sí). */
  vigilarPlan?: boolean;
  alCompletar?: Partial<Record<string, AlCompletarFal>>;
  alFallar?: Partial<Record<string, AlFallarFal>>;
  ahora?: () => Date;
}

export interface PedidoFal {
  etapa: string;
  endpoint: string;
  entrada: Record<string, unknown>;
  organizacionId?: string | null;
  proyectoId?: string | null;
  trabajoIAId?: string | null;
  referencia?: Record<string, unknown>;
  esVideo?: boolean;
  nivelCalidad?: string | null;
}

/** Minutos sin noticias antes de consultar el estado en la cola de fal: 5 en imagen y voz, 20 en video. */
export const ESPERA_CONSULTA_MIN = { normal: 5, video: 20 } as const;

const descargarHttp = async (url: string): Promise<Uint8Array> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo descargar el archivo de fal (${r.status})`);
  return new Uint8Array(await r.arrayBuffer());
};
const json = (v: unknown) => v as Prisma.InputJsonValue;
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 2000);

const tarifasDe = async (bd: PrismaClient, deps: DependenciasFal) => deps.tarifas ?? (await tarifasVigentesFal(bd));

/**
 * Crea la petición y la envía a la cola de fal. Con el cliente simulado, la completa en el acto. HU-2003 · Antes, si la
 * organización tiene un plan con tope de IA por curso o por video, el costo previsto no puede pasarlo
 * (LimiteIaPlanSuperado, sin crear la petición ni gastar).
 */
export async function enviarPeticionFal(bd: PrismaClient, deps: DependenciasFal, pedido: PedidoFal): Promise<PeticionFal> {
  if (pedido.organizacionId && deps.vigilarPlan !== false) {
    const previstoUsd = previstoPeticion(pedido.endpoint, pedido.entrada, await tarifasDe(bd, deps));
    await vigilarLimitePlanIa(bd, { organizacionId: pedido.organizacionId, proyectoId: pedido.proyectoId ?? null, esVideo: pedido.esVideo ?? false, previstoUsd });
  }
  const p = await bd.peticionIA.create({
    data: {
      plataforma: 'fal', etapa: pedido.etapa, endpoint: pedido.endpoint, entrada: json(pedido.entrada), esVideo: pedido.esVideo ?? false,
      organizacionId: pedido.organizacionId ?? null, proyectoId: pedido.proyectoId ?? null, trabajoIAId: pedido.trabajoIAId ?? null,
      nivelCalidad: pedido.nivelCalidad ?? null, ...(pedido.referencia ? { referencia: json(pedido.referencia) } : {}),
    },
  });
  return enviar(bd, deps, p);
}

/** Envía (o reenvía) una petición ya creada. */
async function enviar(bd: PrismaClient, deps: DependenciasFal, p: PeticionFal): Promise<PeticionFal> {
  let requestId: string;
  try {
    requestId = (await deps.cliente.enviar(p.endpoint, p.entrada as Record<string, unknown>, deps.webhookUrl ? { webhookUrl: deps.webhookUrl } : {})).requestId;
  } catch (e) {
    return fallar(bd, deps, p, clasificarErrorFal(e), mensaje(e));
  }
  const enviada = await bd.peticionIA.update({ where: { id: p.id }, data: { requestId, estado: 'ENVIADA', enviadaEn: deps.ahora?.() ?? new Date(), error: null, tipoError: null } });
  // El simulado no tiene webhook: su salida ya está lista.
  if (deps.cliente.nombre === 'simulado') return completar(bd, deps, enviada, await deps.cliente.resultado(p.endpoint, requestId));
  return enviada;
}

/** Reenvía una petición que quedó en REINTENTO (la llama la cola tras la espera). */
export async function reenviarPeticionFal(bd: PrismaClient, deps: DependenciasFal, peticionId: string): Promise<PeticionFal | null> {
  const p = await bd.peticionIA.findUnique({ where: { id: peticionId } });
  if (!p || p.estado !== 'REINTENTO') return p;
  return enviar(bd, deps, p);
}

/**
 * Procesa el cuerpo del webhook (ya verificada la firma en la API). Idempotente: una petición ya completada o fallida
 * no cambia. Un request_id desconocido se ignora (null).
 */
export async function procesarWebhookFal(bd: PrismaClient, deps: DependenciasFal, cuerpo: string): Promise<PeticionFal | null> {
  const w = leerWebhookFal(cuerpo);
  if (!w) throw new Error('El cuerpo del webhook de fal no tiene la forma esperada');
  const p = await bd.peticionIA.findUnique({ where: { requestId: w.requestId } });
  if (!p || p.estado !== 'ENVIADA') return p;
  if (w.estado === 'ERROR') return fallar(bd, deps, p, clasificarErrorFal(`${w.error} ${JSON.stringify(w.detalle ?? '')}`), w.error);
  // «OK» sin salida serializada: el resultado se recupera de la cola.
  const salida = w.estado === 'OK' ? w.salida : await deps.cliente.resultado(p.endpoint, w.requestId);
  return completar(bd, deps, p, salida);
}

/** Copia los archivos, registra el costo, marca COMPLETADA y avisa a la etapa. */
async function completar(bd: PrismaClient, deps: DependenciasFal, p: PeticionFal, salida: unknown): Promise<PeticionFal> {
  // Otra entrega del mismo webhook pudo llegar antes: solo una pasa de ENVIADA a «procesando» (la que actualiza la fila).
  const { count } = await bd.peticionIA.updateMany({ where: { id: p.id, estado: 'ENVIADA' }, data: { estado: 'PROCESANDO' } });
  if (count === 0) return (await bd.peticionIA.findUniqueOrThrow({ where: { id: p.id } }));
  const descargar = deps.descargar ?? descargarHttp;
  const archivos: ArchivoGuardado[] = [];
  try {
    for (const [i, a] of archivosDeSalidaFal(salida).entries()) {
      const bytes = await descargar(a.url);
      const clave = `ia/${p.organizacionId ?? 'plataforma'}/fal/${p.id}/${i + 1}.${extensionDeMime(a.mime)}`;
      await deps.subir(clave, bytes, a.mime);
      archivos.push({ clave, mime: a.mime, tipo: a.tipo, bytes: bytes.length, hash: createHash('sha256').update(bytes).digest('hex'), ...(a.ancho ? { ancho: a.ancho } : {}), ...(a.alto ? { alto: a.alto } : {}) });
    }
  } catch (e) {
    // Sin copia no hay resultado: vuelve a ENVIADA para que la consulta de respaldo lo intente antes de que caduque.
    await bd.peticionIA.update({ where: { id: p.id }, data: { estado: 'ENVIADA', error: `No se copiaron los archivos: ${mensaje(e)}` } });
    throw e;
  }
  const costo = costoFal(p.endpoint, p.entrada as Record<string, unknown>, salida, await tarifasDe(bd, deps));
  const hecha = await bd.peticionIA.update({
    where: { id: p.id },
    data: {
      estado: 'COMPLETADA', salida: json(salida ?? null), archivos: json(archivos), costoUsd: costo ?? 0, costoEsEstimado: true,
      completadaEn: deps.ahora?.() ?? new Date(), error: costo === null ? `Sin tarifa registrada para ${p.endpoint}: el costo quedó en 0` : null,
    },
  });
  if (costo && p.trabajoIAId) await bd.trabajoIA.update({ where: { id: p.trabajoIAId }, data: { costoUsd: { increment: costo } } });
  await deps.alCompletar?.[p.etapa]?.(bd, hecha, archivos);
  return hecha;
}

/** Aplica la política de errores: reintentar, revisión humana, alerta o respaldo. */
async function fallar(bd: PrismaClient, deps: DependenciasFal, p: PeticionFal, tipo: TipoErrorFal, error: string): Promise<PeticionFal> {
  const politica = politicaErrorFal(tipo, p.reintentos);
  if (politica.accion === 'reintentar') {
    const r = await bd.peticionIA.update({ where: { id: p.id }, data: { estado: 'REINTENTO', reintentos: { increment: 1 }, tipoError: tipo, error } });
    await deps.programarReenvio?.(p.id, politica.esperaMs);
    return r;
  }
  const r = await bd.peticionIA.update({ where: { id: p.id }, data: { estado: politica.accion === 'revision' ? 'REVISION' : 'FALLIDA', tipoError: tipo, error, completadaEn: deps.ahora?.() ?? new Date() } });
  if (politica.accion === 'alerta') console.error(`[fal] ${p.endpoint} rechazó la petición ${p.id} por sus parámetros: ${error}`);
  await deps.alFallar?.[p.etapa]?.(bd, r, { tipo, accion: politica.accion, error });
  return r;
}

/**
 * Consulta de respaldo: las peticiones ENVIADA sin noticias tras 5 min (20 en video) se consultan en la cola; si ya
 * terminaron, se procesan como si hubiera llegado el webhook (fal deja de reintentarlo cuando su resultado expira).
 */
export async function revisarPendientesFal(bd: PrismaClient, deps: DependenciasFal): Promise<{ revisadas: number; completadas: number }> {
  const ahora = deps.ahora?.() ?? new Date();
  const limite = (min: number) => new Date(ahora.getTime() - min * 60_000);
  const pendientes = await bd.peticionIA.findMany({
    where: {
      estado: 'ENVIADA', requestId: { not: null },
      OR: [{ esVideo: false, enviadaEn: { lte: limite(ESPERA_CONSULTA_MIN.normal) } }, { esVideo: true, enviadaEn: { lte: limite(ESPERA_CONSULTA_MIN.video) } }],
    },
    orderBy: { enviadaEn: 'asc' }, take: 50,
  });
  let completadas = 0;
  for (const p of pendientes) {
    try {
      if ((await deps.cliente.estado(p.endpoint, p.requestId!)) !== 'COMPLETADA') continue;
      const r = await completar(bd, deps, p, await deps.cliente.resultado(p.endpoint, p.requestId!));
      if (r.estado === 'COMPLETADA') completadas++;
    } catch (e) {
      await fallar(bd, deps, p, clasificarErrorFal(e), mensaje(e)).catch(() => undefined);
    }
  }
  return { revisadas: pendientes.length, completadas };
}

/** La cola `fal`: resultado del webhook, consulta de respaldo, reenvíos y, desde HU-2003, tarifas y conciliación. */
export function crearTrabajadorFal(
  bd: PrismaClient, deps: DependenciasFal,
  opciones: { connection: ConnectionOptions; prefix: string; concurrencia?: number; tarifas?: DependenciasTarifas; /** HU-2010 · Otras tareas de la cola (la pieza de la biblioteca de audio). */ otras?: Partial<Record<string, (datos: unknown) => Promise<unknown>>> },
): Worker {
  return new Worker(
    COLA_FAL,
    async (job) => {
      if (job.name === TAREA_FAL_RESULTADO) return (await procesarWebhookFal(bd, deps, (job.data as DatosFalResultado).cuerpo))?.estado ?? 'desconocida';
      if (job.name === TAREA_FAL_REENVIAR) return (await reenviarPeticionFal(bd, deps, (job.data as DatosFalReenviar).peticionId))?.estado ?? 'desconocida';
      if (job.name === TAREA_FAL_REVISAR) return revisarPendientesFal(bd, deps);
      if (job.name === TAREA_FAL_TARIFAS) return actualizarTarifasFal(bd, opciones.tarifas ?? {});
      if (job.name === TAREA_FAL_CONCILIAR) return conciliarFal(bd, opciones.tarifas ?? {});
      const otra = opciones.otras?.[job.name];
      if (otra) return otra(job.data);
      return null;
    },
    { connection: opciones.connection, prefix: opciones.prefix, concurrency: opciones.concurrencia ?? 4 },
  );
}
