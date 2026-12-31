// HU-2025 (ADR-037) · CP-429 · «Dar movimiento» contra PostgreSQL y ffmpeg reales: el clip queda sin sonido, con la
// proporción de la ilustración, ligado a su imagen y con su costo; si la imagen cambió o el modelo falla, el curso no
// cambia y el motivo se lee; un pedido repetido por la cola no se vuelve a pagar.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { GeneradorMovimiento, PedidoMovimiento } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generarMovimiento, prepararImagen } from '../src/movimiento.js';

const ejecutar = promisify(execFile);
const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const LOTO = JSON.parse(await readFile(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));

async function conArchivo<T>(bytes: Uint8Array | null, usar: (ruta: string) => Promise<T>): Promise<T> {
  const d = await mkdtemp(join(tmpdir(), 'mov-prueba-'));
  try {
    if (bytes) await writeFile(join(d, 'v.mp4'), bytes);
    return await usar(join(d, 'v.mp4'));
  } finally {
    await rm(d, { recursive: true, force: true });
  }
}

describe('prepararImagen', () => {
  it('una imagen casi 16:9 llena el lienzo; una cuadrada queda entera y se sabe dónde', async () => {
    const img = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#336699' } }).png().toBuffer();
    expect((await prepararImagen(await img(1376, 768))).caja).toEqual({ x: 0, y: 0, ancho: 1280, alto: 720 });
    const cuadrada = await prepararImagen(await img(800, 800));
    expect(cuadrada.caja).toEqual({ x: 280, y: 0, ancho: 720, alto: 720 });
    expect(await sharp(Buffer.from(cuadrada.jpeg)).metadata()).toMatchObject({ width: 1280, height: 720, format: 'jpeg' });
  });
});

describe.skipIf(!baseLista && !process.env.CI)('dar movimiento (HU-2025)', () => {
  let orgId = '';
  let clienteId = '';
  let usuarioId = '';
  let cursoId = '';
  const foto = randomUUID();
  const almacen = new Map<string, Uint8Array>();
  let crudo: Uint8Array;
  const deps = (generar: GeneradorMovimiento) => ({ generar, almacen: { leer: async (c: string) => almacen.get(c)!, subir: async (c: string, b: Uint8Array) => void almacen.set(c, b) } });
  const pedir = (imagenRecursoId = foto) => prisma.movimientoImagen.create({ data: { organizacionId: orgId, cursoId, pantallaId: 'p01', bloqueId: 'p01-foto', modelo: 'gemini-omni-1.2-flash', duracionS: 3, indicacion: 'el vapor', costoEstimadoUsd: 0.56, imagenRecursoId, creadoPorId: usuarioId } });
  const curso = async () => {
    const c = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });
    const doc = c.documento as unknown as { modulos: { capsulas: { pantallas: { id: string; bloques: { id: string; movimiento?: { recursoId: string; de: string } }[] }[] }[] }[]; recursos: { id: string }[] };
    return { version: c.version, doc, movimiento: doc.modulos[0]!.capsulas[0]!.pantallas[0]!.bloques.find((b) => b.id === 'p01-foto')!.movimiento };
  };

  beforeAll(async () => {
    crudo = await conArchivo(null, async (ruta) => {
      await ejecutar('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24:duration=3', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', ruta]);
      return new Uint8Array(await readFile(ruta));
    });
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org mov', slug: `mov-${randomUUID().slice(0, 8)}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Cliente mov' } })).id;
    usuarioId = (await prisma.usuario.create({ data: { nombre: 'di', email: `mov-${randomUUID().slice(0, 8)}@prueba.test`, rol: 'DISENADOR_INSTRUCCIONAL', organizacionId: orgId } })).id;
    const proyecto = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo', creadoPorId: usuarioId } });
    const doc = structuredClone(LOTO);
    doc.modulos[0].capsulas[0].pantallas[0].bloques.push({ id: 'p01-foto', tipo: 'imagen', recursoId: foto, decorativa: false, alt: { es: 'Un tablero con vapor' } });
    doc.recursos.push({ id: foto, tipo: 'imagen', origen: 'generado', nombre: 'foto.png', mime: 'image/png' });
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: proyecto.id, versionEsquema: '0.2.0', documento: doc } })).id;
    const png = new Uint8Array(await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#d9c7a7' } }).png().toBuffer());
    almacen.set('foto', png);
    await prisma.recurso.create({ data: { id: foto, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: 'foto', mime: 'image/png', bytes: BigInt(png.byteLength), hash: foto, nombre: 'foto.png' } });
  }, 60_000);
  afterAll(async () => {
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-429 · el clip queda mudo, en 4:3 como la imagen, ligado a ella y con el costo de los tokens', async () => {
    const pedidos: PedidoMovimiento[] = [];
    const generar: GeneradorMovimiento = async (p) => { pedidos.push(p); return { datos: crudo, tokens: { entrada: 700, video: 17_376 }, simulada: false }; };
    const m = await pedir();
    expect(await generarMovimiento(prisma, deps(generar), m.id)).toBe('LISTO');
    expect(pedidos[0]!.prompt).toContain('"el vapor"');
    expect(pedidos[0]!.prompt).toContain('Un tablero con vapor');
    const { doc, movimiento } = await curso();
    expect(movimiento).toEqual({ recursoId: expect.any(String), de: foto });
    expect(validarCurso(doc).valido).toBe(true);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: movimiento!.recursoId } });
    expect(r).toMatchObject({ tipo: 'VIDEO', origen: 'GENERADO', proveedor: 'gemini', modelo: 'gemini-omni-1.2-flash', licencia: expect.stringContaining('Google') });
    const s = await conArchivo(almacen.get(r.claveS3)!, async (ruta) => JSON.parse((await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'json', ruta])).stdout) as { streams: unknown[] });
    expect(s.streams).toEqual([expect.objectContaining({ codec_type: 'video', width: 960, height: 720 })]);
    const t = await prisma.trabajoIA.findFirstOrThrow({ where: { organizacionId: orgId } });
    expect(t).toMatchObject({ tipo: 'IMAGEN', proveedor: 'gemini', tarea: 'HU-2025' });
    expect(Number(t.costoUsd)).toBeCloseTo(0.2096, 4);

    // La cola lo entrega otra vez: no se vuelve a pedir ni a pagar.
    expect(await generarMovimiento(prisma, deps(generar), m.id)).toBe('LISTO');
    expect(pedidos).toHaveLength(1);
  }, 60_000);

  it('CP-429 · si el modelo falla o la imagen ya es otra, el curso no cambia y queda el motivo', async () => {
    const antes = (await curso()).version;
    const falla = await pedir();
    expect(await generarMovimiento(prisma, deps(async () => { throw new Error('Google rechazó la llave'); }), falla.id)).toBe('ERROR');
    expect((await prisma.movimientoImagen.findUniqueOrThrow({ where: { id: falla.id } })).motivo).toBe('Google rechazó la llave');
    const vieja = await pedir(randomUUID());
    const generar = async () => { throw new Error('no debe llamar'); };
    await generarMovimiento(prisma, deps(generar), vieja.id);
    expect((await prisma.movimientoImagen.findUniqueOrThrow({ where: { id: vieja.id } })).motivo).toContain('La imagen se cambió');
    expect((await curso()).version).toBe(antes);
  });

  it('CP-429 · en modo simulado arma un clip local, sin costo', async () => {
    const m = await pedir();
    expect(await generarMovimiento(prisma, deps(async () => ({ datos: null, tokens: { entrada: 0, video: 0 }, simulada: true })), m.id)).toBe('LISTO');
    const fila = await prisma.movimientoImagen.findUniqueOrThrow({ where: { id: m.id } });
    expect(Number(fila.costoUsd)).toBe(0);
    expect((await curso()).movimiento!.recursoId).toBe(fila.videoRecursoId);
  }, 60_000);
});
