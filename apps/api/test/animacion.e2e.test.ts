// HU-1819 · Animación con intención (IA-22): pedir (con voz), listar, aplicar (CP-176) y vencer contra PostgreSQL real.
// La cola es un doble; la propuesta se guarda como lo hace el worker, con la salida grabada de p05.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DatosTrabajo } from '@aptio/colas';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { huellaPantalla } from '@aptio/schema/propuesta';
import { ajustesAnimacion, marcasDePantalla, type PantallaAnimable } from '@aptio/schema/animacion';
import type { CursoDoc } from '@aptio/schema/revision';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { ColasService } from '../src/trabajos/colas.service.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;
const leer = (ruta: string) => JSON.parse(readFileSync(new URL(`../../../packages/ai/casos/loto/${ruta}`, import.meta.url), 'utf8'));
const loto = () => leer('curso-esperado-es.json');
const SALIDA = leer('salidas/X-IA-22-animacion-p05.json');
type P = { id: string; estado: string; transicion?: string; ajustes?: Record<string, Record<string, unknown>>; bloques: { id: string }[]; narracion?: unknown };
const pantalla = (d: unknown, id: string) => (d as { modulos: { capsulas: { pantallas: P[] }[] }[] }).modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === id)!;

describe.skipIf(!hayBase && !process.env.CI)('animación con intención (HU-1819)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let cursoId: string;
  const cookies: Record<string, string> = {};
  const encolados: { cola: string; datos: DatosTrabajo }[] = [];
  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    patch: (ruta: string, datos: object) => request(servidor).patch(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });
  const curso = () => prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });
  /** Lo que guarda el worker al terminar IA-22 sobre el curso tal como está. */
  const propuesta = async () => {
    const c = await curso();
    const doc = c.documento as unknown as CursoDoc;
    const ajustes = ajustesAnimacion(SALIDA, marcasDePantalla(pantalla(doc, 'p05') as unknown as PantallaAnimable));
    const cambios = { transicion: SALIDA.transicion, elementos: SALIDA.elementos, ajustes, huella: huellaPantalla(doc, 'p05') };
    return prisma.propuesta.create({ data: { cursoId, pantallaId: 'p05', tipo: 'animacion', titulo: 'Animación con intención: 4 elementos, 1 resalte', descripcion: SALIDA.resumen, cambios: cambios as object, versionBase: c.version } });
  };

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org animación', slug: `animacion-${sufijo}` } })).id;
    const cliente = await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina', idiomas: ['es'] } });
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId: orgId, hashClave, emailVerificado: true, ...extra } });
    const di = await crear('instruccional', Rol.DISENADOR_INSTRUCCIONAL);
    await crear('productor', Rol.PRODUCTOR);
    await crear('revisor', Rol.REVISOR_CLIENTE, { clienteId: cliente.id });
    const otraOrg = await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `animacion-otra-${sufijo}` } });
    await prisma.usuario.create({ data: { nombre: 'ajeno', email: correo('ajeno'), rol: Rol.PRODUCTOR, organizacionId: otraOrg.id, hashClave, emailVerificado: true } });
    const proyectoId = (await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId: cliente.id, nombre: 'Bloqueo y etiquetado', creadoPorId: di.id } })).id;
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId, versionEsquema: '0.2.0', documento: loto(), version: 12 } })).id;
    await prisma.cursoVersion.create({ data: { cursoId, version: 12, documento: loto(), motivo: 'generación' } });
    const colas = { encolar: async (cola: string, datos: DatosTrabajo) => void encolados.push({ cola, datos }), encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['instruccional', 'productor', 'revisor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });
  beforeEach(() => void encolados.splice(0));

  afterAll(async () => {
    await app?.close();
    const orgs = (await prisma.organizacion.findMany({ where: { slug: { endsWith: sufijo } } })).map((o) => o.id);
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.usuario.deleteMany({ where: { email: { endsWith: `-${sufijo}@prueba.test` } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.organizacion.deleteMany({ where: { id: { in: orgs } } });
  });

  it('pedir encola IA-22 con la pantalla; sin voz, 422 SIN_VOZ; el revisor y otra organización no', async () => {
    const ruta = `/cursos/${cursoId}/propuestas`;
    const r = await como('productor').post(ruta, { tipo: 'animacion', pantallaId: 'p05' });
    expect(r.status).toBe(202);
    expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: r.body.id, organizacionId: orgId, tarea: 'IA-22', pantallaId: 'p05', propuesta: { cursoId, tipo: 'animacion' } } }]);
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ estado: 'EN_COLA', tarea: 'IA-22' });
    encolados.splice(0);
    const sinVoz = (await curso()).documento as unknown as CursoDoc;
    delete (pantalla(sinVoz, 'p01') as { narracion?: unknown }).narracion;
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: sinVoz as object } });
    expect((await como('productor').post(ruta, { tipo: 'animacion', pantallaId: 'p01' })).body).toMatchObject({ codigo: 'SIN_VOZ' });
    expect((await como('productor').post(ruta, { tipo: 'animacion' })).body).toMatchObject({ codigo: 'PANTALLA_REQUERIDA' });
    expect((await como('productor').post(ruta, { tipo: 'animacion', pantallaId: 'p99' })).status).toBe(404);
    expect((await como('revisor').post(ruta, { tipo: 'animacion', pantallaId: 'p05' })).status).toBe(403);
    expect((await como('ajeno').post(ruta, { tipo: 'animacion', pantallaId: 'p05' })).status).toBe(404);
    expect(encolados).toHaveLength(0);
  });

  it('CP-176 · aplicar cambia entrada, tiempo, resalte y transición, conserva los demás retoques y el estado', async () => {
    // Un retoque previo del dato clave (color) que la animación no debe borrar.
    expect((await como('productor').patch(`/cursos/${cursoId}/pantallas/p05`, { version: (await curso()).version, ajustes: { 'p05-dato': { color: 'acento' } } })).status).toBe(200);
    const p = await propuesta();
    const lista = await como('productor').get(`/cursos/${cursoId}/propuestas?pantallaId=p05&estado=PENDIENTE`);
    expect(lista.body).toMatchObject([{ id: p.id, tipo: 'animacion', cambios: [], animacion: { transicion: 'deslizar', elementos: SALIDA.elementos } }]);
    const propuestos = lista.body[0].animacion.ajustes as Record<string, Record<string, unknown>>;
    const antes = await curso();
    const estadoAntes = pantalla(antes.documento, 'p05').estado;

    const r = await como('productor').post(`/propuestas/${p.id}/aplicar`, {});
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ version: antes.version + 1, estado: estadoAntes, regenerando: [] });
    const despues = pantalla((await curso()).documento, 'p05');
    expect(despues.transicion).toBe('deslizar');
    expect(despues.ajustes!['p05-dato']).toEqual({ color: 'acento', ...propuestos['p05-dato'] });
    expect(despues.ajustes!['p05-dato']).toMatchObject({ animacion: 'rebotar', anclaPalabra: 4, resaltarPalabra: 5 });
    expect(despues.ajustes!['p05-titulo']).toEqual({ animacion: 'aparecer', retardoS: 0 });
    expect(await prisma.cursoVersion.findFirst({ where: { cursoId, version: r.body.version } })).toMatchObject({ motivo: 'propuesta' });
    expect(await prisma.propuesta.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'APLICADA' });
  });

  it('si la pantalla cambió desde la propuesta, aplicar responde «Recalcular propuesta» y queda vencida', async () => {
    const p = await propuesta();
    expect((await como('productor').patch(`/cursos/${cursoId}/pantallas/p05`, { version: (await curso()).version, narracion: { es: 'Es cualquier energía que puede mover o calentar algo.' } })).status).toBe(200);
    const r = await como('productor').post(`/propuestas/${p.id}/aplicar`, {});
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ codigo: 'PROPUESTA_VENCIDA' });
    expect(await prisma.propuesta.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'VENCIDA' });
  });
});
