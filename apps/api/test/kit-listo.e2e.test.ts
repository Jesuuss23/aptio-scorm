// SUP-471 (CP-390) · El kit que deja `pnpm kit:listo` sirve tal cual en la API, contra PostgreSQL y el almacén reales:
// se lee con sus imágenes firmadas y su narradora, no depende de fal, y acepta generar y aprobar la ficha del personaje y
// pasar después al modo del cliente en video.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Almacen } from '@aptio/almacen';
import { cargarKitListo, hashearClave, prisma, Rol } from '@aptio/db';
import { KIT_LISTO } from '@aptio/schema/kit-listo';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { FichaPersonajeService } from '../src/clientes/ficha-personaje.service.js';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const CARPETA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'packages', 'db', 'recursos', 'kit-listo');

describe.skipIf(!hayBase && !process.env.CI)('kit listo de calidad alta con personaje propio (SUP-471)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let clienteId: string;
  let cookie: string;
  const encoladas: string[] = [];

  beforeAll(async () => {
    const slug = `kit-listo-${sufijo}`;
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org kit listo', slug } })).id;
    const email = `grafico-${sufijo}@prueba.test`;
    await prisma.usuario.create({ data: { nombre: 'grafico', email, rol: Rol.DISENADOR_INSTRUCCIONAL, organizacionId: orgId, hashClave: await hashearClave(CLAVE), emailVerificado: true } });
    const r = await cargarKitListo(prisma, new Almacen(), { organizacion: slug, carpeta: CARPETA });
    if (!r.cargado) throw new Error(r.motivo);
    clienteId = r.clienteId;
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    app.get(FichaPersonajeService).encolar = async (d) => void encoladas.push(d.fichaId);
    await app.init();
    servidor = app.getHttpServer();
    const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email, clave: CLAVE });
    cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
  });

  afterAll(async () => {
    await app?.close();
    await prisma.auditoria.deleteMany({ where: { organizacionId: orgId } });
    await prisma.fichaPersonaje.deleteMany({ where: { organizacionId: orgId } });
    await prisma.kitMarca.deleteMany({ where: { cliente: { organizacionId: orgId } } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.deleteMany({ where: { id: orgId } });
  });

  const get = (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookie);
  const post = (ruta: string) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookie).send({});

  it('CP-390 · la API lee el kit completo, con sus imágenes en el almacén', async () => {
    const kit = await get(`/clientes/${clienteId}/kit`);
    expect(kit.status).toBe(200);
    expect(kit.body).toMatchObject({
      estilo: 'Corporativo', paleta: KIT_LISTO.paleta, tipografias: KIT_LISTO.tipografias, nivelCalidad: 'alto', version: 1,
      direccionArte: { proveedor: 'gemini-image', fondo: 'soft off-white' }, contraste: { cumpleAA: true }, advertencias: [],
      voces: { es: { proveedor: 'google', voz: 'es-US-Neural2-A' } },
    });
    expect(kit.body.personajeCliente).toMatchObject({ nombre: 'Valeria', fichaAprobada: false, logosComoCapa: true, derechos: { licencia: 'propio', basadoEnPersonaReal: false } });
    expect(kit.body.modoPersonaje.modo).toBe('narrador');
    expect(kit.body.personaje).toMatchObject({ nombre: 'Valeria', articulado: true, bocasFaltantes: [], avisos: [], eliminadosAlSanear: [] });
    expect(await (await fetch(kit.body.personaje.url)).text()).toContain('id="esqueleto"');
    expect(kit.body.referenciasEstilo.filter((r: { activa: boolean }) => r.activa)).toHaveLength(2);
    const imagenes: string[] = [...kit.body.personajeCliente.referencias, ...kit.body.escenas, ...kit.body.referenciasEstilo].map((x: { url: string }) => x.url);
    expect(imagenes).toHaveLength(6);
    for (const url of imagenes) {
      const res = await fetch(url);
      expect(res.status).toBe(200);
      expect(Buffer.from(await res.arrayBuffer()).subarray(1, 4).toString()).toBe('PNG');
    }
    expect(kit.body.escenas.map((e: { id: string; personaje: string }) => [e.id, e.personaje])).toEqual([['oficina', 'izquierda'], ['estudio', 'derecha']]);
  });

  it('CP-390 · acepta generar la ficha y, aprobada, deja pasar al personaje del cliente en video', async () => {
    const ficha = `/clientes/${clienteId}/kit/personaje-cliente/ficha`;
    const g = await post(ficha);
    expect(g.status).toBe(202);
    expect(g.body.estado).toBe('GENERANDO');
    expect(encoladas).toEqual([g.body.id]);
    const tomas = await prisma.fichaPersonajeToma.findMany({ where: { fichaId: g.body.id } });
    expect(tomas.every((t) => t.prompt.includes('dark brown straight bob haircut'))).toBe(true);
    // Lo que haría el worker: deja las tomas listas con su imagen.
    for (const t of tomas) {
      const id = randomUUID();
      await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: `org/${orgId}/${clienteId}/${id}`, mime: 'image/png', bytes: 10n, hash: id, nombre: `${t.toma}.png` } });
      await prisma.fichaPersonajeToma.update({ where: { id: t.id }, data: { estado: 'LISTA', recursoId: id } });
    }
    await prisma.fichaPersonaje.update({ where: { id: g.body.id }, data: { estado: 'PROPUESTA' } });
    expect((await post(`${ficha}/${g.body.id}/aprobar`)).status).toBe(200);
    const kit = await get(`/clientes/${clienteId}/kit`);
    expect(kit.body.personajeCliente.fichaAprobada).toBe(true);
    const modo = { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' };
    const cambiado = await request(servidor).put(`/api/v1/clientes/${clienteId}/kit/modo-personaje`).set('Cookie', cookie).send({ ...modo, version: kit.body.version });
    expect(cambiado.status).toBe(200);
    expect(cambiado.body.modoPersonaje).toEqual(modo);
  });
});
