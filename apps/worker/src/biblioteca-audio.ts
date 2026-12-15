// HU-2010 (ADR-025) · Biblioteca de música y efectos. La API crea la pieza en GENERANDO y encola su id en la cola `fal`;
// aquí se envía a fal (con el tope del plan) y, al completar, el audio copiado a nuestro almacén queda como recurso de la
// organización y la pieza pasa a PROPUESTA: alguien del equipo la escucha y la aprueba o la descarta en la API. Con el
// cliente simulado (sin FAL_KEY) se completa en el acto con un MP3 mínimo.
import type { PrismaClient } from '@aptio/db';
import { entradaPieza, MODELOS_AUDIO, type ModeloAudio, type PedidoPiezaAudio, type TipoPiezaAudio } from '@aptio/schema/biblioteca-audio';
import { type AlCompletarFal, type AlFallarFal, type DependenciasFal, enviarPeticionFal } from './fal.js';

/** La etapa de PeticionIA que identifica estas peticiones. */
export const ETAPA_BIBLIOTECA_AUDIO = 'BIBLIOTECA_AUDIO';

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Licencia que guarda el recurso (ADR-010). */
export const licenciaPieza = (modelo: ModeloAudio) => `${MODELOS_AUDIO[modelo].nombre} en fal.ai · uso comercial (plan de pago)`;

/** Envía a fal una pieza en GENERANDO que aún no tiene petición. Devuelve su estado. */
export async function generarPiezaAudio(bd: PrismaClient, deps: DependenciasFal, piezaId: string): Promise<string> {
  const p = await bd.piezaAudio.findUnique({ where: { id: piezaId } });
  if (!p) return 'desconocida';
  if (p.estado !== 'GENERANDO' || p.peticionId) return p.estado;
  const pedido: PedidoPiezaAudio = {
    tipo: p.tipo as TipoPiezaAudio, modelo: p.modelo as ModeloAudio, duracionSeg: p.duracionSeg,
    ...(p.tono ? { tono: p.tono as PedidoPiezaAudio['tono'] & string } : {}), ...(p.uso ? { uso: p.uso as PedidoPiezaAudio['uso'] & string } : {}),
  };
  const { endpoint, entrada } = entradaPieza(pedido, p.prompt);
  try {
    const peticion = await enviarPeticionFal(bd, deps, { etapa: ETAPA_BIBLIOTECA_AUDIO, endpoint, entrada, organizacionId: p.organizacionId, referencia: { piezaId: p.id } });
    // Con el simulado ya se completó (y la pieza ya cambió): aquí solo se enlaza la petición.
    await bd.piezaAudio.update({ where: { id: p.id }, data: { peticionId: peticion.id, requestId: peticion.requestId } });
  } catch (e) {
    await bd.piezaAudio.update({ where: { id: p.id }, data: { estado: 'ERROR', motivo: mensaje(e) } });
  }
  return (await bd.piezaAudio.findUniqueOrThrow({ where: { id: p.id }, select: { estado: true } })).estado;
}

const piezaDe = (p: { referencia: unknown }) => (p.referencia as { piezaId?: string } | null)?.piezaId;

/** Al completar: el audio queda como recurso de la organización y la pieza, PROPUESTA para escucharla. */
export const alCompletarPieza: AlCompletarFal = async (bd, peticion, archivos) => {
  const piezaId = piezaDe(peticion);
  if (!piezaId) return;
  const pieza = await bd.piezaAudio.findUnique({ where: { id: piezaId } });
  if (!pieza || pieza.estado !== 'GENERANDO') return;
  const audio = archivos.find((a) => a.tipo === 'audio') ?? archivos[0];
  if (!audio) {
    await bd.piezaAudio.update({ where: { id: pieza.id }, data: { estado: 'ERROR', motivo: 'fal no devolvió audio', peticionId: peticion.id, requestId: peticion.requestId } });
    return;
  }
  const salida = (peticion.salida ?? {}) as { duration?: number; audio?: { duration?: number } };
  const segundos = salida.audio?.duration ?? salida.duration ?? pieza.duracionSeg;
  const extension = audio.mime.includes('wav') ? 'wav' : 'mp3';
  const recurso = await bd.recurso.create({
    data: {
      organizacionId: pieza.organizacionId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: audio.clave, mime: audio.mime, bytes: BigInt(audio.bytes),
      hash: audio.hash ?? `fal:${peticion.requestId ?? peticion.id}`, duracionMs: Math.round(segundos * 1000),
      nombre: `${pieza.tipo === 'MUSICA' ? 'musica' : 'efecto'}-${pieza.tono ?? pieza.uso}-${pieza.id.slice(0, 8)}.${extension}`,
      proveedor: 'fal', modelo: peticion.endpoint, licencia: licenciaPieza(pieza.modelo as ModeloAudio),
      metadatos: { prompt: pieza.prompt, requestId: peticion.requestId, piezaId: pieza.id },
    },
  });
  await bd.piezaAudio.update({
    where: { id: pieza.id },
    data: { estado: 'PROPUESTA', recursoId: recurso.id, peticionId: peticion.id, requestId: peticion.requestId, costoUsd: peticion.costoUsd },
  });
};

/** Si fal la rechaza o se agotan los reintentos, la pieza queda en ERROR con el motivo. */
export const alFallarPieza: AlFallarFal = async (bd, peticion, motivo) => {
  const piezaId = piezaDe(peticion);
  if (!piezaId) return;
  await bd.piezaAudio.updateMany({ where: { id: piezaId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: motivo.error.slice(0, 500), peticionId: peticion.id } });
};
