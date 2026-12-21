// HU-2015 (ADR-025) · Clips hablados del personaje del cliente. La API crea el clip (pantalla, idioma, modelo según el
// nivel) y encola su id en la cola `fal`; aquí va a Kling AI Avatar v2 con la imagen en plano medio de la ficha
// aprobada y la narración de la pantalla, por URL firmada. Tarda minutos: llega por webhook (o por la consulta de
// respaldo a los 20 min). Al completar, ffmpeg descarta el audio de Kling, pone la narración original normalizada y
// lo deja a 720p con `+faststart`; el póster es el plano medio en WebP. El clip entra a su pantalla como bloque de video
// con los subtítulos de la narración y `narracionIncluida`. Si Pro falla, se reenvía con Standard y queda registrado.
// ADR-031 · Si la imagen es la toma sobre verde de la ficha («solo el personaje»), Kling recibe el prompt del fondo verde
// liso, el clip y el póster se recortan a un retrato 3:4 (540 × 720) y el bloque lleva `croma` para que el reproductor
// quite el verde.
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { costoFal } from '@aptio/ai';
import type { Prisma, PrismaClient } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import { argsPosprocesoClip, bloqueClipId, cajaConMargen, cajaPersonaje, type CajaToma, costoClipUsd, entradaKling, type ModeloKling, NOMBRE_KLING, TAMANO_RETRATO } from '@aptio/schema/avatar-hablado';
import { TAREA_AVATAR, TAREA_IA_CLIP } from '@aptio/schema/conexiones';
import { TOMA_VERDE, VERDE_CROMA } from '@aptio/schema/ficha-personaje';
import sharp from 'sharp';
import { type AlCompletarFal, type AlFallarFal, type DependenciasFal, enviarPeticionFal } from './fal.js';

const ejecutar = promisify(execFile);

export const ETAPA_AVATAR_HABLADO = 'AVATAR_HABLADO';
export const LICENCIA_CLIP = 'Kling AI Avatar v2 en fal.ai · uso comercial (plan de pago); personaje del cliente según su kit';

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);
type DepsClip = DependenciasFal & { urlFirmada: (clave: string) => Promise<string> };

/** ADR-031 · ¿La imagen del clip es la toma sobre verde de una ficha? */
const esTomaVerde = async (bd: PrismaClient, recursoId: string): Promise<boolean> =>
  Boolean(await bd.fichaPersonajeToma.findFirst({ where: { recursoId, toma: TOMA_VERDE }, select: { id: true } }));

/**
 * SUP-467 · Dónde está el personaje en la toma sobre verde (se mide en una copia chica): el clip y su póster se recortan
 * a esa caja, para no cortar la cola, las orejas o las manos. Null si no se puede medir: entonces no se recorta nada.
 */
export async function cajaDeToma(imagen: Uint8Array): Promise<CajaToma | null> {
  try {
    const { data, info } = await sharp(Buffer.from(imagen)).resize({ width: 480, withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return cajaPersonaje(data, info.width, info.height, 3);
  } catch {
    return null;
  }
}

/** El póster del clip recortado: la misma porción de la toma, entera, apoyada abajo sobre verde. */
export async function posterRecortado(imagen: Uint8Array, caja: CajaToma | null): Promise<Uint8Array> {
  let base = sharp(Buffer.from(imagen));
  if (caja) {
    const { width = 0, height = 0 } = await base.metadata();
    const c = cajaConMargen(caja);
    const left = Math.min(width - 1, Math.floor(width * c.x));
    const top = Math.min(height - 1, Math.floor(height * c.y));
    base = base.extract({ left, top, width: Math.max(1, Math.min(width - left, Math.floor(width * c.ancho))), height: Math.max(1, Math.min(height - top, Math.floor(height * c.alto))) });
  }
  return new Uint8Array(await base.resize({ width: TAMANO_RETRATO.ancho, height: TAMANO_RETRATO.alto, fit: 'contain', position: 'bottom', background: VERDE_CROMA }).webp({ quality: 80 }).toBuffer());
}

/** Envía el clip a Kling con el modelo que tiene guardado. Devuelve su estado. */
export async function generarClip(bd: PrismaClient, deps: DepsClip, clipId: string): Promise<string> {
  const clip = await bd.clipAvatar.findUnique({ where: { id: clipId } });
  if (!clip) return 'desconocido';
  if (clip.estado !== 'GENERANDO' || clip.peticionId) return clip.estado;
  try {
    const recursos = await bd.recurso.findMany({ where: { id: { in: [clip.imagenRecursoId, clip.audioRecursoId] }, organizacionId: clip.organizacionId }, select: { id: true, claveS3: true } });
    const clave = (id: string) => recursos.find((r) => r.id === id)?.claveS3;
    const imagen = clave(clip.imagenRecursoId);
    const audio = clave(clip.audioRecursoId);
    if (!imagen) throw new Error('No se encontró la imagen en plano medio de la ficha del personaje');
    if (!audio) throw new Error('No se encontró el audio de la narración de la pantalla');
    const curso = await bd.curso.findUniqueOrThrow({ where: { id: clip.cursoId }, select: { proyectoId: true } });
    const verde = await esTomaVerde(bd, clip.imagenRecursoId);
    const { endpoint, entrada } = entradaKling(clip.modelo as ModeloKling, { imagen: await deps.urlFirmada(imagen), audio: await deps.urlFirmada(audio) }, { verde });
    const p = await enviarPeticionFal(bd, deps, { etapa: ETAPA_AVATAR_HABLADO, endpoint, entrada, esVideo: true, organizacionId: clip.organizacionId, proyectoId: curso.proyectoId, referencia: { clipId } });
    // Si Pro falló y ya se reenvió con Standard (crearAlFallarClip), la petición vigente es la de Standard.
    await bd.clipAvatar.updateMany({ where: { id: clipId, peticionId: null, modelo: clip.modelo }, data: { peticionId: p.id, requestId: p.requestId } });
    return (await bd.clipAvatar.findUniqueOrThrow({ where: { id: clipId } })).estado;
  } catch (e) {
    await bd.clipAvatar.updateMany({ where: { id: clipId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: mensaje(e) } });
    return 'ERROR';
  }
}

const clipDe = (p: { referencia: unknown }) => (p.referencia as { clipId?: string } | null)?.clipId;

/** Duración en segundos de un archivo, con ffprobe. */
async function duracionDe(ruta: string): Promise<number> {
  const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', ruta]);
  return Number.parseFloat(stdout.trim()) || 0;
}

type CursoDoc = { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[] }[] }[] }[]; recursos: Record<string, unknown>[] };

/** Pone (o reemplaza) el bloque de video del clip en su pantalla, con el póster y los subtítulos de la narración. */
async function llevarAlCurso(bd: PrismaClient, clip: { cursoId: string; pantallaId: string; idioma: string; subtitulosRecursoId: string | null }, video: { id: string; bytes: number; duracionMs: number }, posterId: string, verde: boolean): Promise<void> {
  for (let intento = 0; intento < 3; intento++) {
    const actual = await bd.curso.findUniqueOrThrow({ where: { id: clip.cursoId } });
    const doc = structuredClone(actual.documento) as unknown as CursoDoc;
    const pantalla = doc.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === clip.pantallaId);
    if (!pantalla) throw new Error(`La pantalla ${clip.pantallaId} ya no está en el curso`);
    const id = bloqueClipId(clip.pantallaId);
    const anterior = pantalla.bloques.find((b) => b.id === id) as { recursoId?: string; poster?: string } | undefined;
    const bloque = {
      id, tipo: 'video', recursoId: video.id, poster: posterId, narracionIncluida: true, marcadores: [], reglas: { impedirAdelantar: false, porcentajeMinimo: 0 },
      ...(clip.subtitulosRecursoId ? { subtitulos: { [clip.idioma]: clip.subtitulosRecursoId } } : {}),
      ...(verde ? { croma: VERDE_CROMA } : {}),
    };
    pantalla.bloques = anterior ? pantalla.bloques.map((b) => (b.id === id ? bloque : b)) : [bloque, ...pantalla.bloques];
    const fuera = new Set([anterior?.recursoId, anterior?.poster].filter(Boolean));
    doc.recursos = doc.recursos.filter((r) => !fuera.has(r.id as string));
    doc.recursos.push(
      { id: video.id, tipo: 'video', origen: 'generado', nombre: `${clip.pantallaId}-avatar.mp4`, mime: 'video/mp4', bytes: video.bytes, duracionMs: video.duracionMs, licencia: LICENCIA_CLIP },
      { id: posterId, tipo: 'imagen', origen: 'generado', nombre: `${clip.pantallaId}-avatar.webp`, mime: 'image/webp' },
    );
    const v = validarCurso(doc);
    if (!v.valido) throw new Error(`El curso con el clip no valida: ${v.errores.slice(0, 3).join('; ')}`);
    const guardado = await bd.$transaction(async (tx) => {
      const r = await tx.curso.updateMany({ where: { id: clip.cursoId, version: actual.version }, data: { documento: doc as unknown as Prisma.InputJsonValue, version: actual.version + 1 } });
      if (!r.count) return false;
      await tx.cursoVersion.create({ data: { cursoId: clip.cursoId, version: actual.version + 1, documento: doc as unknown as Prisma.InputJsonValue, motivo: 'clip hablado' } });
      return true;
    });
    if (guardado) return;
  }
  throw new Error('El curso cambió muchas veces mientras se guardaba el clip');
}

/**
 * Al completar: posproceso con ffmpeg (narración original, 720p, `+faststart`), póster WebP del plano medio, recursos
 * con su procedencia, el costo por los segundos medidos y el bloque en la pantalla.
 */
export function crearAlCompletarClip(almacen: { leer: (clave: string) => Promise<Uint8Array>; subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void> }): AlCompletarFal {
  return async (bd, peticion, archivos) => {
    const clipId = clipDe(peticion);
    if (!clipId) return;
    const clip = await bd.clipAvatar.findUnique({ where: { id: clipId }, include: { curso: { select: { proyecto: { select: { clienteId: true, id: true } } } } } });
    if (!clip || clip.estado !== 'GENERANDO') return;
    const carpeta = await mkdtemp(join(tmpdir(), 'clip-'));
    try {
      const mp4 = archivos.find((a) => a.tipo === 'video') ?? archivos[0];
      if (!mp4) throw new Error('fal no devolvió el video');
      const recursos = await bd.recurso.findMany({ where: { id: { in: [clip.imagenRecursoId, clip.audioRecursoId] } }, select: { id: true, claveS3: true } });
      const clave = (id: string) => recursos.find((r) => r.id === id)!.claveS3;
      await writeFile(join(carpeta, 'kling.mp4'), await almacen.leer(mp4.clave));
      await writeFile(join(carpeta, 'narracion'), await almacen.leer(clave(clip.audioRecursoId)));
      const imagen = await almacen.leer(clave(clip.imagenRecursoId));
      const verde = await esTomaVerde(bd, clip.imagenRecursoId);
      const caja = verde ? await cajaDeToma(imagen) : null;
      const posproceso = () => argsPosprocesoClip(join(carpeta, 'kling.mp4'), join(carpeta, 'narracion'), join(carpeta, 'clip.mp4'), { recortado: verde, caja });
      try {
        await ejecutar('ffmpeg', posproceso(), { maxBuffer: 8 * 1024 * 1024 });
      } catch (e) {
        // Modo simulado (sin FAL_KEY): fal no devuelve un video de verdad; el clip es el plano medio quieto con la
        // narración, para probar el flujo completo. Con fal real, el error se informa.
        if (!peticion.requestId?.startsWith('sim-')) throw e;
        await writeFile(join(carpeta, 'plano.png'), await sharp(Buffer.from(imagen)).resize({ width: 1920, height: 1072, fit: 'cover' }).png().toBuffer());
        await ejecutar('ffmpeg', ['-y', '-loop', '1', '-i', join(carpeta, 'plano.png'), '-i', join(carpeta, 'narracion'), '-map', '0:v', '-map', '1:a', '-r', '30', '-c:v', 'libx264', '-tune', 'stillimage', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', join(carpeta, 'kling.mp4')], { maxBuffer: 8 * 1024 * 1024 });
        await ejecutar('ffmpeg', posproceso(), { maxBuffer: 8 * 1024 * 1024 });
      }
      const cuerpo = new Uint8Array(await readFile(join(carpeta, 'clip.mp4')));
      const segundos = await duracionDe(join(carpeta, 'clip.mp4'));
      const poster = verde ? await posterRecortado(imagen, caja) : new Uint8Array(await sharp(Buffer.from(imagen)).resize({ width: 1280, height: 720, fit: 'cover' }).webp({ quality: 80 }).toBuffer());
      const { clienteId, id: proyectoId } = clip.curso.proyecto;
      const videoId = randomUUID();
      const posterId = randomUUID();
      const base = `org/${clip.organizacionId}/${clienteId}`;
      await almacen.subir(`${base}/${videoId}`, cuerpo, 'video/mp4');
      await almacen.subir(`${base}/${posterId}`, poster, 'image/webp');
      const costo = costoFal(peticion.endpoint, peticion.entrada as Record<string, unknown>, peticion.salida, undefined, segundos) ?? costoClipUsd(segundos, clip.modelo as ModeloKling);
      const comun = { organizacionId: clip.organizacionId, clienteId, proyectoId, origen: 'GENERADO' as const, proveedor: 'fal', modelo: peticion.endpoint, licencia: LICENCIA_CLIP };
      await bd.recurso.create({
        data: {
          ...comun, id: videoId, tipo: 'VIDEO', claveS3: `${base}/${videoId}`, mime: 'video/mp4', bytes: BigInt(cuerpo.byteLength), hash: createHash('sha256').update(cuerpo).digest('hex'),
          nombre: `${clip.pantallaId}-avatar.mp4`,
          metadatos: { clipId, requestId: peticion.requestId, original: mp4.clave, duracionS: segundos, modelo: NOMBRE_KLING[clip.modelo as ModeloKling], ...(clip.respaldo ? { respaldo: { de: 'pro', motivo: clip.motivoRespaldo } } : {}) },
        },
      });
      await bd.recurso.create({
        data: {
          ...comun, id: posterId, tipo: 'IMAGEN', claveS3: `${base}/${posterId}`, mime: 'image/webp', bytes: BigInt(poster.byteLength), hash: createHash('sha256').update(poster).digest('hex'),
          nombre: `${clip.pantallaId}-avatar.webp`, metadatos: { clipId, de: clip.imagenRecursoId },
        },
      });
      await bd.peticionIA.update({ where: { id: peticion.id }, data: { costoUsd: costo } });
      // SUP-468 · El clip queda como trabajo de IA del proyecto: así su costo entra en el costo del proyecto, en
      // Rentabilidad, en Operación y en el límite mensual de «Personaje hablado» (antes solo se veía en el tablero de fal).
      await bd.trabajoIA.create({
        data: {
          organizacionId: clip.organizacionId, proyectoId, tarea: TAREA_IA_CLIP, tipo: TAREA_AVATAR, proveedor: 'fal', modelo: peticion.endpoint,
          segundosAudio: Math.round(segundos), costoUsd: costo, estado: 'COMPLETADO', intentos: 1, duracionMs: Math.max(0, Date.now() - clip.creadoEn.getTime()),
          resultado: { clipId, pantallaId: clip.pantallaId, idioma: clip.idioma },
        },
      });
      await llevarAlCurso(bd, clip, { id: videoId, bytes: cuerpo.byteLength, duracionMs: Math.round(segundos * 1000) }, posterId, verde);
      await bd.clipAvatar.update({ where: { id: clipId }, data: { estado: 'LISTO', videoRecursoId: videoId, posterRecursoId: posterId, bytes: cuerpo.byteLength, costoUsd: costo, duracionS: segundos } });
    } catch (e) {
      await bd.clipAvatar.update({ where: { id: clipId }, data: { estado: 'ERROR', motivo: mensaje(e) } });
    } finally {
      await rm(carpeta, { recursive: true, force: true });
    }
  };
}

/** Si Pro falla, se reenvía con Standard y queda registrado; si falla Standard, el clip queda en error. */
export function crearAlFallarClip(deps: () => DepsClip): AlFallarFal {
  return async (bd, peticion, motivo) => {
    const clipId = clipDe(peticion);
    if (!clipId) return;
    const clip = await bd.clipAvatar.findUnique({ where: { id: clipId } });
    if (!clip || clip.estado !== 'GENERANDO') return;
    if (clip.modelo === 'pro' && !clip.respaldo) {
      await bd.clipAvatar.update({ where: { id: clipId }, data: { modelo: 'standard', respaldo: true, motivoRespaldo: motivo.error.slice(0, 500), peticionId: null, requestId: null, costoEstimadoUsd: costoClipUsd(clip.duracionS, 'standard') } });
      await generarClip(bd, deps(), clipId);
      return;
    }
    await bd.clipAvatar.update({ where: { id: clipId }, data: { estado: 'ERROR', motivo: `${NOMBRE_KLING[clip.modelo as ModeloKling]} no pudo hacer el clip: ${motivo.error}`.slice(0, 500) } });
  };
}
