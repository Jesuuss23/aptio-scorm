// HU-2012 (ADR-025) · CP-252 · El personaje propio del cliente en el kit contra PostgreSQL real: no se guarda sin
// titular y licencia, una persona real exige su consentimiento, todo debe ser de la biblioteca del cliente; versión,
// roles, auditoría, URL de vista previa, aviso de stock, la ficha vuelve a no aprobada y null lo quita.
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
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('personaje del cliente (HU-2012)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  let sinKitId: string;
  const cookies: Record<string, string> = {};

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org personaje', slug: `pers-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `pers-otra-${sufijo}` } })).id;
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
      await prisma.kitMarca.deleteMany({ where: { cliente: { organizacionId: id } } });
      await prisma.recurso.deleteMany({ where: { organizacionId: id } });
      await prisma.cliente.deleteMany({ where: { organizacionId: id } });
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

  const imagen = async (cliente: string, tipo: 'IMAGEN' | 'SVG' | 'DOCUMENTO' = 'IMAGEN', org = orgId) => {
    const id = randomUUID();
    await prisma.recurso.create({
      data: { id, organizacionId: org, clienteId: cliente, tipo, origen: 'SUBIDO', claveS3: `org/${org}/${cliente}/${id}`, mime: tipo === 'IMAGEN' ? 'image/png' : 'image/svg+xml', bytes: 10n, hash: id, nombre: `ref-${id.slice(0, 4)}.png` },
    });
    return id;
  };

  it('CP-252 · el personaje del cliente se guarda con sus derechos; sin titular, licencia o consentimiento, 422', async () => {
    const ruta = `/clientes/${clienteId}/kit/personaje-cliente`;
    const [frente, perfil, escena, consentimiento] = [await imagen(clienteId), await imagen(clienteId), await imagen(clienteId), await imagen(clienteId, 'DOCUMENTO')];
    const personaje = {
      nombre: ' Presentadora ', descripcionPrompt: 'Same woman: dark wavy hair, beige blazer, red lanyard with a blank ID badge.',
      referencias: [{ recursoId: frente, vista: 'frente' }, { recursoId: perfil, vista: 'perfil' }], escenarioRecursoId: escena,
      voz: { id: 'roxas', nombre: 'Roxas', origen: 'catalogo' }, logosComoCapa: true,
      derechos: { titular: 'Minera Andina', licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false, consentimientoRecursoId: null },
    };
    expect((await como('instruccional').put(`/clientes/${sinKitId}/kit/personaje-cliente`, { personaje, version: 1 })).body).toMatchObject({ codigo: 'SIN_KIT' });
    const kit = await como('instruccional').put(`/clientes/${clienteId}/kit`, { ...KIT_INICIAL, version: 0 });
    expect(kit.body.personajeCliente).toBeNull();
    const v = kit.body.version as number;

    const mal = async (cambio: object) => como('instruccional').put(ruta, { personaje: { ...personaje, ...cambio }, version: v });
    expect((await mal({ derechos: { ...personaje.derechos, titular: '' } })).body).toMatchObject({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'Indica el titular del personaje: quién es dueño de él' });
    expect((await mal({ derechos: { ...personaje.derechos, licencia: 'gratis' } })).status).toBe(422);
    expect((await mal({ derechos: { ...personaje.derechos, basadoEnPersonaReal: true } })).body).toMatchObject({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'Un personaje basado en una persona real necesita su consentimiento firmado' });
    expect((await mal({ referencias: [{ recursoId: await imagen(sinKitId), vista: 'frente' }] })).body).toMatchObject({ mensaje: 'Las imágenes y los documentos del personaje deben estar en la biblioteca de este cliente' });
    expect((await mal({ referencias: [{ recursoId: await imagen(clienteId, 'SVG'), vista: 'frente' }] })).status).toBe(422);
    expect((await mal({ referencias: [] })).body).toMatchObject({ mensaje: 'Sube al menos una imagen del personaje' });
    expect((await como('instruccional').put(ruta, { personaje, version: v + 5 })).body).toMatchObject({ codigo: 'KIT_DESACTUALIZADO' });
    expect((await como('productor').put(ruta, { personaje, version: v })).status).toBe(403);
    expect((await como('ajeno').put(ruta, { personaje, version: v })).status).toBe(404);

    // Persona real con su consentimiento y licencia de stock: se guarda, avisa y la ficha queda sin aprobar.
    const ok = await como('instruccional').put(ruta, { personaje: { ...personaje, fichaAprobada: true, derechos: { ...personaje.derechos, licencia: 'stock', basadoEnPersonaReal: true, consentimientoRecursoId: consentimiento } }, version: v });
    expect(ok.status).toBe(200);
    expect(ok.body.version).toBe(v + 1);
    expect(ok.body.personajeCliente).toMatchObject({ nombre: 'Presentadora', fichaAprobada: false, logosComoCapa: true, derechos: { licencia: 'stock', basadoEnPersonaReal: true, consentimientoRecursoId: consentimiento } });
    expect(ok.body.personajeCliente.avisos).toEqual(['Verifica que la licencia del banco de imágenes permite usarlo como personaje de marca y en material derivado.']);
    expect(ok.body.personajeCliente.referencias[0].url).toMatch(/^https?:/);
    expect(ok.body.personajeCliente.escenarioUrl).toMatch(/^https?:/);
    const guardado = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    expect(guardado.personajeCliente).toMatchObject({ nombre: 'Presentadora', fichaAprobada: false });
    expect((guardado.personajeCliente as { avisos?: unknown }).avisos).toBeUndefined();
    expect((await prisma.auditoria.findFirstOrThrow({ where: { organizacionId: orgId, accion: 'PERSONAJE_CLIENTE_GUARDADO' } })).datos).toMatchObject({ clienteId, nombre: 'Presentadora', licencia: 'stock', personaReal: true, imagenes: 2 });

    // null lo quita.
    const quitar = await como('instruccional').put(ruta, { personaje: null, version: v + 1 });
    expect(quitar.body.personajeCliente).toBeNull();
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'PERSONAJE_CLIENTE_QUITADO' } })).toBe(1);
  });
});
