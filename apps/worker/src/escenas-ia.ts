// ADR-028 (entrega 2) · Escenas del kit generadas con IA. La API crea la escena en GENERANDO con su prompt y encola su
// id en la cola `fal`; aquí va a Nano Banana Pro con las referencias de estilo activas del kit (por URL firmada) o, sin
// ellas, al endpoint de texto. Al completar, la imagen queda como recurso del cliente con su procedencia y la escena
// pasa a LISTA, como propuesta: el equipo decide si la agrega a las escenas del kit. Con el cliente simulado (sin
// FAL_KEY) se completa en el acto.
import type { PrismaClient } from '@aptio/db';
import { entradaEscena, LICENCIA_ESCENA_IA } from '@aptio/schema/escenas-ia';
import { referenciasActivas } from '@aptio/schema/ilustraciones';
import { type AlCompletarFal, type AlFallarFal, type DependenciasFal, enviarPeticionFal } from './fal.js';

export const ETAPA_ESCENA_IA = 'ESCENA_KIT';

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Envía la escena a fal si aún no tiene petición. Devuelve su estado. */
export async function generarEscenaIa(bd: PrismaClient, deps: DependenciasFal & { urlFirmada: (clave: string) => Promise<string> }, escenaId: string): Promise<string> {
  const escena = await bd.escenaIa.findUnique({ where: { id: escenaId } });
  if (!escena) return 'desconocida';
  if (escena.estado !== 'GENERANDO' || escena.peticionId) return escena.estado;
  try {
    const kit = await bd.kitMarca.findUnique({ where: { clienteId: escena.clienteId }, select: { referenciasEstilo: true } });
    const ids = referenciasActivas(kit?.referenciasEstilo).map((r) => r.recursoId);
    const recursos = ids.length ? await bd.recurso.findMany({ where: { id: { in: ids }, clienteId: escena.clienteId }, select: { id: true, claveS3: true } }) : [];
    // En el orden del kit; una referencia que ya no está en la biblioteca se salta.
    const urls = await Promise.all(ids.flatMap((id) => recursos.filter((r) => r.id === id)).map((r) => deps.urlFirmada(r.claveS3)));
    const { endpoint, entrada } = entradaEscena(escena.prompt, urls, escena.resolucion === '4K' ? '4K' : '2K');
    const peticion = await enviarPeticionFal(bd, deps, { etapa: ETAPA_ESCENA_IA, endpoint, entrada, organizacionId: escena.organizacionId, referencia: { escenaId } });
    await bd.escenaIa.updateMany({ where: { id: escenaId, peticionId: null }, data: { peticionId: peticion.id, requestId: peticion.requestId } });
  } catch (e) {
    await bd.escenaIa.updateMany({ where: { id: escenaId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: mensaje(e) } });
  }
  return (await bd.escenaIa.findUniqueOrThrow({ where: { id: escenaId } })).estado;
}

const escenaDe = (p: { referencia: unknown }) => (p.referencia as { escenaId?: string } | null)?.escenaId;

/** Al completar: la imagen queda como recurso del cliente y la escena, LISTA. */
export const alCompletarEscenaIa: AlCompletarFal = async (bd, peticion, archivos) => {
  const escenaId = escenaDe(peticion);
  if (!escenaId) return;
  const escena = await bd.escenaIa.findUnique({ where: { id: escenaId } });
  if (!escena || escena.estado !== 'GENERANDO') return;
  const imagen = archivos.find((a) => a.tipo === 'imagen') ?? archivos[0];
  if (!imagen) {
    await bd.escenaIa.update({ where: { id: escenaId }, data: { estado: 'ERROR', motivo: 'fal no devolvió la imagen', peticionId: peticion.id } });
    return;
  }
  const recurso = await bd.recurso.create({
    data: {
      organizacionId: escena.organizacionId, clienteId: escena.clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: imagen.clave, mime: imagen.mime, bytes: BigInt(imagen.bytes),
      hash: imagen.hash ?? `fal:${peticion.requestId ?? peticion.id}`, nombre: `escena-${escenaId.slice(0, 8)}.png`,
      proveedor: 'fal', modelo: peticion.endpoint, licencia: LICENCIA_ESCENA_IA,
      metadatos: { prompt: escena.prompt, requestId: peticion.requestId, escenaIaId: escenaId },
    },
  });
  await bd.escenaIa.update({ where: { id: escenaId }, data: { estado: 'LISTA', recursoId: recurso.id, peticionId: peticion.id, requestId: peticion.requestId, costoUsd: peticion.costoUsd } });
};

/** Si fal la rechaza o se agotan los reintentos, la escena queda en ERROR con el motivo. */
export const alFallarEscenaIa: AlFallarFal = async (bd, peticion, motivo) => {
  const escenaId = escenaDe(peticion);
  if (!escenaId) return;
  await bd.escenaIa.updateMany({ where: { id: escenaId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: motivo.error.slice(0, 500), peticionId: peticion.id } });
};
