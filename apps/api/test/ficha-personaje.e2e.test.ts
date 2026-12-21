// HU-2013 (ADR-025) · CP-256 · La ficha del personaje del cliente contra PostgreSQL real: sin personaje no se genera;
// generar crea las 4 tomas, encola y deja la ficha en GENERANDO (sin otra en paralelo); solo una ficha PROPUESTA se
// aprueba y entonces el kit queda con la ficha aprobada; volver a guardar el personaje la reemplaza; roles y auditoría.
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
import { FichaPersonajeService } from '../src/clientes/ficha-personaje.service.js';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('ficha del personaje del cliente (HU-2013)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  const cookies: Record<string, string> = {};
  const encoladas: string[] = [];

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org ficha', slug: `ficha-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `ficha-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    const hashClave = await hashearClave(CLAVE);
    for (const [n, rol, org] of [['instruccional', Rol.DISENADOR_INSTRUCCIONAL, orgId], ['grafico', Rol.DISENADOR_GRAFICO, orgId], ['productor', Rol.PRODUCTOR, orgId], ['ajeno', Rol.DISENADOR_INSTRUCCIONAL, otraOrgId]] as const) {
      await prisma.usuario.create({ data: { nombre: n, email: correo(n), rol, organizacionId: org, hashClave, emailVerificado: true } });
    }
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    app.get(FichaPersonajeService).encolar = async (d) => void encoladas.push(d.fichaId);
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
  });

  const imagen = async () => {
    const id = randomUUID();
    await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'SUBIDO', claveS3: `org/${orgId}/${clienteId}/${id}`, mime: 'image/png', bytes: 10n, hash: id, nombre: `ref-${id.slice(0, 4)}.png` } });
    return id;
  };

  /** Lo que haría el worker: deja las 4 tomas listas con su imagen. */
  const completar = async (fichaId: string) => {
    for (const t of await prisma.fichaPersonajeToma.findMany({ where: { fichaId } })) {
      await prisma.fichaPersonajeToma.update({ where: { id: t.id }, data: { estado: 'LISTA', recursoId: await imagen(), costoUsd: 0.15 } });
    }
    await prisma.fichaPersonaje.update({ where: { id: fichaId }, data: { estado: 'PROPUESTA' } });
  };

  it('genera, aprueba y reemplaza la ficha (CP-256)', async () => {
    const ruta = `/clientes/${clienteId}/kit/personaje-cliente`;
    const ficha = `${ruta}/ficha`;
    expect((await como('instruccional').post(ficha)).body).toMatchObject({ codigo: 'SIN_KIT' });
    const kit = await como('instruccional').put(`/clientes/${clienteId}/kit`, { ...KIT_INICIAL, version: 0 });
    expect((await como('instruccional').post(ficha)).body).toMatchObject({ codigo: 'SIN_PERSONAJE' });
    expect((await como('instruccional').get(ficha)).body).toEqual({ ficha: null });

    const personaje = {
      nombre: 'Presentadora', descripcionPrompt: 'Same woman: dark wavy hair, beige blazer.',
      referencias: [{ recursoId: await imagen(), vista: 'frente' }], escenarioRecursoId: await imagen(),
      voz: null, logosComoCapa: true,
      derechos: { titular: 'Minera Andina', licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false, consentimientoRecursoId: null },
    };
    const guardado = await como('instruccional').put(ruta, { personaje, version: kit.body.version });
    expect(guardado.status).toBe(200);

    expect((await como('productor').post(ficha)).status).toBe(403);
    expect((await como('ajeno').post(ficha)).status).toBe(404);
    const g = await como('grafico').post(ficha);
    expect(g.status).toBe(202);
    expect(g.body).toMatchObject({ estado: 'GENERANDO', costoEstimadoUsd: 0.6, aprobadaPor: null });
    expect(g.body.tomas.map((t: { toma: string; nombre: string }) => t.toma)).toEqual(['frente', 'plano_medio', 'perfil', 'escenario']);
    expect(g.body.tomas.every((t: { estado: string; url: unknown }) => t.estado === 'GENERANDO' && t.url === null)).toBe(true);
    expect(encoladas).toEqual([g.body.id]);
    const tomas = await prisma.fichaPersonajeToma.findMany({ where: { fichaId: g.body.id } });
    expect(tomas.find((t) => t.toma === 'plano_medio')!.prompt).toContain('setting reference');
    expect(tomas.find((t) => t.toma === 'frente')!.prompt).not.toContain('setting reference');
    expect((await como('grafico').post(ficha)).body).toMatchObject({ codigo: 'FICHA_EN_CURSO' });
    expect((await como('instruccional').post(`${ficha}/${g.body.id}/aprobar`)).body).toMatchObject({ codigo: 'FICHA_NO_PROPUESTA' });

    await completar(g.body.id);
    const vista = await como('productor').get(ficha);
    expect(vista.body.ficha).toMatchObject({ id: g.body.id, estado: 'PROPUESTA' });
    expect(vista.body.ficha.tomas.every((t: { url: string | null }) => typeof t.url === 'string')).toBe(true);
    expect((await como('grafico').post(`${ficha}/${g.body.id}/aprobar`)).status).toBe(403);
    expect((await como('ajeno').post(`${ficha}/${g.body.id}/aprobar`)).status).toBe(404);
    const ap = await como('instruccional').post(`${ficha}/${g.body.id}/aprobar`);
    expect(ap.status).toBe(200);
    expect(ap.body).toMatchObject({ estado: 'APROBADA', aprobadaPor: 'instruccional' });
    const conFicha = await como('instruccional').get(`/clientes/${clienteId}/kit`);
    expect(conFicha.body.personajeCliente.fichaAprobada).toBe(true);
    expect(conFicha.body.version).toBe(guardado.body.version + 1);
    expect((await como('instruccional').post(`${ficha}/${g.body.id}/aprobar`)).body).toMatchObject({ codigo: 'FICHA_NO_PROPUESTA' });
    const acciones = (await prisma.auditoria.findMany({ where: { organizacionId: orgId, entidad: 'FichaPersonaje' } })).map((a) => a.accion).sort();
    expect(acciones).toEqual(['FICHA_PERSONAJE_APROBADA', 'FICHA_PERSONAJE_GENERADA']);

    // ADR-031 (CP-344) · La toma sobre verde se pide con la ficha aprobada: una imagen más, al final, sin tocar la aprobación.
    expect((await como('productor').post(`${ficha}/${g.body.id}/toma-verde`)).status).toBe(403);
    expect((await como('ajeno').post(`${ficha}/${g.body.id}/toma-verde`)).status).toBe(404);
    const verde = await como('grafico').post(`${ficha}/${g.body.id}/toma-verde`);
    expect(verde.status).toBe(202);
    expect(verde.body.estado).toBe('APROBADA');
    expect(verde.body.tomas.map((t: { toma: string }) => t.toma)).toEqual(['frente', 'plano_medio', 'perfil', 'escenario', 'plano_verde']);
    expect(verde.body.tomas.at(-1)).toMatchObject({ toma: 'plano_verde', nombre: 'Cuerpo entero sobre verde, para recortar', estado: 'GENERANDO' });
    expect(encoladas.at(-1)).toBe(g.body.id);
    expect((await como('grafico').post(`${ficha}/${g.body.id}/toma-verde`)).body).toMatchObject({ codigo: 'FICHA_EN_CURSO' });
    // Rehacerla con error vuelve a GENERANDO sin otra fila.
    await prisma.fichaPersonajeToma.updateMany({ where: { fichaId: g.body.id, toma: 'plano_verde' }, data: { estado: 'ERROR', motivo: 'x' } });
    expect((await como('grafico').post(`${ficha}/${g.body.id}/toma-verde`)).status).toBe(202);
    expect(await prisma.fichaPersonajeToma.count({ where: { fichaId: g.body.id, toma: 'plano_verde' } })).toBe(1);
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'FICHA_TOMA_VERDE_PEDIDA' } })).toBe(2);
    await prisma.fichaPersonajeToma.updateMany({ where: { fichaId: g.body.id, toma: 'plano_verde' }, data: { estado: 'LISTA' } });

    // ADR-032 (CP-355) · La animación del personaje: 8 cuadros sobre la ficha aprobada, aparte de sus tomas; con el
    // base y dos bocas listos el kit puede usar el modo «animado» y entrega sus cuadros al reproductor.
    const animacion = `${ficha}/${g.body.id}/animacion`;
    const modoRuta = `/clientes/${clienteId}/kit/modo-personaje`;
    expect((await como('instruccional').get(ficha)).body.ficha.animacion).toEqual({ estado: 'SIN_GENERAR', costoEstimadoUsd: 1.2, cuadros: [] });
    expect((await como('instruccional').put(modoRuta, { modo: 'animado', zona: 'izquierda', version: conFicha.body.version })).body).toMatchObject({ codigo: 'SIN_ANIMACION', mensaje: 'Para usar el personaje del cliente animado, primero genera su animación' });
    expect((await como('productor').post(animacion)).status).toBe(403);
    expect((await como('ajeno').post(animacion)).status).toBe(404);
    const an = await como('grafico').post(animacion);
    expect(an.status).toBe(202);
    expect(an.body.estado).toBe('APROBADA');
    // Las tomas de la ficha no cambian: los cuadros van aparte.
    expect(an.body.tomas.map((t: { toma: string }) => t.toma)).toEqual(['frente', 'plano_medio', 'perfil', 'escenario', 'plano_verde']);
    expect(an.body.animacion.estado).toBe('GENERANDO');
    expect(an.body.animacion.cuadros.map((c: { cuadro: string }) => c.cuadro)).toEqual(['neutral', 'boca_media', 'boca_abierta', 'boca_o', 'parpadeo', 'saluda', 'senala', 'piensa']);
    expect(an.body.animacion.cuadros[0]).toMatchObject({ nombre: 'Base, boca cerrada', estado: 'GENERANDO', url: null });
    expect(encoladas.at(-1)).toBe(g.body.id);
    expect((await prisma.fichaPersonajeToma.findFirstOrThrow({ where: { fichaId: g.body.id, toma: 'anim_neutral' } })).prompt).toContain('from head to feet');
    expect((await como('grafico').post(animacion)).body).toMatchObject({ codigo: 'FICHA_EN_CURSO' });
    // Quedan listos el base y las bocas; un gesto falla: la animación ya sirve y se puede rehacer solo lo que falló.
    for (const t of await prisma.fichaPersonajeToma.findMany({ where: { fichaId: g.body.id, toma: { startsWith: 'anim_' } } })) {
      await prisma.fichaPersonajeToma.update({ where: { id: t.id }, data: t.toma === 'anim_piensa' ? { estado: 'ERROR', motivo: 'content policy' } : { estado: 'LISTA', recursoId: await imagen(), costoUsd: 0.15 } });
    }
    const lista = (await como('productor').get(ficha)).body.ficha.animacion;
    expect(lista.estado).toBe('LISTA');
    expect(lista.cuadros.filter((c: { url: string | null }) => typeof c.url === 'string')).toHaveLength(7);
    const conAnimacion = await como('instruccional').get(`/clientes/${clienteId}/kit`);
    expect(conAnimacion.body.personajeAnimado.lista).toBe(true);
    expect(conAnimacion.body.personajeAnimado.cuadros.map((c: { cuadro: string }) => c.cuadro).sort()).toEqual(['boca_abierta', 'boca_media', 'boca_o', 'neutral', 'parpadeo', 'saluda', 'senala']);
    expect(conAnimacion.body.personajeAnimado.cuadros.every((c: { url?: string; recursoId: string }) => typeof c.url === 'string' && c.recursoId)).toBe(true);
    const modoAnimado = await como('instruccional').put(modoRuta, { modo: 'animado', zona: 'izquierda', version: conFicha.body.version });
    expect(modoAnimado.status).toBe(200);
    expect(modoAnimado.body.modoPersonaje).toMatchObject({ modo: 'animado' });
    const soloFallidos = await como('grafico').post(`${animacion}?soloFallidos=true`);
    expect(soloFallidos.status).toBe(202);
    expect(soloFallidos.body.animacion.cuadros.filter((c: { estado: string }) => c.estado === 'GENERANDO').map((c: { cuadro: string }) => c.cuadro)).toEqual(['piensa']);
    expect(await prisma.fichaPersonajeToma.count({ where: { fichaId: g.body.id, toma: { startsWith: 'anim_' } } })).toBe(8);
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'FICHA_ANIMACION_PEDIDA' } })).toBe(2);
    await prisma.fichaPersonajeToma.updateMany({ where: { fichaId: g.body.id, toma: 'anim_piensa' }, data: { estado: 'ERROR' } });

    // Una ficha nueva convive con la aprobada hasta que se aprueba; al aprobarla, la anterior queda reemplazada.
    const otra = await como('instruccional').post(ficha);
    await completar(otra.body.id);
    expect((await como('grafico').post(`${ficha}/${otra.body.id}/toma-verde`)).body).toMatchObject({ codigo: 'FICHA_NO_APROBADA' });
    expect((await como('grafico').post(`${ficha}/${otra.body.id}/animacion`)).body).toMatchObject({ codigo: 'FICHA_NO_APROBADA' });
    await como('instruccional').post(`${ficha}/${otra.body.id}/aprobar`);
    expect((await prisma.fichaPersonaje.findUniqueOrThrow({ where: { id: g.body.id } })).estado).toBe('REEMPLAZADA');
    // ADR-032 · La ficha nueva no tiene animación: hasta generarla, el curso se arma con el narrador.
    const sinAnimacion = await como('instruccional').get(`/clientes/${clienteId}/kit`);
    expect(sinAnimacion.body.personajeAnimado).toBeNull();
    expect(sinAnimacion.body.modoPersonaje.modo).toBe('narrador');

    // Cambiar el personaje deja la ficha reemplazada y el personaje sin aprobar.
    const cambio = await como('instruccional').put(ruta, { personaje: { ...personaje, nombre: 'Otra presentadora' }, version: conFicha.body.version + 2 });
    expect(cambio.status).toBe(200);
    expect(cambio.body.personajeCliente.fichaAprobada).toBe(false);
    expect((await como('instruccional').get(ficha)).body).toEqual({ ficha: null });
    expect((await prisma.fichaPersonaje.findUniqueOrThrow({ where: { id: otra.body.id } })).estado).toBe('REEMPLAZADA');
  });
});
