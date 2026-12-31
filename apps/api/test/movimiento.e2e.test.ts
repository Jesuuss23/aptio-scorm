// HU-2025 (ADR-037) · CP-430 · «Dar movimiento» en la API: pide confirmar el costo, respeta el límite de Ilustraciones,
// no repite un pedido en curso, se quita y respeta roles y organización.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { MovimientoService } from '../src/cursos/movimiento.service.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-mov-${sufijo}@prueba.test`;
const LOTO = JSON.parse(await readFile(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));

describe.skipIf(!hayBase && !process.env.CI)('dar movimiento (HU-2025)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  const orgs: string[] = [];
  let cursoId = '';
  const foto = randomUUID();
  const cookies: Record<string, string> = {};
  const encolados: string[] = [];
  const ruta = () => `/api/v1/cursos/${cursoId}/movimientos`;
  const post = (quien: string, datos: object) => request(servidor).post(ruta()).set('Cookie', cookies[quien]!).send(datos);
  const pedido = { pantallaId: 'p01', bloqueId: 'p01-foto', confirmarCosto: true };

  beforeAll(async () => {
    for (const n of ['a', 'b']) orgs.push((await prisma.organizacion.create({ data: { nombre: `Mov ${n}`, slug: `mov-api-${n}-${sufijo}` } })).id);
    const orgId = orgs[0]!;
    const clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera' } })).id;
    const hashClave = await hashearClave(CLAVE);
    let usuarioId = '';
    for (const [n, rol, org, extra] of [['di', Rol.DISENADOR_INSTRUCCIONAL, orgId, {}], ['revisor', Rol.REVISOR_CLIENTE, orgId, { clienteId }], ['ajeno', Rol.DISENADOR_INSTRUCCIONAL, orgs[1]!, {}]] as const) {
      const x = await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true, ...extra } });
      if (n === 'di') usuarioId = x.id;
    }
    const proyecto = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo', creadoPorId: usuarioId } });
    const doc = structuredClone(LOTO);
    doc.modulos[0].capsulas[0].pantallas[0].bloques.push({ id: 'p01-foto', tipo: 'imagen', recursoId: foto, decorativa: true, movimiento: { recursoId: 'mov-1', de: foto } });
    doc.recursos.push({ id: foto, tipo: 'imagen', origen: 'generado', nombre: 'foto.png', mime: 'image/png' }, { id: 'mov-1', tipo: 'video', origen: 'generado', nombre: 'm.mp4', mime: 'video/mp4' });
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: proyecto.id, versionEsquema: '0.2.0', documento: doc } })).id;
    await prisma.recurso.create({ data: { id: foto, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: `org/${orgId}/${foto}`, mime: 'image/png', bytes: 10n, hash: foto, nombre: 'foto.png' } });
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    app.get(MovimientoService).encolar = async (d) => void encolados.push(d.movimientoId);
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['di', 'revisor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });
  afterAll(async () => {
    await app.close();
    await prisma.auditoria.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.recurso.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.usuario.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.organizacion.deleteMany({ where: { id: { in: orgs } } });
  });

  it('CP-430 · costo a la vista, confirmación, un pedido a la vez, límite mensual, roles y organización', async () => {
    const lista = await request(servidor).get(ruta()).set('Cookie', cookies.di!);
    expect(lista.body).toMatchObject({ disponible: true, duracionS: 8, costoEstimadoUsd: 0.556, movimientos: [] });
    expect((await post('revisor', pedido)).status).toBe(403);
    expect((await post('ajeno', pedido)).status).toBe(404);
    expect((await post('di', { ...pedido, bloqueId: 'nada' })).status).toBe(404);
    expect((await post('di', { ...pedido, indicacion: 'x'.repeat(201) })).status).toBe(422);
    expect((await post('di', { ...pedido, confirmarCosto: false })).body.codigo).toBe('CONFIRMAR_COSTO');
    await prisma.configProveedor.create({ data: { organizacionId: orgs[0]!, tarea: 'IMAGEN', proveedor: 'nano-banana', modelo: 'x', limiteGastoMensualUsd: 0.5 } });
    expect((await post('di', pedido)).body.codigo).toBe('LIMITE_GASTO');
    await prisma.configProveedor.updateMany({ where: { organizacionId: orgs[0]! }, data: { limiteGastoMensualUsd: 5 } });
    expect(encolados).toEqual([]);
    const r = await post('di', { ...pedido, indicacion: ' el vapor ' });
    expect(r.status).toBe(202);
    expect(r.body).toMatchObject({ estado: 'GENERANDO', indicacion: 'el vapor', costoEstimadoUsd: 0.556 });
    expect(encolados).toEqual([r.body.id]);
    expect((await post('di', pedido)).body.codigo).toBe('MOVIMIENTO_EN_CURSO');
  });

  it('CP-430 · quitarlo deja la imagen fija y crea una versión', async () => {
    const borrar = () => request(servidor).delete(`${ruta()}/p01/p01-foto`).set('Cookie', cookies.di!);
    const r = await borrar();
    expect(r.status).toBe(200);
    const c = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });
    expect(c.version).toBe(r.body.version);
    expect(JSON.stringify(c.documento)).not.toContain('mov-1');
    expect((await borrar()).status).toBe(404);
  });

  it('CP-430 · en modo real sin la llave de Google lo dice antes de pedir', async () => {
    const { PROVEEDORES_MODO: modo, GEMINI_API_KEY: llave } = process.env;
    process.env.PROVEEDORES_MODO = 'real';
    delete process.env.GEMINI_API_KEY;
    try {
      expect((await request(servidor).get(ruta()).set('Cookie', cookies.di!)).body).toMatchObject({ disponible: false, motivo: expect.stringContaining('GEMINI_API_KEY') });
      expect((await post('di', pedido)).body.codigo).toBe('SIN_LLAVE');
    } finally {
      if (modo === undefined) delete process.env.PROVEEDORES_MODO; else process.env.PROVEEDORES_MODO = modo;
      if (llave !== undefined) process.env.GEMINI_API_KEY = llave;
    }
  });
});
