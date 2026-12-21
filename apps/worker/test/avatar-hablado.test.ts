// HU-2015 (ADR-025) · CP-262 · El clip hablado contra PostgreSQL y ffmpeg real: va a Kling Pro con la imagen en plano
// medio y la narración por URL firmada; al completar se descarta el audio de Kling y queda un MP4 de 1280 × 720 con la
// narración original, `+faststart` y menos de 100 KB por segundo; el póster es WebP; el clip entra a su pantalla como
// bloque de video con los subtítulos de la narración y `narracionIncluida`, y el curso valida. Si Pro falla, sale con
// Standard y queda registrado. En modo simulado el clip es el plano medio quieto con la narración.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { type ClienteFal, clienteFalSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import { ENDPOINT_KLING, MAX_KB_POR_SEG } from '@aptio/schema/avatar-hablado';
import { TOMA_VERDE } from '@aptio/schema/ficha-personaje';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearAlCompletarClip, crearAlFallarClip, ETAPA_AVATAR_HABLADO, generarClip, LICENCIA_CLIP } from '../src/avatar-hablado.js';
import type { DependenciasFal } from '../src/fal.js';

const ejecutar = promisify(execFile);
const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const LOTO = JSON.parse(await readFile(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8')) as Record<string, unknown>;

/** Lo que devuelve Kling: 1920 × 1072 con su propio audio (más bajo), y una narración de 3 s. */
async function medios() {
  const d = await mkdtemp(join(tmpdir(), 'clip-prueba-'));
  try {
    await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=1920x1072:rate=30:duration=3.2', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=3.2', '-shortest', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', join(d, 'kling.mp4')]);
    await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:a', 'libmp3lame', '-b:a', '64k', join(d, 'narracion.mp3')]);
    return { kling: new Uint8Array(await readFile(join(d, 'kling.mp4'))), narracion: new Uint8Array(await readFile(join(d, 'narracion.mp3'))) };
  } finally {
    await rm(d, { recursive: true, force: true });
  }
}

async function sonda(bytes: Uint8Array) {
  const d = await mkdtemp(join(tmpdir(), 'clip-sonda-'));
  try {
    await writeFile(join(d, 'c.mp4'), bytes);
    const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', join(d, 'c.mp4')]);
    return JSON.parse(stdout) as { streams: { codec_type: string; width?: number; height?: number }[]; format: { duration: string } };
  } finally {
    await rm(d, { recursive: true, force: true });
  }
}

describe.skipIf(!baseLista && !process.env.CI)('clip hablado del personaje (HU-2015)', () => {
  let orgId = '';
  let clienteId = '';
  let usuarioId = '';
  let cursoId = '';
  const ids = { plano: randomUUID(), audio: randomUUID(), vtt: randomUUID() };
  const almacen = new Map<string, Uint8Array>();
  let kling: Uint8Array;
  const deps = (cliente: ClienteFal, descargar = async () => kling) => {
    const d: DependenciasFal & { urlFirmada: (c: string) => Promise<string> } = {
      cliente, subir: async (clave, cuerpo) => void almacen.set(clave, cuerpo), descargar, vigilarPlan: false,
      urlFirmada: async (clave) => `https://almacen.prueba/${clave}?firma=1`,
      alCompletar: { [ETAPA_AVATAR_HABLADO]: crearAlCompletarClip({ leer: async (c) => almacen.get(c)!, subir: async (c, b) => void almacen.set(c, b) }) },
      alFallar: { [ETAPA_AVATAR_HABLADO]: crearAlFallarClip(() => d) },
    };
    return d;
  };
  const clip = (modelo = 'pro', imagenRecursoId = ids.plano) => prisma.clipAvatar.create({
    data: { organizacionId: orgId, cursoId, pantallaId: 'p01', modelo, duracionS: 3, costoEstimadoUsd: 0.35, imagenRecursoId, audioRecursoId: ids.audio, subtitulosRecursoId: ids.vtt, creadoPorId: usuarioId },
  });
  const bloque = async () => {
    const doc = (await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento as { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[] }[] }[] }[] };
    return doc.modulos[0]!.capsulas[0]!.pantallas.find((p) => p.id === 'p01')!.bloques.find((b) => b.id === 'p01-avatar');
  };

  beforeAll(async () => {
    const m = await medios();
    kling = m.kling;
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org clip', slug: `clip-${randomUUID().slice(0, 8)}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Cliente clip' } })).id;
    usuarioId = (await prisma.usuario.create({ data: { nombre: 'di', email: `clip-${randomUUID().slice(0, 8)}@prueba.test`, rol: 'DISENADOR_INSTRUCCIONAL', organizacionId: orgId } })).id;
    const proyecto = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo', creadoPorId: usuarioId, pantallasObjetivo: 30, publico: 'Operarios', estado: 'REVISION' } });
    // El curso de LOTO, con los subtítulos de p01 como recurso real (uuid).
    const doc = JSON.parse(JSON.stringify(LOTO).replaceAll('"vtt-p01-es"', `"${ids.vtt}"`));
    if (!validarCurso(doc).valido) throw new Error('El curso de LOTO no valida');
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: proyecto.id, versionEsquema: '0.2.0', documento: doc } })).id;
    const png = new Uint8Array(await sharp({ create: { width: 2752, height: 1536, channels: 3, background: '#d9c7a7' } }).png().toBuffer());
    for (const [id, mime, bytes, tipo] of [[ids.plano, 'image/png', png, 'IMAGEN'], [ids.audio, 'audio/mpeg', m.narracion, 'AUDIO']] as const) {
      const clave = `org/${orgId}/${clienteId}/${id}`;
      almacen.set(clave, bytes);
      await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo, origen: 'GENERADO', claveS3: clave, mime, bytes: BigInt(bytes.byteLength), hash: id, nombre: `${id}` } });
    }
  }, 60_000);
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-262 · Kling Pro con la imagen y la narración; el clip queda en 720p con la narración original, liviano y en su pantalla', async () => {
    const c = await clip();
    const cliente = clienteFalSimulado();
    expect(await generarClip(prisma, deps(cliente), c.id)).toBe('LISTO');
    expect(cliente.enviados).toHaveLength(1);
    expect(cliente.enviados[0]).toMatchObject({
      endpoint: ENDPOINT_KLING.pro,
      input: { image_url: `https://almacen.prueba/org/${orgId}/${clienteId}/${ids.plano}?firma=1`, audio_url: `https://almacen.prueba/org/${orgId}/${clienteId}/${ids.audio}?firma=1`, prompt: expect.stringContaining('clear lip movements') },
    });
    const hecho = await prisma.clipAvatar.findUniqueOrThrow({ where: { id: c.id } });
    expect(hecho).toMatchObject({ estado: 'LISTO', modelo: 'pro', respaldo: false });
    const video = await prisma.recurso.findUniqueOrThrow({ where: { id: hecho.videoRecursoId! } });
    expect(video).toMatchObject({ tipo: 'VIDEO', mime: 'video/mp4', proveedor: 'fal', modelo: ENDPOINT_KLING.pro, licencia: LICENCIA_CLIP });
    const bytes = almacen.get(video.claveS3)!;
    const s = await sonda(bytes);
    expect(s.streams.find((x) => x.codec_type === 'video')).toMatchObject({ width: 1280, height: 720 });
    expect(s.streams.some((x) => x.codec_type === 'audio')).toBe(true);
    const duracion = Number(s.format.duration);
    expect(duracion).toBeGreaterThan(3);
    expect(bytes.byteLength / 1024 / duracion).toBeLessThan(MAX_KB_POR_SEG);
    // +faststart: el índice (moov) va antes de los datos (mdat).
    const cabecera = Buffer.from(bytes.slice(0, 4096)).toString('latin1');
    expect(cabecera.indexOf('moov')).toBeGreaterThan(-1);
    expect(cabecera.indexOf('moov')).toBeLessThan(Math.max(cabecera.indexOf('mdat'), 4096));
    const poster = await prisma.recurso.findUniqueOrThrow({ where: { id: hecho.posterRecursoId! } });
    expect((await sharp(Buffer.from(almacen.get(poster.claveS3)!)).metadata())).toMatchObject({ format: 'webp', width: 1280, height: 720 });
    // El costo: los segundos medidos × la tarifa de Pro.
    expect(Number(hecho.costoUsd)).toBeCloseTo(duracion * 0.115, 2);
    // CP-382 · Y queda como trabajo de IA del proyecto, con el mismo costo: así entra en el costo del proyecto y en el límite.
    const trabajos = await prisma.trabajoIA.findMany({ where: { organizacionId: orgId, tipo: 'AVATAR' } });
    expect(trabajos).toHaveLength(1);
    expect(trabajos[0]).toMatchObject({ tarea: 'HU-2015', proveedor: 'fal', modelo: ENDPOINT_KLING.pro, estado: 'COMPLETADO', proyectoId: expect.any(String), resultado: { clipId: c.id, pantallaId: 'p01', idioma: 'es' } });
    expect(Number(trabajos[0]!.costoUsd)).toBeCloseTo(Number(hecho.costoUsd), 4);
    // En su pantalla: el bloque de video con póster, subtítulos y la narración incluida; el curso valida.
    expect(await bloque()).toEqual({ id: 'p01-avatar', tipo: 'video', recursoId: video.id, poster: poster.id, narracionIncluida: true, marcadores: [], reglas: { impedirAdelantar: false, porcentajeMinimo: 0 }, subtitulos: { es: ids.vtt } });
    const curso = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });
    expect(validarCurso(curso.documento).valido).toBe(true);
    expect((curso.documento as { recursos: { id: string }[] }).recursos.some((r) => r.id === video.id)).toBe(true);
  });

  it('CP-262 · si Pro falla sale con Standard y queda registrado; rehacerlo reemplaza el bloque', async () => {
    const antes = (await bloque())!.recursoId;
    const c = await clip();
    const cliente = clienteFalSimulado({ fallar: { [ENDPOINT_KLING.pro]: [new Error('Kling Pro no está disponible')] } });
    await generarClip(prisma, deps(cliente), c.id);
    const hecho = await prisma.clipAvatar.findUniqueOrThrow({ where: { id: c.id } });
    expect(hecho).toMatchObject({ estado: 'LISTO', modelo: 'standard', respaldo: true, motivoRespaldo: 'Kling Pro no está disponible' });
    expect(cliente.enviados.map((e) => e.endpoint)).toEqual([ENDPOINT_KLING.standard]);
    expect((await prisma.recurso.findUniqueOrThrow({ where: { id: hecho.videoRecursoId! } })).metadatos).toMatchObject({ respaldo: { de: 'pro', motivo: 'Kling Pro no está disponible' } });
    const b = await bloque();
    expect(b!.recursoId).toBe(hecho.videoRecursoId);
    expect(b!.recursoId).not.toBe(antes);
  });

  it('CP-262 · en modo simulado (sin video real) el clip es el plano medio quieto con la narración', async () => {
    const c = await clip();
    expect(await generarClip(prisma, deps(clienteFalSimulado(), async () => Uint8Array.from([0, 0, 0, 24])), c.id)).toBe('LISTO');
    const hecho = await prisma.clipAvatar.findUniqueOrThrow({ where: { id: c.id } });
    const s = await sonda(almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: hecho.videoRecursoId! } })).claveS3)!);
    expect(s.streams.find((x) => x.codec_type === 'video')).toMatchObject({ width: 1280, height: 720 });
    expect(Number(s.format.duration)).toBeGreaterThan(2.9);
  });

  it('ADR-031 (CP-343) · con la toma sobre verde, Kling pide el fondo verde liso y el clip queda en retrato 540 × 720 con croma', async () => {
    const verdeId = randomUUID();
    const png = new Uint8Array(await sharp({ create: { width: 2752, height: 1536, channels: 3, background: '#00b140' } }).png().toBuffer());
    const clave = `org/${orgId}/${clienteId}/${verdeId}`;
    almacen.set(clave, png);
    await prisma.recurso.create({ data: { id: verdeId, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: clave, mime: 'image/png', bytes: BigInt(png.byteLength), hash: verdeId, nombre: 'verde.png' } });
    await prisma.fichaPersonaje.create({ data: { organizacionId: orgId, clienteId, versionKit: 1, creadoPorId: usuarioId, estado: 'APROBADA', tomas: { create: [{ toma: TOMA_VERDE, prompt: 'p', estado: 'LISTA', recursoId: verdeId }] } } });
    const c = await clip('pro', verdeId);
    const cliente = clienteFalSimulado();
    expect(await generarClip(prisma, deps(cliente), c.id)).toBe('LISTO');
    expect((cliente.enviados[0]!.input as { prompt: string }).prompt).toContain('flat green background');
    const hecho = await prisma.clipAvatar.findUniqueOrThrow({ where: { id: c.id } });
    const s = await sonda(almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: hecho.videoRecursoId! } })).claveS3)!);
    expect(s.streams.find((x) => x.codec_type === 'video')).toMatchObject({ width: 540, height: 720 });
    const poster = almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: hecho.posterRecursoId! } })).claveS3)!;
    expect(await sharp(Buffer.from(poster)).metadata()).toMatchObject({ width: 540, height: 720 });
    expect(await bloque()).toMatchObject({ tipo: 'video', recursoId: hecho.videoRecursoId, croma: '#00b140' });
    const doc = (await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento;
    expect(validarCurso(doc).valido).toBe(true);
  }, 60_000);
});
