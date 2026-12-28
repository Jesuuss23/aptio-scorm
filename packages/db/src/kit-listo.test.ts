// SUP-471 (CP-389) · `pnpm kit:listo`: carga el cliente con su kit completo y sus imágenes, no gasta en IA, exige elegir
// la organización cuando hay varias y una segunda corrida no toca nada. Usa su propia base temporal; sin DATABASE_URL se omite.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { KIT_LISTO } from '@aptio/schema/kit-listo';
import { erroresPersonajeKit, type PersonajeKit } from '@aptio/schema/personaje-kit';
import { erroresEscenas, escenasDe } from '@aptio/schema/escenas-kit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarKitListo } from './kit-listo.js';

const ejecutar = promisify(execFile);
const URL_BASE = process.env.DATABASE_URL;
const PAQUETE = join(dirname(fileURLToPath(import.meta.url)), '..');
const CARPETA = join(PAQUETE, 'recursos', 'kit-listo');
const BASE = `aptio_kit_listo_${process.pid}_${Date.now().toString(36)}`;
const urlDe = (nombre: string) => {
  const u = new URL(URL_BASE!);
  u.pathname = `/${nombre}`;
  return u.toString();
};

describe.skipIf(!URL_BASE)('cargar el kit listo (pnpm kit:listo)', () => {
  let admin: PrismaClient;
  let bd: PrismaClient;
  const subidos = new Map<string, { bytes: Uint8Array; mime: string }>();
  const almacen = { subir: async (clave: string, bytes: Uint8Array, mime: string) => { subidos.set(clave, { bytes, mime }); } };

  beforeAll(async () => {
    admin = new PrismaClient();
    await admin.$executeRawUnsafe(`CREATE DATABASE "${BASE}"`);
    await ejecutar(join(PAQUETE, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], { cwd: PAQUETE, env: { ...process.env, DATABASE_URL: urlDe(BASE) } });
    bd = new PrismaClient({ datasourceUrl: urlDe(BASE) });
  }, 120_000);

  afterAll(async () => {
    await bd?.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${BASE}" WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('CP-389 · con varias organizaciones y sin elegir, o con una que no existe, se detiene sin escribir nada', async () => {
    // La migración de organizaciones (ADR-012) ya deja «aulas-educativas».
    await bd.organizacion.createMany({ data: [{ nombre: 'Uno', slug: 'uno' }, { nombre: 'Dos', slug: 'dos' }] });
    await expect(cargarKitListo(bd, almacen, { carpeta: CARPETA })).rejects.toThrow('KIT_ORGANIZACION=<slug>. Existen: aulas-educativas, dos, uno.');
    await expect(cargarKitListo(bd, almacen, { carpeta: CARPETA, organizacion: 'tres' })).rejects.toThrow('«tres»');
    expect(await bd.cliente.count()).toBe(0);
    expect(subidos.size).toBe(0);
  });

  it('CP-389 · si falta una imagen no queda un cliente a medias', async () => {
    await expect(cargarKitListo(bd, almacen, { carpeta: join(CARPETA, 'no-existe'), organizacion: 'uno' })).rejects.toThrow('ENOENT');
    expect(await bd.cliente.count()).toBe(0);
    expect(subidos.size).toBe(0);
  });

  it('CP-389 · carga el cliente, sus imágenes y el kit de calidad alta con el personaje del cliente', async () => {
    const r = await cargarKitListo(bd, almacen, { carpeta: CARPETA, organizacion: 'uno' });
    expect(r).toMatchObject({ cargado: true, organizacion: 'Uno', cliente: KIT_LISTO.cliente.nombre, imagenes: 4 });
    if (!r.cargado) return;
    const org = await bd.organizacion.findUniqueOrThrow({ where: { slug: 'uno' } });
    const recursos = await bd.recurso.findMany({ where: { clienteId: r.clienteId } });
    expect(recursos).toHaveLength(4);
    for (const x of recursos) {
      expect(x).toMatchObject({ organizacionId: org.id, tipo: 'IMAGEN', origen: 'SUBIDO', mime: 'image/png', eliminarEn: null });
      expect(x.claveS3).toBe(`org/${org.id}/${r.clienteId}/${x.id}`);
      const subido = subidos.get(x.claveS3)!;
      expect(Number(x.bytes)).toBe(subido.bytes.byteLength);
      expect(x.hash).toBe(createHash('sha256').update(subido.bytes).digest('hex'));
      // PNG de verdad, con el tamaño declarado en su cabecera.
      const png = Buffer.from(subido.bytes);
      expect(png.subarray(1, 4).toString()).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([x.ancho, x.alto]);
    }
    const kit = await bd.kitMarca.findUniqueOrThrow({ where: { clienteId: r.clienteId } });
    expect(kit).toMatchObject({ estilo: 'Corporativo', nivelCalidad: 'alto', modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' }, version: 1, personaje: null });
    expect(kit.direccionArte).toMatchObject({ proveedor: 'nano-banana', fondo: 'soft off-white' });
    const ids = new Set(recursos.map((x) => x.id));
    const personaje = kit.personajeCliente as unknown as PersonajeKit;
    expect(erroresPersonajeKit(personaje)).toEqual([]);
    expect(personaje.fichaAprobada).toBe(false);
    expect(personaje.referencias.every((x) => ids.has(x.recursoId))).toBe(true);
    const escenas = escenasDe(kit.escenas);
    expect(erroresEscenas(escenas)).toEqual([]);
    expect(escenas.map((e) => e.id)).toEqual(['oficina', 'estudio']);
    expect(escenas.every((e) => ids.has(e.recursoId))).toBe(true);
    // No gasta en IA: ni ficha ni trabajos.
    expect(await bd.fichaPersonaje.count()).toBe(0);
    expect(await bd.trabajoIA.count()).toBe(0);
  });

  it('CP-389 · una segunda corrida no toca nada, y en otra organización carga otro', async () => {
    const antes = subidos.size;
    const r = await cargarKitListo(bd, almacen, { carpeta: CARPETA, organizacion: 'uno' });
    expect(r.cargado).toBe(false);
    expect(subidos.size).toBe(antes);
    expect(await bd.cliente.count()).toBe(1);
    expect((await cargarKitListo(bd, almacen, { carpeta: CARPETA, organizacion: 'dos' })).cargado).toBe(true);
    expect(await bd.cliente.count()).toBe(2);
  });

  it('CP-389 · con una sola organización no hace falta elegirla', async () => {
    await bd.organizacion.deleteMany({ where: { slug: { in: ['uno', 'dos'] } } });
    expect(await cargarKitListo(bd, almacen, { carpeta: CARPETA })).toMatchObject({ cargado: true, imagenes: 4 });
  });
});
