// HU-2016 (ADR-025) · CP-267 · Voces diseñadas contra PostgreSQL real: sin kit no se diseña; los datos se validan con
// los límites de ElevenLabs; diseñar encola y no deja otra en paralelo; una voz que no pasó la prueba en Eleven v4 no se
// usa; usarla la pone como principal del idioma en el kit (con respaldo y último recurso) y queda en uso; roles y auditoría.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { KIT_INICIAL } from '@aptio/schema/marca';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { VozDisenadaService } from '../src/clientes/voz-disenada.service.js';
import { DESCRIPCION_VOZ_PERUANA, TEXTO_MUESTRA_VOZ } from '@aptio/schema/voz-disenada';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('voz diseñada (HU-2016)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  const cookies: Record<string, string> = {};
  const encoladas: string[] = [];

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org voz', slug: `vozd-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `vozd-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    const hashClave = await hashearClave(CLAVE);
    for (const [n, rol, org] of [['instruccional', Rol.DISENADOR_INSTRUCCIONAL, orgId], ['grafico', Rol.DISENADOR_GRAFICO, orgId], ['productor', Rol.PRODUCTOR, orgId], ['ajeno', Rol.DISENADOR_INSTRUCCIONAL, otraOrgId]] as const) {
      await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true } });
    }
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    app.get(VozDisenadaService).encolar = async (d) => void encoladas.push(d.vozId);
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['instruccional', 'grafico', 'productor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    for (const id of [orgId, otraOrgId]) {
      await prisma.auditoria.deleteMany({ where: { organizacionId: id } });
      await prisma.vozDisenada.deleteMany({ where: { organizacionId: id } });
      await prisma.kitMarca.deleteMany({ where: { cliente: { organizacionId: id } } });
      await prisma.recurso.deleteMany({ where: { organizacionId: id } });
      await prisma.cliente.deleteMany({ where: { organizacionId: id } });
      await prisma.usuario.deleteMany({ where: { organizacionId: id } });
    }
    await prisma.organizacion.deleteMany({ where: { id: { in: [orgId, otraOrgId] } } });
  });

  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    put: (ruta: string, datos: object) => request(servidor).put(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });

  it('diseña la voz, no deja usarla hasta probarla en Eleven v4 y la pone como principal del kit (CP-267)', async () => {
    const ruta = `/clientes/${clienteId}/kit/voces-disenadas`;
    const pedido = { nombre: 'Lucía', descripcion: DESCRIPCION_VOZ_PERUANA, texto: TEXTO_MUESTRA_VOZ };
    expect((await como('grafico').post(ruta, pedido)).body).toMatchObject({ codigo: 'SIN_KIT' });
    const kit = await como('instruccional').put(`/clientes/${clienteId}/kit`, { ...KIT_INICIAL, version: 0 });
    expect(kit.status).toBe(200);

    const mal = await como('grafico').post(ruta, { ...pedido, texto: 'Hola' });
    expect(mal.status).toBe(422);
    expect(mal.body).toMatchObject({ codigo: 'VOZ_NO_VALIDA', mensaje: 'La frase de muestra debe tener de 100 a 1000 caracteres' });
    expect((await como('productor').post(ruta, pedido)).status).toBe(403);
    expect((await como('ajeno').post(ruta, pedido)).status).toBe(404);

    const d = await como('grafico').post(ruta, pedido);
    expect(d.status).toBe(202);
    expect(d.body).toMatchObject({ nombre: 'Lucía', estado: 'GENERANDO', voiceId: null, muestraUrl: null, enUso: false, costoUsd: 0 });
    expect(d.body.costoEstimadoUsd).toBeGreaterThan(0);
    expect(encoladas).toEqual([d.body.id]);
    expect((await como('grafico').post(ruta, pedido)).body).toMatchObject({ codigo: 'VOZ_EN_CURSO' });
    const usar = `${ruta}/${d.body.id}/usar`;
    expect((await como('grafico').post(usar, { version: kit.body.version })).body).toMatchObject({ codigo: 'VOZ_NO_LISTA' });

    // Lo que haría el worker: la voz guardada, su muestra y su prueba en Eleven v4.
    const audio = async () => {
      const id = randomUUID();
      await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: `org/${orgId}/${clienteId}/${id}.mp3`, mime: 'audio/mpeg', bytes: 10n, hash: id, nombre: `${id}.mp3` } });
      return id;
    };
    await prisma.vozDisenada.update({ where: { id: d.body.id }, data: { estado: 'LISTA', voiceId: 'voz-lucia-123', muestraRecursoId: await audio(), pruebaRecursoId: await audio(), costoUsd: 0.025 } });
    const lista = await como('productor').get(ruta);
    expect(lista.body).toHaveLength(1);
    expect(lista.body[0]).toMatchObject({ estado: 'LISTA', voiceId: 'voz-lucia-123', enUso: false, costoUsd: 0.025 });
    expect(typeof lista.body[0].muestraUrl).toBe('string');
    expect(typeof lista.body[0].pruebaUrl).toBe('string');

    expect((await como('productor').post(usar, { version: kit.body.version })).status).toBe(403);
    expect((await como('grafico').post(usar, { version: kit.body.version + 5 })).body).toMatchObject({ codigo: 'KIT_DESACTUALIZADO' });
    const usado = await como('grafico').post(usar, { version: kit.body.version });
    expect(usado.status).toBe(200);
    expect(usado.body.version).toBe(kit.body.version + 1);
    expect(usado.body.voces.es).toMatchObject({ proveedor: 'eleven-v4', voz: 'voz-lucia-123', nombre: 'Lucía', respaldo: 'ztwZnGFc2Casuvd49Dzj', ultimoRecurso: 'Aria', velocidad: 0.9, velocidadVideos: 1 });
    expect((await como('grafico').get(ruta)).body[0].enUso).toBe(true);
    const acciones = (await prisma.auditoria.findMany({ where: { organizacionId: orgId, accion: { startsWith: 'VOZ_DISENADA' } } })).map((a) => a.accion).sort();
    expect(acciones).toEqual(['VOZ_DISENADA_PEDIDA', 'VOZ_DISENADA_USADA']);
  });
});
