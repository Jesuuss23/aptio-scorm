// HU-1202 · CP-091 · La cola `export` arma el paquete SCORM 1.2 del caso LOTO con la versión ligada a la exportación,
// lo guarda como recurso PAQUETE e informa los recursos que faltan; si un recurso no se puede leer, queda en ERROR.
// HU-1406 · CP-107 · Con voz de Google y una ilustración generada, `datos.js` lleva los créditos con la frase exacta;
// el paquete se registra con proveedor `aptio` (REQ-062).
// HU-0804 · ES + EN en el mismo paquete: entran los recursos de los dos idiomas y los créditos van en español.
// HU-1205 · KIT_GAMIFICACION: insignias PNG reales de 512 px con @resvg/resvg-js, la paleta y el logo del kit, el plan
// y la guía del LMS de la exportación.
// HU-1815 · SCORM12_DINAMICO: publica el curso con un token que no cambia y guarda el envoltorio; no lee audio ni imágenes.
// HU-1816 · CP-180 · VIDEO: el MP4 sale de los archivos del paquete HTML y se guarda como PAQUETE `video/mp4` (el armado
// real con Chromium y ffmpeg está en video.test.ts).
// HU-1901 · CP-198 · VIDEO_CORTO: el guion revisado y el formato pasan al armado, el archivo se llama
// -corto-<formato>-v<n>.mp4 y un guion que ya no vale para la versión exportada deja la exportación en error.
// PostgreSQL real; el almacenamiento es un mapa en memoria (la API e2e usa S3 de LocalStack).
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { TAREA_EXPORTAR } from '@aptio/colas';
import { prisma } from '@aptio/db';
import JSZip from 'jszip';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearExportador, MIME_ZIP, nombrePaquete } from '../src/exportar.js';
import { costoVoz, vozSimulada } from '@aptio/ai';
import { costoVozUsd } from '@aptio/schema/video-corto';
import { AI, baseLista, escenario } from './apoyo-generacion.js';

const redis = { publish: async () => 1 } as unknown as Redis;
const ANA = readFileSync(new URL('../../../docs/diseno/personaje/plantilla-ana.svg', import.meta.url));

/** HU-2011 · El audio de un video armado sin música ni efectos (la voz llevada a -14 LUFS). */
const SOLO_VOZ = { lufs: -14, picoDbtp: -1, musica: false, duckingDb: null, efectos: 0 };

describe.skipIf(!baseLista && !process.env.CI)('exportar SCORM 1.2 (HU-1202)', () => {
  const e = escenario('exportar');
  const almacen = new Map<string, Uint8Array>();
  const leer = async (clave: string) => {
    const x = almacen.get(clave);
    if (!x) throw new Error('NoSuchKey');
    return x;
  };
  const subir = async (clave: string, cuerpo: Uint8Array) => void almacen.set(clave, cuerpo);
  const eventos: string[] = [];
  const conEventos = { publish: async (_c: string, m: string) => (eventos.push((JSON.parse(m) as { estado: string }).estado), 1) } as unknown as Redis;

  let cursoId = '';
  let proyectoId = '';
  const ids = { ana: randomUUID(), vtt: randomUUID(), doc: randomUUID(), voz: randomUUID(), img: randomUUID() };

  /**
   * El curso LOTO con recursos que son filas de Recurso: Ana, el VTT de p03, el manual del cliente, la voz de p02
   * (Google) y la ilustración de p20 (generada con IA).
   */
  const documento = () => JSON.parse(readFileSync(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')
    .replaceAll('"svg-ana"', `"${ids.ana}"`).replaceAll('"vtt-p03-es"', `"${ids.vtt}"`).replaceAll('"doc-pets-seg-014"', `"${ids.doc}"`)
    .replaceAll('"aud-p02-es"', `"${ids.voz}"`).replaceAll('"img-p20-faja"', `"${ids.img}"`));

  type Procedencia = { proveedor: string; modelo: string; licencia: string };
  const recurso = async (id: string, tipo: 'SVG' | 'SUBTITULO' | 'DOCUMENTO' | 'AUDIO' | 'IMAGEN', nombre: string, mime: string, cuerpo?: Uint8Array, procedencia?: Procedencia) => {
    const claveS3 = `org/${e.ids.orgId}/${e.ids.clienteId}/${id}`;
    if (cuerpo) almacen.set(claveS3, cuerpo);
    await prisma.recurso.create({ data: { id, organizacionId: e.ids.orgId, clienteId: e.ids.clienteId, proyectoId, tipo, origen: 'GENERADO', claveS3, mime, bytes: BigInt(cuerpo?.byteLength ?? 1), hash: 'x', nombre, ...procedencia } });
  };

  /** Lo que hace la API al exportar: la Exportacion en cola, ligada a la versión del curso. */
  const exportacion = (versionCurso: number, formato: 'SCORM12' | 'SCORM12_DINAMICO' | 'HTML' | 'KIT_GAMIFICACION' | 'VIDEO' = 'SCORM12', modoIdioma = 'unico') => prisma.exportacion.create({
    data: { organizacionId: e.ids.orgId, cursoId, versionCurso, formato, perfilLms: formato === 'HTML' || formato === 'VIDEO' ? 'generico' : 'moodle', modoIdioma, creadoPorId: e.ids.usuarioId },
  });
  const correr = (id: string, r: Redis = redis) => crearExportador({ bd: prisma, redis: r, leer, subir })({
    data: { trabajoId: id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined,
  });

  beforeAll(async () => {
    await e.crear();
    proyectoId = (await e.preparar()).proyectoId;
    await prisma.kitMarca.create({ data: { clienteId: e.ids.clienteId, estilo: 'Industrial', voces: {}, paleta: { primario: '#0B3D91', acento: '#F28C28' }, tipografias: { titulos: 'Montserrat', textos: 'Open Sans' } } });
    cursoId = (await prisma.curso.create({ data: { organizacionId: e.ids.orgId, proyectoId, versionEsquema: '0.2.0', documento: documento(), version: 3 } })).id;
    await prisma.cursoVersion.create({ data: { cursoId, version: 3, documento: documento(), motivo: 'generación' } });
    await recurso(ids.ana, 'SVG', 'ana.svg', 'image/svg+xml', new Uint8Array(ANA));
    await recurso(ids.vtt, 'SUBTITULO', 'p03-es.vtt', 'text/vtt', new TextEncoder().encode('WEBVTT\n\n00:00.000 --> 00:02.300\nHola, soy Ana.\n'));
    // El manual del cliente no está en el almacenamiento: si el exportador lo leyera, fallaría.
    await recurso(ids.doc, 'DOCUMENTO', 'PETS-SEG-014.pdf', 'application/pdf');
    await recurso(ids.voz, 'AUDIO', 'p02-es.mp3', 'audio/mpeg', new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]),
      { proveedor: 'google', modelo: 'es-US-Neural2-A', licencia: 'Google Cloud Text-to-Speech · uso comercial (servicio de pago)' });
    await recurso(ids.img, 'IMAGEN', 'p20-faja.png', 'image/png', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      { proveedor: 'recraft', modelo: 'recraftv3', licencia: 'Recraft · uso comercial (plan de pago)' });
    // Quien revisa es la organización: su nombre va en los créditos.
    await prisma.organizacion.update({ where: { id: e.ids.orgId }, data: { nombre: 'AulasEducativas' } });
  });
  afterAll(async () => {
    if (cursoId) await prisma.exportacion.deleteMany({ where: { cursoId } });
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  it('CP-091 · arma el ZIP de la versión ligada, lo guarda como PAQUETE y deja COMPLETADO con el informe', async () => {
    // El curso cambió después de pedir la exportación: el paquete sale de la versión 3 (RN-12-4).
    const otra = documento();
    otra.metadatos.titulo.es = 'Título cambiado después';
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: otra, version: 4 } });
    await prisma.cursoVersion.create({ data: { cursoId, version: 4, documento: otra, motivo: 'edición' } });

    const exp = await exportacion(3);
    const { recursoId } = await correr(exp.id, conEventos);
    expect(eventos).toEqual(['EN_CURSO', 'EN_CURSO', 'COMPLETADO']);

    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } });
    const zip = almacen.get(r.claveS3)!;
    expect(r).toMatchObject({ tipo: 'PAQUETE', origen: 'GENERADO', mime: MIME_ZIP, proyectoId, nombre: 'bloqueo-y-etiquetado-scorm12-v3.zip', bytes: BigInt(zip.byteLength) });
    // REQ-062 · El paquete también tiene procedencia: lo armó la plataforma, sin IA.
    expect(r).toMatchObject({ proveedor: 'aptio', modelo: 'exportador-scorm12 v1', licencia: 'Paquete generado por Aptio SCORM' });
    expect(r.hash).toBe(createHash('sha256').update(zip).digest('hex'));
    expect(r.claveS3).toBe(`org/${e.ids.orgId}/${e.ids.clienteId}/${recursoId}`);

    const final = await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } });
    expect(final).toMatchObject({ estado: 'COMPLETADO', recursoId, bytes: BigInt(zip.byteLength), motivo: null });
    const informe = final.informe as { errores: string[]; advertencias: string[]; recursosFaltantes: string[]; idioma: string };
    expect(informe.errores).toEqual([]);
    expect(informe.idioma).toBe('es');
    // Los recursos del caso que no son filas de Recurso (ids de ejemplo) faltan; Ana, el VTT y el manual no.
    expect(informe.recursosFaltantes).not.toContain(ids.ana);
    expect(informe.recursosFaltantes).not.toContain(ids.vtt);
    expect(informe.recursosFaltantes).not.toContain(ids.doc);
    expect(informe.advertencias[0]).toMatch(/^Falta el archivo de «p01-es\.mp3»: el paquete muestra su texto alternativo\.$/);

    const contenido = await JSZip.loadAsync(zip);
    const manifiesto = await contenido.file('imsmanifest.xml')!.async('string');
    expect(manifiesto).toContain('<schemaversion>1.2</schemaversion>');
    expect(manifiesto).toContain('<title>Bloqueo y etiquetado</title>');
    expect(manifiesto).toContain('<adlcp:masteryscore>70</adlcp:masteryscore>');
    expect(contenido.file(`recursos/${ids.ana}.svg`)).not.toBeNull();
    expect(Object.keys(contenido.files).some((n) => n.endsWith('.pdf'))).toBe(false);
    const datos = await contenido.file('datos.js')!.async('string');
    expect(datos).toContain('"titulos":"Montserrat"');
    expect(datos).toContain('Hola, soy Ana.');

    // CP-107 · Los créditos de IA: voz de Google e ilustración de Recraft, revisadas por la organización. Ana (sin
    // proveedor de IA) y los subtítulos (aptio) no salen.
    const { creditos } = JSON.parse(datos.replace(/^window\.APTIO_DATOS = /, '').replace(/;\n?$/, '')) as { creditos: { aviso: string; filas: { que: string; proveedor: string; modelo: string; licencia: string }[] } };
    expect(creditos.aviso).toBe('Voz e ilustraciones generadas con IA y revisadas por AulasEducativas');
    expect(creditos.filas).toEqual([
      { que: 'Voz', proveedor: 'Google', modelo: 'es-US-Neural2-A', licencia: 'Google Cloud Text-to-Speech · uso comercial (servicio de pago)' },
      { que: 'Ilustraciones', proveedor: 'Recraft', modelo: 'recraftv3', licencia: 'Recraft · uso comercial (plan de pago)' },
    ]);
  }, 60_000);

  it('HU-1203 · con formato HTML arma la carpeta sin manifiesto, con LEEME.txt y modo html, y la nombra -html-v<n>', async () => {
    const exp = await exportacion(3, 'HTML');
    const { recursoId } = await correr(exp.id);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } });
    expect(r).toMatchObject({ tipo: 'PAQUETE', mime: MIME_ZIP, nombre: 'bloqueo-y-etiquetado-html-v3.zip', proveedor: 'aptio', modelo: 'exportador-html v1' });
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).toMatchObject({ estado: 'COMPLETADO', formato: 'HTML', recursoId });
    const contenido = await JSZip.loadAsync(almacen.get(r.claveS3)!);
    expect(contenido.file('imsmanifest.xml')).toBeNull();
    expect(await contenido.file('LEEME.txt')!.async('string')).toContain('Descomprime y abre index.html con doble clic.');
    expect(await contenido.file('datos.js')!.async('string')).toContain('"modo":"html"');
    // CP-107 · La carpeta HTML lleva los mismos créditos.
    expect(await contenido.file('datos.js')!.async('string')).toContain('"aviso":"Voz e ilustraciones generadas con IA y revisadas por AulasEducativas"');
    expect(contenido.file(`recursos/${ids.ana}.svg`)).not.toBeNull();
    expect(Object.keys(contenido.files).some((n) => n.endsWith('.pdf'))).toBe(false);
  }, 60_000);

  it('HU-1205 · KIT_GAMIFICACION: insignias PNG de 512 px con la paleta y el logo del kit, plan con nota 70 y guía de Moodle', async () => {
    const logo = randomUUID();
    await recurso(logo, 'SVG', 'logo.svg', 'image/svg+xml', new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0B3D91"/></svg>'));
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { logoRecursoId: logo } });
    try {
      const exp = await exportacion(3, 'KIT_GAMIFICACION');
      const { recursoId } = await correr(exp.id);
      const r = await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } });
      expect(r).toMatchObject({ tipo: 'PAQUETE', mime: MIME_ZIP, nombre: 'bloqueo-y-etiquetado-kit-moodle-v3.zip', proveedor: 'aptio', modelo: 'kit-gamificacion v1' });
      expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).toMatchObject({
        estado: 'COMPLETADO', formato: 'KIT_GAMIFICACION', recursoId, informe: { lms: 'moodle', idioma: 'es', insignias: 3, archivos: 9, advertencias: [] },
      });
      const zip = await JSZip.loadAsync(almacen.get(r.claveS3)!);
      const pngs = Object.keys(zip.files).filter((n) => n.startsWith('insignias/png/'));
      expect(pngs).toHaveLength(3);
      for (const n of pngs) {
        const b = await zip.file(n)!.async('uint8array');
        expect([...b.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        // IHDR: ancho y alto en los bytes 16 a 23.
        const v = new DataView(b.buffer, b.byteOffset);
        expect([v.getUint32(16), v.getUint32(20)]).toEqual([512, 512]);
        expect(b.byteLength).toBeGreaterThan(2000);
      }
      const svg = await zip.file('insignias/svg/ins-curso.svg')!.async('string');
      expect(svg).toContain('#0B3D91');
      expect(svg).toContain('font-family="Montserrat,');
      expect(svg).toContain('href="data:image/svg+xml;base64,');
      expect(JSON.parse(await zip.file('plan.json')!.async('string'))).toMatchObject({ lms: 'moodle', notaMinima: 70 });
      expect(await zip.file('guia-moodle.html')!.async('string')).toContain('Verificar con la versión del cliente');
      expect(await zip.file('LEEME.txt')!.async('string')).toContain('Preparado y revisado por AulasEducativas.');
    } finally {
      await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { logoRecursoId: null } });
    }
  }, 60_000);

  it('HU-0804 · ES + EN en el mismo paquete: lleva la voz en inglés, abre en español y los créditos la incluyen', async () => {
    const vozEn = randomUUID();
    await recurso(vozEn, 'AUDIO', 'p01-en.mp3', 'audio/mpeg', new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 1]),
      { proveedor: 'google', modelo: 'en-US-Neural2-F', licencia: 'Google Cloud Text-to-Speech · uso comercial (servicio de pago)' });
    const doc = documento();
    const visitar = (v: unknown) => {
      if (Array.isArray(v)) { v.forEach(visitar); return; }
      if (!v || typeof v !== 'object') return;
      const o = v as Record<string, unknown>;
      if (typeof o.es === 'string' && Object.keys(o).every((k) => k === 'es' || k === 'en')) { o.en = `[EN] ${o.es}`; return; }
      // Los subtítulos de un video son ids por idioma, no textos.
    Object.entries(o).forEach(([k, x]) => k !== 'subtitulos' && visitar(x));
    };
    visitar(doc);
    doc.recursos.push({ id: vozEn, tipo: 'audio', origen: 'generado', nombre: 'p01-en.mp3', mime: 'audio/mpeg', idioma: 'en' });
    const n = doc.modulos[0].capsulas[0].pantallas[0].narracion;
    n.porIdioma.en = { ...structuredClone(n.porIdioma.es), recursoAudioId: vozEn };
    await prisma.cursoVersion.create({ data: { cursoId, version: 9, documento: doc, motivo: 'traducción' } });

    const exp = await exportacion(9, 'SCORM12', 'mismo-paquete');
    const { recursoId } = await correr(exp.id);
    const final = await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } });
    expect(final.informe).toMatchObject({ idioma: 'es', idiomas: ['es', 'en'] });
    const contenido = await JSZip.loadAsync(almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } })).claveS3)!);
    expect(contenido.file(`recursos/${vozEn}.mp3`)).not.toBeNull();
    const datos = JSON.parse((await contenido.file('datos.js')!.async('string')).replace(/^window\.APTIO_DATOS = /, '').replace(/;\n?$/, '')) as
      { idioma: string; curso: { idiomas: string[]; modoIdioma: string }; creditos: { aviso: string; filas: { modelo: string }[] } };
    expect(datos).toMatchObject({ idioma: 'es', curso: { idiomas: ['es', 'en'], modoIdioma: 'mismo-paquete' } });
    expect(datos.creditos.aviso).toBe('Voz e ilustraciones generadas con IA y revisadas por AulasEducativas');
    expect(datos.creditos.filas.map((f) => f.modelo)).toContain('en-US-Neural2-F');
  }, 60_000);

  it('si un recurso no se puede leer, la exportación queda en ERROR con el motivo', async () => {
    const perdido = randomUUID();
    const doc = documento();
    doc.recursos.push({ id: perdido, tipo: 'svg', origen: 'generado', nombre: 'perdido.svg', mime: 'image/svg+xml' });
    await prisma.cursoVersion.create({ data: { cursoId, version: 5, documento: doc, motivo: 'edición' } });
    await recurso(perdido, 'SVG', 'perdido.svg', 'image/svg+xml');

    const exp = await exportacion(5);
    await expect(correr(exp.id)).rejects.toThrow('No se pudo leer el recurso «perdido.svg»: NoSuchKey');
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).toMatchObject({ estado: 'ERROR', motivo: 'No se pudo leer el recurso «perdido.svg»: NoSuchKey', recursoId: null });
  }, 60_000);

  it('HU-1815 · el SCORM dinámico publica el curso con el mismo token y el envoltorio no cambia al volver a publicar', async () => {
    const leidas: string[] = [];
    const leerContando = async (clave: string) => (leidas.push(clave), leer(clave));
    const correrDinamico = (id: string) => crearExportador({ bd: prisma, redis, leer: leerContando, subir, api: 'https://app.aptio.pe/api/v1' })({
      data: { trabajoId: id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined,
    });
    const primera = await exportacion(3, 'SCORM12_DINAMICO');
    const r1 = await correrDinamico(primera.id);
    // Solo se leen el SVG del personaje y el WebVTT (van como texto en los datos); la voz y la imagen las sirve el servidor.
    expect(leidas.sort()).toEqual([`org/${e.ids.orgId}/${e.ids.clienteId}/${ids.ana}`, `org/${e.ids.orgId}/${e.ids.clienteId}/${ids.vtt}`].sort());
    const pub1 = await prisma.publicacionDinamica.findUniqueOrThrow({ where: { cursoId_modoIdioma: { cursoId, modoIdioma: 'unico' } } });
    expect(pub1).toMatchObject({ organizacionId: e.ids.orgId, versionCurso: 3, exportacionId: primera.id, activa: true });
    expect(pub1.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const datos1 = pub1.datos as { curso: { metadatos: { titulo: { es: string } } }; rutas: Record<string, string>; svgs: Record<string, string>; fuentes: boolean };
    expect(datos1.curso.metadatos.titulo.es).toBe('Bloqueo y etiquetado');
    expect(datos1.fuentes).toBe(true);
    expect(datos1.svgs[ids.ana]).toContain('<svg');
    expect((pub1.recursos as Record<string, string>)[datos1.rutas[ids.voz]!]).toBe(`org/${e.ids.orgId}/${e.ids.clienteId}/${ids.voz}`);

    const paquete1 = await prisma.recurso.findUniqueOrThrow({ where: { id: r1.recursoId } });
    expect(paquete1).toMatchObject({ tipo: 'PAQUETE', nombre: 'bloqueo-y-etiquetado-scorm12-dinamico-v3.zip', modelo: 'envoltorio-scorm12 v1' });
    const zip1 = almacen.get(paquete1.claveS3)!;
    const contenido = await JSZip.loadAsync(zip1);
    expect(Object.keys(contenido.files).sort()).toEqual(['aptio-envoltorio.js', 'imsmanifest.xml', 'index.html']);
    expect(await contenido.file('index.html')!.async('string')).toContain(`data-servidor="https://app.aptio.pe/api/v1/scorm-dinamico/${pub1.token}/"`);
    const informe = (await prisma.exportacion.findUniqueOrThrow({ where: { id: primera.id } })).informe as { servidor: string; archivos: number };
    expect(informe).toMatchObject({ servidor: `https://app.aptio.pe/api/v1/scorm-dinamico/${pub1.token}/`, archivos: 3 });

    // Una corrección: nueva versión del curso y otra exportación dinámica. Mismo token, mismo envoltorio, datos nuevos.
    const corregido = documento();
    corregido.metadatos.titulo.es = 'Bloqueo y etiquetado (corregido)';
    await prisma.cursoVersion.create({ data: { cursoId, version: 8, documento: corregido, motivo: 'corrección' } });
    const segunda = await exportacion(8, 'SCORM12_DINAMICO');
    const r2 = await correrDinamico(segunda.id);
    const pub2 = await prisma.publicacionDinamica.findUniqueOrThrow({ where: { id: pub1.id } });
    expect(pub2).toMatchObject({ token: pub1.token, versionCurso: 8, exportacionId: segunda.id });
    expect((pub2.datos as typeof datos1).curso.metadatos.titulo.es).toBe('Bloqueo y etiquetado (corregido)');
    const zip2 = almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: r2.recursoId } })).claveS3)!;
    // No hace falta subir el segundo envoltorio: apunta al mismo servidor que el que ya está en el LMS.
    const index2 = await (await JSZip.loadAsync(zip2)).file('index.html')!.async('string');
    expect(index2).toContain(`data-servidor="https://app.aptio.pe/api/v1/scorm-dinamico/${pub1.token}/"`);
    expect(await prisma.publicacionDinamica.count({ where: { cursoId } })).toBe(1);
    await prisma.publicacionDinamica.deleteMany({ where: { cursoId } });
  }, 60_000);

  it('CP-180 · VIDEO arma el MP4 con los archivos del paquete HTML y lo guarda como -video-v<n>.mp4 con su informe', async () => {
    const exp = await exportacion(3, 'VIDEO');
    const recibido: { rutas: string[]; diagnostico: unknown; voz: boolean }[] = [];
    const avances: number[] = [];
    const conAvance = { publish: async (_c: string, m: string) => (avances.push((JSON.parse(m) as { progreso: number }).progreso), 1) } as unknown as Redis;
    const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    const { recursoId } = await crearExportador({
      bd: prisma, redis: conAvance, leer, subir,
      video: async (contenido, progreso) => {
        recibido.push({ rutas: [...contenido.contenido.keys()], diagnostico: contenido.datos.diagnostico, voz: contenido.contenido.has(`recursos/${ids.voz}.mp3`) });
        await progreso(0.5);
        return { mp4, plan: { segmentos: [], duracionS: 162.4, subtitulos: 'WEBVTT\n\n', advertencias: [] }, advertencias: ['Las pantallas 7, 10 tienen una actividad o un video: en el video se ven quietas, sin responder.'], audio: SOLO_VOZ };
      },
    })({ data: { trabajoId: exp.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
    expect(recibido).toEqual([expect.objectContaining({ diagnostico: false, voz: true })]);
    expect(recibido[0]!.rutas).toEqual(expect.arrayContaining(['index.html', 'datos.js', 'aptio-reproductor.js', `recursos/${ids.ana}.svg`]));
    expect(recibido[0]!.rutas.some((n) => n.endsWith('.pdf'))).toBe(false);
    expect(avances).toContain(73);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } });
    expect(r).toMatchObject({ tipo: 'PAQUETE', mime: 'video/mp4', nombre: 'bloqueo-y-etiquetado-video-v3.mp4', proveedor: 'aptio', modelo: 'video-narrado v1', bytes: BigInt(mp4.byteLength) });
    expect(almacen.get(r.claveS3)).toEqual(mp4);
    const guardada = await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } });
    expect(guardada).toMatchObject({ estado: 'COMPLETADO', formato: 'VIDEO', recursoId, bytes: BigInt(mp4.byteLength) });
    expect(guardada.informe).toMatchObject({ errores: [], idioma: 'es', archivos: 1, duracionS: 162.4, pantallas: 0, advertencias: expect.arrayContaining(['Las pantallas 7, 10 tienen una actividad o un video: en el video se ven quietas, sin responder.']) });
  }, 60_000);

  it('CP-198 · VIDEO_CORTO arma el video con el guion y el formato, y lo guarda como -corto-<formato>-v<n>.mp4', async () => {
    const guion = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-24-video-corto.json`, 'utf8'));
    const opciones = { relacion: '1:1', guion: { titulo: guion.titulo, gancho: guion.gancho, cierre: guion.cierre, escenas: guion.escenas.map((x: { pantallaId: string; rotulo: string | null }) => ({ pantallaId: x.pantallaId, rotulo: x.rotulo })) } };
    const exp = await prisma.exportacion.create({ data: { organizacionId: e.ids.orgId, cursoId, versionCurso: 3, formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', creadoPorId: e.ids.usuarioId, opciones } });
    const recibido: unknown[] = [];
    const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    const segmento = { pantallaId: 'p04', numero: 2, titulo: 'p04', duracionS: 7, inicioS: 2.52, audio: null, fundido: true };
    const { recursoId } = await crearExportador({
      bd: prisma, redis, leer, subir,
      video: async (_contenido, _progreso, corto) => {
        recibido.push(corto);
        return { mp4, plan: { segmentos: [{ ...segmento, numero: 1, tarjeta: { tipo: 'gancho', texto: 'g', pie: '' } }, segmento], duracionS: 42.9, subtitulos: 'WEBVTT\n\n', advertencias: [] }, advertencias: [], audio: SOLO_VOZ };
      },
    })({ data: { trabajoId: exp.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
    expect(recibido).toEqual([opciones]);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } });
    expect(r).toMatchObject({ tipo: 'PAQUETE', mime: 'video/mp4', nombre: 'bloqueo-y-etiquetado-corto-1x1-v3.mp4', modelo: 'video-corto v1' });
    const guardada = await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } });
    expect(guardada).toMatchObject({ estado: 'COMPLETADO', formato: 'VIDEO_CORTO', recursoId });
    expect(guardada.informe).toMatchObject({ errores: [], duracionS: 42.9, pantallas: 1, relacion: '1:1' });

    // Un guion con una actividad (el curso pudo cambiar desde que se revisó) no se arma: la exportación queda en error.
    const mala = await prisma.exportacion.create({ data: { organizacionId: e.ids.orgId, cursoId, versionCurso: 3, formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', creadoPorId: e.ids.usuarioId, opciones: { ...opciones, guion: { ...opciones.guion, escenas: [...opciones.guion.escenas.slice(0, 5), { pantallaId: 'p07', rotulo: null }] } } } });
    await expect(crearExportador({ bd: prisma, redis, leer, subir, video: async () => { throw new Error('no debía armarse'); } })({
      data: { trabajoId: mala.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined,
    })).rejects.toThrow('El guion del video corto no vale para esta versión del curso: La pantalla «p07» no puede ir en el video');
    expect(await prisma.exportacion.findUniqueOrThrow({ where: { id: mala.id } })).toMatchObject({ estado: 'ERROR' });
  }, 60_000);

  it('CP-315 · con la voz nueva, cada pantalla del guion se dice con su narración de historia y la voz de su pantalla; queda el costo', async () => {
    const h = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-24-video-corto-historia.json`, 'utf8'));
    const guion = { plantilla: 'historia', voz: 'historia', titulo: h.titulo, gancho: h.gancho, cierre: h.cierre, escenas: h.escenas.map((x: { pantallaId: string; rotulo: string; narracion: string }) => ({ pantallaId: x.pantallaId, rotulo: x.rotulo, narracion: x.narracion })) };
    const exp = await prisma.exportacion.create({ data: { organizacionId: e.ids.orgId, cursoId, versionCurso: 3, formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', creadoPorId: e.ids.usuarioId, opciones: { relacion: '9:16', guion } } });
    const pedidos: { ssml: string; voz: string; proveedor?: string }[] = [];
    const recibido: { pantallas: Record<string, unknown>; archivos: string[]; subtitulos: Record<string, string> }[] = [];
    const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]);
    const antes = await prisma.trabajoIA.count({ where: { proyectoId, tarea: 'VOZ' } });
    const previos = new Set((await prisma.trabajoIA.findMany({ where: { proyectoId, tarea: 'VOZ' }, select: { id: true } })).map((t) => t.id));
    await crearExportador({
      bd: prisma, redis, leer, subir,
      historia: {
        sintetizar: async (p) => (pedidos.push(p), { ...vozSimulada(p), simulada: false, proveedor: 'google', modelo: p.voz }),
        calcularBocas: async (p) => ({ bocas: [[0, 'B'], [p.duracionMs, 'X']], metodo: 'simulado' }),
      },
      video: async (contenido) => {
        const datos = contenido.datos.curso;
        const pantallas = Object.fromEntries((datos as { modulos: { capsulas: { pantallas: { id: string; narracion?: { porIdioma: { es: unknown } } }[] }[] }[] }).modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).map((p) => [p.id, p.narracion?.porIdioma.es]));
        recibido.push({ pantallas, archivos: contenido.lista, subtitulos: contenido.datos.subtitulos as Record<string, string> });
        return { mp4, plan: { segmentos: [], duracionS: 40, subtitulos: 'WEBVTT\n\n', advertencias: [] }, advertencias: [], audio: SOLO_VOZ };
      },
    })({ data: { trabajoId: exp.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
    // Las cuatro pantallas del guion, con la voz de cada una en el curso (Google Neural2 de LOTO).
    expect(pedidos.map((p) => [p.voz, p.proveedor])).toEqual(Array(4).fill(['es-US-Neural2-A', 'google']));
    expect(pedidos[0]!.ssml).toContain('Una operaria iba a limpiar una faja apagada.');
    const pista = recibido[0]!.pantallas.p09 as { recursoAudioId: string; subtitulosId: string; duracionMs: number; bocas: unknown[] };
    expect(pista).toMatchObject({ recursoAudioId: 'historia-p09-es-audio', subtitulosId: 'historia-p09-es-vtt', bocas: [[0, 'B'], [pista.duracionMs, 'X']] });
    expect(recibido[0]!.archivos.some((r) => r.includes('historia-p09-es-audio'))).toBe(true);
    expect(recibido[0]!.subtitulos['historia-p09-es-vtt']).toContain('Una operaria iba a limpiar');
    // Una pantalla que no está en el guion conserva la voz del curso.
    expect((recibido[0]!.pantallas.p04 as { recursoAudioId: string }).recursoAudioId).not.toContain('historia');
    const caracteres = guion.escenas.reduce((s: number, x: { narracion: string }) => s + x.narracion.length, 0);
    expect(await prisma.trabajoIA.count({ where: { proyectoId, tarea: 'VOZ' } })).toBe(antes + 4);
    const guardada = await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } });
    expect(guardada).toMatchObject({ estado: 'COMPLETADO', informe: { vozHistoria: { caracteres: expect.any(Number), costoUsd: expect.any(Number) } } });
    // El costo es el del registro (lo que se envió a la voz, con el diccionario); el estimado de la web queda cerca.
    const trabajos = (await prisma.trabajoIA.findMany({ where: { proyectoId, tarea: 'VOZ' } })).filter((t) => !previos.has(t.id));
    const costo = (guardada.informe as { vozHistoria: { caracteres: number; costoUsd: number } }).vozHistoria.costoUsd;
    // El registro guarda cada costo con 4 decimales.
    expect(trabajos).toHaveLength(4);
    expect(costo).toBeCloseTo(trabajos.reduce((x, t) => x + Number(t.costoUsd), 0), 3);
    expect(Math.abs(costo - costoVozUsd(caracteres, { proveedor: 'google', voz: 'es-US-Neural2-A' })) / costo).toBeLessThan(0.15);
    // La tarifa de la web y la API (`@aptio/schema`) es la misma que la del registro (`@aptio/ai`).
    for (const [prov, voz] of [['google', 'es-US-Neural2-A'], ['google', 'es-US-Chirp3-HD-A'], ['google', 'es-ES-Standard-A'], ['elevenlabs', 'x'], ['eleven-v4', 'x']] as const) {
      expect(costoVozUsd(12_345, { proveedor: prov, voz })).toBeCloseTo(costoVoz(12_345, voz, prov), 6);
    }

    // Sin la voz en el entorno, la exportación queda en error con el motivo y no se graba nada.
    const sinVoz = await prisma.exportacion.create({ data: { organizacionId: e.ids.orgId, cursoId, versionCurso: 3, formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', creadoPorId: e.ids.usuarioId, opciones: { relacion: '9:16', guion } } });
    await expect(crearExportador({ bd: prisma, redis, leer, subir, video: async () => { throw new Error('no debía armarse'); } })({
      data: { trabajoId: sinVoz.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined,
    })).rejects.toThrow('La voz nueva de la historia no está disponible en este entorno');
  }, 60_000);

  it('CP-248 · el video lleva la pista aprobada que se eligió y los efectos aprobados de su plantilla; el informe dice el volumen', async () => {
    const pieza = async (tipo: 'MUSICA' | 'EFECTO', estado: string, cuerpo: number, extra: { tono?: string; uso?: string }) => {
      const recursoId = randomUUID();
      await recurso(recursoId, 'AUDIO', `${tipo}-${cuerpo}.mp3`, 'audio/mpeg', new Uint8Array([cuerpo]), { proveedor: 'fal', modelo: 'fal-ai/minimax-music/v2', licencia: 'x' });
      return prisma.piezaAudio.create({ data: { organizacionId: e.ids.orgId, creadoPorId: e.ids.usuarioId, tipo, ...extra, nombre: `${tipo} ${cuerpo}`, modelo: 'minimax-music', endpoint: 'x', prompt: 'x', duracionSeg: 90, estado, recursoId, aprobadaEn: new Date() } });
    };
    const pista = await pieza('MUSICA', 'APROBADA', 1, { tono: 'tension' });
    const propuesta = await pieza('MUSICA', 'PROPUESTA', 2, { tono: 'tension' });
    await pieza('EFECTO', 'APROBADA', 3, { uso: 'whoosh' });
    const recibido: unknown[] = [];
    const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]);
    const exportador = crearExportador({
      bd: prisma, redis, leer, subir,
      video: async (_c, _p, _corto, mezcla) => {
        recibido.push(mezcla);
        return { mp4, plan: { segmentos: [], duracionS: 10, subtitulos: 'WEBVTT\n\n', advertencias: [] }, advertencias: [], audio: { lufs: -14, picoDbtp: -1, musica: Boolean(mezcla?.musica), duckingDb: mezcla?.musica ? 12 : null, efectos: 0 } };
      },
    });
    const correrCon = async (formato: 'VIDEO' | 'VIDEO_CORTO', opciones: object) => {
      const exp = await prisma.exportacion.create({ data: { organizacionId: e.ids.orgId, cursoId, versionCurso: 3, formato, perfilLms: 'generico', modoIdioma: 'unico', creadoPorId: e.ids.usuarioId, opciones } });
      await exportador({ data: { trabajoId: exp.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
      return prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } });
    };
    // El video del curso: la pista elegida, sin efectos.
    const curso = await correrCon('VIDEO', { musica: { piezaId: pista.id } });
    expect(recibido[0]).toEqual({ musica: new Uint8Array([1]), efectos: { transicion: null, tarjeta: null } });
    expect(curso.informe).toMatchObject({ audio: { lufs: -14, picoDbtp: -1, musica: 'MUSICA 1', duckingDb: 12 } });
    // Una pista que no está aprobada no entra: el video va sin música y se avisa.
    const sinAprobar = await correrCon('VIDEO', { musica: { piezaId: propuesta.id } });
    expect(recibido[1]).toMatchObject({ musica: null });
    expect(sinAprobar.informe).toMatchObject({ audio: { musica: null, duckingDb: null }, advertencias: expect.arrayContaining(['La música elegida ya no está aprobada o no se pudo leer: el video va sin música.']) });
    // El video corto «libre» pide whoosh al pasar de pantalla y pop en las tarjetas; el pop no está aprobado.
    const guion = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-24-video-corto.json`, 'utf8'));
    const corto = await correrCon('VIDEO_CORTO', { relacion: '9:16', guion: { titulo: guion.titulo, gancho: guion.gancho, cierre: guion.cierre, escenas: guion.escenas.map((x: { pantallaId: string; rotulo: string | null }) => ({ pantallaId: x.pantallaId, rotulo: x.rotulo })) }, musica: { piezaId: null } });
    expect(recibido[2]).toEqual({ musica: null, efectos: { transicion: new Uint8Array([3]), tarjeta: null } });
    expect(corto.informe).toMatchObject({ advertencias: expect.arrayContaining(['La biblioteca no tiene un efecto «Aparición de texto (pop)» aprobado: el video va sin ese efecto.']) });
  }, 60_000);

  it('CP-241 · la narración va en el MP3 liviano del paquete, se convierte una sola vez y nada suena solo', async () => {
    const llamadas: number[] = [];
    const liviano = new Uint8Array([0xff, 0xfb, 0x50, 0xc4, 7, 7, 7]);
    const audioPaquete = async (original: Uint8Array) => (llamadas.push(original.byteLength), { datos: liviano, lufsOriginal: -23 });
    const conAudio = (id: string) => crearExportador({ bd: prisma, redis, leer, subir, audioPaquete })({
      data: { trabajoId: id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined,
    });
    const v = (await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).version;
    for (const formato of ['SCORM12', 'HTML'] as const) {
      const exp = await exportacion(v, formato);
      const { recursoId } = await conAudio(exp.id);
      const zip = await JSZip.loadAsync(almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } })).claveS3)!);
      expect(await zip.file(`recursos/${ids.voz}.mp3`)!.async('uint8array')).toEqual(liviano);
      const informe = (await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).informe as { audio: unknown; advertencias: string[] };
      expect(informe.audio).toEqual({ narraciones: 1, formato: 'MP3 mono 64 kbps', lufs: -16 });
      // RN · El alumno inicia el audio: ningún archivo del paquete lo reproduce solo.
      // HU-2025 · La única excepción es el movimiento de las ilustraciones, que se crea mudo: cualquier otro caso falla.
      for (const nombre of Object.keys(zip.files).filter((n) => /\.(html|js)$/.test(n))) {
        const codigo = (await zip.file(nombre)!.async('string')).replace('autoplay:!0,loop:!0,muted:!0', '');
        expect({ nombre, autoplay: /autoplay/i.test(codigo) }).toEqual({ nombre, autoplay: false });
      }
    }
    // La copia liviana queda junto al original: la segunda exportación no la vuelve a hacer.
    expect(llamadas).toHaveLength(1);
    const voz = await prisma.recurso.findUniqueOrThrow({ where: { id: ids.voz } });
    expect(almacen.get(`${voz.claveS3}.paquete-v1.mp3`)).toEqual(liviano);

    // Si no se puede convertir, va el original y el informe lo dice.
    almacen.delete(`${voz.claveS3}.paquete-v1.mp3`);
    const falla = crearExportador({ bd: prisma, redis, leer, subir, audioPaquete: async () => { throw new Error('No se pudo leer el audio de la narración'); } });
    const exp = await exportacion(v);
    const { recursoId } = await falla({ data: { trabajoId: exp.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
    const zip = await JSZip.loadAsync(almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } })).claveS3)!);
    expect(await zip.file(`recursos/${ids.voz}.mp3`)!.async('uint8array')).toEqual(almacen.get(voz.claveS3));
    const informe = (await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).informe as { advertencias: string[] };
    expect(informe.advertencias).toContain('La narración «p02-es.mp3» va sin convertir a MP3 liviano: No se pudo leer el audio de la narración');
  }, 60_000);

  it('piloto LOTO · una imagen grande va en WebP liviano, se convierte una sola vez y, si falla, va la original', async () => {
    const llamadas: number[] = [];
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3]);
    const imagenPaquete = async (original: Uint8Array) => (llamadas.push(original.byteLength), webp);
    const con = (dep: NonNullable<Parameters<typeof crearExportador>[0]['imagenPaquete']>) => crearExportador({ bd: prisma, redis, leer, subir, imagenPaquete: dep });
    const correrCon = async (dep: NonNullable<Parameters<typeof crearExportador>[0]['imagenPaquete']>) => {
      const exp = await exportacion((await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).version);
      const { recursoId } = await con(dep)({ data: { trabajoId: exp.id, organizacionId: e.ids.orgId, tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined });
      const zip = await JSZip.loadAsync(almacen.get((await prisma.recurso.findUniqueOrThrow({ where: { id: recursoId } })).claveS3)!);
      return { zip, informe: (await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).informe as { advertencias: string[] } };
    };
    const img = await prisma.recurso.findUniqueOrThrow({ where: { id: ids.img } });
    almacen.delete(`${img.claveS3}.paquete-v1.webp`);
    const { zip } = await correrCon(imagenPaquete);
    expect(await zip.file(`recursos/${ids.img}.webp`)!.async('uint8array')).toEqual(webp);
    expect(zip.file(`recursos/${ids.img}.png`)).toBeNull();
    await correrCon(imagenPaquete);
    expect(llamadas).toHaveLength(1);
    expect(almacen.get(`${img.claveS3}.paquete-v1.webp`)).toEqual(webp);

    // Si la copia no pesa menos (null), o la conversión falla, va la original; el fallo se avisa.
    almacen.delete(`${img.claveS3}.paquete-v1.webp`);
    expect(await (await correrCon(async () => null)).zip.file(`recursos/${ids.img}.png`)!.async('uint8array')).toEqual(almacen.get(img.claveS3));
    const falla = await correrCon(async () => { throw new Error('formato no admitido'); });
    expect(await falla.zip.file(`recursos/${ids.img}.png`)!.async('uint8array')).toEqual(almacen.get(img.claveS3));
    expect(falla.informe.advertencias).toContain('La imagen «p20-faja.png» va sin reducir: formato no admitido');
  }, 60_000);

  it('una exportación de otra organización no se procesa', async () => {
    const exp = await exportacion(3);
    await expect(crearExportador({ bd: prisma, redis, leer, subir })({
      data: { trabajoId: exp.id, organizacionId: randomUUID(), tarea: TAREA_EXPORTAR }, queueName: 'export', updateProgress: async () => undefined,
    })).rejects.toThrow('no existe en la organización');
    expect((await prisma.exportacion.findUniqueOrThrow({ where: { id: exp.id } })).estado).toBe('EN_COLA');
  });

  it('el nombre del archivo no lleva tildes ni espacios', () => {
    expect(nombrePaquete('Inducción · Seguridad   2026', 7)).toBe('induccion-seguridad-2026-scorm12-v7.zip');
    expect(nombrePaquete('¡¿?!', 1)).toBe('curso-scorm12-v1.zip');
    expect(nombrePaquete('Inducción · Seguridad', 2, 'HTML')).toBe('induccion-seguridad-html-v2.zip');
    expect(nombrePaquete('Inducción · Seguridad', 2, 'KIT_GAMIFICACION', 'canvas')).toBe('induccion-seguridad-kit-canvas-v2.zip');
    expect(nombrePaquete('Inducción · Seguridad', 2, 'SCORM12_DINAMICO')).toBe('induccion-seguridad-scorm12-dinamico-v2.zip');
    expect(nombrePaquete('Inducción · Seguridad', 2, 'VIDEO')).toBe('induccion-seguridad-video-v2.mp4');
    expect(nombrePaquete('Inducción · Seguridad', 2, 'VIDEO_CORTO', 'generico', '9:16')).toBe('induccion-seguridad-corto-9x16-v2.mp4');
  });
});
