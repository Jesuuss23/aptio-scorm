// HU-0401 y HU-0408 · Lanzar, ver, cancelar y continuar la generación (CP-036, CP-037, CP-045) contra PostgreSQL real;
// la cola se sustituye por un doble. Las etapas corren en el worker y se prueban en apps/worker/test/generar.test.ts.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { DatosTrabajo, NombreCola } from '@aptio/colas';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { DETALLE_PROXIMAMENTE, ETAPAS } from '@aptio/schema/generacion';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { ColasService } from '../src/trabajos/colas.service.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@prueba.test`;

describe.skipIf(!hayBase && !process.env.CI)('generación del SCORM (HU-0401, HU-0408)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let orgId: string;
  let otraOrgId: string;
  let clienteId: string;
  let productorId: string;
  const cookies: Record<string, string> = {};
  const encolados: { cola: NombreCola; datos: DatosTrabajo; jobId: string | undefined }[] = [];
  let colaCaida = false;

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org generación', slug: `generacion-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `generacion-otra-${sufijo}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera Andina', idiomas: ['es'] } })).id;
    const otroClienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Banco Sur', idiomas: ['es'] } })).id;
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, organizacionId = orgId, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId, hashClave, emailVerificado: true, ...extra } });
    productorId = (await crear('productor', Rol.PRODUCTOR)).id;
    await crear('grafico', Rol.DISENADOR_GRAFICO);
    await crear('revisor', Rol.REVISOR_CLIENTE, orgId, { clienteId });
    await crear('revisor-otro', Rol.REVISOR_CLIENTE, orgId, { clienteId: otroClienteId });
    await crear('ajeno', Rol.ADMINISTRADOR, otraOrgId);

    const colas = {
      encolar: (cola: NombreCola, datos: DatosTrabajo, jobId?: string) => {
        if (colaCaida) return Promise.reject(new Error('Redis no responde'));
        encolados.push({ cola, datos, jobId });
        return Promise.resolve();
      },
    };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['productor', 'grafico', 'revisor', 'revisor-otro', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    await prisma.auditoria.deleteMany({ where: { organizacionId: { in: [orgId, otraOrgId] } } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { email: { endsWith: `-${sufijo}@prueba.test` } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.deleteMany({ where: { id: { in: [orgId, otraOrgId] } } });
  });

  beforeEach(() => {
    encolados.length = 0;
    colaCaida = false;
  });

  const como = (quien: string) => ({
    get: (ruta: string) => request(servidor).get(`/api/v1${ruta}`).set('Cookie', cookies[quien]!),
    post: (ruta: string, datos: object = {}) => request(servidor).post(`/api/v1${ruta}`).set('Cookie', cookies[quien]!).send(datos),
  });
  async function proyecto(material: 'listo' | 'pendiente' | 'error' | null = 'listo') {
    const p = await prisma.proyecto.create({
      data: { organizacionId: orgId, clienteId, nombre: 'Bloqueo y etiquetado', creadoPorId: productorId, pantallasObjetivo: 30, publico: 'Técnicos de planta', tono: 'cercano' },
    });
    if (material) await prisma.materialFuente.create({ data: { proyectoId: p.id, tipo: 'TEMA', tema: 'LOTO', estado: material } });
    return p.id;
  }
  const estadoProyecto = async (id: string) => (await prisma.proyecto.findUniqueOrThrow({ where: { id } })).estado;

  it('CP-036 · lanza la generación con las 11 etapas en cola y la encola en la cola ia', async () => {
    const id = await proyecto();
    const res = await como('productor').post(`/proyectos/${id}/generaciones`, { idiomas: ['es', 'en'] });
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({
      proyectoId: id, estado: 'EN_COLA', avance: 0, costoUsd: 0, terminadoEn: null,
      parametros: { pantallas: 30, idiomas: ['es', 'en'], publico: 'Técnicos de planta', tono: 'cercano', porcentajeActividades: 40 },
    });
    expect(res.body.etapas.map((e: { etapa: string }) => e.etapa)).toEqual([...ETAPAS]);
    expect(res.body.etapas.every((e: { estado: string; orden: number }, i: number) => e.estado === 'EN_COLA' && e.orden === i + 1)).toBe(true);
    expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: res.body.id, organizacionId: orgId, tarea: 'GENERAR' }, jobId: `${res.body.id}-1` }]);
    expect(await estadoProyecto(id)).toBe('GENERANDO');
    expect(await prisma.auditoria.count({ where: { accion: 'GENERACION_LANZADA', entidadId: res.body.id } })).toBe(1);

    // El equipo y el revisor de ese cliente la ven; la lista va de la más nueva a la más antigua.
    expect((await como('grafico').get(`/generaciones/${res.body.id}`)).body.id).toBe(res.body.id);
    expect((await como('revisor').get(`/proyectos/${id}/generaciones`)).body.map((g: { id: string }) => g.id)).toEqual([res.body.id]);
  });

  it('CP-366 · las etapas 9 y 11 dentro de la generación se piden al lanzarla; sin pedirlas no queda nada guardado', async () => {
    const sin = await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { automatico: { ingles: false } });
    expect(sin.status).toBe(202);
    expect(sin.body.parametros).not.toHaveProperty('automatico');
    const con = await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { automatico: { paquete: true, ingles: false } });
    expect(con.status).toBe(202);
    expect(con.body.parametros.automatico).toEqual({ paquete: true });
    const las2 = await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { automatico: { paquete: true, ingles: true } });
    expect(las2.body.parametros.automatico).toEqual({ ingles: true, paquete: true });
    // Valores que no son sí o no, o campos desconocidos, se rechazan.
    expect((await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { automatico: { paquete: 'si' } })).status).toBe(422);
    expect((await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { automatico: { video: true } })).status).toBe(422);
  });

  // ADR-033 · CP-374 · La información adicional del personaje se pide al lanzar la generación.
  it('CP-374 · la información adicional se guarda en la generación solo si se pide', async () => {
    const sin = await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { informacionAdicional: false });
    expect(sin.status).toBe(202);
    expect(sin.body.parametros).not.toHaveProperty('informacionAdicional');
    const con = await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { informacionAdicional: true });
    expect(con.status).toBe(202);
    expect(con.body.parametros.informacionAdicional).toBe(true);
    expect((await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { informacionAdicional: 'si' })).status).toBe(422);
  });

  it('CP-037 · un segundo lanzamiento, aunque sea simultáneo, recibe 409 y no crea otra generación', async () => {
    const id = await proyecto();
    const [a, b] = await Promise.all([como('productor').post(`/proyectos/${id}/generaciones`), como('productor').post(`/proyectos/${id}/generaciones`)]);
    expect([a.status, b.status].sort()).toEqual([202, 409]);
    const rechazo = a.status === 409 ? a : b;
    expect(rechazo.body.codigo).toBe('GENERACION_ACTIVA');
    expect(await prisma.generacion.count({ where: { proyectoId: id } })).toBe(1);
    expect(encolados).toHaveLength(1);
  });

  it('exige material leído: sin material, en lectura o con error devuelve 422', async () => {
    for (const [material, codigo] of [[null, 'SIN_MATERIAL'], ['pendiente', 'MATERIAL_EN_PROCESO'], ['error', 'SIN_MATERIAL']] as const) {
      const res = await como('productor').post(`/proyectos/${await proyecto(material)}/generaciones`);
      expect(res.status).toBe(422);
      expect(res.body.codigo).toBe(codigo);
    }
    expect((await como('productor').post(`/proyectos/${await proyecto()}/generaciones`, { pantallas: 2 })).status).toBe(422);
    expect(encolados).toHaveLength(0);
  });

  it('CP-045 · cancelar conserva las etapas terminadas y deja las pendientes canceladas', async () => {
    const id = await proyecto();
    const g = (await como('productor').post(`/proyectos/${id}/generaciones`)).body;
    // El worker ya terminó las etapas 1 y 2 y está en la 3.
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: { lte: 2 } }, data: { estado: 'COMPLETADO', detalle: { texto: 'hecho' } } });
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: 3 }, data: { estado: 'EN_CURSO' } });
    await prisma.generacion.update({ where: { id: g.id }, data: { estado: 'EN_CURSO' } });

    const res = await como('productor').post(`/generaciones/${g.id}/cancelar`);
    expect(res.status).toBe(202);
    expect(res.body.estado).toBe('CANCELADO');
    expect(res.body.avance).toBe(18);
    expect(res.body.etapas.slice(0, 4).map((e: { estado: string }) => e.estado)).toEqual(['COMPLETADO', 'COMPLETADO', 'CANCELADO', 'CANCELADO']);
    expect(res.body.etapas[0].detalle).toBe('hecho');
    expect(await estadoProyecto(id)).toBe('BORRADOR');
    expect((await como('productor').post(`/generaciones/${g.id}/cancelar`)).body.codigo).toBe('GENERACION_TERMINADA');

    // Cancelada, ya se puede lanzar otra en el mismo proyecto.
    expect((await como('productor').post(`/proyectos/${id}/generaciones`)).status).toBe(202);
  });

  it('HU-0408 · continuar retoma desde la etapa con error sin tocar las terminadas', async () => {
    const id = await proyecto();
    const g = (await como('productor').post(`/proyectos/${id}/generaciones`)).body;
    expect((await como('productor').post(`/generaciones/${g.id}/continuar`)).body.codigo).toBe('GENERACION_NO_RETOMABLE');

    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: 1 }, data: { estado: 'COMPLETADO', detalle: { texto: 'resumen' } } });
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: 2 }, data: { estado: 'ERROR', detalle: { texto: '529' } } });
    // La etapa 4 se canceló con 2 pantallas ya compuestas: al continuar se quedan para que el worker las reutilice.
    const parcial = { total: 30, pantallas: [{ id: 'p01' }, { id: 'p02' }], huellas: { p01: 'a', p02: 'b' } };
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, etapa: 'PANTALLAS' }, data: { estado: 'CANCELADO', detalle: { texto: '2 de 30 pantallas listas', datos: parcial } } });
    await prisma.generacion.update({ where: { id: g.id }, data: { estado: 'ERROR', terminadoEn: new Date() } });
    encolados.length = 0;

    const res = await como('productor').post(`/generaciones/${g.id}/continuar`);
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({ estado: 'EN_COLA', terminadoEn: null });
    expect(res.body.etapas[0]).toMatchObject({ estado: 'COMPLETADO', detalle: 'resumen' });
    expect(res.body.etapas[1]).toMatchObject({ estado: 'EN_COLA', detalle: null });
    expect(res.body.etapas[3]).toMatchObject({ etapa: 'PANTALLAS', estado: 'EN_COLA', detalle: 'Se retoma con lo que ya estaba listo' });
    expect((await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, etapa: 'PANTALLAS' } })).detalle).toEqual({ texto: 'Se retoma con lo que ya estaba listo', datos: parcial });
    // Otro jobId: BullMQ descarta un trabajo repetido con el mismo id.
    expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: g.id, organizacionId: orgId, tarea: 'GENERAR' }, jobId: `${g.id}-2` }]);
    expect(await estadoProyecto(id)).toBe('GENERANDO');
  });

  it('SUP-373 · el avance no cuenta las etapas en espera de un sprint siguiente (igual que el worker)', async () => {
    const id = await proyecto();
    const g = (await como('productor').post(`/proyectos/${id}/generaciones`)).body;
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: { lte: 4 } }, data: { estado: 'COMPLETADO', detalle: { texto: 'hecho' } } });
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, etapa: 'ILUSTRACIONES' }, data: { detalle: { texto: DETALLE_PROXIMAMENTE } } });
    // 4 de las 10 habilitadas (antes: 4 de 11 = 36 %).
    expect((await como('grafico').get(`/generaciones/${g.id}`)).body.avance).toBe(40);
  });

  it('CP-038 · el resultado de una etapa terminada trae sus datos; una sin terminar, null', async () => {
    const id = await proyecto();
    const g = (await como('productor').post(`/proyectos/${id}/generaciones`)).body;
    const datos = { ideas: [{ id: 't04-f01', texto: 'Bloqueo: colocar un candado personal.', paginas: [7] }], acta: { titulo: 'Acta', temas: [], textoActa: 'Sin omitidos' } };
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: 1 }, data: { estado: 'COMPLETADO', detalle: { texto: '30 páginas → 1 idea clave', datos } } });
    const res = await como('revisor').get(`/generaciones/${g.id}/etapas/RESUMEN_MATERIAL`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ etapa: 'RESUMEN_MATERIAL', estado: 'COMPLETADO', detalle: '30 páginas → 1 idea clave', datos });
    expect((await como('grafico').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body).toMatchObject({ estado: 'EN_COLA', datos: null });
    // CP-043: la etapa 4 en curso muestra las pantallas que ya están listas.
    const parcial = { total: 30, pantallas: [{ id: 'p01', disposicion: 'portada' }] };
    await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, etapa: 'PANTALLAS' }, data: { estado: 'EN_CURSO', detalle: { texto: '1 de 30 pantallas listas', datos: parcial } } });
    expect((await como('grafico').get(`/generaciones/${g.id}/etapas/PANTALLAS`)).body).toMatchObject({ estado: 'EN_CURSO', detalle: '1 de 30 pantallas listas', datos: parcial });
    expect((await como('grafico').get(`/generaciones/${g.id}/etapas/NO_EXISTE`)).status).toBe(404);
    expect((await como('ajeno').get(`/generaciones/${g.id}/etapas/RESUMEN_MATERIAL`)).status).toBe(404);
  });

  it('si la cola no responde, la generación queda en error y el proyecto en borrador', async () => {
    const id = await proyecto();
    colaCaida = true;
    expect((await como('productor').post(`/proyectos/${id}/generaciones`)).status).toBe(500);
    const g = await prisma.generacion.findFirstOrThrow({ where: { proyectoId: id } });
    expect(g.estado).toBe('ERROR');
    expect(await estadoProyecto(id)).toBe('BORRADOR');
  });

  it('permisos: el gráfico y el revisor no lanzan; otro cliente u otra organización no la ven', async () => {
    const id = await proyecto();
    expect((await como('grafico').post(`/proyectos/${id}/generaciones`)).status).toBe(403);
    expect((await como('revisor').post(`/proyectos/${id}/generaciones`)).status).toBe(403);
    const g = (await como('productor').post(`/proyectos/${id}/generaciones`)).body;
    expect((await como('revisor').post(`/generaciones/${g.id}/cancelar`)).status).toBe(403);
    expect((await como('revisor-otro').get(`/generaciones/${g.id}`)).status).toBe(404);
    expect((await como('ajeno').get(`/generaciones/${g.id}`)).status).toBe(404);
    expect((await como('ajeno').get(`/proyectos/${id}/generaciones`)).status).toBe(404);
    expect((await como('ajeno').get(`/generaciones/${g.id}/eventos`)).status).toBe(404);
  });

  describe('ADR-017 · revisión humana en cada etapa', () => {
    /** Lo que deja el worker al terminar una etapa: la etapa y la generación esperan la revisión. */
    async function enRevision(orden = 2, datos: unknown = { objetivos: ['O1'] }) {
      const id = await proyecto();
      const g = (await como('productor').post(`/proyectos/${id}/generaciones`)).body;
      await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden: { lt: orden } }, data: { estado: 'COMPLETADO', detalle: { texto: 'hecho' } } });
      await prisma.generacionEtapa.updateMany({ where: { generacionId: g.id, orden }, data: { estado: 'EN_REVISION', detalle: { texto: 'Objetivos listos', datos } as object } });
      await prisma.generacion.update({ where: { id: g.id }, data: { estado: 'EN_REVISION' } });
      encolados.length = 0;
      return { id, g };
    }

    it('la etapa en revisión muestra su propuesta; aprobar la termina, guarda la ronda y vuelve a encolar', async () => {
      const { id, g } = await enRevision();
      const etapa = (await como('revisor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body;
      expect(etapa).toMatchObject({ estado: 'EN_REVISION', datos: { objetivos: ['O1'] }, revisiones: [], admiteIndicaciones: true, rondas: 0 });
      // Una generación detenida en revisión sigue activa: no se lanza otra en el proyecto.
      expect((await como('productor').post(`/proyectos/${id}/generaciones`)).body.codigo).toBe('GENERACION_ACTIVA');
      // El revisor del cliente y el gráfico ven, pero no deciden.
      expect((await como('revisor').post(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/aprobar`)).status).toBe(403);
      expect((await como('grafico').post(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/aprobar`)).status).toBe(403);
      // Solo la etapa que espera revisión.
      expect((await como('productor').post(`/generaciones/${g.id}/etapas/STORYBOARD_GUION/aprobar`)).body.codigo).toBe('ETAPA_SIN_REVISION');
      expect((await como('productor').post(`/generaciones/${g.id}/etapas/NO_EXISTE/aprobar`)).status).toBe(404);

      const res = await como('productor').post(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/aprobar`);
      expect(res.status).toBe(202);
      expect(res.body.estado).toBe('EN_COLA');
      expect(res.body.etapas[1]).toMatchObject({ estado: 'COMPLETADO', rondas: 1 });
      expect(encolados).toEqual([{ cola: 'ia', datos: { trabajoId: g.id, organizacionId: orgId, tarea: 'GENERAR' }, jobId: `${g.id}-2` }]);
      const despues = (await como('productor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body;
      expect(despues.revisiones).toEqual([expect.objectContaining({ ronda: 1, decision: 'APROBADA', indicaciones: null, autorId: productorId, autor: 'productor' })]);
      expect(await prisma.auditoria.count({ where: { entidadId: g.id, accion: 'ETAPA_APROBADA' } })).toBe(1);
      // Aprobar dos veces no vale.
      expect((await como('productor').post(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/aprobar`)).body.codigo).toBe('ETAPA_SIN_REVISION');
    });

    it('rehacer guarda las indicaciones normalizadas, deja la propuesta anterior y vuelve a encolar', async () => {
      const { g } = await enRevision();
      const res = await como('productor').post(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/rehacer`, {
        conservar: [{ ref: 'O1', texto: ' el objetivo de bloqueo ' }], quitar: [{ ref: 'p04', texto: 'la pantalla de historia' }, { texto: '   ' }],
        agregar: [{ texto: 'un caso de bodega' }], comentario: ' Menos texto ',
      });
      expect(res.status).toBe(202);
      expect(res.body.etapas[1]).toMatchObject({ estado: 'EN_COLA', rondas: 1 });
      const fila = await prisma.revisionEtapa.findFirstOrThrow({ where: { etapa: { generacionId: g.id } } });
      expect(fila).toMatchObject({
        ronda: 1, decision: 'REHACER',
        indicaciones: { conservar: [{ ref: 'O1', texto: 'el objetivo de bloqueo' }], quitar: [{ ref: 'p04', texto: 'la pantalla de historia' }], agregar: [{ texto: 'un caso de bodega' }], comentario: 'Menos texto' },
      });
      // La propuesta anterior queda guardada para que el worker la corrija.
      expect((await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, orden: 2 } })).detalle).toEqual({ texto: 'Objetivos listos', datos: { objetivos: ['O1'] } });
      expect(encolados).toHaveLength(1);
    });

    it('rechaza indicaciones vacías, contradictorias, etapas sin indicaciones y más de 5 rondas', async () => {
      const { g } = await enRevision();
      const ruta = `/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/rehacer`;
      expect((await como('productor').post(ruta, { quitar: [{ texto: '  ' }] })).body).toMatchObject({ codigo: 'INDICACIONES_NO_VALIDAS', mensaje: 'Escribe al menos una indicación o un comentario' });
      const contradictoria = await como('productor').post(ruta, { conservar: [{ ref: 'p04', texto: 'la historia' }], quitar: [{ ref: 'P04', texto: 'otra cosa' }] });
      expect(contradictoria.status).toBe(422);
      expect(contradictoria.body).toMatchObject({ codigo: 'INDICACIONES_CONTRADICTORIAS', mensaje: '«p04» está en Conservar y en Quitar' });
      expect((await como('productor').post(ruta, { comentario: 'x'.repeat(2001) })).status).toBe(422);
      expect(encolados).toHaveLength(0);

      const voz = await enRevision(6, { pantallas: 30 });
      expect((await como('productor').post(`/generaciones/${voz.g.id}/etapas/VOZ_ES/rehacer`, { comentario: 'más lento' })).body.codigo).toBe('REHACER_NO_DISPONIBLE');
      expect((await como('productor').get(`/generaciones/${voz.g.id}/etapas/VOZ_ES`)).body.admiteIndicaciones).toBe(false);

      const etapaId = (await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, orden: 2 } })).id;
      await prisma.revisionEtapa.createMany({ data: [1, 2, 3, 4, 5].map((ronda) => ({ etapaId, ronda, decision: 'REHACER' as const, autorId: productorId })) });
      expect((await como('productor').post(ruta, { comentario: 'otra vez' })).body.codigo).toBe('REHECHOS_AGOTADOS');
    });

    it('fase 2 · el historial de rondas trae el informe de la IA revisora', async () => {
      const { g } = await enRevision();
      const etapaId = (await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, orden: 2 } })).id;
      const verificacion = {
        estado: 'lista', resumen: 'Se cumplió lo pedido.', recomendacion: 'aprobar', costoUsd: 0.02, contradicciones: [], mejoras: [],
        indicaciones: [{ numero: 1, campo: 'comentario', texto: 'Menos texto', estado: 'cumplida', explicacion: 'p05 bajó a 18 palabras.' }],
      };
      await prisma.revisionEtapa.create({ data: { etapaId, ronda: 1, decision: 'REHACER', autorId: productorId, indicaciones: { comentario: 'Menos texto' }, verificacion } });
      const etapa = (await como('revisor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body;
      expect(etapa.revisiones).toEqual([expect.objectContaining({ ronda: 1, decision: 'REHACER', verificacion })]);
      await como('productor').post(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/aprobar`);
      const despues = (await como('revisor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body;
      expect(despues.revisiones[1]).toMatchObject({ ronda: 2, decision: 'APROBADA', verificacion: null });
    });

    it('fase 3 · aprobar con textos corregidos guarda la propuesta corregida, la ronda y la auditoría', async () => {
      const estructura = {
        objetivos: [{ id: 'O1', texto: { es: 'Identificar las energías' }, nivelBloom: 'recordar', verbo: 'identificar' }],
        modulos: [{ id: 'M1', titulo: { es: 'Módulo' }, capsulas: [{ id: 'C1', titulo: { es: 'Cápsula' }, objetivoIds: ['O1'], duracionEstimadaMin: 5, pantallas: [] }] }],
        supuestos: [], actividades: { minimas: null, total: 0 },
      };
      const { g } = await enRevision(2, estructura);
      expect((await como('productor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body.admiteEdicion).toBe(true);
      const ruta = `/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA/aprobar`;
      // Un campo que no existe o vacío no se guarda y la etapa sigue esperando.
      const mala = await como('productor').post(ruta, { ediciones: [{ id: 'O9', campo: 'texto', valor: 'x' }, { id: 'O1', campo: 'verbo', valor: ' ' }] });
      expect(mala.status).toBe(422);
      expect(mala.body).toMatchObject({ codigo: 'EDICIONES_NO_VALIDAS', mensaje: 'No hay un campo «texto» en «O9» que se pueda corregir', detalles: [{}, { mensaje: '«O1 · verbo (recordar)» no puede quedar vacío' }] });
      expect(encolados).toHaveLength(0);

      const res = await como('productor').post(ruta, { ediciones: [{ id: 'O1', campo: 'texto', valor: 'Reconocer las seis energías' }, { id: 'C1', campo: 'tituloCapsula', valor: 'Cápsula' }] });
      expect(res.status).toBe(202);
      const fila = await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, orden: 2 } });
      expect(fila.estado).toBe('COMPLETADO');
      expect((fila.detalle as { texto: string; datos: typeof estructura }).texto).toBe('Objetivos listos');
      expect((fila.detalle as { datos: typeof estructura }).datos.objetivos[0]!.texto.es).toBe('Reconocer las seis energías');
      const despues = (await como('productor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body;
      // Solo cuenta lo que cambió (el título de la cápsula quedó igual).
      expect(despues.revisiones).toEqual([expect.objectContaining({ decision: 'APROBADA', ediciones: [{ id: 'O1', campo: 'texto', valor: 'Reconocer las seis energías' }] })]);
      expect((await prisma.auditoria.findFirstOrThrow({ where: { entidadId: g.id, accion: 'ETAPA_APROBADA' } })).datos).toEqual({ etapa: 'OBJETIVOS_ESTRUCTURA', ediciones: 1 });
      expect(encolados).toHaveLength(1);

      // En Voz no se corrigen textos al aprobar; aprobar sin cambios guarda ediciones null.
      const voz = await enRevision(6, { pantallas: 30 });
      expect((await como('productor').get(`/generaciones/${voz.g.id}/etapas/VOZ_ES`)).body.admiteEdicion).toBe(false);
      expect((await como('productor').post(`/generaciones/${voz.g.id}/etapas/VOZ_ES/aprobar`, { ediciones: [{ id: 'p01', campo: 'titulo', valor: 'x' }] })).body.codigo).toBe('EDICION_NO_DISPONIBLE');
      await como('productor').post(`/generaciones/${voz.g.id}/etapas/VOZ_ES/aprobar`, {});
      expect((await como('productor').get(`/generaciones/${voz.g.id}/etapas/VOZ_ES`)).body.revisiones[0].ediciones).toBeNull();
    });

    it('HU-1823 · aprobar Pantallas con textos corregidos cambia los bloques del curso y guarda una versión', async () => {
      const curso = JSON.parse(readFileSync(new URL('../../../packages/ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));
      const datos = {
        total: 1, kit: { nombre: 'Base', paleta: {}, tipografias: { titulos: 'Inter', textos: 'Inter' }, personaje: null }, modelos: {}, advertencias: [],
        pantallas: [{ id: 'p04', orden: 4, capsulaId: 'C1', titulo: 'Apagado', disposicion: 'dato', fondo: 'fondo', pedidosImagen: [],
          campos: { titulo: 'Apagado no es lo mismo que seguro', datoGrande: 'Apagado ≠ energía cero', texto: 'Un equipo puede guardar energía' } }],
        curso: { id: 'x', version: 1 },
      };
      const { id, g } = await enRevision(4, datos);
      const c = await prisma.curso.create({ data: { organizacionId: orgId, proyectoId: id, versionEsquema: '0.2.0', documento: curso, version: 1 } });
      expect((await como('productor').get(`/generaciones/${g.id}/etapas/PANTALLAS`)).body.admiteEdicion).toBe(true);
      const ruta = `/generaciones/${g.id}/etapas/PANTALLAS/aprobar`;
      expect((await como('productor').post(ruta, { ediciones: [{ id: 'p04', campo: 'pregunta', valor: 'x' }] })).body.codigo).toBe('EDICIONES_NO_VALIDAS');

      const res = await como('productor').post(ruta, { ediciones: [{ id: 'p04', campo: 'titulo', valor: 'Apagado no es seguro' }, { id: 'p04', campo: 'texto', valor: 'Un equipo puede guardar energía' }] });
      expect(res.status).toBe(202);
      const despues = await prisma.curso.findUniqueOrThrow({ where: { id: c.id } });
      expect(despues.version).toBe(2);
      type B = { id: string; contenido?: { es: string }; origen?: { revisado: boolean } };
      const bloques = (despues.documento as { modulos: { capsulas: { pantallas: { id: string; bloques: B[] }[] }[] }[] }).modulos
        .flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((p) => p.id === 'p04')!.bloques;
      expect(bloques.find((b) => b.id === 'p04-titulo')).toMatchObject({ contenido: { es: 'Apagado no es seguro' }, origen: { revisado: true } });
      // Lo que no cambió queda igual.
      expect(bloques.find((b) => b.id === 'p04-dato-grande')).toMatchObject({ contenido: { es: 'Apagado ≠ energía cero' }, origen: { revisado: false } });
      expect(await prisma.cursoVersion.findFirst({ where: { cursoId: c.id, version: 2 } })).toMatchObject({ motivo: 'corrección al aprobar Pantallas' });
      const fila = await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, etapa: 'PANTALLAS' } });
      expect((fila.detalle as { datos: typeof datos }).datos).toMatchObject({ curso: { version: 2 }, pantallas: [{ campos: { titulo: 'Apagado no es seguro' } }] });
      expect((await como('productor').get(`/generaciones/${g.id}/etapas/PANTALLAS`)).body.revisiones[0].ediciones).toEqual([{ id: 'p04', campo: 'titulo', valor: 'Apagado no es seguro' }]);
    });

    it('HU-1805 · aprobar la muestra de ilustraciones la vuelve a encolar para el lote y guarda la dirección en el kit (HU-1808)', async () => {
      const direccion = { tecnica: 'Vector plano', luz: 'Luz suave', escenario: 'Planta', reglas: ['Sin texto'], proveedor: 'recraft' };
      const datos = {
        fase: 'muestra', direccion, origenDireccion: 'derivada', paleta: {}, notas: [], total: 12, muestraIds: ['p05-img'], simulada: true, advertencias: [],
        imagenes: [{ pedidoId: 'p05-img', pantallaId: 'p05', uso: 'principal', descripcion: 'Tablero', recursoId: '00000000-0000-4000-8000-000000000001', mime: 'image/svg+xml', prompt: 'x', alt: 'Tablero', decorativa: false, reutilizada: false, costoUsd: 0 }],
      };
      await prisma.kitMarca.create({
        data: { clienteId, estilo: 'Industrial', paleta: {}, tipografias: {}, voces: {} },
      });
      try {
        const { g } = await enRevision(5, datos);
        // SUP-435 (CP-280) · Antes se aprobó otra etapa (su trabajo fue «-2»): la muestra aprobada necesita otro id.
        await prisma.auditoria.create({ data: { organizacionId: orgId, accion: 'ETAPA_APROBADA', entidad: 'Generacion', entidadId: g.id, datos: { etapa: 'PANTALLAS' } } });
        const etapa = (await como('productor').get(`/generaciones/${g.id}/etapas/ILUSTRACIONES`)).body;
        expect(etapa).toMatchObject({ admiteIndicaciones: true, admiteEdicion: false, datos: { fase: 'muestra' } });
        const ruta = `/generaciones/${g.id}/etapas/ILUSTRACIONES/aprobar`;
        expect((await como('productor').post(ruta, { ediciones: [{ id: 'p05', campo: 'titulo', valor: 'x' }] })).body.codigo).toBe('EDICION_NO_DISPONIBLE');
        const res = await como('productor').post(ruta);
        expect(res.status).toBe(202);
        // La etapa no termina: vuelve a la cola marcada para dibujar el lote, y la generación se encola.
        const fila = await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, etapa: 'ILUSTRACIONES' } });
        expect(fila.estado).toBe('EN_COLA');
        expect((fila.detalle as { texto: string; datos: { muestraAprobada: boolean } })).toMatchObject({ texto: 'Muestra aprobada: se dibujan las 12 ilustraciones', datos: { muestraAprobada: true, fase: 'muestra' } });
        expect(encolados).toHaveLength(1);
        // Sin contar MUESTRA_APROBADA el id repetía «-2» y BullMQ descartaba el trabajo: la etapa quedaba «En espera».
        expect(encolados[0]!.jobId).toBe(`${g.id}-3`);
        expect(await prisma.revisionEtapa.findFirst({ where: { etapaId: fila.id } })).toMatchObject({ decision: 'APROBADA', ronda: 1 });
        // HU-1808 · El kit no tenía dirección: queda la aprobada, con versión nueva.
        const kit = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } });
        expect(kit).toMatchObject({ direccionArte: direccion, version: 2 });
        expect(await prisma.auditoria.findFirst({ where: { entidadId: g.id, accion: 'MUESTRA_APROBADA' } })).toMatchObject({ datos: { etapa: 'ILUSTRACIONES', imagenes: 1, guardadaEnKit: true } });

        // Una segunda muestra aprobada no pisa la dirección que el kit ya tiene.
        const otra = await enRevision(5, { ...datos, direccion: { ...direccion, tecnica: 'Acuarela' } });
        await como('productor').post(`/generaciones/${otra.g.id}/etapas/ILUSTRACIONES/aprobar`);
        expect((await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId } })).direccionArte).toEqual(direccion);
      } finally {
        await prisma.kitMarca.deleteMany({ where: { clienteId } });
      }
    });

    it('HU-1807, HU-1806 y HU-1812 · decidir por imagen encola solo lo pedido; un recurso ajeno responde 404 y queda auditado', async () => {
      const img = (n: string, extra: object = {}) => ({
        pedidoId: `${n}-img`, pantallaId: n, uso: 'principal', descripcion: 'Tablero', recursoId: '00000000-0000-4000-8000-000000000001', mime: 'image/svg+xml', prompt: 'x',
        alt: 'Tablero', decorativa: false, reutilizada: false, costoUsd: 0.08, ...extra,
      });
      const datos = {
        fase: 'lote', direccion: { tecnica: 'Vector', luz: 'Suave', escenario: 'Planta', reglas: [], proveedor: 'recraft' }, origenDireccion: 'kit', paleta: {}, notas: [], total: 3,
        muestraIds: ['p05-img'], simulada: true, advertencias: [],
        imagenes: [img('p05'), img('p06', { variantes: [{ recursoId: '00000000-0000-4000-8000-000000000001', mime: 'image/svg+xml' }, { recursoId: '00000000-0000-4000-8000-000000000002', mime: 'image/svg+xml' }] }), img('p07')],
      };
      const propio = await prisma.recurso.create({ data: { organizacionId: orgId, clienteId, tipo: 'SVG', origen: 'BIBLIOTECA', claveS3: `bib/propio-${sufijo}`, mime: 'image/svg+xml', bytes: 1, hash: 'x', nombre: 'propio.svg' } });
      const ajeno = await prisma.recurso.create({ data: { organizacionId: otraOrgId, tipo: 'SVG', origen: 'BIBLIOTECA', claveS3: `bib/ajeno-${sufijo}`, mime: 'image/svg+xml', bytes: 1, hash: 'x', nombre: 'ajeno.svg' } });
      const conexion = await prisma.configProveedor.create({ data: { organizacionId: orgId, tarea: 'IMAGEN', proveedor: 'recraft', modelo: 'recraftv3', limiteGastoMensualUsd: 20 } });
      try {
        const { g } = await enRevision(5, datos);
        // HU-1812 · La etapa trae el gasto del mes en imágenes y el límite, para el gasto previsto.
        const etapa = (await como('productor').get(`/generaciones/${g.id}/etapas/ILUSTRACIONES`)).body;
        expect(etapa.gastoImagenes).toEqual({ gastoMesUsd: 0, limiteGastoMensualUsd: 20, costoImagenUsd: 0.08 });
        expect((await como('productor').get(`/generaciones/${g.id}/etapas/OBJETIVOS_ESTRUCTURA`)).body.gastoImagenes).toBeUndefined();

        const ruta = `/generaciones/${g.id}/etapas/ILUSTRACIONES/imagenes`;
        expect((await como('revisor').post(ruta, { rehacer: [{ pedidoId: 'p05-img', indicacion: 'Con casco' }] })).status).toBe(403);
        const vacio = await como('productor').post(ruta, {});
        expect(vacio.status).toBe(422);
        expect(vacio.body.codigo).toBe('DECISIONES_NO_VALIDAS');
        expect((await como('productor').post(ruta, { rehacer: [{ pedidoId: 'p05-img', indicacion: 'x', variantes: 5 }] })).status).toBe(422);
        expect((await como('productor').post(ruta, { elegir: [{ pedidoId: 'p07-img', recursoId: propio.id }] })).body.codigo).toBe('DECISIONES_NO_VALIDAS');

        // SUP-383 · Un recurso de otra organización: 404 y auditoría, sin encolar.
        const fuera = await como('productor').post(ruta, { reemplazar: [{ pedidoId: 'p07-img', recursoId: ajeno.id }] });
        expect(fuera.status).toBe(404);
        expect(fuera.body.codigo).toBe('RECURSO_NO_ENCONTRADO');
        expect(await prisma.auditoria.findFirst({ where: { entidadId: g.id, accion: 'RECURSO_AJENO_RECHAZADO' } })).toMatchObject({ datos: { recursoIds: [ajeno.id] } });
        expect(encolados).toHaveLength(0);

        const res = await como('productor').post(ruta, {
          rehacer: [{ pedidoId: 'p05-img', indicacion: '  Que use casco amarillo ', variantes: 3 }],
          reemplazar: [{ pedidoId: 'p07-img', recursoId: propio.id }],
          elegir: [{ pedidoId: 'p06-img', recursoId: '00000000-0000-4000-8000-000000000002' }],
        });
        expect(res.status).toBe(202);
        expect(encolados).toHaveLength(1);
        const fila = await prisma.generacionEtapa.findFirstOrThrow({ where: { generacionId: g.id, etapa: 'ILUSTRACIONES' } });
        expect(fila.estado).toBe('EN_COLA');
        expect(fila.detalle).toMatchObject({
          texto: 'Cambios en las imágenes: 1 por rehacer, 1 de la biblioteca, 1 con otra variante',
          datos: { fase: 'lote', pendientes: { rehacer: [{ pedidoId: 'p05-img', indicacion: 'Que use casco amarillo', variantes: 3 }], reemplazar: [{ recursoId: propio.id }], elegir: [{ pedidoId: 'p06-img' }] } },
        });
        // No es una ronda «rehacer» de la etapa (eso dibujaría otra muestra).
        expect(await prisma.revisionEtapa.count({ where: { etapaId: fila.id } })).toBe(0);
        expect(await prisma.auditoria.findFirst({ where: { entidadId: g.id, accion: 'IMAGENES_DECIDIDAS' } })).toMatchObject({ datos: { rehacer: ['p05-img'], imagenes: 3 } });
        // Ya no espera revisión.
        expect((await como('productor').post(ruta, { rehacer: [{ pedidoId: 'p05-img', indicacion: 'x' }] })).status).toBe(409);

        // En la muestra no se decide por imagen.
        const muestra = await enRevision(5, { ...datos, fase: 'muestra' });
        expect((await como('productor').post(`/generaciones/${muestra.g.id}/etapas/ILUSTRACIONES/imagenes`, { rehacer: [{ pedidoId: 'p05-img', indicacion: 'x' }] })).body.codigo).toBe('DECISIONES_NO_VALIDAS');
      } finally {
        await prisma.configProveedor.delete({ where: { id: conexion.id } });
        await prisma.recurso.deleteMany({ where: { id: { in: [propio.id, ajeno.id] } } });
      }
    });

    it('cancelar mientras espera revisión conserva la propuesta; continuar vuelve a esperar sin encolar', async () => {
      const { id, g } = await enRevision();
      expect((await como('productor').post(`/generaciones/${g.id}/cancelar`)).body.estado).toBe('CANCELADO');
      const cancelada = (await como('productor').get(`/generaciones/${g.id}`)).body;
      expect(cancelada.etapas.slice(1, 3).map((e: { estado: string }) => e.estado)).toEqual(['EN_REVISION', 'CANCELADO']);
      const res = await como('productor').post(`/generaciones/${g.id}/continuar`);
      expect(res.body.estado).toBe('EN_REVISION');
      expect(res.body.etapas.slice(1, 3).map((e: { estado: string }) => e.estado)).toEqual(['EN_REVISION', 'EN_COLA']);
      expect(encolados).toHaveLength(0);
      expect(await estadoProyecto(id)).toBe('GENERANDO');
    });
  });
});
