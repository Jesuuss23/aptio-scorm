// HU-1202 · Exportar SCORM 1.2 (M12) contra PostgreSQL, Redis y S3 de LocalStack reales: 202 con el trabajo en la cola
// `export`, 422 si el curso no cumple el esquema o el formato no está disponible, 403 al revisor del cliente, historial
// y descarga firmada solo cuando terminó. Se salta sin DATABASE_URL o sin S3, salvo en CI.
// HU-1201 · CP-090 · Validar antes de exportar: un paquete de 300 MB advierte con alternativas y se exporta igual (202).
// HU-1203 · CP-093 · HTML se exporta (202) y se valida sin límite de subida; SCORM 2004 sigue en 422.
// HU-0804 · ES + EN en el mismo paquete: 202 con todo el inglés escrito; sin él, validar lo dice y exportar responde 422.
// HU-1205 · CP-095 · KIT_GAMIFICACION: 202 en la cola export con el LMS pedido o, sin él, el del cliente; con ES + EN no
// exige el inglés; RBAC de M14 y aislamiento por organización en la descarga; SCORM 2004 sigue en 422.
// HU-1815 · SCORM12_DINAMICO: valida sin límite de peso, se exporta, y las rutas sin sesión del envoltorio sirven datos,
// reproductor, fuentes y recursos con CORS abierto; desactivar la publicación lo corta.
// HU-1816 · CP-181 · VIDEO: valida como HTML con la duración y el peso estimados y el aviso; se exporta (202) en un solo
// idioma, con perfil generico y sin diagnóstico; con ES + EN responde 422 IDIOMA_NO_DISPONIBLE.
import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Almacen, configDesdeEnv, prepararAlmacen } from '@aptio/almacen';
import { crearCola, TAREA_EXPORTAR } from '@aptio/colas';
import { construirKitGamificacion } from '@aptio/exporters';
import JSZip from 'jszip';
import { hashearClave, prisma, Rol } from '@aptio/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const hayS3 = await fetch(`${process.env.AWS_ENDPOINT}/_localstack/health`).then((r) => r.ok).catch(() => false);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;
process.env.COLAS_PREFIJO = `prueba-exportar-${sufijo}`;
const loto = () => JSON.parse(readFileSync(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));
/** LOTO con cada texto en inglés («[EN] …»). */
const lotoTraducido = () => {
  const curso = loto();
  const visitar = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(visitar); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (typeof o.es === 'string' && Object.keys(o).every((k) => k === 'es' || k === 'en')) { o.en = `[EN] ${o.es}`; return; }
    // Los subtítulos de un video son ids por idioma, no textos.
    Object.entries(o).forEach(([k, x]) => k !== 'subtitulos' && visitar(x));
  };
  visitar(curso);
  return curso;
};

describe.skipIf((!hayBase || !hayS3) && !process.env.CI)('exportar SCORM 1.2 (HU-1202)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let clienteId: string;
  let cursoId: string;
  let proyectoId: string;
  const cookies: Record<string, string> = {};
  const almacen = new Almacen(configDesdeEnv());
  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });

  beforeAll(async () => {
    await prepararAlmacen(almacen, ['http://localhost:5173']);
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org exportar', slug: `exportar-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina', idiomas: ['es'] } })).id;
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId: orgId, hashClave, emailVerificado: true, ...extra } });
    const di = await crear('instruccional', Rol.DISENADOR_INSTRUCCIONAL);
    await crear('productor', Rol.PRODUCTOR);
    await crear('grafico', Rol.DISENADOR_GRAFICO);
    await crear('revisor', Rol.REVISOR_CLIENTE, { clienteId });
    proyectoId = (await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo y etiquetado', creadoPorId: di.id } })).id;
    cursoId = (await prisma.curso.create({ data: { organizacionId: orgId, proyectoId, versionEsquema: '0.2.0', documento: loto(), version: 7 } })).id;
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['instruccional', 'productor', 'grafico', 'revisor']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    const cola = crearCola('export');
    await cola.obliterate({ force: true });
    await cola.close();
    await prisma.proyecto.deleteMany({ where: { organizacionId: orgId } });
    await prisma.piezaAudio.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { email: { endsWith: `-${sufijo}@prueba.test` } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.deleteMany({ where: { id: orgId } });
  });

  it('CP-091 · exportar responde 202 con la exportación en cola, ligada a la versión, y encola EXPORTAR en la cola export', async () => {
    const r = await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12', perfilLms: 'moodle' });
    expect({ status: r.status, body: r.body }).toMatchObject({ status: 202 });
    expect(r.body).toMatchObject({ cursoId, formato: 'SCORM12', perfilLms: 'moodle', modoIdioma: 'unico', versionCurso: 7, estado: 'EN_COLA', bytes: null, descargaUrl: null });
    const trabajo = await crearCola('export').getJob(r.body.id);
    expect(trabajo?.data).toEqual({ trabajoId: r.body.id, organizacionId: orgId, tarea: TAREA_EXPORTAR });
    expect(trabajo?.name).toBe(TAREA_EXPORTAR);

    // Sin perfil, Genérico; producción también exporta, y cada exportación es nueva (RN-12-4).
    const otra = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12' });
    expect(otra.status).toBe(202);
    expect(otra.body).toMatchObject({ perfilLms: 'generico', versionCurso: 7 });
    expect(otra.body.id).not.toBe(r.body.id);
  });

  it('HU-1203 · CP-093 · exportar HTML responde 202 en la cola export, con perfil generico y sin modo diagnóstico', async () => {
    const r = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'HTML', perfilLms: 'moodle', incluirDiagnostico: true });
    expect({ status: r.status, body: r.body }).toMatchObject({ status: 202, body: { cursoId, formato: 'HTML', perfilLms: 'generico', versionCurso: 7, estado: 'EN_COLA' } });
    expect((await crearCola('export').getJob(r.body.id))?.data).toEqual({ trabajoId: r.body.id, organizacionId: orgId, tarea: TAREA_EXPORTAR });
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ formato: 'HTML', perfilLms: 'generico', incluirDiagnostico: false });
    expect((await como('grafico').post(`/cursos/${cursoId}/exportaciones`, { formato: 'HTML' })).status).toBe(403);
  });

  it('422 si el formato no está disponible, si se pide otro modo de idioma o si el curso no cumple el esquema', async () => {
    const scorm2004 = await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM2004' });
    expect(scorm2004.status).toBe(422);
    expect(scorm2004.body.codigo).toBe('FORMATO_NO_DISPONIBLE');
    expect((await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'ZIP' })).status).toBe(422);
    const separados = await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12', modoIdioma: 'separados' });
    expect({ status: separados.status, codigo: separados.body.codigo }).toEqual({ status: 422, codigo: 'IDIOMA_NO_DISPONIBLE' });

    const roto = loto();
    delete roto.seguimiento;
    const malo = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: (await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Roto', creadoPorId: (await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } })).id } })).id, versionEsquema: '0.2.0', documento: roto } });
    const antes = await prisma.exportacion.count({ where: { cursoId: malo.id } });
    const r = await como('instruccional').post(`/cursos/${malo.id}/exportaciones`, { formato: 'SCORM12' });
    expect(r.status).toBe(422);
    expect(r.body.codigo).toBe('ESQUEMA_NO_VALIDO');
    expect(r.body.detalles.length).toBeGreaterThan(0);
    expect(await prisma.exportacion.count({ where: { cursoId: malo.id } })).toBe(antes);
  });

  it('HU-0804 · ES + EN: sin el inglés, validar lo cuenta en 200 y exportar responde 422 TRADUCCION_INCOMPLETA', async () => {
    const v = await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'SCORM12', modoIdioma: 'mismo-paquete' });
    expect(v.status).toBe(200);
    expect(v.body.modoIdioma).toBe('mismo-paquete');
    const { total } = v.body.textosIngles;
    expect(v.body.textosIngles).toEqual({ traducidos: 0, total });
    expect(total).toBeGreaterThan(0);
    expect(v.body.errores).toContain(`Faltan ${total} textos en inglés: tradúcelos en Idiomas`);
    const antes = await prisma.exportacion.count({ where: { cursoId } });
    const r = await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12', modoIdioma: 'mismo-paquete' });
    expect({ status: r.status, codigo: r.body.codigo, mensaje: r.body.mensaje }).toEqual({ status: 422, codigo: 'TRADUCCION_INCOMPLETA', mensaje: `Faltan ${total} textos en inglés: tradúcelos en Idiomas` });
    expect(await prisma.exportacion.count({ where: { cursoId } })).toBe(antes);
    // Con un idioma, el mismo curso valida sin errores y sin conteo de inglés.
    const unico = await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'SCORM12' });
    expect(unico.body).toMatchObject({ modoIdioma: 'unico', textosIngles: null, errores: [] });
  });

  it('HU-2017 · CP-272 · validar trae la lista de control y marca los restos de otro curso del mismo cliente, sin bloquear', async () => {
    const di = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
    await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Trabajo en altura', creadoPorId: di.id } });
    const doc = loto();
    doc.modulos[0].capsulas[0].pantallas[0].titulo.es = 'Bienvenida al curso Trabajo en altura';
    const p = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Con restos', creadoPorId: di.id } });
    const conRestos = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: p.id, versionEsquema: '0.2.0', documento: doc } });
    const v = await como('instruccional').post(`/cursos/${conRestos.id}/validar`, { formato: 'SCORM12' });
    expect(v.status).toBe(200);
    expect(v.body.errores).toEqual([]);
    expect(v.body.listaControl.map((i: { id: string }) => i.id)).toEqual(['nota', 'interacciones', 'suspend-data', 'sin-sonido-automatico', 'peso-medios', 'restos-otros-cursos', 'tipografias', 'subtitulos', 'privacidad']);
    const restos = v.body.listaControl.find((i: { id: string }) => i.id === 'restos-otros-cursos');
    expect(restos).toMatchObject({ estado: 'falla', detalle: 'Aparecen títulos de otros cursos del cliente: «Trabajo en altura».', arreglo: expect.stringContaining('reemplázalos') });
    // El curso original no tiene restos de ningún otro curso del cliente.
    const limpio = await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'SCORM12' });
    expect(limpio.body.listaControl.find((i: { id: string }) => i.id === 'restos-otros-cursos').estado).toBe('ok');
  });

  it('HU-0804 · ES + EN con todo traducido: validar sin errores (los desbordes advierten) y exportar SCORM 1.2 y HTML en 202', async () => {
    const di = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
    const p = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Bilingüe', creadoPorId: di.id } });
    const bilingue = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: p.id, versionEsquema: '0.2.0', documento: lotoTraducido(), version: 3 } });
    await prisma.traduccion.create({ data: { cursoId: bilingue.id, ruta: '/metadatos/titulo', idioma: 'en', textoOrigenHash: 'x', estado: 'DESBORDE' } });
    for (const formato of ['SCORM12', 'HTML']) {
      const v = await como('instruccional').post(`/cursos/${bilingue.id}/validar`, { formato, modoIdioma: 'mismo-paquete' });
      expect(v.status).toBe(200);
      expect(v.body.errores).toEqual([]);
      expect(v.body.textosIngles.traducidos).toBe(v.body.textosIngles.total);
      expect(v.body.advertencias).toContain('1 texto en inglés no cabe en su espacio (Desborde): revísalos en Idiomas.');
      expect(v.body.advertencias).toContain('Sin voz en inglés en 30 pantallas: en inglés esas pantallas muestran la narración como texto. Genérala en Idiomas.');
      const r = await como('instruccional').post(`/cursos/${bilingue.id}/exportaciones`, { formato, modoIdioma: 'mismo-paquete' });
      expect({ status: r.status, body: r.body }).toMatchObject({ status: 202, body: { formato, modoIdioma: 'mismo-paquete', versionCurso: 3, estado: 'EN_COLA' } });
    }
  });

  it('el revisor del cliente y el diseñador gráfico no exportan (403); el revisor tampoco ve el historial', async () => {
    expect((await como('revisor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12' })).status).toBe(403);
    expect((await como('grafico').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12' })).status).toBe(403);
    expect((await como('revisor').get(`/cursos/${cursoId}/exportaciones`)).status).toBe(403);
    expect((await como('grafico').get(`/cursos/${cursoId}/exportaciones`)).status).toBe(200);
  });

  it('el historial va de la más nueva a la más antigua y la descarga firmada aparece solo al terminar', async () => {
    const pedida = await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12' });
    const enCola = await como('instruccional').get(`/exportaciones/${pedida.body.id}`);
    expect(enCola.body).toMatchObject({ estado: 'EN_COLA', descargaUrl: null, nombreArchivo: null });

    // Lo que deja el worker: el ZIP en S3 como recurso PAQUETE y la exportación COMPLETADO.
    const recursoId = randomUUID();
    const claveS3 = `org/${orgId}/${clienteId}/${recursoId}`;
    const zip = new Uint8Array([0x50, 0x4b, 0x05, 0x06, ...new Array(18).fill(0)]);
    await almacen.subir(claveS3, zip, 'application/zip');
    await prisma.recurso.create({ data: { id: recursoId, organizacionId: orgId, clienteId, proyectoId, tipo: 'PAQUETE', origen: 'GENERADO', claveS3, mime: 'application/zip', bytes: BigInt(zip.byteLength), hash: 'x', nombre: 'bloqueo-y-etiquetado-scorm12-v7.zip' } });
    await prisma.exportacion.update({ where: { id: pedida.body.id }, data: { estado: 'COMPLETADO', recursoId, bytes: BigInt(zip.byteLength), informe: { errores: [], advertencias: ['Falta el archivo de «p01-es.mp3»: el paquete muestra su texto alternativo.'] } } });

    const lista = await como('grafico').get(`/cursos/${cursoId}/exportaciones`);
    expect(lista.status).toBe(200);
    expect(lista.body[0]).toMatchObject({ id: pedida.body.id, estado: 'COMPLETADO', bytes: 22, nombreArchivo: 'bloqueo-y-etiquetado-scorm12-v7.zip', descargaUrl: null });
    expect(lista.body.map((e: { creadoEn: string }) => e.creadoEn)).toEqual([...lista.body.map((e: { creadoEn: string }) => e.creadoEn)].sort().reverse());

    const lista2 = await como('instruccional').get(`/exportaciones/${pedida.body.id}`);
    expect(lista2.body).toMatchObject({ estado: 'COMPLETADO', informe: { advertencias: [expect.stringContaining('p01-es.mp3')] } });
    expect(lista2.body.descargaUrl).toMatch(/X-Amz-Expires=900/);
    const descarga = await fetch(lista2.body.descargaUrl);
    expect(descarga.status).toBe(200);
    expect(new Uint8Array(await descarga.arrayBuffer())).toEqual(zip);
  });

  it('CP-090 · con recursos de 300 MB, validar responde 200 con la advertencia y sus alternativas, y exportar sigue en 202', async () => {
    const videoId = randomUUID();
    const doc = JSON.parse(JSON.stringify(loto()).replaceAll('"vid-procedimiento"', `"${videoId}"`));
    const di = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
    const pesado = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Pesado', creadoPorId: di.id } });
    const curso = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: pesado.id, versionEsquema: '0.2.0', documento: doc, version: 2 } });
    await prisma.recurso.create({ data: { id: videoId, organizacionId: orgId, clienteId, proyectoId: pesado.id, tipo: 'VIDEO', origen: 'CLIENTE', claveS3: `org/${orgId}/${clienteId}/${videoId}`, mime: 'video/mp4', bytes: BigInt(300 * 1024 * 1024), hash: 'x', nombre: 'procedimiento.mp4' } });

    const v = await como('instruccional').post(`/cursos/${curso.id}/validar`, { formato: 'SCORM12', perfilLms: 'moodle' });
    expect(v.status).toBe(200);
    expect(v.body).toMatchObject({ errores: [], limiteMb: 100, origenLimite: 'referencia', superaLimite: true, pantallasTotal: 30, pantallasSinAprobar: 30 });
    expect(v.body.pesoEstimadoMb).toBeGreaterThanOrEqual(300);
    expect(v.body.alternativas).toHaveLength(5);
    expect(v.body.alternativas[0]).toContain('amplíe el límite de subida');
    expect(v.body.advertencias[0]).toMatch(/^El paquete pesaría unos 300(\.\d)? MB y el límite de subida del destino es 100 MB/);
    expect(v.body.recursosPesados).toEqual([{ id: videoId, nombre: 'procedimiento.mp4', bytes: 300 * 1024 * 1024 }]);
    // HU-1406 · Un video del cliente no es de IA: el paquete no lleva créditos.
    expect(v.body.creditos).toBeNull();
    expect(v.body.suspendDataCaracteres).toBeLessThanOrEqual(4096);
    // Los recursos de ejemplo del caso (ids que no son filas de Recurso) se informan como faltantes, sin error.
    expect(v.body.recursosFaltantes.length).toBeGreaterThan(0);

    // RN-12-2: nunca se bloquea por tamaño.
    expect((await como('productor').post(`/cursos/${curso.id}/exportaciones`, { formato: 'SCORM12' })).status).toBe(202);

    // Con la ficha de compatibilidad del cliente, manda su límite.
    await prisma.fichaCompatibilidad.create({ data: { clienteId, lmsNombre: 'Moodle 4.5', limiteSubidaMb: 512 } });
    const conFicha = await como('grafico').post(`/cursos/${curso.id}/validar`, { formato: 'SCORM12' });
    expect(conFicha.body).toMatchObject({ limiteMb: 512, origenLimite: 'ficha', superaLimite: false, alternativas: [] });

    // HU-1203 · En HTML no hay LMS: ni límite de subida (aunque haya ficha) ni suspend_data; el peso queda como dato.
    const html = await como('instruccional').post(`/cursos/${curso.id}/validar`, { formato: 'HTML' });
    expect(html.status).toBe(200);
    expect(html.body).toMatchObject({ formato: 'HTML', errores: [], limiteMb: null, origenLimite: null, superaLimite: false, alternativas: [], suspendDataCaracteres: null, pantallasSinAprobar: 30 });
    expect(html.body.pesoEstimadoMb).toBeGreaterThanOrEqual(300);
    expect(html.body.advertencias.some((a: string) => a.includes('límite de subida'))).toBe(false);
    await prisma.fichaCompatibilidad.deleteMany({ where: { clienteId } });
  });

  it('HU-1406 · CP-107 · validar trae la vista previa de los créditos: voz de Google e ilustración de Recraft, sin lo de `aptio`', async () => {
    const [voz, img, vtt] = [randomUUID(), randomUUID(), randomUUID()];
    const doc = JSON.parse(JSON.stringify(loto()).replaceAll('"aud-p02-es"', `"${voz}"`).replaceAll('"img-p20-faja"', `"${img}"`).replaceAll('"vtt-p03-es"', `"${vtt}"`));
    const di = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
    const p = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Con créditos', creadoPorId: di.id } });
    const curso = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: p.id, versionEsquema: '0.2.0', documento: doc, version: 1 } });
    const fila = (id: string, tipo: 'AUDIO' | 'IMAGEN' | 'SUBTITULO', proveedor: string, modelo: string, licencia: string) => ({
      id, organizacionId: orgId, clienteId, proyectoId: p.id, tipo, origen: 'GENERADO' as const, claveS3: `org/${orgId}/${id}`, mime: 'application/octet-stream', bytes: BigInt(10), hash: 'x', nombre: id, proveedor, modelo, licencia,
    });
    await prisma.recurso.createMany({ data: [
      fila(voz, 'AUDIO', 'google', 'es-US-Neural2-A', 'Google Cloud Text-to-Speech · uso comercial (servicio de pago)'),
      fila(img, 'IMAGEN', 'recraft', 'recraftv3', 'Recraft · uso comercial (plan de pago)'),
      fila(vtt, 'SUBTITULO', 'aptio', 'subtitulos-por-letras v1', 'Generado por Aptio SCORM desde el guion'),
    ] });
    const v = await como('instruccional').post(`/cursos/${curso.id}/validar`, { formato: 'HTML' });
    expect(v.status).toBe(200);
    expect(v.body.creditos).toEqual({
      aviso: 'Voz e ilustraciones generadas con IA y revisadas por Org exportar',
      filas: [
        { que: 'Voz', proveedor: 'Google', modelo: 'es-US-Neural2-A', licencia: 'Google Cloud Text-to-Speech · uso comercial (servicio de pago)' },
        { que: 'Ilustraciones', proveedor: 'Recraft', modelo: 'recraftv3', licencia: 'Recraft · uso comercial (plan de pago)' },
      ],
    });
  });

  it('validar: errores de esquema en 200, formato no disponible 422 y el revisor del cliente 403', async () => {
    const roto = loto();
    delete roto.seguimiento;
    const di = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
    const p = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId, nombre: 'Roto validar', creadoPorId: di.id } });
    const malo = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: p.id, versionEsquema: '0.2.0', documento: roto } });
    const r = await como('instruccional').post(`/cursos/${malo.id}/validar`, { formato: 'SCORM12' });
    expect(r.status).toBe(200);
    expect(r.body.errores.length).toBeGreaterThan(0);
    expect((await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'SCORM2004' })).body.codigo).toBe('FORMATO_NO_DISPONIBLE');
    expect((await como('revisor').post(`/cursos/${cursoId}/validar`, { formato: 'SCORM12' })).status).toBe(403);
    expect((await como('instruccional').post(`/cursos/${randomUUID()}/validar`, { formato: 'SCORM12' })).status).toBe(404);
  });

  it('HU-1205 · CP-095 · el kit de gamificación se exporta (202) con el LMS del cliente, se descarga y respeta RBAC y organización', async () => {
    await prisma.proyecto.update({ where: { id: proyectoId }, data: { datosTecnicos: { lms: 'Moodle 4.5 de la minera' } } });
    // Sin LMS: el de los datos técnicos del proyecto; sin modo diagnóstico.
    const r = await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'KIT_GAMIFICACION' });
    expect({ status: r.status, body: r.body }).toMatchObject({ status: 202, body: { cursoId, formato: 'KIT_GAMIFICACION', perfilLms: 'moodle', modoIdioma: 'unico', versionCurso: 7, estado: 'EN_COLA' } });
    expect((await crearCola('export').getJob(r.body.id))?.data).toEqual({ trabajoId: r.body.id, organizacionId: orgId, tarea: TAREA_EXPORTAR });
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ incluirDiagnostico: false });
    // Con LMS elegido, ese; con ES + EN no pide todo el inglés (los nombres sin inglés quedan en español).
    const chamilo = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'KIT_GAMIFICACION', perfilLms: 'chamilo', modoIdioma: 'mismo-paquete' });
    expect(chamilo.status).toBe(202);
    expect(chamilo.body).toMatchObject({ perfilLms: 'chamilo', modoIdioma: 'mismo-paquete' });
    // RBAC de M14: diseño gráfico y el revisor del cliente no lo piden; SCORM 2004 sigue sin estar disponible.
    for (const n of ['grafico', 'revisor']) expect((await como(n).post(`/cursos/${cursoId}/exportaciones`, { formato: 'KIT_GAMIFICACION' })).status).toBe(403);
    expect((await como('instruccional').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM2004' })).body.codigo).toBe('FORMATO_NO_DISPONIBLE');
    // validar sigue siendo de SCORM 1.2 y HTML.
    expect((await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'KIT_GAMIFICACION' })).status).toBe(422);

    // Lo que deja el worker: el ZIP del kit en S3 como PAQUETE y la exportación COMPLETADO.
    const kit = await construirKitGamificacion({ curso: loto(), lms: 'moodle', idioma: 'es', png: () => new Uint8Array([0x89, 0x50, 0x4e, 0x47]) });
    const recursoId = randomUUID();
    const claveS3 = `org/${orgId}/${clienteId}/${recursoId}`;
    await almacen.subir(claveS3, kit.zip, 'application/zip');
    await prisma.recurso.create({ data: { id: recursoId, organizacionId: orgId, clienteId, proyectoId, tipo: 'PAQUETE', origen: 'GENERADO', claveS3, mime: 'application/zip', bytes: BigInt(kit.zip.byteLength), hash: 'x', nombre: 'bloqueo-y-etiquetado-kit-moodle-v7.zip', proveedor: 'aptio', modelo: 'kit-gamificacion v1', licencia: 'Paquete generado por Aptio SCORM' } });
    await prisma.exportacion.update({ where: { id: r.body.id }, data: { estado: 'COMPLETADO', recursoId, bytes: BigInt(kit.zip.byteLength), informe: { errores: [], advertencias: [], lms: 'moodle', insignias: 3, archivos: 9 } } });

    const lista = await como('grafico').get(`/cursos/${cursoId}/exportaciones`);
    expect(lista.body.find((e: { id: string }) => e.id === r.body.id)).toMatchObject({ formato: 'KIT_GAMIFICACION', estado: 'COMPLETADO', nombreArchivo: 'bloqueo-y-etiquetado-kit-moodle-v7.zip' });
    expect((await como('revisor').get(`/cursos/${cursoId}/exportaciones`)).status).toBe(403);
    const ver = await como('productor').get(`/exportaciones/${r.body.id}`);
    expect(ver.body).toMatchObject({ informe: { lms: 'moodle', insignias: 3 } });
    const descarga = await fetch(ver.body.descargaUrl);
    expect(descarga.status).toBe(200);
    const zip = await JSZip.loadAsync(new Uint8Array(await descarga.arrayBuffer()));
    expect(JSON.parse(await zip.file('plan.json')!.async('string'))).toMatchObject({ lms: 'moodle', notaMinima: 70 });
    expect(zip.file('guia-moodle.html')).not.toBeNull();

    // Desde otra organización, ni el kit ni su descarga.
    const ajena = await prisma.organizacion.create({ data: { nombre: 'Otra kit', slug: `otra-kit-${sufijo}` } });
    try {
      const u = await prisma.usuario.create({ data: { nombre: 'ajeno', email: correo('ajeno-kit'), rol: Rol.DISENADOR_INSTRUCCIONAL, organizacionId: ajena.id, hashClave: await hashearClave(CLAVE), emailVerificado: true } });
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: u.email, clave: CLAVE });
      const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
      expect((await request(servidor).get(`/api/v1/exportaciones/${r.body.id}`).set('Cookie', cookie)).status).toBe(404);
      expect((await request(servidor).get(`/api/v1/cursos/${cursoId}/exportaciones`).set('Cookie', cookie)).status).toBe(404);
      expect((await request(servidor).post(`/api/v1/cursos/${cursoId}/exportaciones`).set('Cookie', cookie).send({ formato: 'KIT_GAMIFICACION' })).status).toBe(404);
    } finally {
      await prisma.usuario.deleteMany({ where: { organizacionId: ajena.id } });
      await prisma.organizacion.delete({ where: { id: ajena.id } });
    }
  });

  it('una exportación de otra organización no se ve (404)', async () => {
    const ajena = await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `otra-exp-${sufijo}` } });
    try {
      const u = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
      const e = await prisma.exportacion.create({ data: { organizacionId: ajena.id, cursoId, versionCurso: 1, formato: 'SCORM12', modoIdioma: 'unico', creadoPorId: u.id } });
      expect((await como('instruccional').get(`/exportaciones/${e.id}`)).status).toBe(404);
      await prisma.exportacion.delete({ where: { id: e.id } });
    } finally {
      await prisma.organizacion.delete({ where: { id: ajena.id } });
    }
  });

  it('HU-2024 · CP-425 · el enlace público abre el paquete sin sesión, cuenta aperturas y al desactivarlo deja de servir', async () => {
    const u = await prisma.usuario.findFirstOrThrow({ where: { email: correo('productor') } });
    const huella = randomBytes(32).toString('hex');
    const r = await prisma.recurso.create({ data: { organizacionId: orgId, clienteId, tipo: 'DOCUMENTO', origen: 'GENERADO', nombre: 'loto-scorm12-v7.zip', claveS3: `org/${orgId}/enlace-${sufijo}`, mime: 'application/zip', bytes: 1234n, hash: huella } });
    const base = { organizacionId: orgId, cursoId, versionCurso: 7, modoIdioma: 'unico', creadoPorId: u.id };
    const e = await prisma.exportacion.create({ data: { ...base, formato: 'SCORM12', estado: 'COMPLETADO', recursoId: r.id } });
    const video = await prisma.exportacion.create({ data: { ...base, formato: 'VIDEO', estado: 'COMPLETADO', recursoId: r.id } });
    const enCola = await prisma.exportacion.create({ data: { ...base, formato: 'HTML' } });
    try {
      // Lo comparten quienes exportan.
      expect((await como('grafico').post(`/exportaciones/${e.id}/enlace`)).status).toBe(403);
      expect((await como('productor').post(`/exportaciones/${video.id}/enlace`)).body.codigo).toBe('FORMATO_SIN_ENLACE');
      expect((await como('productor').post(`/exportaciones/${enCola.id}/enlace`)).body.codigo).toBe('PAQUETE_SIN_TERMINAR');
      const [a, b] = await Promise.all([como('productor').post(`/exportaciones/${e.id}/enlace`), como('productor').post(`/exportaciones/${e.id}/enlace`)]);
      expect(a.status).toBe(200);
      expect(a.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(b.body.token).toBe(a.body.token);

      const publico = await request(servidor).get(`/api/v1/material-publico/${a.body.token}`);
      expect(publico.status).toBe(200);
      expect(publico.body).toEqual({ titulo: loto().metadatos.titulo.es, bytes: 1234, paqueteUrl: expect.stringContaining(`enlace-${sufijo}`) });
      expect(publico.headers['cache-control']).toBe('no-store');
      expect((await como('productor').get(`/exportaciones/${e.id}`)).body.enlace).toMatchObject({ token: a.body.token, aperturas: 1 });
      // Un zip abierto a mano se reconoce por su huella; uno que no está en el historial, no.
      expect((await como('productor').get(`/exportaciones?huella=${huella}`)).status).toBe(200);
      expect((await como('productor').get(`/exportaciones?huella=${'0'.repeat(64)}`)).body.codigo).toBe('SIN_EXPORTACION');
      expect((await como('productor').get('/exportaciones?huella=nada')).status).toBe(400);

      expect((await request(servidor).delete(`/api/v1/exportaciones/${e.id}/enlace`).set('Cookie', cookies.productor!)).status).toBe(204);
      expect((await request(servidor).get(`/api/v1/material-publico/${a.body.token}`)).status).toBe(404);
      expect((await request(servidor).get('/api/v1/material-publico/corto')).status).toBe(404);
      const nuevo = await como('productor').post(`/exportaciones/${e.id}/enlace`);
      expect(nuevo.body.token).not.toBe(a.body.token);
    } finally {
      await prisma.exportacion.deleteMany({ where: { id: { in: [e.id, video.id, enCola.id] } } });
      await prisma.recurso.delete({ where: { id: r.id } });
    }
  });

  it('HU-1815 · SCORM dinámico: valida sin límite de peso con el aviso, se exporta (202) y RBAC', async () => {
    const v = await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'SCORM12_DINAMICO', perfilLms: 'moodle' });
    expect(v.status).toBe(200);
    expect(v.body).toMatchObject({ formato: 'SCORM12_DINAMICO', superaLimite: false, alternativas: [], errores: [] });
    expect(v.body.advertencias[0]).toBe('El curso se carga desde el servidor de Aptio en cada lanzamiento: si el servidor no está disponible, los participantes no pueden abrirlo.');
    expect(v.body.pesoEstimadoBytes).toBeLessThan(10_000);
    const r = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12_DINAMICO', perfilLms: 'moodle' });
    expect({ status: r.status, body: r.body }).toMatchObject({ status: 202, body: { formato: 'SCORM12_DINAMICO', perfilLms: 'moodle', versionCurso: 7, estado: 'EN_COLA' } });
    expect((await crearCola('export').getJob(r.body.id))?.data).toEqual({ trabajoId: r.body.id, organizacionId: orgId, tarea: TAREA_EXPORTAR });
    expect((await como('grafico').post(`/cursos/${cursoId}/exportaciones`, { formato: 'SCORM12_DINAMICO' })).status).toBe(403);
  });

  it('HU-1816 · CP-181 · video narrado: valida con duración, peso y avisos, se exporta (202) en un idioma y respeta RBAC', async () => {
    const v = await como('instruccional').post(`/cursos/${cursoId}/validar`, { formato: 'VIDEO', perfilLms: 'moodle' });
    expect(v.status).toBe(200);
    expect(v.body).toMatchObject({ formato: 'VIDEO', limiteMb: null, origenLimite: null, superaLimite: false, suspendDataCaracteres: null, errores: [] });
    expect(v.body.advertencias.slice(0, 2)).toEqual([
      'El video muestra cada pantalla en movimiento con su narración y sus subtítulos, en orden: las actividades y la evaluación no se responden y no hay seguimiento ni nota.',
      'Las pantallas 7, 10, 15, 17, 18, 20, 22, 25, 26, 28 tienen una actividad o un video: en el video se ven quietas, sin responder.',
    ]);
    expect(v.body.duracionS).toBeGreaterThan(100);
    expect(v.body.pesoEstimadoBytes).toBe(Math.round((v.body.duracionS * 1_000_000) / 8));
    const r = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'VIDEO', perfilLms: 'moodle', incluirDiagnostico: true });
    expect({ status: r.status, body: r.body }).toMatchObject({ status: 202, body: { formato: 'VIDEO', perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 7, estado: 'EN_COLA' } });
    expect((await crearCola('export').getJob(r.body.id))?.data).toEqual({ trabajoId: r.body.id, organizacionId: orgId, tarea: TAREA_EXPORTAR });
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: r.body.id } })).toMatchObject({ formato: 'VIDEO', incluirDiagnostico: false });
    const bilingue = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'VIDEO', modoIdioma: 'mismo-paquete' });
    expect({ status: bilingue.status, codigo: bilingue.body.codigo }).toEqual({ status: 422, codigo: 'IDIOMA_NO_DISPONIBLE' });
    expect((await como('grafico').post(`/cursos/${cursoId}/exportaciones`, { formato: 'VIDEO' })).status).toBe(403);
  });

  it('HU-2011 · CP-248 · el video lleva una pista de música aprobada de la organización; otra pieza o formato, 422', async () => {
    const di = await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } });
    const pieza = (estado: string, tipo = 'MUSICA') => prisma.piezaAudio.create({ data: { organizacionId: orgId, creadoPorId: di.id, tipo, ...(tipo === 'MUSICA' ? { tono: 'tension' } : { uso: 'pop' }), nombre: 'Tensión', modelo: 'minimax-music', endpoint: 'x', prompt: 'x', duracionSeg: 90, estado } });
    const aprobada = await pieza('APROBADA');
    const r = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'VIDEO', musica: { piezaId: aprobada.id } });
    expect(r.status).toBe(202);
    expect((await prisma.exportacion.findUniqueOrThrow({ where: { id: r.body.id } })).opciones).toEqual({ musica: { piezaId: aprobada.id } });
    const sin = await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'VIDEO', musica: { piezaId: null } });
    expect((await prisma.exportacion.findUniqueOrThrow({ where: { id: sin.body.id } })).opciones).toEqual({ musica: { piezaId: null } });
    for (const [cuerpo, codigo] of [
      [{ formato: 'VIDEO', musica: { piezaId: (await pieza('PROPUESTA')).id } }, 'PIEZA_NO_APROBADA'],
      [{ formato: 'VIDEO', musica: { piezaId: (await pieza('APROBADA', 'EFECTO')).id } }, 'PIEZA_NO_APROBADA'],
      [{ formato: 'VIDEO', musica: { piezaId: randomUUID() } }, 'PIEZA_NO_APROBADA'],
      [{ formato: 'SCORM12', musica: { piezaId: aprobada.id } }, 'PIEZA_NO_APROBADA'],
    ] as const) {
      const x = await como('productor').post(`/cursos/${cursoId}/exportaciones`, cuerpo);
      expect({ status: x.status, codigo: x.body.codigo }).toEqual({ status: 422, codigo });
    }
    expect((await como('productor').post(`/cursos/${cursoId}/exportaciones`, { formato: 'VIDEO', musica: { piezaId: 'no-es-uuid' } })).status).toBe(422);
  });

  it('HU-1815 · el envoltorio trae datos, reproductor, fuentes y recursos sin sesión; desactivar la publicación lo corta', async () => {
    const exp = await prisma.exportacion.create({ data: { organizacionId: orgId, cursoId, versionCurso: 7, formato: 'SCORM12_DINAMICO', modoIdioma: 'unico', creadoPorId: (await prisma.usuario.findFirstOrThrow({ where: { email: correo('instruccional') } })).id } });
    // Lo que deja el worker: la publicación con los datos y la clave de cada recurso.
    const claveImg = `org/${orgId}/${clienteId}/${randomUUID()}`;
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    await almacen.subir(claveImg, png, 'image/png');
    const curso = loto();
    curso.metadatos.titulo.es = 'Bloqueo </script> y etiquetado';
    const token = randomUUID().replaceAll('-', '').padEnd(43, 'x');
    const pub = await prisma.publicacionDinamica.create({ data: {
      organizacionId: orgId, cursoId, modoIdioma: 'unico', token, versionCurso: 7, exportacionId: exp.id,
      datos: { curso, idioma: 'es', rutas: { img: 'recursos/img.png' }, kit: { tipografias: { titulos: 'Montserrat', textos: 'Open Sans' } }, fuentes: true },
      recursos: { 'recursos/img.png': claveImg },
    } });
    const base = `/api/v1/scorm-dinamico/${token}`;
    const cruzado = (r: request.Response) => expect(r.headers).toMatchObject({ 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' });

    const datos = await request(servidor).get(`${base}/datos.js`);
    expect(datos.status).toBe(200);
    cruzado(datos);
    expect(datos.headers['content-type']).toMatch(/^text\/javascript/);
    expect(datos.headers['cache-control']).toBe('no-store');
    expect(datos.text.startsWith('window.APTIO_DATOS = {')).toBe(true);
    expect(datos.text).toContain('Bloqueo <\\/script> y etiquetado');
    expect(datos.text).not.toContain('</script>');

    const reproductor = await request(servidor).get(`${base}/reproductor.js`);
    expect(reproductor.status).toBe(200);
    expect(reproductor.text).toContain('iniciarPaquete');

    const css = await request(servidor).get(`${base}/fuentes/fuentes.css`);
    expect({ status: css.status, tipo: css.headers['content-type'] }).toEqual({ status: 200, tipo: 'text/css; charset=utf-8' });
    expect(css.text).toContain('font-family:"Montserrat"');
    cruzado(css);
    const woff = await request(servidor).get(`${base}/fuentes/montserrat-400.woff2`).buffer(true);
    expect({ status: woff.status, tipo: woff.headers['content-type'] }).toEqual({ status: 200, tipo: 'font/woff2' });
    expect((await request(servidor).get(`${base}/fuentes/inter-400.woff2`)).status).toBe(404);
    expect((await request(servidor).get(`${base}/fuentes/..%2Fdatos.js`)).status).toBe(404);

    const img = await request(servidor).get(`${base}/recursos/img.png`).redirects(0);
    expect(img.status).toBe(302);
    cruzado(img);
    const descargada = new Uint8Array(await (await fetch(img.headers.location!)).arrayBuffer());
    expect(Buffer.from(descargada).equals(Buffer.from(png))).toBe(true);
    // Solo los recursos que publicó el curso.
    expect((await request(servidor).get(`${base}/recursos/otro.png`)).status).toBe(404);
    expect((await request(servidor).get(`/api/v1/scorm-dinamico/${'z'.repeat(43)}/datos.js`)).status).toBe(404);
    expect((await request(servidor).get('/api/v1/scorm-dinamico/corto/datos.js')).status).toBe(404);

    // Las publicaciones del curso: las ve el equipo; solo los que exportan las desactivan.
    const lista = await como('grafico').get(`/cursos/${cursoId}/publicaciones`);
    expect(lista.status).toBe(200);
    expect(lista.body).toEqual([{ id: pub.id, modoIdioma: 'unico', versionCurso: 7, activa: true, servidor: expect.stringMatching(new RegExp(`/api/v1/scorm-dinamico/${token}/$`)), actualizadoEn: expect.any(String) }]);
    expect((await como('revisor').get(`/cursos/${cursoId}/publicaciones`)).status).toBe(403);
    const patch = (quien: string, activa: unknown) => request(servidor).patch(`/api/v1/publicaciones/${pub.id}`).set('Cookie', cookies[quien]!).send({ activa });
    expect((await patch('grafico', false)).status).toBe(403);
    expect((await patch('instruccional', 'no')).status).toBe(422);
    const apagada = await patch('instruccional', false);
    expect({ status: apagada.status, activa: apagada.body.activa }).toEqual({ status: 200, activa: false });
    expect((await request(servidor).get(`${base}/datos.js`)).status).toBe(404);
    expect((await request(servidor).get(`${base}/recursos/img.png`).redirects(0)).status).toBe(404);
    expect(await prisma.auditoria.findFirst({ where: { organizacionId: orgId, accion: 'PUBLICACION_DESACTIVADA' } })).toMatchObject({ entidadId: cursoId, datos: { publicacionId: pub.id, versionCurso: 7 } });
    expect((await patch('instruccional', true)).body.activa).toBe(true);
    expect((await request(servidor).get(`${base}/datos.js`)).status).toBe(200);
    expect((await request(servidor).patch(`/api/v1/publicaciones/${randomUUID()}`).set('Cookie', cookies.instruccional!).send({ activa: false })).status).toBe(404);
  });
});
