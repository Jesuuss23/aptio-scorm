// HU-2010 (ADR-025) · CP-244 · Biblioteca de música y efectos contra PostgreSQL: administración genera (se encola la
// pieza en GENERANDO), aprueba solo lo ya generado y descarta; el resto de los roles solo ve las aprobadas, con su ficha.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { BibliotecaAudioService } from '../src/biblioteca-audio/biblioteca-audio.service.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('biblioteca de audio (HU-2010)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId = '';
  let otraOrgId = '';
  const cookies: Record<string, string> = {};
  const encolados: string[] = [];

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org audio', slug: `audio-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `audio-otra-${sufijo}` } })).id;
    const clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, organizacionId = orgId) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId, hashClave, emailVerificado: true, ...(rol === Rol.REVISOR_CLIENTE ? { clienteId } : {}) } });
    await crear('admin', Rol.ADMINISTRADOR);
    await crear('grafico', Rol.DISENADOR_GRAFICO);
    await crear('revisor', Rol.REVISOR_CLIENTE);
    await crear('ajeno', Rol.ADMINISTRADOR, otraOrgId);
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    app.get(BibliotecaAudioService).encolar = async (d) => void encolados.push(d.piezaId);
    servidor = app.getHttpServer();
    for (const n of ['admin', 'grafico', 'revisor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    const usuarios = await prisma.usuario.findMany({ where: { email: { endsWith: `-${sufijo}@prueba.test` } } });
    await prisma.auditoria.deleteMany({ where: { organizacionId: { in: [orgId, otraOrgId] } } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { id: { in: usuarios.map((u) => u.id) } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.deleteMany({ where: { id: { in: [orgId, otraOrgId] } } });
  });

  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });
  /** Lo que hace el worker al completar: el audio como recurso y la pieza en PROPUESTA. */
  const generada = async (id: string) => {
    const r = await prisma.recurso.create({ data: { organizacionId: orgId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: `ia/${orgId}/fal/${id}/1.mp3`, mime: 'audio/mpeg', bytes: 10n, hash: 'x', nombre: 'musica.mp3', proveedor: 'fal', modelo: 'fal-ai/minimax-music/v2' } });
    await prisma.piezaAudio.update({ where: { id }, data: { estado: 'PROPUESTA', recursoId: r.id, requestId: `req-${id.slice(0, 8)}`, costoUsd: 0.03 } });
  };

  it('CP-244 · administración genera: la pieza nace en GENERANDO con su prompt y se encola', async () => {
    const r = await como('admin').post('/biblioteca-audio', { tipo: 'MUSICA', modelo: 'minimax-music', tono: 'corporativo', detalle: 'mining site ambience' });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({ tipo: 'MUSICA', estado: 'GENERANDO', nombre: 'Corporativo · MiniMax Music 2.0', endpoint: 'fal-ai/minimax-music/v2', duracionSeg: 90, url: null });
    expect(r.body.prompt).toMatch(/no vocals.*mining site ambience$/);
    expect(encolados).toEqual([r.body.id]);
    const mal = await como('admin').post('/biblioteca-audio', { tipo: 'EFECTO', modelo: 'minimax-music', uso: 'pop' });
    expect(mal.status).toBe(422);
    expect(mal.body.mensaje).toContain('MiniMax Music 2.0 no genera efectos');
    expect((await como('grafico').post('/biblioteca-audio', { tipo: 'EFECTO', modelo: 'sound-effects', uso: 'pop' })).status).toBe(403);
  });

  it('CP-244 · solo lo generado se aprueba, con quién y cuándo; los demás roles solo ven lo aprobado', async () => {
    const musica = (await como('admin').post('/biblioteca-audio', { tipo: 'MUSICA', modelo: 'stable-audio', tono: 'tranquilo', duracionSeg: 120 })).body;
    const efecto = (await como('admin').post('/biblioteca-audio', { tipo: 'EFECTO', modelo: 'sound-effects', uso: 'whoosh', duracionSeg: 2 })).body;
    expect((await como('admin').post(`/biblioteca-audio/${musica.id}/aprobar`)).status).toBe(409);
    await generada(musica.id);
    await generada(efecto.id);

    // Antes de aprobar, el diseñador gráfico no ve ninguna.
    expect((await como('grafico').get('/biblioteca-audio')).body).toEqual({ piezas: [], puedeAdministrar: false });
    const aprobada = await como('admin').post(`/biblioteca-audio/${musica.id}/aprobar`, { buclePerfecto: true });
    expect(aprobada.status).toBe(200);
    expect(aprobada.body).toMatchObject({ estado: 'APROBADA', buclePerfecto: true, aprobadaPor: 'admin', costoUsd: 0.03, requestId: `req-${musica.id.slice(0, 8)}` });
    expect(aprobada.body.url).toMatch(/^https?:\/\//);
    expect((await como('admin').post(`/biblioteca-audio/${musica.id}/aprobar`)).status).toBe(409);
    const descartada = await como('admin').post(`/biblioteca-audio/${efecto.id}/descartar`, { motivo: 'Suena metálico' });
    expect(descartada.body).toMatchObject({ estado: 'DESCARTADA', motivo: 'Suena metálico' });

    const vista = (await como('grafico').get('/biblioteca-audio')).body;
    expect(vista.puedeAdministrar).toBe(false);
    expect(vista.piezas.map((p: { id: string }) => p.id)).toEqual([musica.id]);
    expect((await como('grafico').get('/biblioteca-audio?estado=PROPUESTA')).body.piezas.map((p: { id: string }) => p.id)).toEqual([musica.id]);
    const todas = (await como('admin').get('/biblioteca-audio?tipo=MUSICA')).body;
    expect(todas.puedeAdministrar).toBe(true);
    expect(todas.piezas.map((p: { estado: string }) => p.estado).sort()).toEqual(['APROBADA', 'GENERANDO']);
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: { in: ['PIEZA_AUDIO_APROBADA', 'PIEZA_AUDIO_DESCARTADA'] } } })).toBe(2);
  });

  it('el revisor del cliente no entra y otra organización no ve ni toca las piezas', async () => {
    expect((await como('revisor').get('/biblioteca-audio')).status).toBe(403);
    const una = (await prisma.piezaAudio.findFirstOrThrow({ where: { organizacionId: orgId, estado: 'APROBADA' } })).id;
    expect((await como('ajeno').get('/biblioteca-audio')).body.piezas).toEqual([]);
    expect((await como('ajeno').post(`/biblioteca-audio/${una}/descartar`)).status).toBe(404);
  });
});
