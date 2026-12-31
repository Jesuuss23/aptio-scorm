// HU-2025 (ADR-037) · «Dar movimiento» a una ilustración. La API crea la fila (pantalla, bloque, costo previsto) y encola
// su id; aquí la imagen va a Gemini Omni como primer y último cuadro. ffmpeg le quita el sonido, la recorta a la
// proporción de la ilustración y la deja liviana para el paquete. El clip se liga a la imagen de la que salió y la
// imagen fija se queda de respaldo. Un intento por pedido: cada llamada se cobra, así que reintentar lo decide la persona.
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { type GeneradorMovimiento, neutralizar } from '@aptio/ai';
import type { Prisma, PrismaClient } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import { bloqueImagen, cambiarMovimiento, costoRealMovimientoUsd, promptMovimiento } from '@aptio/schema/movimiento';
import sharp from 'sharp';
import { vigilarLimite } from './conexiones.js';

const ejecutar = promisify(execFile);
const LIENZO = { ancho: 1280, alto: 720 };
export const LICENCIA_MOVIMIENTO = 'Gemini API de Google (Gemini Omni) · uso comercial en cuenta de pago';
export const TAREA_IA_MOVIMIENTO = 'HU-2025';
const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);
type CursoMovimiento = Parameters<typeof bloqueImagen>[0];

export interface DepsMovimiento {
  generar: GeneradorMovimiento;
  almacen: { leer: (clave: string) => Promise<Uint8Array>; subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void> };
}

/** La ilustración entera dentro del 16:9 que pide el modelo, y dónde quedó, para recortar lo mismo del clip. */
export async function prepararImagen(datos: Uint8Array): Promise<{ jpeg: Uint8Array; caja: { x: number; y: number; ancho: number; alto: number } }> {
  const original = sharp(Buffer.from(datos), { density: 200 });
  const { width = LIENZO.ancho, height = LIENZO.alto } = await original.metadata();
  const escala = Math.min(LIENZO.ancho / width, LIENZO.alto / height);
  const par = (n: number, tope: number) => Math.min(tope, Math.max(2, Math.round(n / 2) * 2));
  // Casi 16:9 (menos de 2 % de diferencia): llena el lienzo, sin franjas de un par de píxeles.
  const casi = Math.abs(width / height / (LIENZO.ancho / LIENZO.alto) - 1) < 0.02;
  const ancho = casi ? LIENZO.ancho : par(width * escala, LIENZO.ancho);
  const alto = casi ? LIENZO.alto : par(height * escala, LIENZO.alto);
  const caja = { x: Math.floor((LIENZO.ancho - ancho) / 4) * 2, y: Math.floor((LIENZO.alto - alto) / 4) * 2, ancho, alto };
  const dibujo = await original.resize(ancho, alto, { fit: 'fill' }).flatten({ background: '#ffffff' }).png().toBuffer();
  const jpeg = await sharp({ create: { width: LIENZO.ancho, height: LIENZO.alto, channels: 3, background: '#ffffff' } }).composite([{ input: dibujo, left: caja.x, top: caja.y }]).jpeg({ quality: 92 }).toBuffer();
  return { jpeg: new Uint8Array(jpeg), caja };
}

export function argsClipMovimiento(entrada: string, salida: string, caja: { x: number; y: number; ancho: number; alto: number }): string[] {
  return ['-y', '-i', entrada, '-an', '-vf', `scale=${LIENZO.ancho}:${LIENZO.alto},crop=${caja.ancho}:${caja.alto}:${caja.x}:${caja.y},fps=24`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-maxrate', '2000k', '-bufsize', '4000k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', salida];
}

async function duracionMs(ruta: string): Promise<number> {
  const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', ruta]);
  return Math.round((Number.parseFloat(stdout.trim()) || 0) * 1000);
}

async function llevarAlCurso(bd: PrismaClient, m: { cursoId: string; pantallaId: string; bloqueId: string; imagenRecursoId: string }, video: { id: string; bytes: number; duracionMs: number }): Promise<void> {
  for (let intento = 0; intento < 3; intento++) {
    const actual = await bd.curso.findUniqueOrThrow({ where: { id: m.cursoId } });
    const doc = structuredClone(actual.documento) as unknown as CursoMovimiento;
    const puesto = cambiarMovimiento(doc, m.pantallaId, m.bloqueId, {
      movimiento: { recursoId: video.id, de: m.imagenRecursoId },
      recurso: { id: video.id, tipo: 'video', origen: 'generado', nombre: `${m.pantallaId}-movimiento.mp4`, mime: 'video/mp4', bytes: video.bytes, duracionMs: video.duracionMs, licencia: LICENCIA_MOVIMIENTO },
    });
    if (!puesto) throw new Error('La imagen se cambió o se quitó mientras se hacía el movimiento: pídelo de nuevo para la imagen actual');
    const v = validarCurso(doc);
    if (!v.valido) throw new Error(`El curso con el movimiento no valida: ${v.errores.slice(0, 3).join('; ')}`);
    const guardado = await bd.$transaction(async (tx) => {
      const r = await tx.curso.updateMany({ where: { id: m.cursoId, version: actual.version }, data: { documento: doc as unknown as Prisma.InputJsonValue, version: actual.version + 1 } });
      if (!r.count) return false;
      await tx.cursoVersion.create({ data: { cursoId: m.cursoId, version: actual.version + 1, documento: doc as unknown as Prisma.InputJsonValue, motivo: 'movimiento de ilustración' } });
      return true;
    });
    if (guardado) return;
  }
  throw new Error('El curso cambió muchas veces mientras se guardaba el movimiento');
}

export async function generarMovimiento(bd: PrismaClient, deps: DepsMovimiento, id: string): Promise<string> {
  const m = await bd.movimientoImagen.findUnique({ where: { id }, include: { curso: { select: { documento: true, proyecto: { select: { id: true, clienteId: true } } } } } });
  if (!m) return 'desconocido';
  // Tomarlo una sola vez: si la cola lo entrega de nuevo, no se vuelve a pagar.
  const tomado = await bd.movimientoImagen.updateMany({ where: { id, estado: 'GENERANDO', tomadoEn: null }, data: { tomadoEn: new Date() } });
  if (!tomado.count) return m.estado;
  const inicio = Date.now();
  const { id: proyectoId, clienteId } = m.curso.proyecto;
  const carpeta = await mkdtemp(join(tmpdir(), 'movimiento-'));
  try {
    await vigilarLimite(bd, m.organizacionId, 'IMAGEN', { proyectoId });
    const b = bloqueImagen(m.curso.documento as unknown as CursoMovimiento, m.pantallaId, m.bloqueId) as { recursoId: string; alt?: { es?: string } } | null;
    if (b?.recursoId !== m.imagenRecursoId) throw new Error('La imagen se cambió: pide el movimiento de la imagen actual');
    const origen = await bd.recurso.findFirst({ where: { id: m.imagenRecursoId, organizacionId: m.organizacionId }, select: { claveS3: true } });
    if (!origen) throw new Error('No se encontró el archivo de la ilustración');
    const { jpeg, caja } = await prepararImagen(await deps.almacen.leer(origen.claveS3));
    const prompt = promptMovimiento(neutralizar(b.alt?.es ?? ''), m.indicacion ? neutralizar(m.indicacion) : null);
    const r = await deps.generar({ modelo: m.modelo, prompt, imagen: { datos: jpeg, mime: 'image/jpeg' }, segundos: m.duracionS });
    // Ya se cobró: el costo queda registrado aunque lo que sigue falle.
    const costoUsd = r.simulada ? 0 : costoRealMovimientoUsd(r.tokens);
    await bd.trabajoIA.create({
      data: {
        organizacionId: m.organizacionId, proyectoId, tarea: TAREA_IA_MOVIMIENTO, tipo: 'IMAGEN', proveedor: r.simulada ? 'simulado' : 'gemini', modelo: m.modelo,
        tokensEntrada: r.tokens.entrada, tokensSalida: r.tokens.video, costoUsd, estado: 'COMPLETADO', intentos: 1, duracionMs: Date.now() - inicio, resultado: { movimientoId: id, pantallaId: m.pantallaId },
      },
    });
    await bd.movimientoImagen.update({ where: { id }, data: { costoUsd } });
    const crudo = join(carpeta, 'crudo.mp4');
    if (r.datos) await writeFile(crudo, r.datos);
    else {
      // Modo simulado: un acercamiento suave que va y vuelve, para probar el flujo completo sin gastar.
      await writeFile(join(carpeta, 'imagen.jpg'), jpeg);
      const cuadros = m.duracionS * 24;
      await ejecutar('ffmpeg', ['-y', '-i', join(carpeta, 'imagen.jpg'), '-vf', `zoompan=z='1.03-0.03*cos(2*PI*on/${cuadros})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${cuadros}:s=${LIENZO.ancho}x${LIENZO.alto}:fps=24`, '-frames:v', String(cuadros), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', crudo], { maxBuffer: 8 * 1024 * 1024 });
    }
    const listo = join(carpeta, 'listo.mp4');
    await ejecutar('ffmpeg', argsClipMovimiento(crudo, listo, caja), { maxBuffer: 8 * 1024 * 1024 });
    const cuerpo = new Uint8Array(await readFile(listo));
    const ms = await duracionMs(listo);
    const videoId = randomUUID();
    const claveS3 = `org/${m.organizacionId}/${clienteId}/${videoId}`;
    await deps.almacen.subir(claveS3, cuerpo, 'video/mp4');
    await bd.recurso.create({
      data: {
        id: videoId, organizacionId: m.organizacionId, clienteId, proyectoId, tipo: 'VIDEO', origen: 'GENERADO', proveedor: r.simulada ? 'simulado' : 'gemini', modelo: m.modelo, licencia: LICENCIA_MOVIMIENTO,
        claveS3, mime: 'video/mp4', bytes: BigInt(cuerpo.byteLength), hash: createHash('sha256').update(cuerpo).digest('hex'), nombre: `${m.pantallaId}-movimiento.mp4`,
        metadatos: { movimientoId: id, de: m.imagenRecursoId, prompt, duracionMs: ms },
      },
    });
    await llevarAlCurso(bd, m, { id: videoId, bytes: cuerpo.byteLength, duracionMs: ms });
    await bd.movimientoImagen.update({ where: { id }, data: { estado: 'LISTO', videoRecursoId: videoId, bytes: cuerpo.byteLength } });
    return 'LISTO';
  } catch (e) {
    await bd.movimientoImagen.update({ where: { id }, data: { estado: 'ERROR', motivo: mensaje(e) } });
    return 'ERROR';
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}
