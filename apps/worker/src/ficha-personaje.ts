// HU-2013 (ADR-025) · Ficha del personaje del cliente. La API crea la ficha con sus 4 tomas en GENERANDO y encola su id
// en la cola `fal`; aquí cada toma va a Nano Banana Pro con las referencias del personaje (la principal y otra vista) y,
// en el plano medio y el escenario, la imagen del escenario del kit, por URL firmada del almacén. Al completar, la imagen
// queda como recurso del cliente con su procedencia y la toma pasa a LISTA; con las 4 listas la ficha queda PROPUESTA.
// Con el cliente simulado (sin FAL_KEY) se completa en el acto.
import type { PrismaClient } from '@aptio/db';
import { entradaToma, estadoDeTomas, ordenToma, type TomaFicha } from '@aptio/schema/ficha-personaje';
import type { PersonajeKit } from '@aptio/schema/personaje-kit';
import { type AlCompletarFal, type AlFallarFal, type DependenciasFal, enviarPeticionFal } from './fal.js';

export const ETAPA_FICHA_PERSONAJE = 'FICHA_PERSONAJE';
export const LICENCIA_FICHA = 'Nano Banana Pro en fal.ai · uso comercial (plan de pago); personaje del cliente según su kit';

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/** Recalcula el estado de la ficha desde sus tomas (si no fue aprobada ni reemplazada). */
async function actualizarEstado(bd: PrismaClient, fichaId: string): Promise<void> {
  const ficha = await bd.fichaPersonaje.findUnique({ where: { id: fichaId }, include: { tomas: { select: { estado: true } } } });
  if (!ficha || ficha.estado === 'APROBADA' || ficha.estado === 'REEMPLAZADA') return;
  const estado = estadoDeTomas(ficha.tomas);
  if (estado !== ficha.estado) await bd.fichaPersonaje.updateMany({ where: { id: fichaId, estado: ficha.estado }, data: { estado } });
}

/** Envía a fal las tomas de la ficha que aún no tienen petición. Devuelve el estado de la ficha. */
export async function generarFicha(bd: PrismaClient, deps: DependenciasFal & { urlFirmada: (clave: string) => Promise<string> }, fichaId: string): Promise<string> {
  const ficha = await bd.fichaPersonaje.findUnique({ where: { id: fichaId }, include: { tomas: true } });
  if (!ficha) return 'desconocida';
  // ADR-031 · La toma sobre verde se pide aparte, con la ficha ya aprobada: también se genera.
  const conVerdePendiente = ficha.estado === 'APROBADA' && ficha.tomas.some((t) => t.estado === 'GENERANDO' && !t.peticionId);
  if (ficha.estado !== 'GENERANDO' && !conVerdePendiente) return ficha.estado;
  const kit = await bd.kitMarca.findUnique({ where: { clienteId: ficha.clienteId }, select: { personajeCliente: true } });
  const personaje = kit?.personajeCliente as PersonajeKit | null | undefined;
  // En el orden de la ficha (frente, plano medio, perfil, escenario y la verde): la base no garantiza el orden de las filas.
  const pendientes = ficha.tomas.filter((t) => t.estado === 'GENERANDO' && !t.peticionId)
    .sort((a, b) => ordenToma(a.toma) - ordenToma(b.toma));
  if (!personaje) {
    await bd.fichaPersonajeToma.updateMany({ where: { fichaId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: 'El kit ya no tiene el personaje del cliente' } });
    await actualizarEstado(bd, fichaId);
    return (await bd.fichaPersonaje.findUniqueOrThrow({ where: { id: fichaId } })).estado;
  }
  // Las referencias: la imagen principal y la segunda vista (si hay), y el escenario.
  const ids = [...personaje.referencias.slice(0, 2).map((r) => r.recursoId), ...(personaje.escenarioRecursoId ? [personaje.escenarioRecursoId] : [])];
  const recursos = await bd.recurso.findMany({ where: { id: { in: ids }, clienteId: ficha.clienteId }, select: { id: true, claveS3: true } });
  const clave = new Map(recursos.map((r) => [r.id, r.claveS3]));
  const urlDe = async (id: string | null | undefined) => (id && clave.has(id) ? deps.urlFirmada(clave.get(id)!) : null);
  const urls = {
    personaje: (await Promise.all(personaje.referencias.slice(0, 2).map((r) => urlDe(r.recursoId)))).filter((u): u is string => Boolean(u)),
    escenario: await urlDe(personaje.escenarioRecursoId),
  };
  for (const t of pendientes) {
    try {
      if (!urls.personaje.length) throw new Error('No se encontraron las imágenes del personaje en la biblioteca del cliente');
      const { endpoint, entrada } = entradaToma(t.toma as TomaFicha, personaje, urls);
      const peticion = await enviarPeticionFal(bd, deps, { etapa: ETAPA_FICHA_PERSONAJE, endpoint, entrada, organizacionId: ficha.organizacionId, referencia: { fichaId, tomaId: t.id } });
      await bd.fichaPersonajeToma.update({ where: { id: t.id }, data: { peticionId: peticion.id, requestId: peticion.requestId } });
    } catch (e) {
      await bd.fichaPersonajeToma.updateMany({ where: { id: t.id, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: mensaje(e) } });
    }
  }
  await actualizarEstado(bd, fichaId);
  return (await bd.fichaPersonaje.findUniqueOrThrow({ where: { id: fichaId } })).estado;
}

const refDe = (p: { referencia: unknown }) => p.referencia as { fichaId?: string; tomaId?: string } | null;

/** Al completar una toma: la imagen queda como recurso del cliente y la toma, LISTA. */
export const alCompletarToma: AlCompletarFal = async (bd, peticion, archivos) => {
  const ref = refDe(peticion);
  if (!ref?.tomaId || !ref.fichaId) return;
  const toma = await bd.fichaPersonajeToma.findUnique({ where: { id: ref.tomaId }, include: { ficha: true } });
  if (!toma || toma.estado !== 'GENERANDO') return;
  const imagen = archivos.find((a) => a.tipo === 'imagen') ?? archivos[0];
  if (!imagen) {
    await bd.fichaPersonajeToma.update({ where: { id: toma.id }, data: { estado: 'ERROR', motivo: 'fal no devolvió la imagen', peticionId: peticion.id } });
    await actualizarEstado(bd, ref.fichaId);
    return;
  }
  const recurso = await bd.recurso.create({
    data: {
      organizacionId: toma.ficha.organizacionId, clienteId: toma.ficha.clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: imagen.clave, mime: imagen.mime, bytes: BigInt(imagen.bytes),
      hash: imagen.hash ?? `fal:${peticion.requestId ?? peticion.id}`, nombre: `ficha-${toma.toma}-${toma.fichaId.slice(0, 8)}.png`,
      proveedor: 'fal', modelo: peticion.endpoint, licencia: LICENCIA_FICHA,
      metadatos: { prompt: toma.prompt, requestId: peticion.requestId, fichaId: toma.fichaId, toma: toma.toma },
    },
  });
  await bd.fichaPersonajeToma.update({ where: { id: toma.id }, data: { estado: 'LISTA', recursoId: recurso.id, peticionId: peticion.id, requestId: peticion.requestId, costoUsd: peticion.costoUsd } });
  await actualizarEstado(bd, ref.fichaId);
};

/** Si fal la rechaza o se agotan los reintentos, la toma queda en ERROR con el motivo. */
export const alFallarToma: AlFallarFal = async (bd, peticion, motivo) => {
  const ref = refDe(peticion);
  if (!ref?.tomaId || !ref.fichaId) return;
  await bd.fichaPersonajeToma.updateMany({ where: { id: ref.tomaId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: motivo.error.slice(0, 500), peticionId: peticion.id } });
  await actualizarEstado(bd, ref.fichaId);
};
