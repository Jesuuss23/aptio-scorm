// HU-2013 (ADR-025) · Ficha del personaje del cliente. La API crea la ficha con sus 4 tomas en GENERANDO y encola su id
// en la cola `fal`; aquí cada toma va a Nano Banana Pro con las referencias del personaje (la principal y otra vista) y,
// en el plano medio y el escenario, la imagen del escenario del kit, por URL firmada del almacén. Al completar, la imagen
// queda como recurso del cliente con su procedencia y la toma pasa a LISTA; con las 4 listas la ficha queda PROPUESTA.
// Con el cliente simulado (sin FAL_KEY) se completa en el acto.
import type { PrismaClient } from '@aptio/db';
import { entradaToma, estadoDeTomas, ordenToma, type TomaFicha } from '@aptio/schema/ficha-personaje';
import { CUADROS_DESDE_BASE, cuadroDeToma, entradaCuadro, esTomaAnimacion, recortarVerde, TAMANO_CUADRO, tomaDeCuadro } from '@aptio/schema/personaje-animado';
import type { PersonajeKit } from '@aptio/schema/personaje-kit';
import sharp from 'sharp';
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
  const pendientes = ficha.tomas.filter((t) => t.estado === 'GENERANDO' && !t.peticionId && !esTomaAnimacion(t.toma))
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
  await generarCuadros(bd, deps, ficha, personaje, urls.personaje);
  await actualizarEstado(bd, fichaId);
  return (await bd.fichaPersonaje.findUniqueOrThrow({ where: { id: fichaId } })).estado;
}

/**
 * ADR-032 · Los cuadros de la animación (tomas `anim_*` de la ficha aprobada). Primero el cuadro base, con la toma de
 * frente de la ficha y la imagen principal como referencias; cuando está listo, los demás salen de su original sobre
 * verde, para que solo cambie la cara o la pose. Si el base falla, los demás quedan en ERROR.
 */
async function generarCuadros(bd: PrismaClient, deps: DependenciasFal & { urlFirmada: (clave: string) => Promise<string> }, ficha: { id: string; clienteId: string; organizacionId: string; estado: string }, personaje: PersonajeKit, refs: string[]): Promise<void> {
  if (ficha.estado !== 'APROBADA') return;
  const tomas = (await bd.fichaPersonajeToma.findMany({ where: { fichaId: ficha.id } })).filter((t) => esTomaAnimacion(t.toma));
  const pendiente = (t: { estado: string; peticionId: string | null }) => t.estado === 'GENERANDO' && !t.peticionId;
  if (!tomas.some(pendiente)) return;
  const enviar = async (t: { id: string; toma: string }, urls: { personaje: string[]; base: string | null }) => {
    try {
      // Otra vuelta (el base recién completado vuelve a llamar aquí) pudo enviarla ya.
      const actual = await bd.fichaPersonajeToma.findUnique({ where: { id: t.id }, select: { estado: true, peticionId: true } });
      if (!actual || !pendiente(actual)) return;
      if (!urls.personaje.length && !urls.base) throw new Error('No se encontraron las imágenes del personaje en la biblioteca del cliente');
      const { endpoint, entrada } = entradaCuadro(cuadroDeToma(t.toma)!, personaje, urls);
      const peticion = await enviarPeticionFal(bd, deps, { etapa: ETAPA_FICHA_PERSONAJE, endpoint, entrada, organizacionId: ficha.organizacionId, referencia: { fichaId: ficha.id, tomaId: t.id } });
      await bd.fichaPersonajeToma.update({ where: { id: t.id }, data: { peticionId: peticion.id, requestId: peticion.requestId } });
    } catch (e) {
      await bd.fichaPersonajeToma.updateMany({ where: { id: t.id, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: mensaje(e) } });
    }
  };
  const base = tomas.find((t) => t.toma === tomaDeCuadro('neutral'));
  if (base && pendiente(base)) {
    // La toma de frente de la ficha (cuerpo entero) es la mejor referencia del cuadro base; después, la principal.
    const frente = await bd.fichaPersonajeToma.findFirst({ where: { fichaId: ficha.id, toma: 'frente', estado: 'LISTA', recursoId: { not: null } }, select: { recursoId: true } });
    const rec = frente?.recursoId ? await bd.recurso.findFirst({ where: { id: frente.recursoId, clienteId: ficha.clienteId }, select: { claveS3: true } }) : null;
    await enviar(base, { personaje: [...(rec ? [await deps.urlFirmada(rec.claveS3)] : []), ...refs].slice(0, 2), base: null });
    return;
  }
  const dependientes = tomas.filter((t) => pendiente(t) && (CUADROS_DESDE_BASE as readonly string[]).includes(cuadroDeToma(t.toma)!));
  if (!dependientes.length || base?.estado === 'GENERANDO') return;
  const recBase = base?.estado === 'LISTA' && base.recursoId ? await bd.recurso.findFirst({ where: { id: base.recursoId, clienteId: ficha.clienteId }, select: { claveS3: true, metadatos: true } }) : null;
  if (!recBase) {
    await bd.fichaPersonajeToma.updateMany({ where: { id: { in: dependientes.map((t) => t.id) }, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: 'No se pudo generar el cuadro base del personaje' } });
    return;
  }
  // El original sobre verde (sin recortar): el modelo edita esa imagen y devuelve otra sobre el mismo verde.
  const original = (recBase.metadatos as { original?: string } | null)?.original ?? recBase.claveS3;
  const urlBase = await deps.urlFirmada(original);
  for (const t of dependientes) await enviar(t, { personaje: [], base: urlBase });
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

export const LICENCIA_CUADRO = `${LICENCIA_FICHA}; fondo verde recortado por Aptio`;
type AlmacenCuadros = { leer: (clave: string) => Promise<Uint8Array>; subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void> };
type DepsCuadros = DependenciasFal & { urlFirmada: (clave: string) => Promise<string> };

/** El cuadro sin su fondo verde: WebP con transparencia de 810 × 1080, sin recortar los bordes (todos los cuadros calzan). */
export async function recortarCuadro(original: Uint8Array): Promise<Uint8Array> {
  const { data, info } = await sharp(Buffer.from(original), { failOn: 'none' }).resize({ width: TAMANO_CUADRO.ancho, height: TAMANO_CUADRO.alto, fit: 'cover' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  recortarVerde(data);
  return new Uint8Array(await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 88, alphaQuality: 90 }).toBuffer());
}

/**
 * ADR-032 · Como `alCompletarToma`, y además los cuadros de la animación: la imagen sobre verde se recorta y se guarda
 * como WebP con transparencia (el original queda en `metadatos.original`); con el cuadro base listo salen los demás.
 */
export function crearAlCompletarToma(almacen: AlmacenCuadros, deps: () => DepsCuadros): AlCompletarFal {
  return async (bd, peticion, archivos) => {
    const ref = refDe(peticion);
    const toma = ref?.tomaId ? await bd.fichaPersonajeToma.findUnique({ where: { id: ref.tomaId }, include: { ficha: true } }) : null;
    const cuadro = toma ? cuadroDeToma(toma.toma) : null;
    if (!toma || !cuadro) return alCompletarToma(bd, peticion, archivos);
    if (toma.estado !== 'GENERANDO') return;
    const imagen = archivos.find((a) => a.tipo === 'imagen') ?? archivos[0];
    try {
      if (!imagen) throw new Error('fal no devolvió la imagen');
      const recortado = await recortarCuadro(await almacen.leer(imagen.clave));
      const clave = `${imagen.clave.replace(/\.[a-z0-9]+$/i, '')}-recortado.webp`;
      await almacen.subir(clave, recortado, 'image/webp');
      const recurso = await bd.recurso.create({
        data: {
          organizacionId: toma.ficha.organizacionId, clienteId: toma.ficha.clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: clave, mime: 'image/webp', bytes: BigInt(recortado.byteLength),
          hash: `fal:${peticion.requestId ?? peticion.id}:recortado`, nombre: `personaje-${cuadro}-${toma.fichaId.slice(0, 8)}.webp`,
          proveedor: 'fal', modelo: peticion.endpoint, licencia: LICENCIA_CUADRO,
          metadatos: { prompt: toma.prompt, requestId: peticion.requestId, fichaId: toma.fichaId, toma: toma.toma, original: imagen.clave, ...TAMANO_CUADRO },
        },
      });
      await bd.fichaPersonajeToma.update({ where: { id: toma.id }, data: { estado: 'LISTA', recursoId: recurso.id, peticionId: peticion.id, requestId: peticion.requestId, costoUsd: peticion.costoUsd } });
    } catch (e) {
      await bd.fichaPersonajeToma.update({ where: { id: toma.id }, data: { estado: 'ERROR', motivo: mensaje(e), peticionId: peticion.id } });
    }
    if (cuadro === 'neutral') await generarFicha(bd, deps(), toma.fichaId);
  };
}

/** Si fal la rechaza o se agotan los reintentos, la toma queda en ERROR con el motivo. */
export const alFallarToma: AlFallarFal = async (bd, peticion, motivo) => {
  const ref = refDe(peticion);
  if (!ref?.tomaId || !ref.fichaId) return;
  const { count } = await bd.fichaPersonajeToma.updateMany({ where: { id: ref.tomaId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: motivo.error.slice(0, 500), peticionId: peticion.id } });
  // ADR-032 · Sin el cuadro base no salen los demás cuadros de la animación.
  const esBase = count ? await bd.fichaPersonajeToma.count({ where: { id: ref.tomaId, toma: tomaDeCuadro('neutral') } }) : 0;
  if (esBase) await bd.fichaPersonajeToma.updateMany({ where: { fichaId: ref.fichaId, toma: { startsWith: 'anim_' }, estado: 'GENERANDO', peticionId: null }, data: { estado: 'ERROR', motivo: 'No se pudo generar el cuadro base del personaje' } });
  await actualizarEstado(bd, ref.fichaId);
};
