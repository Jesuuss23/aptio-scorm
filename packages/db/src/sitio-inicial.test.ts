// Landing inicial (`pnpm sitio:inicial`): el contenido valida contra el catálogo y las colecciones, entra en BORRADOR
// solo sobre un sitio vacío, no pisa lo que ya existe y, al publicar sus páginas, la versión lleva el Inicio con sus
// bloques y sin los elementos ficticios en producción. Usa su propia base temporal (no toca la de desarrollo);
// necesita PostgreSQL con permiso para crear bases; sin DATABASE_URL se omite la parte con base.
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarSitioInicial, ELEMENTOS_INICIALES, ENLACES_INICIALES, erroresSitioInicial, PAGINAS_INICIALES } from './sitio-inicial.js';
import { armarInstantaneaActual } from './sitio.js';

const ejecutar = promisify(execFile);
const URL_BASE = process.env.DATABASE_URL;
const PAQUETE = join(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = (n: string) => join(PAQUETE, 'node_modules', '.bin', n);
const BASE = `aptio_sitio_inicial_${process.pid}_${Date.now().toString(36)}`;
const urlDe = (nombre: string) => {
  const u = new URL(URL_BASE!);
  u.pathname = `/${nombre}`;
  return u.toString();
};

describe('contenido de la landing inicial', () => {
  it('valida contra el catálogo de bloques y los campos de cada colección', () => {
    expect(erroresSitioInicial()).toEqual([]);
  });

  it('tiene el Inicio en / y un enlace del menú para cada página fuera del Inicio, y las cifras y testimonios van como ficticios', () => {
    expect(PAGINAS_INICIALES.map((p) => p.ruta)).toEqual(['/', '/precios', '/agendar-demo', '/contacto']);
    const menu = ENLACES_INICIALES.filter((l) => l.zona === 'menu').map((l) => l.ruta);
    for (const p of PAGINAS_INICIALES.filter((x) => x.ruta !== '/')) expect(menu).toContain(p.ruta);
    for (const e of ELEMENTOS_INICIALES.filter((x) => x.coleccion === 'cifras' || x.coleccion === 'testimonios')) expect(e.ficticio).toBe(true);
  });
});

describe.skipIf(!URL_BASE)('cargar la landing inicial (pnpm sitio:inicial)', () => {
  let admin: PrismaClient;
  let bd: PrismaClient;

  beforeAll(async () => {
    admin = new PrismaClient();
    await admin.$executeRawUnsafe(`CREATE DATABASE "${BASE}"`);
    await ejecutar(BIN('prisma'), ['migrate', 'deploy'], { cwd: PAQUETE, env: { ...process.env, DATABASE_URL: urlDe(BASE) } });
    bd = new PrismaClient({ datasourceUrl: urlDe(BASE) });
  }, 120_000);

  afterAll(async () => {
    await bd?.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${BASE}" WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('en un sitio vacío carga todo en borrador y visible, con el orden sin huecos y el pie con su columna', async () => {
    const r = await cargarSitioInicial(bd);
    expect(r).toEqual({ cargado: true, paginas: 4, bloques: 14, elementos: ELEMENTOS_INICIALES.length, enlaces: 7, ficticios: 5 });
    const paginas = await bd.sitioPagina.findMany({ include: { bloques: { orderBy: { orden: 'asc' } } }, orderBy: { ruta: 'asc' } });
    expect(paginas.every((p) => p.estado === 'BORRADOR' && p.publicadaEn === null)).toBe(true);
    const inicio = paginas.find((p) => p.ruta === '/')!;
    expect(inicio.bloques.map((b) => b.tipo)).toEqual(PAGINAS_INICIALES[0]!.bloques);
    expect(inicio.bloques.map((b) => b.orden)).toEqual(inicio.bloques.map((_, i) => i));
    expect(inicio.bloques.every((b) => b.visible)).toBe(true);
    const cifras = await bd.sitioElemento.findMany({ where: { coleccion: 'cifras' }, orderBy: { orden: 'asc' } });
    expect(cifras.map((c) => c.orden)).toEqual([0, 1, 2]);
    const columna = await bd.sitioEnlace.findFirstOrThrow({ where: { zona: 'pie', padreId: null } });
    expect(await bd.sitioEnlace.count({ where: { padreId: columna.id } })).toBe(3);
  });

  it('si el sitio ya tiene contenido, no toca nada', async () => {
    const antes = await bd.sitioElemento.count();
    const r = await cargarSitioInicial(bd);
    expect(r.cargado).toBe(false);
    expect(await bd.sitioElemento.count()).toBe(antes);
    expect(await bd.sitioPagina.count()).toBe(4);
  });

  it('nada sale al sitio hasta publicar; al publicar, el Inicio entra y en producción sin los ficticios', async () => {
    expect((await armarInstantaneaActual(bd, 'pruebas')).paginas).toEqual([]);
    await bd.sitioPagina.updateMany({ data: { estado: 'PUBLICADA', publicadaEn: new Date() } });
    const pruebas = await armarInstantaneaActual(bd, 'pruebas');
    expect(pruebas.paginas.map((p) => p.ruta).sort()).toEqual(['/', '/agendar-demo', '/contacto', '/precios']);
    const produccion = await armarInstantaneaActual(bd, 'produccion');
    const elementos = (i: typeof produccion) => i.paginas.flatMap((p) => p.bloques.flatMap((b) => b.elementos ?? []));
    expect(elementos(pruebas).some((e) => e.ficticio)).toBe(true);
    expect(elementos(produccion).some((e) => e.ficticio)).toBe(false);
  });

  it('el comando sale con 0 y avisa que el sitio ya tiene contenido', async () => {
    const r = await ejecutar(BIN('tsx'), ['prisma/sitio-inicial.ts'], { cwd: PAQUETE, env: { ...process.env, DATABASE_URL: urlDe(BASE) } });
    expect(r.stdout).toContain('El sitio ya tiene contenido');
  });
});
