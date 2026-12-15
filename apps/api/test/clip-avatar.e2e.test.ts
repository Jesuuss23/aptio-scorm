// HU-2015 (ADR-025) · CP-263 · Los clips hablados en la API contra PostgreSQL real: sin la ficha aprobada no se puede
// (409 SIN_FICHA_APROBADA); el modelo sale del nivel de calidad con su costo por segundo; solo pantallas con la
// narración lista (422 SIN_NARRACION); más de 30 s pide confirmar el costo (409 CONFIRMAR_COSTO); otro de la misma
// pantalla en curso, 409; encola, queda en la auditoría; roles y organización.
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
import { ClipAvatarService } from '../src/cursos/clip-avatar.service.js';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;
const LOTO = JSON.parse(await readFile(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8')) as { modulos: { capsulas: { pantallas: { id: string; narracion?: { porIdioma: { es: { duracionMs: number } } } }[] }[] }[] };

describe.skipIf(!hayBase && !process.env.CI)('clips hablados (HU-2015)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  let cursoId: string;
  let usuarioId: string;
  const cookies: Record<string, string> = {};
  const encolados: string[] = [];
  const plano = randomUUID();

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org clips', slug: `clips-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `clips-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    const hashClave = await hashearClave(CLAVE);
    for (const [n, rol, org] of [['instruccional', Rol.DISENADOR_INSTRUCCIONAL, orgId], ['grafico', Rol.DISENADOR_GRAFICO, orgId], ['productor', Rol.PRODUCTOR, orgId], ['ajeno', Rol.DISENADOR_INSTRUCCIONAL, otraOrgId]] as const) {
      const x = await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true } });
      if (n === 'instruccional') usuarioId = x.id;
    }
    const proyecto = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo', creadoPorId: usuarioId, pantallasObjetivo: 30, publico: 'Operarios', estado: 'REVISION', nivelCalidad: 'alto' } });
    // p01 dura 4,5 s; p02 se alarga a 42 s para probar la confirmación.
    const doc = structuredClone(LOTO);
    doc.modulos[0]!.capsulas[0]!.pantallas.find((p) => p.id === 'p02')!.narracion!.porIdioma.es.duracionMs = 42_000;
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: proyecto.id, versionEsquema: '0.2.0', documento: doc as object } })).id;
    for (const p of ['p01', 'p02']) {
      const audio = randomUUID();
      await prisma.recurso.create({ data: { id: audio, organizacionId: orgId, clienteId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: `org/${orgId}/${audio}`, mime: 'audio/mpeg', bytes: 10n, hash: audio, nombre: `${p}.mp3` } });
      await prisma.narracion.create({ data: { cursoId, pantallaId: p, idioma: 'es', textoHash: 'x', origen: 'tts', audioRecursoId: audio, estado: 'ACTUALIZADA' } });
    }
    await prisma.recurso.create({ data: { id: plano, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: `org/${orgId}/${plano}`, mime: 'image/png', bytes: 10n, hash: plano, nombre: 'plano.png' } });
    await prisma.kitMarca.create({ data: { clienteId, estilo: 'Plano', voces: {}, paleta: {}, tipografias: {}, nivelCalidad: 'estandar' } });
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    app.get(ClipAvatarService).encolar = async (d) => void encolados.push(d.clipId);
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
      await prisma.fichaPersonaje.deleteMany({ where: { organizacionId: id } });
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
  });

  it('pide el clip con la ficha aprobada, el costo a la vista y la confirmación pasados los 30 s (CP-263)', async () => {
    const ruta = `/cursos/${cursoId}/clips-avatar`;
    // Sin personaje con ficha aprobada.
    const sin = await como('instruccional').get(ruta);
    expect(sin.body).toMatchObject({ disponible: false, motivo: 'El kit del cliente no tiene personaje propio', modelo: 'pro', costoSegUsd: 0.115 });
    expect((await como('instruccional').post(ruta, { pantallaId: 'p01' })).body).toMatchObject({ codigo: 'SIN_FICHA_APROBADA' });
    const personaje = { nombre: 'Presentadora', descripcionPrompt: 'x', referencias: [], escenarioRecursoId: null, voz: null, logosComoCapa: true, derechos: { titular: 'X', licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false, consentimientoRecursoId: null } };
    await prisma.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...personaje, fichaAprobada: false } } });
    expect((await como('instruccional').get(ruta)).body.motivo).toBe('La ficha del personaje del cliente no está aprobada');
    await prisma.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...personaje, fichaAprobada: true } } });
    await prisma.fichaPersonaje.create({ data: { organizacionId: orgId, clienteId, estado: 'APROBADA', versionKit: 1, creadoPorId: usuarioId, aprobadaEn: new Date(), tomas: { create: [{ toma: 'plano_medio', estado: 'LISTA', prompt: 'x', recursoId: plano }] } } });

    const con = await como('productor').get(ruta);
    expect(con.body).toMatchObject({ disponible: true, motivo: null, modelo: 'pro', clips: [] });
    expect(con.body.pantallas).toEqual([
      { pantallaId: 'p01', titulo: expect.any(String), duracionS: 4.5, costoEstimadoUsd: 0.52 },
      { pantallaId: 'p02', titulo: expect.any(String), duracionS: 42, costoEstimadoUsd: 4.83 },
    ]);
    expect((await como('instruccional').post(ruta, { pantallaId: 'p03' })).body).toMatchObject({ codigo: 'SIN_NARRACION' });
    expect((await como('instruccional').post(ruta, { pantallaId: 'p99' })).status).toBe(404);
    expect((await como('grafico').post(ruta, { pantallaId: 'p01' })).status).toBe(403);
    expect((await como('ajeno').post(ruta, { pantallaId: 'p01' })).status).toBe(404);
    const largo = await como('instruccional').post(ruta, { pantallaId: 'p02' });
    expect(largo.status).toBe(409);
    expect(largo.body).toMatchObject({ codigo: 'CONFIRMAR_COSTO', mensaje: 'El clip dura 42 s (más de 30 s) y costaría unos US$ 4.83: confírmalo para seguir' });

    const ok = await como('productor').post(ruta, { pantallaId: 'p01' });
    expect(ok.status).toBe(202);
    expect(ok.body).toMatchObject({ pantallaId: 'p01', idioma: 'es', estado: 'GENERANDO', modelo: 'pro', respaldo: false, duracionS: 4.5, costoEstimadoUsd: 0.52, url: null });
    expect(encolados).toEqual([ok.body.id]);
    expect(await prisma.clipAvatar.findUniqueOrThrow({ where: { id: ok.body.id } })).toMatchObject({ imagenRecursoId: plano });
    expect((await como('instruccional').post(ruta, { pantallaId: 'p01' })).body).toMatchObject({ codigo: 'CLIP_EN_CURSO' });
    expect((await como('instruccional').post(ruta, { pantallaId: 'p02', confirmarCosto: true })).status).toBe(202);
    expect((await prisma.auditoria.findMany({ where: { organizacionId: orgId, accion: 'CLIP_AVATAR_PEDIDO' } }))).toHaveLength(2);
    expect((await como('instruccional').get(ruta)).body.clips).toHaveLength(2);

    // Con nivel estándar, Standard.
    await prisma.proyecto.updateMany({ where: { organizacionId: orgId }, data: { nivelCalidad: 'estandar' } });
    expect((await como('instruccional').get(ruta)).body).toMatchObject({ modelo: 'standard', costoSegUsd: 0.0562 });
  });
});
