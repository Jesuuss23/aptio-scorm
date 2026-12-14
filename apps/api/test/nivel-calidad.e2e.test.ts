// HU-2001 (ADR-026) · CP-214 · Nivel de calidad contra PostgreSQL real: el kit guarda el nivel del cliente (con versión,
// 404 sin kit, 422 si no es del catálogo, auditoría), el curso lo hereda o pide uno propio, y null vuelve al del cliente.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { KIT_INICIAL } from '@aptio/schema/marca';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('nivel de calidad (HU-2001)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  let sinKitId: string;
  const cookies: Record<string, string> = {};

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org nivel', slug: `nivel-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `nivel-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    sinKitId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Sin kit' } })).id;
    const hashClave = await hashearClave(CLAVE);
    for (const [n, rol, org] of [['instruccional', Rol.DISENADOR_INSTRUCCIONAL, orgId], ['productor', Rol.PRODUCTOR, orgId], ['ajeno', Rol.DISENADOR_INSTRUCCIONAL, otraOrgId]] as const) {
      await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true } });
    }
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['instruccional', 'productor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    for (const id of [orgId, otraOrgId]) {
      await prisma.auditoria.deleteMany({ where: { organizacionId: id } });
      await prisma.proyecto.deleteMany({ where: { organizacionId: id } });
      await prisma.usuario.deleteMany({ where: { organizacionId: id } });
    }
    await prisma.organizacion.deleteMany({ where: { id: { in: [orgId, otraOrgId] } } });
  });

  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    put: (ruta: string, datos: object) => request(servidor).put(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    patch: (ruta: string, datos: object) => request(servidor).patch(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });

  it('CP-214 · el kit guarda el nivel del cliente y el curso lo hereda o pide uno propio', async () => {
    const ruta = `/clientes/${clienteId}/kit/nivel-calidad`;
    // Sin kit no hay dónde guardarlo.
    expect((await como('instruccional').put(`/clientes/${sinKitId}/kit/nivel-calidad`, { nivel: 'alto', version: 1 })).body).toMatchObject({ codigo: 'SIN_KIT' });
    const kit = await como('instruccional').put(`/clientes/${clienteId}/kit`, { ...KIT_INICIAL, version: 0 });
    expect(kit.status).toBe(200);
    expect(kit.body.nivelCalidad).toBe('estandar');

    // Un curso nuevo hereda el del cliente.
    const creado = await como('instruccional').post('/proyectos', { clienteId, nombre: 'Bloqueo y etiquetado' });
    expect(creado.status).toBe(201);
    expect(creado.body).toMatchObject({ nivelCalidad: null, nivelCalidadCliente: 'estandar', nivelCalidadEfectivo: 'estandar' });
    const proyectoId = creado.body.id as string;

    // Fuera del catálogo, 422; con una versión vieja, 409; el productor no edita el kit; otra organización no lo ve.
    expect((await como('instruccional').put(ruta, { nivel: 'premium', version: kit.body.version })).status).toBe(422);
    expect((await como('instruccional').put(ruta, { nivel: 'alto', version: kit.body.version + 5 })).body).toMatchObject({ codigo: 'KIT_DESACTUALIZADO' });
    expect((await como('productor').put(ruta, { nivel: 'alto', version: kit.body.version })).status).toBe(403);
    expect((await como('ajeno').put(ruta, { nivel: 'alto', version: kit.body.version })).status).toBe(404);

    const alto = await como('instruccional').put(ruta, { nivel: 'alto', version: kit.body.version });
    expect(alto.status).toBe(200);
    expect(alto.body).toMatchObject({ nivelCalidad: 'alto', version: kit.body.version + 1 });
    const auditoria = await prisma.auditoria.findFirstOrThrow({ where: { organizacionId: orgId, accion: 'NIVEL_CALIDAD_GUARDADO' } });
    expect(auditoria.datos).toMatchObject({ clienteId, anterior: 'estandar', nivel: 'alto' });
    expect((await como('instruccional').get(`/proyectos/${proyectoId}`)).body).toMatchObject({ nivelCalidad: null, nivelCalidadCliente: 'alto', nivelCalidadEfectivo: 'alto' });

    // El curso pide el máximo; con null vuelve al del cliente; fuera del catálogo, 422.
    expect((await como('instruccional').patch(`/proyectos/${proyectoId}`, { nivelCalidad: 'maximo' })).body).toMatchObject({ nivelCalidad: 'maximo', nivelCalidadEfectivo: 'maximo', nivelCalidadCliente: 'alto' });
    expect((await como('instruccional').patch(`/proyectos/${proyectoId}`, { nivelCalidad: 'premium' })).status).toBe(422);
    expect((await como('instruccional').patch(`/proyectos/${proyectoId}`, { nivelCalidad: null })).body).toMatchObject({ nivelCalidad: null, nivelCalidadEfectivo: 'alto' });
    expect((await prisma.proyecto.findUniqueOrThrow({ where: { id: proyectoId } })).nivelCalidad).toBeNull();
  });
});
