// SUP-367 · Configuración › Superadmins contra PostgreSQL:
// - solo el superadmin entra; lista los superadmins sin clave ni secreto;
// - invitar crea un superadmin sin organización ni clave, le manda el enlace y avisa a los demás; el correo repetido da 409;
// - el invitado crea su clave con el enlace y en su primer ingreso configura el segundo factor (HU-1515);
// - reenviar la invitación solo antes de crear la clave; desactivar cierra sus sesiones; nadie se desactiva a sí mismo.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { type Correo, CorreoService } from '../src/correo/correo.service.js';
import { ingresarCookie } from './ingreso-apoyo.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correoDe = (n: string) => `${n}-${sufijo}@superadmins.test`;

describe.skipIf(!hayBase && !process.env.CI)('Configuración › Superadmins (SUP-367)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let superCookie = '';
  let adminCookie = '';
  let superId = '';
  let nuevoId = '';
  const enviados: Correo[] = [];
  const sup = {
    get: (r: string) => request(servidor).get(`/api/v1${r}`).set('Cookie', superCookie),
    post: (r: string, d: object = {}) => request(servidor).post(`/api/v1${r}`).set('Cookie', superCookie).send(d),
    patch: (r: string, d: object) => request(servidor).patch(`/api/v1${r}`).set('Cookie', superCookie).send(d),
  };
  const tokenDe = (correo: Correo) => decodeURIComponent(/token=([^\s]+)/.exec(correo.texto)![1]!);

  beforeAll(async () => {
    const hashClave = await hashearClave(CLAVE);
    superId = (await prisma.usuario.create({ data: { nombre: 'Super Uno', email: correoDe('uno'), rol: Rol.SUPERADMIN, hashClave, emailVerificado: true } })).id;
    await prisma.usuario.create({ data: { nombre: 'Super Testigo', email: correoDe('testigo'), rol: Rol.SUPERADMIN, hashClave, emailVerificado: true } });
    const org = await prisma.organizacion.create({ data: { nombre: `Org superadmins ${sufijo}`, slug: `org-superadmins-${sufijo}` } });
    await prisma.usuario.create({ data: { nombre: 'Admin', email: correoDe('admin'), rol: Rol.ADMINISTRADOR, organizacionId: org.id, hashClave, emailVerificado: true } });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CorreoService).useValue({ enviar: async (m: Correo) => void enviados.push(m) })
      .compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    superCookie = await ingresarCookie(servidor, correoDe('uno'), CLAVE);
    adminCookie = await ingresarCookie(servidor, correoDe('admin'), CLAVE);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('solo el superadmin entra', async () => {
    expect((await request(servidor).get('/api/v1/configuracion/superadmins').set('Cookie', adminCookie)).status).toBe(403);
    expect((await request(servidor).post('/api/v1/configuracion/superadmins').set('Cookie', adminCookie).send({ email: correoDe('x'), nombre: 'X' })).status).toBe(403);
    expect((await request(servidor).get('/api/v1/configuracion/superadmins')).status).toBe(401);
  });

  it('lista a los superadmins sin clave ni secreto y marca al actual', async () => {
    const r = await sup.get('/configuracion/superadmins');
    expect(r.status).toBe(200);
    const yo = r.body.find((s: { email: string }) => s.email === correoDe('uno'));
    expect(yo).toMatchObject({ nombre: 'Super Uno', activo: true, claveCreada: true, segundoFactor: true, actual: true });
    expect(r.body.find((s: { email: string }) => s.email === correoDe('testigo'))).toMatchObject({ actual: false, segundoFactor: false });
    expect(r.body.some((s: { email: string }) => s.email === correoDe('admin'))).toBe(false);
    expect(JSON.stringify(r.body)).not.toMatch(/hashClave|totpSecreto|argon2/);
  });

  it('invita a otro superadmin sin organización, le manda el enlace y avisa a los demás', async () => {
    expect((await sup.post('/configuracion/superadmins', { email: 'no-es-correo', nombre: 'X' })).status).toBe(422);
    const r = await sup.post('/configuracion/superadmins', { email: correoDe('nuevo').toUpperCase(), nombre: ' Super Nuevo ' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ email: correoDe('nuevo'), nombre: 'Super Nuevo', activo: true, claveCreada: false, segundoFactor: false, actual: false });
    nuevoId = r.body.id;
    const fila = await prisma.usuario.findUniqueOrThrow({ where: { id: nuevoId } });
    expect(fila).toMatchObject({ rol: Rol.SUPERADMIN, organizacionId: null, hashClave: null });
    const invitacion = enviados.find((c) => c.para === correoDe('nuevo'));
    expect(invitacion?.asunto).toBe('Te invitaron como superadmin de Aptio SCORM');
    expect(invitacion?.texto).toContain('aplicación de autenticación');
    const aviso = enviados.find((c) => c.para === correoDe('testigo'));
    expect(aviso?.texto).toContain('Super Nuevo');
    expect(aviso?.texto).toContain('por Super Uno');
    expect(enviados.some((c) => c.para === correoDe('uno'))).toBe(false);
    expect(await prisma.auditoria.count({ where: { accion: 'SUPERADMIN_INVITADO', usuarioId: superId, datos: { equals: { usuarioId: nuevoId } } } })).toBe(1);
    const repetido = await sup.post('/configuracion/superadmins', { email: correoDe('admin'), nombre: 'Otra vez' });
    expect(repetido.status).toBe(409);
    expect(repetido.body.codigo).toBe('CORREO_EN_USO');
  });

  it('reenvía la invitación; el invitado crea su clave y configura el segundo factor en su primer ingreso', async () => {
    const antes = enviados.length;
    expect((await sup.post(`/configuracion/superadmins/${nuevoId}/invitacion`)).status).toBe(204);
    const reenviada = enviados.slice(antes).find((c) => c.para === correoDe('nuevo'))!;
    expect((await request(servidor).post('/api/v1/auth/clave/restablecer').send({ token: tokenDe(reenviada), clave: 'clave-del-nuevo-123' })).status).toBe(204);
    const ingreso = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correoDe('nuevo'), clave: 'clave-del-nuevo-123' });
    expect(ingreso.body).toMatchObject({ segundoFactor: 'configurar' });
    await ingresarCookie(servidor, correoDe('nuevo'), 'clave-del-nuevo-123');
    const estado = (await sup.get('/configuracion/superadmins')).body.find((s: { id: string }) => s.id === nuevoId);
    expect(estado).toMatchObject({ claveCreada: true, segundoFactor: true });
    expect(estado.ultimoIngreso).not.toBeNull();
    const otra = await sup.post(`/configuracion/superadmins/${nuevoId}/invitacion`);
    expect(otra.status).toBe(409);
    expect(otra.body.codigo).toBe('CLAVE_CREADA');
    expect((await sup.post(`/configuracion/superadmins/${randomUUID()}/invitacion`)).status).toBe(404);
  });

  it('desactiva (cierra sus sesiones), reactiva y nadie se desactiva a sí mismo', async () => {
    const cookieNuevo = await ingresarCookie(servidor, correoDe('nuevo'), 'clave-del-nuevo-123');
    expect((await request(servidor).get('/api/v1/configuracion/superadmins').set('Cookie', cookieNuevo)).status).toBe(200);
    const yo = await sup.patch(`/configuracion/superadmins/${superId}`, { activo: false });
    expect(yo.status).toBe(422);
    expect(yo.body.mensaje).toContain('No puedes desactivarte');
    const r = await sup.patch(`/configuracion/superadmins/${nuevoId}`, { activo: false });
    expect(r.status).toBe(200);
    expect(r.body.activo).toBe(false);
    expect((await request(servidor).get('/api/v1/configuracion/superadmins').set('Cookie', cookieNuevo)).status).toBe(401);
    expect((await request(servidor).post('/api/v1/auth/ingresar').send({ email: correoDe('nuevo'), clave: 'clave-del-nuevo-123' })).status).not.toBe(200);
    expect((await sup.patch(`/configuracion/superadmins/${nuevoId}`, { activo: true })).body.activo).toBe(true);
    expect(await prisma.auditoria.count({ where: { accion: { in: ['SUPERADMIN_DESACTIVADO', 'SUPERADMIN_REACTIVADO'] }, usuarioId: superId } })).toBe(2);
    const usuarioOrg = await prisma.usuario.findUniqueOrThrow({ where: { email: correoDe('admin') } });
    expect((await sup.patch(`/configuracion/superadmins/${usuarioOrg.id}`, { activo: false })).status).toBe(404);
  });
});
