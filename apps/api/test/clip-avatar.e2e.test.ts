// HU-2015 (ADR-025) · CP-263 · Los clips hablados en la API contra PostgreSQL real: sin la ficha aprobada no se puede
// (409 SIN_FICHA_APROBADA); el modelo sale del nivel de calidad con su costo por segundo; solo pantallas con la
// narración lista (422 SIN_NARRACION); más de 30 s pide confirmar el costo (409 CONFIRMAR_COSTO); otro de la misma
// pantalla en curso, 409; encola, queda en la auditoría; roles y organización.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { ETAPAS } from '@aptio/schema/generacion';
import { KIT_INICIAL } from '@aptio/schema/marca';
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
    put: (ruta: string, datos: object) => request(servidor).put(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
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

  // ADR-027 · CP-288 · El modo del personaje en el kit y los clips de todas las pantallas narradas.
  it('el kit elige el personaje del cliente en video con la ficha aprobada y pide los clips que faltan con el costo total (CP-288)', async () => {
    const kitRuta = `/clientes/${clienteId}/kit/modo-personaje`;
    const ruta = `/cursos/${cursoId}/clips-avatar`;
    const version = async () => (await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } })).version;
    const pc = (await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } })).personajeCliente as Record<string, unknown>;
    // El kit completo, para que la API lo devuelva con su contraste.
    await prisma.kitMarca.update({ where: { clienteId }, data: { paleta: KIT_INICIAL.paleta, tipografias: KIT_INICIAL.tipografias } });

    // Sin la ficha aprobada no se elige el personaje del cliente; el narrador sí.
    await prisma.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...pc, fichaAprobada: false } } });
    const sinFicha = await como('grafico').put(kitRuta, { modo: 'cliente', zona: 'izquierda', version: await version() });
    expect(sinFicha.status).toBe(409);
    expect(sinFicha.body).toMatchObject({ codigo: 'SIN_FICHA_APROBADA', mensaje: 'Para usar el personaje del cliente en video, primero aprueba su ficha' });
    expect((await como('grafico').put(kitRuta, { modo: 'narrador', zona: 'arriba', version: await version() })).body.modoPersonaje).toEqual({ modo: 'narrador', zona: 'arriba', fondo: 'recortado' });
    expect((await como('productor').put(kitRuta, { modo: 'narrador', zona: 'arriba', version: await version() })).status).toBe(403);
    expect((await como('grafico').put(kitRuta, { modo: 'otro', zona: 'arriba', version: await version() })).status).toBe(422);

    await prisma.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...pc, fichaAprobada: true } } });
    const v = await version();
    // A pantalla completa (ADR-027): Kling anima el plano medio con su fondo.
    const ok = await como('grafico').put(kitRuta, { modo: 'cliente', zona: 'abajo', fondo: 'video', version: v });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ modoPersonaje: { modo: 'cliente', zona: 'abajo', fondo: 'video' }, version: v + 1 });
    expect((await como('grafico').put(kitRuta, { modo: 'cliente', zona: 'abajo', fondo: 'video', version: v })).status).toBe(409);
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'MODO_PERSONAJE_GUARDADO' } })).toBe(2);

    // p01 y p02 ya tienen su clip en curso: falta p03, que se narra ahora; un clip con error vuelve a contar.
    const audio = randomUUID();
    await prisma.recurso.create({ data: { id: audio, organizacionId: orgId, clienteId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: `org/${orgId}/${audio}`, mime: 'audio/mpeg', bytes: 10n, hash: audio, nombre: 'p03.mp3' } });
    await prisma.narracion.create({ data: { cursoId, pantallaId: 'p03', idioma: 'es', textoHash: 'x', origen: 'tts', audioRecursoId: audio, estado: 'ACTUALIZADA' } });
    const lista = (await como('productor').get(ruta)).body;
    expect(lista).toMatchObject({ modoPersonaje: 'cliente', modelo: 'standard', pendientes: ['p03'] });
    const p03 = (lista.pantallas as { pantallaId: string; costoEstimadoUsd: number }[]).find((p) => p.pantallaId === 'p03')!;
    expect(lista.costoPendientesUsd).toBe(p03.costoEstimadoUsd);
    await prisma.clipAvatar.updateMany({ where: { cursoId, pantallaId: 'p01' }, data: { estado: 'ERROR' } });
    const ambos = (await como('productor').get(ruta)).body;
    expect(ambos.pendientes).toEqual(['p01', 'p03']);

    const sinConfirmar = await como('productor').post(`${ruta}/todas`, { confirmarCosto: false });
    expect(sinConfirmar.status).toBe(409);
    expect(sinConfirmar.body).toMatchObject({ codigo: 'CONFIRMAR_COSTO', mensaje: `Son 2 clips y costarían unos US$ ${ambos.costoPendientesUsd.toFixed(2)}: confírmalo para seguir` });
    expect((await como('grafico').post(`${ruta}/todas`, { confirmarCosto: true })).status).toBe(403);
    const antes = encolados.length;
    const todas = await como('productor').post(`${ruta}/todas`, { confirmarCosto: true });
    expect(todas.status).toBe(202);
    expect(todas.body).toMatchObject({ pedidos: 2, costoEstimadoUsd: ambos.costoPendientesUsd });
    expect((todas.body.clips as { pantallaId: string; estado: string }[]).map((c) => [c.pantallaId, c.estado])).toEqual([['p01', 'GENERANDO'], ['p03', 'GENERANDO']]);
    expect(encolados.length - antes).toBe(2);
    expect(await prisma.auditoria.count({ where: { organizacionId: orgId, accion: 'CLIPS_AVATAR_PEDIDOS' } })).toBe(1);
    expect((await como('productor').post(`${ruta}/todas`, { confirmarCosto: true })).body).toMatchObject({ codigo: 'SIN_PENDIENTES' });

    // Si la ficha deja de estar aprobada, el kit vale como narrador.
    await prisma.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...pc, fichaAprobada: false } } });
    expect((await como('grafico').get(`/clientes/${clienteId}/kit`)).body.modoPersonaje).toEqual({ modo: 'narrador', zona: 'abajo', fondo: 'video' });
  });

  // ADR-027 · CP-292 · Al aprobar la voz en español con el personaje del cliente en video, se piden los clips que faltan.
  it('la revisión de la voz muestra los clips y su costo, y al aprobarla se piden solos (CP-292)', async () => {
    const pc = (await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } })).personajeCliente as Record<string, unknown>;
    await prisma.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...pc, fichaAprobada: true }, modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'video' } } });
    await prisma.clipAvatar.updateMany({ where: { cursoId }, data: { estado: 'ERROR' } });
    const { proyectoId } = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId }, select: { proyectoId: true } });
    const nueva = async () => prisma.generacion.create({
      data: {
        organizacionId: orgId, proyectoId, estado: 'EN_REVISION', parametros: { pantallas: 30 }, iniciadoPorId: usuarioId,
        etapas: { create: ETAPAS.map((etapa, i) => ({ etapa, orden: i + 1, estado: etapa === 'VOZ_ES' ? 'EN_REVISION' as const : i < ETAPAS.indexOf('VOZ_ES') ? 'COMPLETADO' as const : 'EN_COLA' as const })) },
      },
    });
    const g = await nueva();
    const revision = (await como('productor').get(`/generaciones/${g.id}/etapas/VOZ_ES`)).body;
    const lista = (await como('productor').get(`/cursos/${cursoId}/clips-avatar`)).body;
    expect(lista.pendientes).toEqual(['p01', 'p02', 'p03']);
    expect(revision.clipsPersonaje).toEqual({ pendientes: 3, costoEstimadoUsd: lista.costoPendientesUsd, modelo: 'standard' });
    // Otra etapa no lo trae.
    expect((await como('productor').get(`/generaciones/${g.id}/etapas/STORYBOARD_GUION`)).body.clipsPersonaje).toBeUndefined();

    const antes = encolados.length;
    const aprobada = await como('productor').post(`/generaciones/${g.id}/etapas/VOZ_ES/aprobar`, {});
    expect(aprobada.status).toBe(202);
    expect(aprobada.body.clipsPersonaje).toEqual({ pendientes: 3, pedidos: 3, costoEstimadoUsd: lista.costoPendientesUsd, modelo: 'standard' });
    expect(encolados.length - antes).toBe(3);
    expect(await prisma.clipAvatar.count({ where: { cursoId, estado: 'GENERANDO' } })).toBe(3);
    await prisma.generacion.delete({ where: { id: g.id } });

    // Con el narrador animado (o sin pendientes) no se pide nada y la aprobación sigue igual.
    await prisma.clipAvatar.updateMany({ where: { cursoId }, data: { estado: 'ERROR' } });
    await prisma.kitMarca.update({ where: { clienteId }, data: { modoPersonaje: { modo: 'narrador', zona: 'izquierda' } } });
    const g2 = await nueva();
    expect((await como('productor').get(`/generaciones/${g2.id}/etapas/VOZ_ES`)).body.clipsPersonaje).toBeNull();
    const sinClips = await como('productor').post(`/generaciones/${g2.id}/etapas/VOZ_ES/aprobar`, {});
    expect(sinClips.status).toBe(202);
    expect(sinClips.body.clipsPersonaje).toBeUndefined();
    expect(await prisma.clipAvatar.count({ where: { cursoId, estado: 'GENERANDO' } })).toBe(0);
  });

  // ADR-031 · CP-345 · «Solo el personaje»: el clip anima la toma sobre verde; sin ella, se dice dónde pedirla.
  it('con el fondo «solo el personaje», el clip usa la toma sobre verde de la ficha (CP-345)', async () => {
    const ruta = `/cursos/${cursoId}/clips-avatar`;
    await prisma.clipAvatar.updateMany({ where: { cursoId }, data: { estado: 'ERROR' } });
    await prisma.kitMarca.update({ where: { clienteId }, data: { modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' } } });
    expect((await como('productor').get(ruta)).body).toMatchObject({ disponible: false, motivo: 'Falta la toma sobre verde del personaje', modoPersonaje: 'cliente' });
    const sin = await como('productor').post(ruta, { pantallaId: 'p01' });
    expect(sin.status).toBe(409);
    expect(sin.body).toMatchObject({ codigo: 'SIN_FICHA_APROBADA', mensaje: 'Falta la toma sobre verde del personaje: genérala en Clientes › Kit de marca › Ficha del personaje, o elige «a pantalla completa» en el modo del personaje' });

    const verde = randomUUID();
    await prisma.recurso.create({ data: { id: verde, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'GENERADO', claveS3: `org/${orgId}/${verde}`, mime: 'image/png', bytes: 10n, hash: verde, nombre: 'verde.png' } });
    const ficha = await prisma.fichaPersonaje.findFirstOrThrow({ where: { clienteId, estado: 'APROBADA' } });
    await prisma.fichaPersonajeToma.create({ data: { fichaId: ficha.id, toma: 'plano_verde', estado: 'LISTA', prompt: 'x', recursoId: verde } });
    expect((await como('productor').get(ruta)).body).toMatchObject({ disponible: true, motivo: null });
    const ok = await como('productor').post(ruta, { pantallaId: 'p01' });
    expect(ok.status).toBe(202);
    expect(await prisma.clipAvatar.findUniqueOrThrow({ where: { id: ok.body.id } })).toMatchObject({ imagenRecursoId: verde });
  });
  // ADR-033 · CP-372 · El clip queda desactualizado cuando cambia el texto o la voz de su pantalla.
  it('avisa que hay que volver a generar el personaje cuando cambia el texto o la voz de la pantalla (CP-372)', async () => {
    const ruta = `/cursos/${cursoId}/clips-avatar`;
    await prisma.clipAvatar.deleteMany({ where: { cursoId } });
    const n = await prisma.narracion.findUniqueOrThrow({ where: { cursoId_pantallaId_idioma: { cursoId, pantallaId: 'p01', idioma: 'es' } } });
    const clip = await prisma.clipAvatar.create({ data: { organizacionId: orgId, cursoId, pantallaId: 'p01', idioma: 'es', estado: 'LISTO', modelo: 'pro', duracionS: 4.5, costoEstimadoUsd: 0.52, imagenRecursoId: plano, audioRecursoId: n.audioRecursoId!, creadoPorId: usuarioId } });

    // Al día: el clip se hizo con el audio que suena en la pantalla.
    const alDia = (await como('instruccional').get(ruta)).body;
    expect(alDia.desactualizados).toEqual([]);
    expect(alDia.clips[0]).toMatchObject({ id: clip.id, desactualizado: null });
    expect(alDia.pendientes).not.toContain('p01');

    // Cambió el texto: la narración queda por regenerar y el clip, desactualizado.
    await prisma.narracion.update({ where: { id: n.id }, data: { estado: 'DESACTUALIZADA' } });
    const texto = (await como('instruccional').get(ruta)).body;
    expect(texto.desactualizados).toEqual([{ clipId: clip.id, pantallaId: 'p01', idioma: 'es', motivo: 'texto' }]);
    expect(texto.clips[0].desactualizado).toBe('texto');
    expect(texto.pendientes).not.toContain('p01');

    // Se generó la voz de nuevo: el clip es de otra voz y la pantalla vuelve a estar pendiente, con su costo.
    const audio = randomUUID();
    await prisma.recurso.create({ data: { id: audio, organizacionId: orgId, clienteId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: `org/${orgId}/${audio}`, mime: 'audio/mpeg', bytes: 10n, hash: audio, nombre: 'p01-nueva.mp3' } });
    await prisma.narracion.update({ where: { id: n.id }, data: { estado: 'ACTUALIZADA', audioRecursoId: audio } });
    const voz = (await como('instruccional').get(ruta)).body;
    expect(voz.desactualizados).toEqual([{ clipId: clip.id, pantallaId: 'p01', idioma: 'es', motivo: 'voz' }]);
    expect(voz.pendientes).toContain('p01');
    expect(voz.costoPendientesUsd).toBeGreaterThan(0);

    // Con el clip nuevo haciéndose, el anterior deja de avisar; al quedar listo con la voz vigente, todo al día.
    const nuevo = await prisma.clipAvatar.create({ data: { organizacionId: orgId, cursoId, pantallaId: 'p01', idioma: 'es', estado: 'GENERANDO', modelo: 'pro', duracionS: 4.5, costoEstimadoUsd: 0.52, imagenRecursoId: plano, audioRecursoId: audio, creadoPorId: usuarioId } });
    expect((await como('instruccional').get(ruta)).body.desactualizados).toEqual([]);
    await prisma.clipAvatar.update({ where: { id: nuevo.id }, data: { estado: 'LISTO' } });
    const fin = (await como('instruccional').get(ruta)).body;
    expect(fin.desactualizados).toEqual([]);
    expect(fin.pendientes).not.toContain('p01');
  });

  it('la generación trae el paso «Personaje hablado» con el avance de los clips, solo con el personaje del cliente en video (CP-377)', async () => {
    await prisma.kitMarca.update({ where: { clienteId }, data: { modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'video' } } });
    const { proyectoId } = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId }, select: { proyectoId: true } });
    const g = await prisma.generacion.create({
      data: {
        organizacionId: orgId, proyectoId, estado: 'COMPLETADO', parametros: { pantallas: 30 }, iniciadoPorId: usuarioId,
        etapas: { create: ETAPAS.map((etapa, i) => ({ etapa, orden: i + 1, estado: 'COMPLETADO' as const })) },
      },
    });
    const ver = async () => (await como('productor').get(`/generaciones/${g.id}`)).body.personajeHablado;
    const lista = (await como('productor').get(`/cursos/${cursoId}/clips-avatar`)).body;

    // p01 tiene su clip con la voz vigente; p02 y p03 están narradas y sin clip.
    expect(await ver()).toEqual({ disponible: true, motivo: null, pantallas: 3, listos: 1, enCurso: 0, conError: 0, porRegenerar: 0, pendientes: 2, costoPendientesUsd: lista.costoPendientesUsd });
    expect(lista.costoPendientesUsd).toBeGreaterThan(0);
    // La lista del proyecto lo trae en la más reciente.
    const generaciones = (await como('productor').get(`/proyectos/${proyectoId}/generaciones`)).body;
    expect(generaciones[0]).toMatchObject({ id: g.id, personajeHablado: { pantallas: 3, listos: 1 } });

    // Uno haciéndose, uno con error y el de p01 con el texto cambiado.
    const audioDe = async (pantallaId: string) => (await prisma.narracion.findUniqueOrThrow({ where: { cursoId_pantallaId_idioma: { cursoId, pantallaId, idioma: 'es' } } })).audioRecursoId!;
    const base = { organizacionId: orgId, cursoId, idioma: 'es', modelo: 'pro', duracionS: 4.5, costoEstimadoUsd: 0.52, imagenRecursoId: plano, creadoPorId: usuarioId };
    await prisma.clipAvatar.create({ data: { ...base, pantallaId: 'p02', estado: 'GENERANDO', audioRecursoId: await audioDe('p02') } });
    await prisma.clipAvatar.create({ data: { ...base, pantallaId: 'p03', estado: 'ERROR', audioRecursoId: await audioDe('p03') } });
    await prisma.narracion.update({ where: { cursoId_pantallaId_idioma: { cursoId, pantallaId: 'p01', idioma: 'es' } }, data: { estado: 'DESACTUALIZADA' } });
    expect(await ver()).toMatchObject({ pantallas: 2, listos: 0, enCurso: 1, conError: 1, porRegenerar: 1, pendientes: 1 });

    // Con el narrador animado la generación va sin el paso.
    await prisma.kitMarca.update({ where: { clienteId }, data: { modoPersonaje: { modo: 'narrador', zona: 'izquierda' } } });
    expect(await ver()).toBeUndefined();
    await prisma.generacion.delete({ where: { id: g.id } });
  });

  it('el límite mensual de «Personaje hablado» frena los clips que lo pasarían y deja pedirlos al subirlo (CP-383)', async () => {
    const ruta = `/cursos/${cursoId}/clips-avatar`;
    await prisma.clipAvatar.deleteMany({ where: { cursoId } });
    const { proyectoId } = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId }, select: { proyectoId: true } });
    await prisma.kitMarca.update({ where: { clienteId }, data: { modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'video' } } });
    const [una, otra] = (await como('productor').get(ruta)).body.pantallas as { pantallaId: string; costoEstimadoUsd: number }[];
    // Con US$ 0,80 ya gastados en el mes y un límite al que le falta un centavo para el clip, no entra.
    const limite = Math.round((0.8 + una!.costoEstimadoUsd - 0.01) * 100) / 100;
    await prisma.trabajoIA.create({ data: { organizacionId: orgId, proyectoId, tarea: 'HU-2015', tipo: 'AVATAR', proveedor: 'fal', modelo: 'kling', costoUsd: 0.8, estado: 'COMPLETADO', intentos: 1 } });
    await prisma.configProveedor.create({ data: { organizacionId: orgId, tarea: 'AVATAR', proveedor: 'fal', modelo: 'kling-avatar-v2', limiteGastoMensualUsd: limite } });
    const frenado = await como('productor').post(ruta, { pantallaId: una!.pantallaId, confirmarCosto: true });
    expect(frenado.status).toBe(422);
    expect(frenado.body).toMatchObject({ codigo: 'LIMITE_GASTO', detalles: [{ limiteUsd: limite, comprometidoUsd: 0.8, costoEstimadoUsd: una!.costoEstimadoUsd }] });
    expect(frenado.body.mensaje).toContain('Empresa › Conexiones IA');
    expect((await como('productor').post(`${ruta}/todas`, { confirmarCosto: true })).body).toMatchObject({ codigo: 'LIMITE_GASTO' });
    expect(await prisma.clipAvatar.count({ where: { cursoId } })).toBe(0);
    // Con el límite justo, se pide; y el clip que se está haciendo cuenta contra el límite del siguiente.
    await prisma.configProveedor.updateMany({ where: { organizacionId: orgId, tarea: 'AVATAR' }, data: { limiteGastoMensualUsd: limite + 0.01 } });
    expect((await como('productor').post(ruta, { pantallaId: una!.pantallaId, confirmarCosto: true })).status).toBe(202);
    expect((await como('productor').post(ruta, { pantallaId: otra!.pantallaId, confirmarCosto: true })).body).toMatchObject({ codigo: 'LIMITE_GASTO' });
    await prisma.clipAvatar.deleteMany({ where: { cursoId } });
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.configProveedor.deleteMany({ where: { organizacionId: orgId } });
  });
});
