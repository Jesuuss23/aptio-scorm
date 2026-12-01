// Se carga desde sitio.e2e.test.ts para correr en serie con las demás pruebas de ventas.
// SUP-365 · Usuarios de prueba contra PostgreSQL y Redis, con la cola de generación simulada:
// - solo el superadmin invita; la invitación crea la organización «Prueba · Empresa», un cliente y el proyecto LOTO de
//   ejemplo (el revisor queda ligado a ese cliente) y envía el enlace de 72 horas; el correo repetido da 409;
// - el invitado crea su clave, ve su medidor y gasta sus cápsulas: la siguiente da 402 PRUEBA_AGOTADA;
// - sin descarga, exportar da 403 PRUEBA_SIN_DESCARGA;
// - al vencer, toda escritura da 403 PRUEBA_VENCIDA y la lectura sigue; «Extender» la reabre.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DatosTrabajo, NombreCola } from '@aptio/colas';
import { hashearClave, prisma, Rol } from '@aptio/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { type Correo, CorreoService } from '../src/correo/correo.service.js';
import { ColasService } from '../src/trabajos/colas.service.js';
import { PROYECTO_PRUEBA } from '../src/ventas/pruebas.service.js';
import { ingresarCookie } from './ingreso-apoyo.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correoDe = (n: string) => `${n}-${sufijo}@pruebas-gratis.test`;

describe.skipIf(!hayBase && !process.env.CI)('usuarios de prueba (SUP-365)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let superCookie = '';
  let productorCookie = '';
  let pruebaId = '';
  let orgId = '';
  const enviados: Correo[] = [];
  const colas = { encolar: (_c: NombreCola, _d: DatosTrabajo, _j?: string) => Promise.resolve() };
  const comoSuper = () => ({
    get: (r: string) => request(servidor).get(`/api/v1${r}`).set('Cookie', superCookie),
    post: (r: string, d: object = {}) => request(servidor).post(`/api/v1${r}`).set('Cookie', superCookie).send(d),
  });
  const comoProductor = () => ({
    get: (r: string) => request(servidor).get(`/api/v1${r}`).set('Cookie', productorCookie),
    post: (r: string, d: object = {}) => request(servidor).post(`/api/v1${r}`).set('Cookie', productorCookie).send(d),
  });
  const tokenDe = (correo: string) => {
    const m = [...enviados].reverse().find((c) => c.para === correo)?.texto.match(/token=([^\s]+)/)?.[1];
    return m ? decodeURIComponent(m) : undefined;
  };

  beforeAll(async () => {
    const hashClave = await hashearClave(CLAVE);
    await prisma.usuario.create({ data: { nombre: 'Super', email: correoDe('super'), rol: Rol.SUPERADMIN, hashClave, emailVerificado: true } });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ColasService).useValue(colas)
      .overrideProvider(CorreoService).useValue({ enviar: async (m: Correo) => void enviados.push(m) })
      .compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    superCookie = await ingresarCookie(servidor, correoDe('super'), CLAVE);
  });

  afterAll(async () => {
    await app?.close();
    const orgs = (await prisma.pruebaGratuita.findMany({ where: { correo: { endsWith: `-${sufijo}@pruebas-gratis.test` } }, select: { organizacionId: true } })).map((p) => p.organizacionId);
    await prisma.auditoria.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.exportacion.deleteMany({ where: { curso: { organizacionId: { in: orgs } } } });
    await prisma.curso.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.organizacion.deleteMany({ where: { id: { in: orgs } } });
    const supers = await prisma.usuario.findMany({ where: { email: correoDe('super') }, select: { id: true } });
    await prisma.auditoria.deleteMany({ where: { usuarioId: { in: supers.map((u) => u.id) } } });
    await prisma.usuario.deleteMany({ where: { id: { in: supers.map((u) => u.id) } } });
  });

  it('el superadmin invita: organización de prueba con cliente y proyecto LOTO de ejemplo, invitación de 72 horas y auditoría', async () => {
    const r = await comoSuper().post('/ventas/pruebas', { correo: correoDe('productor').toUpperCase(), nombre: 'Pedro Prueba', empresa: 'Minera Andina', rol: 'PRODUCTOR' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      organizacion: 'Prueba · Minera Andina', correo: correoDe('productor'), nombre: 'Pedro Prueba', rol: 'PRODUCTOR', dias: 14, capsulas: 1, usadas: 0, permiteDescarga: false,
      estado: 'ACTIVA', diasRestantes: 14, ingreso: false,
    });
    pruebaId = r.body.id;
    orgId = r.body.organizacionId;
    const org = await prisma.organizacion.findUniqueOrThrow({ where: { id: orgId }, include: { clientes: true, proyectos: { include: { materiales: true } }, usuarios: true } });
    expect(org.clientes).toHaveLength(1);
    expect(org.proyectos).toMatchObject([{ nombre: PROYECTO_PRUEBA.nombre, clienteId: org.clientes[0]!.id, materiales: [{ tipo: 'TEMA', estado: 'listo' }] }]);
    expect(org.usuarios).toMatchObject([{ email: correoDe('productor'), rol: 'PRODUCTOR', hashClave: null, clienteId: null }]);
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'PRUEBA_CREADA' } })).toBe(1);
    const correo = enviados.find((c) => c.para === correoDe('productor'))!;
    expect(correo.asunto).toBe('Tu prueba de Aptio SCORM está lista');
    expect(correo.texto).toContain('14 días, con 1 cápsula propia');
    const token = await prisma.tokenAcceso.findFirstOrThrow({ where: { usuarioId: org.usuarios[0]!.id, tipo: 'INVITACION' } });
    expect(token.expira.getTime() - Date.now()).toBeGreaterThan(71 * 3600_000);
  });

  it('el revisor del cliente queda ligado al cliente de ejemplo; el superadmin elige días, cápsulas y descarga', async () => {
    const r = await comoSuper().post('/ventas/pruebas', { correo: correoDe('revisor'), nombre: 'Rita', empresa: 'Banco Sur', rol: 'REVISOR_CLIENTE', dias: 7, capsulas: 0, permiteDescarga: true });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ dias: 7, capsulas: 0, permiteDescarga: true, diasRestantes: 7 });
    const u = await prisma.usuario.findUniqueOrThrow({ where: { email: correoDe('revisor') } });
    const cliente = await prisma.cliente.findFirstOrThrow({ where: { organizacionId: r.body.organizacionId } });
    expect(u.clienteId).toBe(cliente.id);
  });

  it('409 si el correo ya tiene cuenta, 422 con el campo de cada error y 403 para quien no es superadmin', async () => {
    const dup = await comoSuper().post('/ventas/pruebas', { correo: correoDe('productor'), nombre: 'Otro', empresa: 'Otra', rol: 'ADMINISTRADOR' });
    expect(dup.status).toBe(409);
    expect(dup.body.codigo).toBe('CORREO_EN_USO');
    const mal = await comoSuper().post('/ventas/pruebas', { correo: 'x', nombre: '', empresa: 'E', rol: 'SUPERADMIN', dias: 0 });
    expect(mal.status).toBe(422);
    expect(mal.body.detalles.map((d: { campo: string }) => d.campo)).toEqual(['correo', 'nombre', 'rol', 'dias']);
    expect(await prisma.organizacion.count({ where: { nombre: 'Prueba · Otra' } })).toBe(0);
  });

  it('el invitado crea su clave con el enlace, ve su medidor y su cuota de toda la prueba', async () => {
    const t = tokenDe(correoDe('productor'));
    expect((await request(servidor).post('/api/v1/auth/clave/restablecer').send({ token: t, clave: CLAVE })).status).toBe(204);
    productorCookie = await ingresarCookie(servidor, correoDe('productor'), CLAVE);
    const m = await comoProductor().get('/organizacion/prueba');
    expect(m.status).toBe(200);
    expect(m.body.prueba).toMatchObject({ activa: true, vencida: false, diasRestantes: 14, capsulas: 1, usadas: 0, disponibles: 1, mensaje: 'Te quedan 14 días y 1 cápsula de prueba.', planes: '/s/precios' });
    const c = await comoProductor().get('/organizacion/cuota');
    expect(c.body).toMatchObject({ prueba: true, ilimitada: false, incluidas: 1, disponibles: 1 });
    expect((await comoProductor().get('/ventas/pruebas')).status).toBe(403);
    expect((await comoSuper().get('/ventas/pruebas')).body.pruebas.find((p: { id: string }) => p.id === pruebaId)).toMatchObject({ ingreso: true });
  });

  it('genera el proyecto de ejemplo con su cápsula; la siguiente da 402 PRUEBA_AGOTADA con el enlace a planes', async () => {
    const ejemplo = (await prisma.proyecto.findFirstOrThrow({ where: { organizacionId: orgId } })).id;
    expect((await comoProductor().post(`/proyectos/${ejemplo}/generaciones`)).status).toBe(202);
    const u = await prisma.usuario.findUniqueOrThrow({ where: { email: correoDe('productor') } });
    const cliente = await prisma.cliente.findFirstOrThrow({ where: { organizacionId: orgId } });
    const otro = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId: cliente.id, nombre: 'Segunda', creadoPorId: u.id, materiales: { create: { tipo: 'TEMA', tema: 'Orden y limpieza', estado: 'listo' } } } });
    const r = await comoProductor().post(`/proyectos/${otro.id}/generaciones`);
    expect(r.status).toBe(402);
    expect(r.body.codigo).toBe('PRUEBA_AGOTADA');
    expect(r.body.mensaje).toContain('Suscríbete con este mismo correo');
    expect(r.body.detalles[0]).toMatchObject({ prueba: true, usadas: 1, disponibles: 0, planes: '/s/precios' });
    expect((await comoProductor().get('/organizacion/prueba')).body.prueba.mensaje).toBe('Usaste tu 1 cápsula de prueba. Te quedan 14 días para revisarla y suscribirte sin perder nada.');
  });

  it('sin descarga, exportar el paquete da 403 PRUEBA_SIN_DESCARGA', async () => {
    const proyecto = await prisma.proyecto.findFirstOrThrow({ where: { organizacionId: orgId } });
    const curso = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: proyecto.id, versionEsquema: '0.2.0', documento: {} } });
    const r = await comoProductor().post(`/cursos/${curso.id}/exportaciones`, { formato: 'SCORM12' });
    expect(r.status).toBe(403);
    expect(r.body.codigo).toBe('PRUEBA_SIN_DESCARGA');
  });

  it('al vencer queda en solo lectura (403 PRUEBA_VENCIDA) con el medidor a la vista; «Extender» la reabre', async () => {
    await prisma.pruebaGratuita.update({ where: { id: pruebaId }, data: { venceEn: new Date(Date.now() - 1000) } });
    const proyecto = await prisma.proyecto.findFirstOrThrow({ where: { organizacionId: orgId, nombre: 'Segunda' } });
    const w = await comoProductor().post(`/proyectos/${proyecto.id}/generaciones`);
    expect(w.status).toBe(403);
    expect(w.body).toMatchObject({ codigo: 'PRUEBA_VENCIDA', detalles: [{ planes: '/s/precios' }] });
    expect((await comoProductor().get(`/proyectos/${proyecto.id}`)).status).toBe(200);
    expect((await comoProductor().get('/organizacion/prueba')).body.prueba).toMatchObject({ vencida: true, activa: false, diasRestantes: 0 });
    expect((await comoSuper().get('/ventas/pruebas')).body.pruebas.find((p: { id: string }) => p.id === pruebaId)).toMatchObject({ estado: 'VENCIDA', diasRestantes: 0 });

    expect((await comoSuper().post(`/ventas/pruebas/${pruebaId}/extender`, { dias: 0 })).status).toBe(422);
    expect((await comoSuper().post('/ventas/pruebas/00000000-0000-4000-8000-000000000000/extender', { dias: 3 })).status).toBe(404);
    const e = await comoSuper().post(`/ventas/pruebas/${pruebaId}/extender`, { dias: 7 });
    expect(e.status).toBe(200);
    expect(e.body).toMatchObject({ estado: 'ACTIVA', diasRestantes: 7, dias: 21 });
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'PRUEBA_EXTENDIDA' } })).toBe(1);
    // Reabierta, ya no está en solo lectura: la cuota decide (sigue agotada).
    expect((await comoProductor().post(`/proyectos/${proyecto.id}/generaciones`)).body.codigo).toBe('PRUEBA_AGOTADA');
  });

  it('una organización sin prueba no ve medidor', async () => {
    expect((await comoSuper().get('/organizacion/prueba')).status).toBe(403);
    const otraOrg = await prisma.pruebaGratuita.findFirstOrThrow({ where: { correo: correoDe('revisor') } });
    await prisma.pruebaGratuita.update({ where: { id: otraOrg.id }, data: { estado: 'CONVERTIDA' } });
    const t = tokenDe(correoDe('revisor'));
    await request(servidor).post('/api/v1/auth/clave/restablecer').send({ token: t, clave: CLAVE });
    const cookie = await ingresarCookie(servidor, correoDe('revisor'), CLAVE);
    expect((await request(servidor).get('/api/v1/organizacion/prueba').set('Cookie', cookie)).body).toEqual({ prueba: null });
  });
});
