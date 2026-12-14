// HU-1827 · CP-208 y CP-209 · Generar el personaje con IA (IA-25) contra PostgreSQL y LocalStack reales: pedir los 3
// personajes (encola IA-25 con el cliente; sin kit, 404 SIN_KIT), verlos y descartarlos, y usar uno armado con piezas:
// queda como recurso saneado del cliente con las mismas capas, bocas y esqueleto que Ana, marcado como generado con IA.
// La cola es un doble; el resultado se guarda como lo hace el worker, con la salida grabada de LOTO.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Almacen, configDesdeEnv, prepararAlmacen } from '@aptio/almacen';
import type { DatosTrabajo } from '@aptio/colas';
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
const hayS3 = await fetch(`${process.env.AWS_ENDPOINT}/_localstack/health`).then((r) => r.ok).catch(() => false);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;
const SALIDA = JSON.parse(readFileSync(new URL('../../../packages/ai/casos/loto/salidas/X-IA-25-personajes.json', import.meta.url), 'utf8'));
const { motivo: _motivo, ...JULIO } = SALIDA.propuestas[1];

describe.skipIf((!hayBase || !hayS3) && !process.env.CI)('personaje generado con IA (HU-1827)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  let sinKitId: string;
  const almacen = new Almacen(configDesdeEnv());
  const cookies: Record<string, string> = {};
  const encolados: { cola: string; datos: DatosTrabajo }[] = [];

  beforeAll(async () => {
    await prepararAlmacen(almacen, ['http://localhost:5173']);
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org personaje IA', slug: `personaje-ia-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `personaje-ia-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    sinKitId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Sin kit' } })).id;
    const hashClave = await hashearClave(CLAVE);
    for (const [n, rol, org] of [['grafico', Rol.DISENADOR_GRAFICO, orgId], ['productor', Rol.PRODUCTOR, orgId], ['ajeno', Rol.DISENADOR_GRAFICO, otraOrgId]] as const) {
      await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true } });
    }
    const colas = { encolar: async (cola: string, datos: DatosTrabajo) => void encolados.push({ cola, datos }), encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['grafico', 'productor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    for (const id of [orgId, otraOrgId]) {
      await prisma.auditoria.deleteMany({ where: { organizacionId: id } });
      await prisma.trabajoIA.deleteMany({ where: { organizacionId: id } });
      await prisma.usuario.deleteMany({ where: { organizacionId: id } });
      await prisma.recurso.deleteMany({ where: { organizacionId: id } });
    }
    await prisma.organizacion.deleteMany({ where: { id: { in: [orgId, otraOrgId] } } });
  });

  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    put: (ruta: string, datos: object) => request(servidor).put(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    delete: (ruta: string) => request(servidor).delete(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
  });
  /** Lo que guarda el worker al terminar IA-25. */
  const terminar = (trabajoId: string) =>
    prisma.trabajoIA.update({ where: { id: trabajoId }, data: { estado: 'COMPLETADO', resultado: { tipo: 'personaje', clienteId, descripcion: 'Personal de planta', estilo: null, propuestas: SALIDA.propuestas } } });

  it('CP-208 · pedir encola IA-25 sin tocar el kit; se ven las 3 propuestas y se descartan; sin kit, 404; el productor y otra organización no', async () => {
    const ruta = `/clientes/${clienteId}/kit/personaje`;
    expect((await como('grafico').post(`${ruta}/generar`, {})).body).toMatchObject({ codigo: 'SIN_KIT' });
    const kit = await como('grafico').put(`/clientes/${clienteId}/kit`, { ...KIT_INICIAL, version: 0 });
    expect(kit.status).toBe(200);
    expect((await como('grafico').get(`${ruta}/propuestas`)).status).toBe(404);
    const r = await como('grafico').post(`${ruta}/generar`, { descripcion: '  Personal de planta  ', estilo: 'plano' });
    expect(r.status).toBe(202);
    expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: r.body.id, organizacionId: orgId, tarea: 'IA-25', personaje: { clienteId } } }]);
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ estado: 'EN_COLA', tarea: 'IA-25', resultado: { tipo: 'personaje', clienteId, descripcion: 'Personal de planta', estilo: 'plano' } });
    expect((await como('grafico').get(`${ruta}/propuestas`)).body).toMatchObject({ trabajoId: r.body.id, estado: 'procesando', descripcion: 'Personal de planta', estilo: 'plano' });
    await terminar(r.body.id);
    const lista = await como('productor').get(`${ruta}/propuestas`);
    expect(lista.status).toBe(403);
    const vista = await como('grafico').get(`${ruta}/propuestas`);
    expect(vista.body).toMatchObject({ estado: 'lista', propuestas: SALIDA.propuestas });
    // Validación: estilo fuera de la lista o descripción de más de 300 caracteres, 422.
    expect((await como('grafico').post(`${ruta}/generar`, { estilo: 'acuarela' })).status).toBe(422);
    expect((await como('grafico').post(`${ruta}/generar`, { descripcion: 'x'.repeat(301) })).status).toBe(422);
    expect((await como('productor').post(`${ruta}/generar`, {})).status).toBe(403);
    expect((await como('ajeno').post(`${ruta}/generar`, {})).status).toBe(404);
    expect((await como('grafico').post(`/clientes/${sinKitId}/kit/personaje/generar`, {})).status).toBe(404);
    expect(encolados).toHaveLength(1);
    // Descartar: deja de ofrecerse y el kit no cambia.
    expect((await como('grafico').delete(`${ruta}/propuestas`)).status).toBe(204);
    expect((await como('grafico').get(`${ruta}/propuestas`)).status).toBe(404);
    expect((await como('grafico').get(`/clientes/${clienteId}/kit`)).body).toMatchObject({ version: kit.body.version, personaje: null });
    encolados.splice(0);
  });

  it('CP-209 · usar un personaje armado con piezas: recurso saneado del cliente, articulado y con todas las bocas, marcado como generado con IA', async () => {
    const ruta = `/clientes/${clienteId}/kit/personaje`;
    const r = await como('grafico').post(`${ruta}/generar`, {});
    await terminar(r.body.id);
    encolados.splice(0);
    const actual = (await como('grafico').get(`/clientes/${clienteId}/kit`)).body;
    const ajustado = { ...JULIO, cabeza: { pieza: 'casco', color: 'acento' }, accesorio: 'chaleco' };
    // Un diseño fuera del catálogo o con la ropa de un solo color, 422; dos fuentes a la vez, PERSONAJE_NO_VALIDO.
    expect((await como('grafico').put(ruta, { diseno: { ...ajustado, piel: 'verde' }, nombre: 'x', version: actual.version })).status).toBe(422);
    const unColor = await como('grafico').put(ruta, { diseno: { ...ajustado, ropa: { principal: 'acento', detalle: 'acento' } }, nombre: 'x', version: actual.version });
    expect({ status: unColor.status, codigo: unColor.body.codigo, mensaje: unColor.body.mensaje }).toEqual({ status: 422, codigo: 'DISENO_NO_VALIDO', mensaje: 'El personaje: la ropa lleva dos colores distintos del kit (principal y detalle)' });
    expect((await como('grafico').put(ruta, { diseno: ajustado, baseId: 'ana', nombre: 'x', version: actual.version })).body.codigo).toBe('PERSONAJE_NO_VALIDO');
    // Un pedido de IA-25 de otro cliente no sirve para marcarlo.
    const ajeno = await prisma.trabajoIA.create({ data: { organizacionId: orgId, tarea: 'IA-25', tipo: 'TEXTO', proveedor: '-', modelo: '-', resultado: { tipo: 'personaje', clienteId: sinKitId, descripcion: '', estilo: null } } });
    expect((await como('grafico').put(ruta, { diseno: ajustado, trabajoId: ajeno.id, nombre: 'x', version: actual.version })).body).toMatchObject({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'El pedido de personajes no es de este cliente' });
    expect((await como('grafico').put(ruta, { diseno: ajustado, nombre: 'x', version: actual.version + 5 })).status).toBe(409);
    expect((await como('productor').put(ruta, { diseno: ajustado, nombre: 'x', version: actual.version })).status).toBe(403);

    const bien = await como('grafico').put(ruta, { diseno: { ...ajustado, nombre: '  Julio  ' }, trabajoId: r.body.id, nombre: '', version: actual.version });
    expect(bien.status).toBe(200);
    expect(bien.body.version).toBe(actual.version + 1);
    expect(bien.body.personaje).toMatchObject({
      nombre: 'Julio', generadoConIa: true, articulado: true, bocasFaltantes: [], avisos: [], eliminadosAlSanear: [],
      diseno: { ...ajustado, nombre: 'Julio' },
    });
    expect(bien.body.personaje.bocasDisponibles).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X']);
    const fila = await prisma.recurso.findUniqueOrThrow({ where: { id: bien.body.personaje.recursoId } });
    expect(fila).toMatchObject({ clienteId, tipo: 'SVG', origen: 'BIBLIOTECA', mime: 'image/svg+xml', nombre: 'personaje-ia.svg', metadatos: { generadoConIa: true, trabajoIAId: r.body.id, personajeDiseno: { nombre: 'Julio', accesorio: 'chaleco' } } });
    const guardado = await (await fetch(bien.body.personaje.url)).text();
    for (const id of ['casco', 'art_mano_der', 'boca_G', 'cejas']) expect(guardado).toContain(`id="${id}"`);
    expect(guardado).toContain('class="chaleco"');
    expect(Number(fila.bytes)).toBe(Buffer.byteLength(guardado));
    expect(await prisma.auditoria.findFirst({ where: { organizacionId: orgId, accion: 'PERSONAJE_GUARDADO', datos: { path: ['generadoConIa'], equals: true } } })).not.toBeNull();
    // Sin pedido de IA (armado a mano) se guarda igual, sin la marca de IA.
    const aMano = await como('grafico').put(ruta, { diseno: ajustado, nombre: '', version: bien.body.version });
    expect(aMano.body.personaje).toMatchObject({ nombre: 'Julio', diseno: ajustado });
    expect(aMano.body.personaje).not.toHaveProperty('generadoConIa');
    expect(encolados).toHaveLength(0);
  });
});
