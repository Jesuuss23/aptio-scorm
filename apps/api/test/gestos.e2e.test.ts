// HU-1825 · Gestos según el contenido (IA-23): pedir (con personaje y voz), listar, aplicar y vencer contra PostgreSQL
// real. La cola es un doble; la propuesta se guarda como lo hace el worker, con la salida grabada de p04.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DatosTrabajo } from '@aptio/colas';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { huellaPantalla } from '@aptio/schema/propuesta';
import { marcasDePantalla, type PantallaAnimable } from '@aptio/schema/animacion';
import { lineaGestos } from '@aptio/schema/gestos';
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
const SALIDA = leer('salidas/X-IA-23-gestos-p04.json');
type P = { id: string; estado: string; ajustes?: Record<string, Record<string, unknown>>; bloques: { id: string; tipo: string }[]; narracion?: unknown };
const pantalla = (d: unknown, id: string) => (d as { modulos: { capsulas: { pantallas: P[] }[] }[] }).modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === id)!;

describe.skipIf(!hayBase && !process.env.CI)('gestos según el contenido (HU-1825)', () => {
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
  /** Lo que guarda el worker al terminar IA-23 sobre el curso tal como está. */
  const propuesta = async () => {
    const c = await curso();
    const doc = c.documento as unknown as CursoDoc;
    const linea = lineaGestos(SALIDA, marcasDePantalla(pantalla(doc, 'p04') as unknown as PantallaAnimable));
    const cambios = { personajeId: 'p04-ana', gestos: SALIDA.gestos, linea, huella: huellaPantalla(doc, 'p04') };
    return prisma.propuesta.create({ data: { cursoId, pantallaId: 'p04', tipo: 'gestos', titulo: 'Gestos según la narración: 5 gestos, señala 2 veces', descripcion: SALIDA.resumen, cambios: cambios as object, versionBase: c.version } });
  };

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org gestos', slug: `gestos-${sufijo}` } })).id;
    const cliente = await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina', idiomas: ['es'] } });
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId: orgId, hashClave, emailVerificado: true, ...extra } });
    const di = await crear('instruccional', Rol.DISENADOR_INSTRUCCIONAL);
    await crear('productor', Rol.PRODUCTOR);
    await crear('revisor', Rol.REVISOR_CLIENTE, { clienteId: cliente.id });
    const otraOrg = await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `gestos-otra-${sufijo}` } });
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

  it('pedir encola IA-23 con la pantalla; sin personaje o sin voz, 422; el revisor y otra organización no', async () => {
    const ruta = `/cursos/${cursoId}/propuestas`;
    const r = await como('productor').post(ruta, { tipo: 'gestos', pantallaId: 'p04' });
    expect(r.status).toBe(202);
    expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: r.body.id, organizacionId: orgId, tarea: 'IA-23', pantallaId: 'p04', propuesta: { cursoId, tipo: 'gestos' } } }]);
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ estado: 'EN_COLA', tarea: 'IA-23' });
    encolados.splice(0);
    expect((await como('productor').post(ruta, { tipo: 'gestos', pantallaId: 'p05' })).body).toMatchObject({ codigo: 'SIN_PERSONAJE' });
    const sinVoz = (await curso()).documento as unknown as CursoDoc;
    delete (pantalla(sinVoz, 'p03') as { narracion?: unknown }).narracion;
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: sinVoz as object } });
    expect((await como('productor').post(ruta, { tipo: 'gestos', pantallaId: 'p03' })).body).toMatchObject({ codigo: 'SIN_VOZ' });
    expect((await como('productor').post(ruta, { tipo: 'gestos' })).body).toMatchObject({ codigo: 'PANTALLA_REQUERIDA' });
    expect((await como('productor').post(ruta, { tipo: 'gestos', pantallaId: 'p99' })).status).toBe(404);
    expect((await como('revisor').post(ruta, { tipo: 'gestos', pantallaId: 'p04' })).status).toBe(403);
    expect((await como('ajeno').post(ruta, { tipo: 'gestos', pantallaId: 'p04' })).status).toBe(404);
    expect(encolados).toHaveLength(0);
  });

  it('aplicar reemplaza la línea de gestos de Ana, conserva el resto de su ajuste y el estado de la pantalla', async () => {
    // Un retoque previo de Ana (tamaño y gesto de base) que los gestos no deben borrar.
    expect((await como('productor').patch(`/cursos/${cursoId}/pantallas/p04`, { version: (await curso()).version, ajustes: { 'p04-ana': { escala: 1.2, gesto: 'pensar' } } })).status).toBe(200);
    const p = await propuesta();
    const lista = await como('productor').get(`/cursos/${cursoId}/propuestas?pantallaId=p04&estado=PENDIENTE`);
    expect(lista.body).toMatchObject([{ id: p.id, tipo: 'gestos', cambios: [], gestos: { personajeId: 'p04-ana', gestos: SALIDA.gestos } }]);
    const linea = lista.body[0].gestos.linea as { gesto: string; s: number; hacia?: string }[];
    expect(linea[1]).toEqual({ gesto: 'senalar_derecha', s: 1.69, hacia: 'p04-dato-grande', palabra: 4 });
    const antes = await curso();
    const estadoAntes = pantalla(antes.documento, 'p04').estado;

    const r = await como('productor').post(`/propuestas/${p.id}/aplicar`, {});
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ version: antes.version + 1, estado: estadoAntes, regenerando: [] });
    expect(pantalla((await curso()).documento, 'p04').ajustes!['p04-ana']).toEqual({ escala: 1.2, gesto: 'pensar', gestos: linea });
    expect(await prisma.cursoVersion.findFirst({ where: { cursoId, version: r.body.version } })).toMatchObject({ motivo: 'propuesta' });
    expect(await prisma.propuesta.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'APLICADA' });
    // El curso con la línea sigue validando contra el esquema (lo comprueba guardar); un PATCH con un gesto inventado no.
    const malo = await como('productor').patch(`/cursos/${cursoId}/pantallas/p04`, { version: (await curso()).version, ajustes: { 'p04-ana': { gestos: [{ gesto: 'bailar', s: 1 }] } } });
    expect(malo.status).toBe(422);
  });

  it('si la pantalla cambió desde la propuesta, aplicar responde «Recalcular propuesta» y queda vencida', async () => {
    const p = await propuesta();
    expect((await como('productor').patch(`/cursos/${cursoId}/pantallas/p04`, { version: (await curso()).version, narracion: { es: 'Ojo: apagado no es energía cero.' } })).status).toBe(200);
    const r = await como('productor').post(`/propuestas/${p.id}/aplicar`, {});
    expect(r.status).toBe(409);
    expect(r.body).toMatchObject({ codigo: 'PROPUESTA_VENCIDA' });
    expect(await prisma.propuesta.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'VENCIDA' });
  });
});
