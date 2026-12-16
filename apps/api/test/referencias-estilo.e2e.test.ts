// HU-2004 (ADR-025) · CP-227 · Referencias de estilo del kit contra PostgreSQL real: solo imágenes de la biblioteca del
// cliente, cada una con su licencia, hasta 3 activas; versión, 404 sin kit, roles, auditoría y URL de vista previa.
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

describe.skipIf(!hayBase && !process.env.CI)('referencias de estilo (HU-2004)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  let sinKitId: string;
  const cookies: Record<string, string> = {};

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org referencias', slug: `refs-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `refs-otra-${sufijo}` } })).id;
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

  const imagen = async (cliente: string, tipo: 'IMAGEN' | 'SVG' = 'IMAGEN', org = orgId) => {
    const id = randomUUID();
    await prisma.recurso.create({
      data: { id, organizacionId: org, clienteId: cliente, tipo, origen: 'SUBIDO', claveS3: `org/${org}/${cliente}/${id}`, mime: tipo === 'IMAGEN' ? 'image/png' : 'image/svg+xml', bytes: 10n, hash: id, nombre: `ref-${id.slice(0, 4)}.png` },
    });
    return id;
  };

  it('CP-227 · el kit guarda las referencias de estilo con licencia y hasta 3 activas', async () => {
    const ruta = `/clientes/${clienteId}/kit/referencias-estilo`;
    const [a, b, c, d] = [await imagen(clienteId), await imagen(clienteId), await imagen(clienteId), await imagen(clienteId)];
    const ref = (recursoId: string, activa = true) => ({ recursoId, origen: 'cliente', licencia: 'Del cliente', activa });
    expect((await como('instruccional').put(`/clientes/${sinKitId}/kit/referencias-estilo`, { referencias: [], version: 1 })).body).toMatchObject({ codigo: 'SIN_KIT' });
    const kit = await como('instruccional').put(`/clientes/${clienteId}/kit`, { ...KIT_INICIAL, version: 0 });
    expect(kit.status).toBe(200);
    expect(kit.body.referenciasEstilo).toEqual([]);
    const v = kit.body.version as number;

    // Más de 3 activas, sin licencia, un SVG, una imagen de otro cliente: 422. Versión vieja 409, productor 403, ajeno 404.
    expect((await como('instruccional').put(ruta, { referencias: [ref(a), ref(b), ref(c), ref(d)], version: v })).body).toMatchObject({ codigo: 'REFERENCIAS_NO_VALIDAS', mensaje: 'Puede haber hasta 3 referencias activas' });
    expect((await como('instruccional').put(ruta, { referencias: [{ ...ref(a), licencia: '  ' }], version: v })).status).toBe(422);
    expect((await como('instruccional').put(ruta, { referencias: [ref(await imagen(clienteId, 'SVG'))], version: v })).body).toMatchObject({ codigo: 'REFERENCIAS_NO_VALIDAS' });
    expect((await como('instruccional').put(ruta, { referencias: [ref(await imagen(sinKitId))], version: v })).status).toBe(422);
    expect((await como('instruccional').put(ruta, { referencias: [{ ...ref(a), origen: 'internet' }], version: v })).status).toBe(422);
    expect((await como('instruccional').put(ruta, { referencias: [ref(a)], version: v + 5 })).body).toMatchObject({ codigo: 'KIT_DESACTUALIZADO' });
    expect((await como('productor').put(ruta, { referencias: [ref(a)], version: v })).status).toBe(403);
    expect((await como('ajeno').put(ruta, { referencias: [ref(a)], version: v })).status).toBe(404);

    const ok = await como('instruccional').put(ruta, { referencias: [ref(a), ref(b), { ...ref(c), origen: 'aprobada', licencia: ' Aptio · generada ' }, ref(d, false)], version: v });
    expect(ok.status).toBe(200);
    expect(ok.body.version).toBe(v + 1);
    expect(ok.body.referenciasEstilo).toHaveLength(4);
    expect(ok.body.referenciasEstilo[2]).toMatchObject({ recursoId: c, origen: 'aprobada', licencia: 'Aptio · generada', activa: true });
    expect(ok.body.referenciasEstilo[0].url).toMatch(/^https?:/);
    const guardado = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    expect(guardado.referenciasEstilo).toEqual([ref(a), ref(b), { recursoId: c, origen: 'aprobada', licencia: 'Aptio · generada', activa: true }, ref(d, false)]);
    const auditoria = await prisma.auditoria.findFirstOrThrow({ where: { organizacionId: orgId, accion: 'REFERENCIAS_ESTILO_GUARDADAS' } });
    expect(auditoria.datos).toMatchObject({ clienteId, total: 4, activas: 3 });
    expect((await como('instruccional').get(`/clientes/${clienteId}/kit`)).body.referenciasEstilo).toHaveLength(4);
    // SUP-431 · Con o sin referencias activas, la dirección propuesta es Nano Banana Pro por fal.ai (Recraft se elige a mano).
    expect(kit.body.direccionSugerida.proveedor).toBe('nano-banana');
    expect(ok.body.direccionSugerida.proveedor).toBe('nano-banana');

    // La dirección de arte acepta Nano Banana Pro con su fondo y su suelo.
    const dir = await como('instruccional').put(`/clientes/${clienteId}/kit/direccion-arte`, {
      direccion: { ...kit.body.direccionSugerida, proveedor: 'nano-banana', fondo: 'blanco limpio', suelo: 'sombra suave bajo los objetos' }, version: v + 1,
    });
    expect(dir.status).toBe(200);
    expect(dir.body.direccionArte).toMatchObject({ proveedor: 'nano-banana', fondo: 'blanco limpio', suelo: 'sombra suave bajo los objetos' });
    // HU-2006 · Recraft con sus tonos; un modo que no existe, 422.
    const svg = await como('instruccional').put(`/clientes/${clienteId}/kit/direccion-arte`, { direccion: { ...kit.body.direccionSugerida, proveedor: 'recraft', tonos: 'derivar' }, version: v + 2 });
    expect(svg.body.direccionArte).toMatchObject({ proveedor: 'recraft', tonos: 'derivar' });
    expect((await como('instruccional').put(`/clientes/${clienteId}/kit/direccion-arte`, { direccion: { ...kit.body.direccionSugerida, tonos: 'pastel' }, version: v + 3 })).status).toBe(422);
  });

  // ADR-028 · CP-300 · Las escenas del kit: hasta 3 imágenes del cliente con su zona del contenido y el lado del narrador.
  it('CP-300 · el kit guarda hasta 3 escenas válidas, con su URL, versión, roles y auditoría', async () => {
    const ruta = `/clientes/${clienteId}/kit/escenas`;
    const [a, b, c, d] = [await imagen(clienteId), await imagen(clienteId), await imagen(clienteId), await imagen(clienteId)];
    const escena = (id: string, recursoId: string) => ({ id, nombre: ` Oficina ${id} `, recursoId, zona: { x: 30, y: 12, ancho: 62, alto: 66 }, personaje: 'izquierda', licencia: ' Del cliente ' });
    expect((await como('instruccional').put(`/clientes/${sinKitId}/kit/escenas`, { escenas: [], version: 1 })).body).toMatchObject({ codigo: 'SIN_KIT' });
    const v = (await como('instruccional').get(`/clientes/${clienteId}/kit`)).body.version as number;

    // Más de 3, zona fuera de la imagen, imagen de otro cliente o un SVG: 422. Versión vieja 409, productor 403, ajeno 404.
    expect((await como('instruccional').put(ruta, { escenas: [escena('a', a), escena('b', b), escena('c', c), escena('d', d)], version: v })).status).toBe(422);
    expect((await como('instruccional').put(ruta, { escenas: [{ ...escena('a', a), zona: { x: 60, y: 0, ancho: 50, alto: 50 } }], version: v })).body)
      .toMatchObject({ codigo: 'ESCENAS_NO_VALIDAS', mensaje: 'La zona del contenido de la escena 1 se sale de la imagen' });
    expect((await como('instruccional').put(ruta, { escenas: [escena('a', await imagen(sinKitId))], version: v })).body).toMatchObject({ codigo: 'ESCENAS_NO_VALIDAS', mensaje: 'Cada escena debe ser una imagen de la biblioteca de este cliente' });
    expect((await como('instruccional').put(ruta, { escenas: [escena('a', await imagen(clienteId, 'SVG'))], version: v })).body).toMatchObject({ codigo: 'ESCENAS_NO_VALIDAS' });
    expect((await como('instruccional').put(ruta, { escenas: [{ ...escena('a', a), personaje: 'arriba' }], version: v })).status).toBe(422);
    expect((await como('instruccional').put(ruta, { escenas: [escena('a', a)], version: v + 5 })).body).toMatchObject({ codigo: 'KIT_DESACTUALIZADO' });
    expect((await como('productor').put(ruta, { escenas: [escena('a', a)], version: v })).status).toBe(403);
    expect((await como('ajeno').put(ruta, { escenas: [escena('a', a)], version: v })).status).toBe(404);

    const ok = await como('instruccional').put(ruta, { escenas: [escena('oficina', a), { ...escena('mostrador', b), personaje: 'derecha', zona: { x: 4, y: 10, ancho: 52, alto: 78 } }], version: v });
    expect(ok.status).toBe(200);
    expect(ok.body.version).toBe(v + 1);
    expect(ok.body.escenas).toHaveLength(2);
    expect(ok.body.escenas[0]).toMatchObject({ id: 'oficina', nombre: 'Oficina oficina', licencia: 'Del cliente', recursoId: a });
    expect(ok.body.escenas[1].url).toMatch(/^https?:/);
    const guardado = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    expect((guardado.escenas as { id: string; url?: string }[]).map((e) => [e.id, e.url])).toEqual([['oficina', undefined], ['mostrador', undefined]]);
    const auditoria = await prisma.auditoria.findFirstOrThrow({ where: { organizacionId: orgId, accion: 'ESCENAS_KIT_GUARDADAS' } });
    expect(auditoria.datos).toMatchObject({ clienteId, total: 2 });
    // Quitarlas todas deja el kit sin escenas.
    expect((await como('instruccional').put(ruta, { escenas: [], version: v + 1 })).body.escenas).toEqual([]);
  });
});
