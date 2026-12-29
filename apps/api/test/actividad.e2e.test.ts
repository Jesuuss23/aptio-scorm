// HU-1814 (ADR-020, SUP-384) · Editar la actividad de una pantalla (la evaluación sumativa de LOTO, p28) contra
// PostgreSQL real: validación, borrador, preguntas revisadas, auditoría y el permiso del revisor del cliente.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { type DatosDecision, decisionADialogo } from '@aptio/schema/actividad';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;
const loto = JSON.parse(readFileSync(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));
type Pregunta = { id: string; enunciado: { es: string }; opciones: { id: string; correcta: boolean; contenido: { texto?: { es: string } } }[]; origen?: { tipo: string; revisado: boolean } };
type Bloque = { id: string; tipo: string; origen?: { tipo: string }; interaccion?: { tipo: string; modo: string; instruccion?: { es: string }; datos: { preguntas?: Pregunta[]; afirmaciones?: { texto: { es: string } }[] } } };
type Doc = { modulos: { capsulas: { pantallas: { id: string; estado: string; bloques: Bloque[] }[] }[] }[] };
const pantalla = (d: Doc, id: string) => d.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === id)!;
const actividad = (d: Doc, id: string) => pantalla(d, id).bloques.find((b) => b.tipo === 'interaccion')!;

describe.skipIf(!hayBase && !process.env.CI)('editar la evaluación (HU-1814)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let clienteId: string;
  let cursoId: string;
  const cookies: Record<string, string> = {};
  const put = (quien: string, ruta: string, datos: object) => request(servidor).put(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos);
  const curso = () => prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org actividad', slug: `actividad-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina' } })).id;
    const otro = await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Banco Sur' } });
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId: orgId, hashClave, emailVerificado: true, ...extra } });
    const di = await crear('instruccional', Rol.DISENADOR_INSTRUCCIONAL);
    await crear('revisor', Rol.REVISOR_CLIENTE, { clienteId });
    await crear('revisor-otro', Rol.REVISOR_CLIENTE, { clienteId: otro.id });
    const proyectoId = (await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo y etiquetado', creadoPorId: di.id } })).id;
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId, versionEsquema: '0.2.0', documento: loto } })).id;
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['instruccional', 'revisor', 'revisor-otro']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    await prisma.proyecto.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { email: { endsWith: `-${sufijo}@prueba.test` } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.deleteMany({ where: { id: orgId } });
  });

  it('el equipo corrige una pregunta de la evaluación: la pantalla vuelve a borrador, la pregunta queda revisada y en la auditoría', async () => {
    const c = await curso();
    const datos = structuredClone(actividad(c.documento as unknown as Doc, 'p28').interaccion!.datos);
    const q = datos.preguntas![0]!;
    q.enunciado = { es: '¿Quién retira el candado personal?' };
    q.opciones.forEach((o, i) => (o.correcta = i === 1));
    const r = await put('instruccional', `/cursos/${cursoId}/pantallas/p28/actividad`, { version: c.version, bloqueId: 'p28-actividad', instruccion: { es: ' Responde antes de que acabe el tiempo ' }, datos });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ version: c.version + 1, estado: 'borrador' });
    const d = (await curso()).documento as unknown as Doc;
    const b = actividad(d, 'p28');
    expect(pantalla(d, 'p28').estado).toBe('borrador');
    expect(b.interaccion).toMatchObject({ tipo: 'INT-05', modo: 'sumativa', instruccion: { es: 'Responde antes de que acabe el tiempo' } });
    expect(b.interaccion!.datos.preguntas![0]).toMatchObject({ enunciado: { es: '¿Quién retira el candado personal?' }, origen: { tipo: 'manual', revisado: true } });
    expect(b.interaccion!.datos.preguntas![0]!.opciones.map((o) => o.correcta)).toEqual(q.opciones.map((_, i) => i === 1));
    // Las preguntas que no se tocaron conservan lo que traían.
    expect(b.interaccion!.datos.preguntas![1]).toEqual(actividad(loto as Doc, 'p28').interaccion!.datos.preguntas![1]);
    expect(await prisma.cursoVersion.findFirst({ where: { cursoId, version: c.version + 1 } })).toMatchObject({ motivo: 'edición de la actividad' });
    expect(await prisma.auditoria.findFirst({ where: { entidadId: cursoId, accion: 'ACTIVIDAD_EDITADA' } })).toMatchObject({ datos: { pantallaId: 'p28', bloqueId: 'p28-actividad', tipo: 'INT-05' } });
  });

  it('rechaza una actividad mal formada, otra que no se edita con formulario y una versión vieja', async () => {
    const c = await curso();
    const doc = c.documento as unknown as Doc;
    const datos = structuredClone(actividad(doc, 'p28').interaccion!.datos);
    datos.preguntas![0]!.opciones.forEach((o) => (o.correcta = false));
    const sinCorrecta = await put('instruccional', `/cursos/${cursoId}/pantallas/p28/actividad`, { version: c.version, bloqueId: 'p28-actividad', datos });
    expect(sinCorrecta.status).toBe(422);
    expect(sinCorrecta.body).toMatchObject({ codigo: 'ACTIVIDAD_NO_VALIDA', mensaje: 'Marca la respuesta correcta de la pregunta 1' });
    // Menos preguntas de las que pide el esquema: no se guarda a medias.
    const corta = await put('instruccional', `/cursos/${cursoId}/pantallas/p28/actividad`, { version: c.version, bloqueId: 'p28-actividad', datos: { preguntas: datos.preguntas!.slice(0, 1).map((p) => ({ ...p, opciones: p.opciones.map((o, i) => ({ ...o, correcta: i === 0 })) })) } });
    expect(corta.body.codigo).toBe('CURSO_NO_VALIDO');
    expect((await put('instruccional', `/cursos/${cursoId}/pantallas/p07/actividad`, { version: c.version, bloqueId: 'p07-actividad', datos: {} })).body.codigo).toBe('ACTIVIDAD_NO_EDITABLE');
    expect((await put('instruccional', `/cursos/${cursoId}/pantallas/p28/actividad`, { version: c.version, bloqueId: 'p28-titulo', datos: {} })).body.codigo).toBe('BLOQUE_NO_EXISTE');
    expect((await put('instruccional', `/cursos/${cursoId}/pantallas/p26/actividad`, { version: c.version - 1, bloqueId: 'p26-actividad', datos: actividad(doc, 'p26').interaccion!.datos })).status).toBe(409);
    expect((await curso()).version).toBe(c.version);
  });

  it('ADR-020 · el revisor del cliente edita solo si su cliente lo permite; el de otro cliente no ve el curso', async () => {
    const c = await curso();
    const datos = structuredClone(actividad(c.documento as unknown as Doc, 'p26').interaccion!.datos);
    datos.afirmaciones![0]!.texto = { es: 'El candado se comparte entre turnos' };
    const ruta = `/cursos/${cursoId}/pantallas/p26/actividad`;
    const sin = await put('revisor', ruta, { version: c.version, bloqueId: 'p26-actividad', datos });
    expect(sin.status).toBe(403);
    expect(sin.body.codigo).toBe('EDICION_NO_HABILITADA');
    // La organización lo habilita en el cliente.
    const permiso = await request(servidor).patch(`/api/v1/clientes/${clienteId}`).set('Cookie', cookies.instruccional!).send({ revisorEditaActividad: true });
    expect(permiso.body.revisorEditaActividad).toBe(true);
    const con = await put('revisor', ruta, { version: c.version, bloqueId: 'p26-actividad', datos });
    expect(con.status).toBe(200);
    expect(actividad((await curso()).documento as unknown as Doc, 'p26').interaccion!.datos.afirmaciones![0]!.texto).toEqual({ es: 'El candado se comparte entre turnos' });
    expect(await prisma.auditoria.findFirst({ where: { entidadId: cursoId, accion: 'ACTIVIDAD_EDITADA', datos: { path: ['rol'], equals: 'REVISOR_CLIENTE' } } })).toMatchObject({ datos: { pantallaId: 'p26', tipo: 'INT-07' } });
    expect((await put('revisor-otro', ruta, { version: c.version + 1, bloqueId: 'p26-actividad', datos })).status).toBe(404);
  });

  it('SUP-475 · CP-393 · unas tarjetas se cambian por ordenar pasos y la pantalla queda sin los textos de las tarjetas', async () => {
    const ruta = `/cursos/${cursoId}/pantallas/p15/actividad`;
    const doc = structuredClone((await curso()).documento) as unknown as Doc;
    const p = pantalla(doc, 'p15') as Doc['modulos'][0]['capsulas'][0]['pantallas'][0] & { disposicion: string; disparadores?: unknown[] };
    const etapas = ['Registro', 'Compra', 'Cierre'].map((es, i) => ({ id: `p15-t${i}`, frente: { texto: { es } }, reverso: { texto: { es: `Paso ${i + 1}` } } }));
    Object.assign(actividad(doc, 'p15').interaccion!, { tipo: 'INT-04', modo: 'formativa', datos: { tarjetas: etapas } });
    p.disposicion = 'lista';
    p.bloques.push({ id: 'p15-extra', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Observa las tarjetas' }, origen: { tipo: 'ia', revisado: false } } as unknown as Bloque);
    p.disparadores = [{ id: 'd1', cuando: { evento: 'tiempo', segundo: 2 }, accion: { tipo: 'mostrar', elementoId: 'p15-extra' } }];
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: doc as object } });
    const c = await curso();
    const pasos = { pasos: etapas.map((e) => ({ id: e.id, contenido: e.frente })) };
    // Solo desde tarjetas.
    expect((await put('instruccional', `/cursos/${cursoId}/pantallas/p26/actividad`, { version: c.version, bloqueId: 'p26-actividad', tipo: 'INT-03', datos: pasos })).body.codigo).toBe('CONVERSION_NO_PERMITIDA');
    const r = await put('instruccional', ruta, { version: c.version, bloqueId: 'p15-actividad', tipo: 'INT-03', instruccion: { es: 'Arrastra los pasos' }, datos: pasos });
    expect(r.body).toMatchObject({ version: c.version + 1, estado: 'borrador' });
    const nueva = pantalla((await curso()).documento as unknown as Doc, 'p15') as typeof p & { plantilla: string };
    expect(nueva.disposicion).toBe('ordenar');
    expect(nueva.plantilla).toMatch(/-ordenar$/);
    expect(nueva.disparadores).toBeUndefined();
    expect(nueva.bloques.filter((b) => b.tipo === 'texto').map((b) => (b as unknown as { rol: string }).rol)).toEqual(['titulo']);
    expect(nueva.bloques.find((b) => b.tipo === 'interaccion')!.interaccion).toMatchObject({ tipo: 'INT-03', instruccion: { es: 'Arrastra los pasos' }, datos: pasos });
  });

  it('HU-1829 · la decisión se convierte en diálogo solo en una pantalla con personaje', async () => {
    let c = await curso();
    const ruta = `/cursos/${cursoId}/pantallas/p17/actividad`;
    const decision = actividad(c.documento as unknown as Doc, 'p17').interaccion!.datos as unknown as DatosDecision;
    const sinAna = await put('instruccional', ruta, { version: c.version, bloqueId: 'p17-actividad', tipo: 'INT-09', datos: decisionADialogo(decision) });
    expect(sinAna.status).toBe(422);
    expect(sinAna.body.codigo).toBe('SIN_PERSONAJE');
    const quiz = actividad(c.documento as unknown as Doc, 'p28').interaccion!.datos;
    expect((await put('instruccional', `/cursos/${cursoId}/pantallas/p28/actividad`, { version: c.version, bloqueId: 'p28-actividad', tipo: 'INT-09', datos: quiz })).body.codigo).toBe('CONVERSION_NO_PERMITIDA');
    // Ana entra en la pantalla de la decisión.
    const doc = structuredClone(c.documento) as unknown as Doc;
    pantalla(doc, 'p17').bloques.push({ ...structuredClone(pantalla(doc, 'p09').bloques.find((b) => b.tipo === 'personaje')!), id: 'p17-ana' });
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: doc as object } });
    c = await curso();
    const r = await put('instruccional', ruta, { version: c.version, bloqueId: 'p17-actividad', tipo: 'INT-09', datos: decisionADialogo(decision, 'p17-ana') });
    expect(r.status).toBe(200);
    const b = actividad((await curso()).documento as unknown as Doc, 'p17');
    expect(b.interaccion).toMatchObject({ tipo: 'INT-09', modo: 'formativa', datos: { personajeId: 'p17-ana', inicioId: decision.inicioId } });
    expect(await prisma.auditoria.findFirst({ where: { entidadId: cursoId, accion: 'ACTIVIDAD_EDITADA', datos: { path: ['tipo'], equals: 'INT-09' } } })).toMatchObject({ datos: { pantallaId: 'p17' } });
  });

  it('ADR-029 · CP-326 · una actividad formativa se cambia por una sopa de letras; una evaluación con nota, no', async () => {
    let c = await curso();
    const palabras = [
      { id: 'p26-w1', texto: { es: 'Candado' }, pista: { es: 'Asegura el bloqueo' } },
      { id: 'p26-w2', texto: { es: 'Energía' } },
      { id: 'p26-w3', texto: { es: 'Etiqueta' } },
    ];
    const sumativa = await put('instruccional', `/cursos/${cursoId}/pantallas/p28/actividad`, { version: c.version, bloqueId: 'p28-actividad', tipo: 'INT-10', datos: { palabras } });
    expect(sumativa.status).toBe(422);
    expect(sumativa.body.codigo).toBe('SOPA_SOLO_FORMATIVA');
    const ruta = `/cursos/${cursoId}/pantallas/p26/actividad`;
    const mal = await put('instruccional', ruta, { version: c.version, bloqueId: 'p26-actividad', tipo: 'INT-10', datos: { palabras: [...palabras.slice(0, 2), { id: 'p26-w3', texto: { es: 'Cero energía' } }] } });
    expect(mal.status).toBe(422);
    expect(mal.body).toMatchObject({ codigo: 'ACTIVIDAD_NO_VALIDA', mensaje: 'La palabra 3 debe ser una sola palabra, solo con letras (sin espacios, guiones ni cifras)' });
    c = await curso();
    const r = await put('instruccional', ruta, { version: c.version, bloqueId: 'p26-actividad', tipo: 'INT-10', instruccion: { es: 'Encuentra las palabras del bloqueo' }, datos: { palabras } });
    expect(r.status).toBe(200);
    const doc = (await curso()).documento as unknown as Doc;
    expect(actividad(doc, 'p26').interaccion).toMatchObject({ tipo: 'INT-10', modo: 'formativa', instruccion: { es: 'Encuentra las palabras del bloqueo' }, datos: { palabras } });
    expect(pantalla(doc, 'p26').estado).toBe('borrador');
    // Ya es sopa: se sigue editando con el mismo formulario.
    const otra = await put('instruccional', ruta, { version: r.body.version, bloqueId: 'p26-actividad', datos: { palabras: [...palabras, { id: 'p26-w4', texto: { es: 'Verificar' } }] } });
    expect(otra.status).toBe(200);
  });
});
