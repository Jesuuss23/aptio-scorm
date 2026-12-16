// ADR-028 (entrega 2) · CP-303 · Escenas del kit generadas con IA contra PostgreSQL real: sin kit, 404; el pedido se
// valida; generar guarda el prompt con la dirección de arte y la paleta del kit y encola; hasta 3 en curso; la lista da
// la URL de la imagen lista y el costo según el nivel de calidad; descartar la saca de la lista; roles, organización y auditoría.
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
import { EscenasIaService } from '../src/clientes/escenas-ia.service.js';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('escenas del kit generadas con IA (ADR-028)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  const cookies: Record<string, string> = {};
  const encoladas: string[] = [];

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org escenas IA', slug: `escenas-ia-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `escenas-ia-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    const hashClave = await hashearClave(CLAVE);
    for (const [n, rol, org] of [['instruccional', Rol.DISENADOR_INSTRUCCIONAL, orgId], ['grafico', Rol.DISENADOR_GRAFICO, orgId], ['productor', Rol.PRODUCTOR, orgId], ['ajeno', Rol.DISENADOR_INSTRUCCIONAL, otraOrgId]] as const) {
      await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true } });
    }
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    app.get(EscenasIaService).encolar = async (d) => void encoladas.push(d.escenaId);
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
      await prisma.escenaIa.deleteMany({ where: { organizacionId: id } });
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
    del: (ruta: string) => request(servidor).delete(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
  });

  const imagen = async () => {
    const id = randomUUID();
    await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'SUBIDO', claveS3: `org/${orgId}/${clienteId}/${id}`, mime: 'image/png', bytes: 10n, hash: id, nombre: `ref-${id.slice(0, 4)}.png` } });
    return id;
  };

  it('CP-303 · genera la escena con el estilo del kit, la lista con su imagen y la descarta', async () => {
    const ruta = `/clientes/${clienteId}/kit/escenas-ia`;
    const pedido = { descripcion: 'Oficina de atención con una pizarra', zona: { x: 30, y: 12, ancho: 62, alto: 66 }, personaje: 'izquierda' };
    expect((await como('instruccional').get(ruta)).body).toMatchObject({ codigo: 'SIN_KIT' });
    await prisma.kitMarca.create({ data: { clienteId, estilo: 'Corporativo', paleta: KIT_INICIAL.paleta, tipografias: KIT_INICIAL.tipografias, voces: KIT_INICIAL.voces, nivelCalidad: 'maximo' } as never });

    const vacia = await como('grafico').get(ruta);
    expect(vacia.status).toBe(200);
    expect(vacia.body).toMatchObject({ costoEscenaUsd: 0.3, resolucion: '4K', conReferencias: false, escenas: [] });
    expect(vacia.body.descripcionSugerida).toMatch(/Oficina/);

    // Pedido no válido: 422.
    expect((await como('instruccional').post(ruta, { ...pedido, personaje: 'arriba' })).status).toBe(422);
    expect((await como('instruccional').post(ruta, { ...pedido, zona: { x: 0, y: 0, ancho: 10, alto: 50 } })).body).toMatchObject({ codigo: 'ESCENA_NO_VALIDA' });
    expect((await como('instruccional').post(ruta, { ...pedido, descripcion: '   ' })).status).toBe(422);
    expect((await como('productor').post(ruta, pedido)).status).toBe(403);
    expect((await como('ajeno').post(ruta, pedido)).status).toBe(404);

    const res = await como('instruccional').post(ruta, pedido);
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({ estado: 'GENERANDO', descripcion: pedido.descripcion, zona: pedido.zona, personaje: 'izquierda', url: null, costoUsd: 0.3 });
    expect(encoladas).toEqual([res.body.id]);
    const fila = await prisma.escenaIa.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(fila.resolucion).toBe('4K');
    expect(fila.prompt).toContain('Scene: Oficina de atención con una pizarra.');
    expect(fila.prompt).toContain(`background ${KIT_INICIAL.paleta.fondo}`);
    expect(fila.prompt).toContain('open floor space on the left side');
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'ESCENA_IA_GENERADA', entidadId: fila.id } })).toBe(1);

    // Hasta 3 en curso; descartar una en curso, 409.
    await como('instruccional').post(ruta, pedido);
    await como('instruccional').post(ruta, pedido);
    expect((await como('instruccional').post(ruta, pedido)).body).toMatchObject({ codigo: 'ESCENAS_EN_CURSO' });
    expect((await como('instruccional').del(`${ruta}/${fila.id}`)).status).toBe(409);

    // Lo que haría el worker: la escena queda LISTA con su imagen.
    await prisma.escenaIa.update({ where: { id: fila.id }, data: { estado: 'LISTA', recursoId: await imagen(), costoUsd: 0.3 } });
    const lista = await como('grafico').get(ruta);
    expect(lista.body.escenas).toHaveLength(3);
    expect(lista.body.escenas.find((e: { id: string }) => e.id === fila.id)).toMatchObject({ estado: 'LISTA', url: expect.stringMatching(/^https?:/) });

    expect((await como('ajeno').del(`${ruta}/${fila.id}`)).status).toBe(404);
    expect((await como('grafico').del(`${ruta}/${fila.id}`)).status).toBe(204);
    expect((await como('grafico').get(ruta)).body.escenas.map((e: { id: string }) => e.id)).not.toContain(fila.id);
  });
});
