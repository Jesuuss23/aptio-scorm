// HU-1901 · CP-199 · Videos cortos para redes (IA-24): pedir el guion (con la duración), listarlo, no aplicarlo al curso, y
// exportar el video corto con el guion revisado y su formato, contra PostgreSQL real. La cola es un doble; la propuesta se
// guarda como lo hace el worker, con la salida grabada de LOTO.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DatosTrabajo } from '@aptio/colas';
import { hashearClave, prisma, Rol } from '@aptio/db';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { ColasService } from '../src/trabajos/colas.service.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;
const leer = (ruta: string) => JSON.parse(readFileSync(new URL(`../../../packages/ai/casos/loto/${ruta}`, import.meta.url), 'utf8'));
const loto = () => leer('curso-esperado-es.json');
const SALIDA = leer('salidas/X-IA-24-video-corto.json');
const MITO = leer('salidas/X-IA-24-video-corto-mito-realidad.json');
const HISTORIA = leer('salidas/X-IA-24-video-corto-historia.json');
const GUION = { titulo: SALIDA.titulo, gancho: SALIDA.gancho, cierre: SALIDA.cierre, escenas: SALIDA.escenas.map((e: { pantallaId: string; rotulo: string | null }) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo })) };

describe.skipIf(!hayBase && !process.env.CI)('videos cortos para redes (HU-1901)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let cursoId: string;
  const cookies: Record<string, string> = {};
  const encolados: { cola: string; datos: DatosTrabajo }[] = [];
  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
    patch: (ruta: string, datos: object) => request(servidor).patch(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });
  const curso = () => prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });
  /** Lo que guarda el worker al terminar IA-24. */
  const propuesta = async () => {
    const c = await curso();
    const cambios = { duracionObjetivoS: 45, guion: GUION, motivos: Object.fromEntries(SALIDA.escenas.map((e: { pantallaId: string; motivo: string }) => [e.pantallaId, e.motivo])), duracionS: 42.9, huella: null };
    return prisma.propuesta.create({ data: { cursoId, pantallaId: null, tipo: 'video-corto', titulo: 'Video corto: 6 pantallas, 43 s', descripcion: SALIDA.resumen, cambios: cambios as object, versionBase: c.version } });
  };

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org corto', slug: `corto-${sufijo}` } })).id;
    const cliente = await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina', idiomas: ['es'] } });
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId: orgId, hashClave, emailVerificado: true, ...extra } });
    const di = await crear('instruccional', Rol.DISENADOR_INSTRUCCIONAL);
    await crear('productor', Rol.PRODUCTOR);
    await crear('revisor', Rol.REVISOR_CLIENTE, { clienteId: cliente.id });
    const otraOrg = await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `corto-otra-${sufijo}` } });
    await prisma.usuario.create({ data: { nombre: 'ajeno', email: correo('ajeno'), rol: Rol.PRODUCTOR, organizacionId: otraOrg.id, hashClave, emailVerificado: true } });
    const proyectoId = (await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId: cliente.id, nombre: 'Bloqueo y etiquetado', creadoPorId: di.id } })).id;
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId, versionEsquema: '0.2.0', documento: loto(), version: 12 } })).id;
    await prisma.cursoVersion.create({ data: { cursoId, version: 12, documento: loto(), motivo: 'generación' } });
    const colas = { encolar: async (cola: string, datos: DatosTrabajo) => void encolados.push({ cola, datos }), encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['instruccional', 'productor', 'revisor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });
  beforeEach(() => void encolados.splice(0));

  afterAll(async () => {
    await app?.close();
    const orgs = (await prisma.organizacion.findMany({ where: { slug: { endsWith: sufijo } } })).map((o) => o.id);
    await prisma.exportacion.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.usuario.deleteMany({ where: { email: { endsWith: `-${sufijo}@prueba.test` } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.organizacion.deleteMany({ where: { id: { in: orgs } } });
  });

  it('CP-199 · pedir encola IA-24 con la duración; sin pantallas con voz, 422; el revisor y otra organización no', async () => {
    const ruta = `/cursos/${cursoId}/propuestas`;
    const r = await como('productor').post(ruta, { tipo: 'video-corto', duracionObjetivoS: 60 });
    expect(r.status).toBe(202);
    expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: r.body.id, organizacionId: orgId, tarea: 'IA-24', propuesta: { cursoId, tipo: 'video-corto', duracionObjetivoS: 60, plantilla: 'libre' } } }]);
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ estado: 'EN_COLA', tarea: 'IA-24' });
    encolados.splice(0);
    // Sin duración, 45 s; una duración que no se ofrece, 422.
    expect((await como('productor').post(ruta, { tipo: 'video-corto' })).status).toBe(202);
    expect(encolados[0]!.datos.propuesta).toEqual({ cursoId, tipo: 'video-corto', duracionObjetivoS: 45, plantilla: 'libre' });
    encolados.splice(0);
    expect((await como('productor').post(ruta, { tipo: 'video-corto', duracionObjetivoS: 50 })).status).toBe(422);
    expect((await como('revisor').post(ruta, { tipo: 'video-corto' })).status).toBe(403);
    expect((await como('ajeno').post(ruta, { tipo: 'video-corto' })).status).toBe(404);
    // Sin voz en ninguna pantalla no hay video que armar.
    const antes = (await curso()).documento;
    const sinVoz = structuredClone(antes) as { modulos: { capsulas: { pantallas: { narracion?: unknown }[] }[] }[] };
    for (const m of sinVoz.modulos) for (const k of m.capsulas) for (const p of k.pantallas) delete p.narracion;
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: sinVoz as object } });
    expect((await como('productor').post(ruta, { tipo: 'video-corto' })).body).toMatchObject({ codigo: 'SIN_PANTALLAS_VIDEO' });
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: antes as object } });
    expect(encolados).toHaveLength(0);
  });

  it('el guion se lista con sus motivos y no se aplica al curso', async () => {
    const p = await propuesta();
    const lista = await como('productor').get(`/cursos/${cursoId}/propuestas?estado=PENDIENTE`);
    expect(lista.body.find((x: { id: string }) => x.id === p.id)).toMatchObject({
      tipo: 'video-corto', pantallaId: null, cambios: [], videoCorto: { duracionObjetivoS: 45, duracionS: 42.9, guion: GUION, motivos: { p04: SALIDA.escenas[0].motivo } },
    });
    const r = await como('productor').post(`/propuestas/${p.id}/aplicar`, {});
    expect({ status: r.status, codigo: r.body.codigo }).toEqual({ status: 422, codigo: 'NO_APLICABLE' });
    expect(await prisma.propuesta.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'PENDIENTE' });
  });

  it('exportar VIDEO_CORTO guarda el guion revisado y el formato; sin guion, con un guion que no vale o bilingüe, 422', async () => {
    const ruta = `/cursos/${cursoId}/exportaciones`;
    const revisado = { ...GUION, gancho: '  ¿Apagaste la máquina?  ', escenas: [...GUION.escenas.slice(0, 5), { pantallaId: 'p19', rotulo: ' ' }] };
    const r = await como('productor').post(ruta, { formato: 'VIDEO_CORTO', perfilLms: 'moodle', videoCorto: { relacion: '9:16', guion: revisado } });
    expect({ status: r.status, body: r.body }).toMatchObject({ status: 202, body: { formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 12, estado: 'EN_COLA', relacion: '9:16' } });
    expect(encolados).toEqual([{ cola: 'export', datos: { trabajoId: r.body.id, organizacionId: orgId, tarea: 'EXPORTAR' } }]);
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({
      formato: 'VIDEO_CORTO', incluirDiagnostico: false,
      opciones: { relacion: '9:16', guion: { ...revisado, gancho: '¿Apagaste la máquina?', escenas: [...GUION.escenas.slice(0, 5), { pantallaId: 'p19', rotulo: null }] } },
    });
    encolados.splice(0);
    const pedir = (datos: object) => como('productor').post(ruta, { formato: 'VIDEO_CORTO', ...datos });
    expect((await pedir({})).body).toMatchObject({ codigo: 'GUION_REQUERIDO' });
    const conActividad = await pedir({ videoCorto: { relacion: '1:1', guion: { ...GUION, escenas: [...GUION.escenas, { pantallaId: 'p07', rotulo: null }] } } });
    expect({ status: conActividad.status, codigo: conActividad.body.codigo, mensaje: conActividad.body.mensaje }).toMatchObject({ status: 422, codigo: 'GUION_NO_VALIDO', mensaje: expect.stringContaining('«p07» no puede ir en el video') });
    const corto = await pedir({ videoCorto: { relacion: '16:9', guion: { ...GUION, escenas: GUION.escenas.slice(0, 2) } } });
    expect(corto.body).toMatchObject({ codigo: 'GUION_NO_VALIDO', mensaje: expect.stringContaining('debe durar de 30 a 90 s') });
    expect((await pedir({ videoCorto: { relacion: '4:3', guion: GUION } })).status).toBe(422);
    expect((await pedir({ videoCorto: { relacion: '9:16', guion: { ...GUION, gancho: 'x'.repeat(81) } } })).status).toBe(422);
    expect((await pedir({ modoIdioma: 'mismo-paquete', videoCorto: { relacion: '9:16', guion: GUION } })).body).toMatchObject({ codigo: 'IDIOMA_NO_DISPONIBLE' });
    // Se exporta, no se valida antes.
    expect((await como('productor').post(`/cursos/${cursoId}/validar`, { formato: 'VIDEO_CORTO' })).body).toMatchObject({ codigo: 'FORMATO_NO_DISPONIBLE' });
    expect((await como('revisor').post(ruta, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: GUION } })).status).toBe(403);
    expect(encolados).toHaveLength(0);
  });

  it('CP-203 · HU-1902 · pedir con una plantilla la encola; la propuesta la devuelve; al exportar se comprueban sus reglas', async () => {
    const ruta = `/cursos/${cursoId}/propuestas`;
    const r = await como('productor').post(ruta, { tipo: 'video-corto', duracionObjetivoS: 30, plantilla: 'mito-realidad' });
    expect(r.status).toBe(202);
    expect(encolados[0]!.datos.propuesta).toEqual({ cursoId, tipo: 'video-corto', duracionObjetivoS: 30, plantilla: 'mito-realidad' });
    encolados.splice(0);
    expect((await como('productor').post(ruta, { tipo: 'video-corto', plantilla: 'noticia' })).status).toBe(422);
    // Lo que guarda el worker con la plantilla: la lista la devuelve en `videoCorto.plantilla` y en el guion.
    const guion = { plantilla: 'mito-realidad', titulo: MITO.titulo, gancho: MITO.gancho, cierre: MITO.cierre, escenas: MITO.escenas.map((e: { pantallaId: string; rotulo: string | null }) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo })) };
    const c = await curso();
    const p = await prisma.propuesta.create({ data: { cursoId, pantallaId: null, tipo: 'video-corto', titulo: 'Video corto · Mito o realidad: 5 pantallas, 37 s', descripcion: MITO.resumen, cambios: { duracionObjetivoS: 30, plantilla: 'mito-realidad', guion, motivos: {}, duracionS: 37.09, huella: null }, versionBase: c.version } });
    const lista = await como('productor').get(`${ruta}?estado=PENDIENTE`);
    expect(lista.body.find((x: { id: string }) => x.id === p.id)).toMatchObject({ videoCorto: { plantilla: 'mito-realidad', guion } });
    // Al exportar: el guion con su plantilla se guarda; si ya no la sigue, 422 GUION_NO_VALIDO con la regla.
    const exp = `/cursos/${cursoId}/exportaciones`;
    const ok = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '1:1', guion } });
    expect(ok.status).toBe(202);
    expect((await prisma.exportacion.findUniqueOrThrow({ where: { id: ok.body.id } })).opciones).toMatchObject({ relacion: '1:1', guion: { plantilla: 'mito-realidad' } });
    encolados.splice(0);
    const sinMito = { ...guion, escenas: guion.escenas.map((e: { pantallaId: string; rotulo: string | null }, i: number) => (i === 0 ? { ...e, rotulo: 'Apagar no basta' } : e)) };
    const mal = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '1:1', guion: sinMito } });
    expect({ status: mal.status, codigo: mal.body.codigo, mensaje: mal.body.mensaje }).toEqual({ status: 422, codigo: 'GUION_NO_VALIDO', mensaje: 'Mito o realidad: el rótulo de la primera pantalla empieza con «Mito»' });
    // Sin la plantilla, el mismo guion vale («libre»); una plantilla que no existe, 422.
    expect((await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '1:1', guion: { ...sinMito, plantilla: 'libre' } } })).status).toBe(202);
    expect((await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '1:1', guion: { ...guion, plantilla: 'noticia' } } })).status).toBe(422);
    const ultima = await prisma.exportacion.findFirstOrThrow({ where: { cursoId, formato: 'VIDEO_CORTO' }, orderBy: { creadoEn: 'desc' } });
    expect((ultima.opciones as { guion: object }).guion).not.toHaveProperty('plantilla');
    encolados.splice(0);
  });

  it('ADR-027 fase 4 · la historia con su llamado a la acción se guarda limpia; un llamado que no vale, 422', async () => {
    const exp = `/cursos/${cursoId}/exportaciones`;
    const guion = { plantilla: 'historia', titulo: HISTORIA.titulo, gancho: HISTORIA.gancho, cierre: HISTORIA.cierre, escenas: HISTORIA.escenas.map((e: { pantallaId: string; rotulo: string | null }) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo })) };
    const ok = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, llamado: { texto: '  Inscríbete en el curso  ', enlace: ' ', posicion: 'medio' } } } });
    expect(ok.status).toBe(202);
    expect((await prisma.exportacion.findUniqueOrThrow({ where: { id: ok.body.id } })).opciones).toMatchObject({ guion: { plantilla: 'historia', llamado: { texto: 'Inscríbete en el curso', posicion: 'medio' } } });
    expect(((await prisma.exportacion.findUniqueOrThrow({ where: { id: ok.body.id } })).opciones as { guion: { llamado: object } }).guion.llamado).not.toHaveProperty('enlace');
    encolados.splice(0);
    expect((await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, llamado: { texto: 'Inscríbete', posicion: 'arriba' } } } })).status).toBe(422);
    expect((await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, llamado: { texto: 'x'.repeat(61), posicion: 'final' } } } })).status).toBe(422);
    const vacio = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, llamado: { texto: ' ', posicion: 'final' } } } });
    expect({ status: vacio.status, codigo: vacio.body.codigo, mensaje: vacio.body.mensaje }).toEqual({ status: 422, codigo: 'GUION_NO_VALIDO', mensaje: 'Falta el texto del llamado a la acción' });
    const sinRotulo = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, escenas: guion.escenas.slice(0, 2) } } });
    expect(sinRotulo.body.mensaje).toBe('Historia: lleva al menos 3 pantallas (el problema, lo que pasa y cómo lo resuelve)');
    expect(encolados).toHaveLength(0);
  });

  it('CP-316 · la historia con voz nueva pide confirmar su costo; confirmado, se guarda con las narraciones', async () => {
    const exp = `/cursos/${cursoId}/exportaciones`;
    const guion = { plantilla: 'historia', voz: 'historia', titulo: HISTORIA.titulo, gancho: HISTORIA.gancho, cierre: HISTORIA.cierre, escenas: HISTORIA.escenas.map((e: { pantallaId: string; rotulo: string; narracion: string }) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo, narracion: `  ${e.narracion}  ` })) };
    const caracteres = HISTORIA.escenas.reduce((x: number, e: { narracion: string }) => x + e.narracion.length, 0);
    const usd = Math.round(caracteres * 16) / 1_000_000;
    const sin = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion } });
    expect({ status: sin.status, codigo: sin.body.codigo, mensaje: sin.body.mensaje }).toEqual({ status: 422, codigo: 'COSTO_SIN_CONFIRMAR', mensaje: `Confirma el costo de la voz nueva de la historia: US$ ${usd.toFixed(4)}` });
    expect((await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion, confirmaCostoUsd: usd / 2 } })).body.codigo).toBe('COSTO_SIN_CONFIRMAR');
    expect(encolados).toHaveLength(0);
    const ok = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion, confirmaCostoUsd: usd } });
    expect(ok.status).toBe(202);
    const guardado = (await prisma.exportacion.findUniqueOrThrow({ where: { id: ok.body.id } })).opciones as { guion: { voz: string; escenas: { narracion: string }[] } };
    expect(guardado.guion.voz).toBe('historia');
    expect(guardado.guion.escenas[0]!.narracion).toBe(HISTORIA.escenas[0].narracion);
    encolados.splice(0);
    // Sin narración en una pantalla no vale; con la voz del curso no hay costo que confirmar.
    const falta = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, escenas: guion.escenas.map((e: object, i: number) => (i === 0 ? { ...e, narracion: '' } : e)) }, confirmaCostoUsd: usd } });
    expect(falta.body).toMatchObject({ codigo: 'GUION_NO_VALIDO', mensaje: 'Con la voz nueva, cada pantalla lleva su narración (falta en «p09»)' });
    const curso = await como('productor').post(exp, { formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { ...guion, voz: 'curso' } } });
    expect(curso.status).toBe(202);
    expect(((await prisma.exportacion.findUniqueOrThrow({ where: { id: curso.body.id } })).opciones as { guion: object }).guion).not.toHaveProperty('voz');
    encolados.splice(0);
  });
});
