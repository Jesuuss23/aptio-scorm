// HU-1801 (ADR-013) · Configuración › Llaves contra PostgreSQL:
// - solo el superadmin entra; la lista trae las secciones y de dónde sale cada llave, nunca su valor;
// - guardar cifra la llave (la fila no la tiene en claro), manda sobre el .env al instante, queda en la auditoría sin
//   el valor y avisa por correo a los superadmins; guardar otra vez da 409 (primero se elimina);
// - eliminar vuelve a la del .env; «Probar» llama al proveedor con la llave vigente y nunca devuelve la llave.
// Usa variables que ninguna otra prueba revisa (ElevenLabs y Speech-to-Text): la tabla es global.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { type Correo, CorreoService } from '../src/correo/correo.service.js';
import { LlavesService } from '../src/llaves/llaves.service.js';
import { ingresarCookie } from './ingreso-apoyo.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correoDe = (n: string) => `${n}-${sufijo}@llaves.test`;
const LLAVE = 'el-llave-secreta-de-prueba-0123456789';

describe.skipIf(!hayBase && !process.env.CI)('Configuración › Llaves (HU-1801)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let servicio: LlavesService;
  let superCookie = '';
  let adminCookie = '';
  const enviados: Correo[] = [];
  const pedidos: { url: string; clave: string | null }[] = [];
  const original = { ...process.env };
  const como = (cookie: () => string) => ({
    get: (r: string) => request(servidor).get(`/api/v1${r}`).set('Cookie', cookie()),
    put: (r: string, d: object) => request(servidor).put(`/api/v1${r}`).set('Cookie', cookie()).send(d),
    del: (r: string) => request(servidor).delete(`/api/v1${r}`).set('Cookie', cookie()),
    post: (r: string) => request(servidor).post(`/api/v1${r}`).set('Cookie', cookie()).send({}),
  });
  const sup = como(() => superCookie);
  const llaveDe = async (variable: string) => {
    const r = await sup.get('/configuracion/llaves');
    return r.body.secciones.flatMap((s: { servicios: { llaves: { variable: string }[] }[] }) => s.servicios.flatMap((x) => x.llaves)).find((l: { variable: string }) => l.variable === variable);
  };

  beforeAll(async () => {
    await prisma.llave.deleteMany({ where: { variable: { in: ['ELEVENLABS_API_KEY', 'GOOGLE_STT_API_KEY'] } } });
    process.env.GOOGLE_STT_API_KEY = 'stt-del-env';
    delete process.env.ELEVENLABS_API_KEY;
    const hashClave = await hashearClave(CLAVE);
    await prisma.usuario.create({ data: { nombre: 'Super Llaves', email: correoDe('super'), rol: Rol.SUPERADMIN, hashClave, emailVerificado: true } });
    const org = await prisma.organizacion.create({ data: { nombre: `Org llaves ${sufijo}`, slug: `org-llaves-${sufijo}` } });
    await prisma.usuario.create({ data: { nombre: 'Admin', email: correoDe('admin'), rol: Rol.ADMINISTRADOR, organizacionId: org.id, hashClave, emailVerificado: true } });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CorreoService).useValue({ enviar: async (m: Correo) => void enviados.push(m) })
      .compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    servicio = app.get(LlavesService);
    servicio.pedir = async (url, init) => {
      pedidos.push({ url: String(url), clave: new Headers(init?.headers).get('xi-api-key') });
      return new Response('{}', { status: process.env.ELEVENLABS_API_KEY === LLAVE ? 200 : 401 });
    };
    superCookie = await ingresarCookie(servidor, correoDe('super'), CLAVE);
    adminCookie = await ingresarCookie(servidor, correoDe('admin'), CLAVE);
  });

  afterAll(async () => {
    await prisma.llave.deleteMany({ where: { variable: { in: ['ELEVENLABS_API_KEY', 'GOOGLE_STT_API_KEY'] } } });
    await app?.close();
    process.env = original;
  });

  it('solo el superadmin entra', async () => {
    expect((await como(() => adminCookie).get('/configuracion/llaves')).status).toBe(403);
    expect((await request(servidor).get('/api/v1/configuracion/llaves')).status).toBe(401);
  });

  it('lista las seis secciones con el origen de cada llave y sin valores', async () => {
    const r = await sup.get('/configuracion/llaves');
    expect(r.status).toBe(200);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.boveda).toEqual({ disponible: true, modo: 'desarrollo' });
    expect(r.body.secciones.map((s: { nombre: string }) => s.nombre)).toEqual(['IA', 'Pasarelas', 'Facturación', 'CRM', 'Correo', 'Ingreso con Google']);
    expect(await llaveDe('GOOGLE_STT_API_KEY')).toMatchObject({ origen: 'entorno', guardadaEn: null, prueba: null });
    expect(await llaveDe('ELEVENLABS_API_KEY')).toMatchObject({ origen: null });
    expect(JSON.stringify(r.body)).not.toContain('stt-del-env');
  });

  it('guarda cifrada, manda desde ya, queda en la auditoría sin el valor, avisa por correo y no se puede volver a guardar', async () => {
    expect((await sup.put('/configuracion/llaves/ELEVENLABS_API_KEY', { valor: '  ' })).status).toBe(422);
    expect((await sup.put('/configuracion/llaves/DATABASE_URL', { valor: 'x' })).status).toBe(404);
    expect((await como(() => adminCookie).put('/configuracion/llaves/ELEVENLABS_API_KEY', { valor: LLAVE })).status).toBe(403);
    const r = await sup.put('/configuracion/llaves/ELEVENLABS_API_KEY', { valor: ` ${LLAVE} ` });
    expect(r.status).toBe(204);
    expect(r.text).toBe('');
    expect(process.env.ELEVENLABS_API_KEY).toBe(LLAVE);
    const fila = await prisma.llave.findUniqueOrThrow({ where: { variable: 'ELEVENLABS_API_KEY' } });
    expect(fila.cifrado).toMatch(/^c1\./);
    expect(fila.cifrado).not.toContain(LLAVE);
    const auditoria = await prisma.auditoria.findFirstOrThrow({ where: { accion: 'LLAVE_GUARDADA', entidadId: 'ELEVENLABS_API_KEY' }, orderBy: { creadoEn: 'desc' } });
    expect(auditoria.datos).toEqual({ seccion: 'ia', servicio: 'elevenlabs' });
    const aviso = enviados.find((c) => c.para === correoDe('super'));
    expect(aviso?.asunto).toBe('Aptio SCORM · Se guardó la llave ELEVENLABS_API_KEY (ElevenLabs)');
    expect(aviso?.texto).toContain('Super Llaves');
    expect(JSON.stringify(enviados)).not.toContain(LLAVE);
    const estado = await llaveDe('ELEVENLABS_API_KEY');
    expect(estado).toMatchObject({ origen: 'boveda', guardadaPor: 'Super Llaves' });
    expect(JSON.stringify(estado)).not.toContain(LLAVE);
    const otra = await sup.put('/configuracion/llaves/ELEVENLABS_API_KEY', { valor: 'otra' });
    expect(otra.status).toBe(409);
    expect(otra.body.codigo).toBe('LLAVE_GUARDADA');
  });

  it('«Probar» usa la llave vigente, guarda el resultado y nunca devuelve la llave', async () => {
    expect((await sup.post('/configuracion/llaves/servicios/elevenlabs/probar')).body).toEqual({ ok: true, modo: 'simulado', mensaje: 'Modo simulado: no se llamó al proveedor' });
    process.env.PROVEEDORES_MODO = 'real';
    try {
      const r = await sup.post('/configuracion/llaves/servicios/elevenlabs/probar');
      expect(r.body).toEqual({ ok: true, modo: 'real', mensaje: 'ElevenLabs aceptó la llave' });
      expect(pedidos.at(-1)).toEqual({ url: 'https://api.elevenlabs.io/v1/user', clave: LLAVE });
      expect((await llaveDe('ELEVENLABS_API_KEY')).prueba).toMatchObject({ ok: true, mensaje: 'ElevenLabs aceptó la llave' });
      expect((await sup.post('/configuracion/llaves/servicios/culqi/probar')).body.mensaje).toContain('no tiene una prueba automática');
      expect((await sup.post('/configuracion/llaves/servicios/no-existe/probar')).status).toBe(404);
    } finally {
      process.env.PROVEEDORES_MODO = original.PROVEEDORES_MODO;
      if (original.PROVEEDORES_MODO === undefined) delete process.env.PROVEEDORES_MODO;
    }
  });

  it('eliminar vuelve a la del .env (o a ninguna) y queda en la auditoría', async () => {
    expect((await sup.put('/configuracion/llaves/GOOGLE_STT_API_KEY', { valor: 'stt-de-la-boveda' })).status).toBe(204);
    expect(process.env.GOOGLE_STT_API_KEY).toBe('stt-de-la-boveda');
    expect((await sup.del('/configuracion/llaves/GOOGLE_STT_API_KEY')).status).toBe(204);
    expect(process.env.GOOGLE_STT_API_KEY).toBe('stt-del-env');
    expect(await llaveDe('GOOGLE_STT_API_KEY')).toMatchObject({ origen: 'entorno', guardadaEn: null });
    expect((await sup.del('/configuracion/llaves/ELEVENLABS_API_KEY')).status).toBe(204);
    expect(process.env.ELEVENLABS_API_KEY).toBeUndefined();
    expect((await sup.del('/configuracion/llaves/ELEVENLABS_API_KEY')).status).toBe(404);
    expect(await prisma.auditoria.count({ where: { accion: 'LLAVE_ELIMINADA', entidadId: { in: ['ELEVENLABS_API_KEY', 'GOOGLE_STT_API_KEY'] }, usuario: { email: correoDe('super') } } })).toBe(2);
    expect(enviados.some((c) => c.asunto.includes('Se eliminó la llave GOOGLE_STT_API_KEY'))).toBe(true);
  });

  it('sin bóveda disponible (producción sin clave maestra) no guarda y lo dice', async () => {
    const antes = servicio.boveda;
    servicio.boveda = null;
    try {
      const r = await sup.put('/configuracion/llaves/ELEVENLABS_API_KEY', { valor: LLAVE });
      expect(r.status).toBe(503);
      expect(r.body.codigo).toBe('BOVEDA_NO_DISPONIBLE');
      expect((await sup.get('/configuracion/llaves')).body.boveda).toEqual({ disponible: false, modo: null });
    } finally {
      servicio.boveda = antes;
    }
  });
});
