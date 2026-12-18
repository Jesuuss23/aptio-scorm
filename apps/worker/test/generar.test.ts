// HU-0401 y HU-0408 · El orquestador corre las etapas en orden, guarda costo y avance, respeta la cancelación
// (CP-045) y al continuar no repite lo terminado (PostgreSQL real; Redis reemplazado para leer los eventos).
import { type ProveedorTexto, proveedorSimulado } from '@aptio/ai';
import type { EventoTrabajo } from '@aptio/colas';
import { prisma } from '@aptio/db';
import { DETALLE_PROXIMAMENTE, ETAPAS, TAREA_GENERAR } from '@aptio/schema/generacion';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { crearGenerador, type EjecutorEtapa } from '../src/generar.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const variables = { cliente: { nombre: 'Minera Andina' }, documento: { id: 'doc-1', nombre: 'm.pdf', rango: '1-2', texto_por_pagina: 'x' } };

describe.skipIf(!baseLista && !process.env.CI)('orquestador de la generación', () => {
  const sufijo = Math.random().toString(36).slice(2, 8);
  const eventos: EventoTrabajo[] = [];
  const redis = { publish: async (_canal: string, m: string) => (eventos.push(JSON.parse(m) as EventoTrabajo), 1) } as unknown as Redis;
  let orgId: string;
  let otraOrgId: string;
  let proyectoId: string;
  let usuarioId: string;

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org generar', slug: `generar-${sufijo}` } })).id;
    otraOrgId = (await prisma.organizacion.create({ data: { nombre: 'Otra org', slug: `generar-otra-${sufijo}` } })).id;
    const cliente = await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera' } });
    usuarioId = (await prisma.usuario.create({ data: { nombre: 'di', email: `gen-${sufijo}@prueba.test`, rol: 'DISENADOR_INSTRUCCIONAL', organizacionId: orgId } })).id;
    proyectoId = (await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId: cliente.id, nombre: 'LOTO', creadoPorId: usuarioId } })).id;
  });

  afterAll(async () => {
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.proyecto.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.deleteMany({ where: { id: { in: [orgId, otraOrgId] } } });
  });

  beforeEach(() => {
    eventos.length = 0;
  });

  async function nuevaGeneracion() {
    await prisma.proyecto.update({ where: { id: proyectoId }, data: { estado: 'GENERANDO' } });
    return prisma.generacion.create({
      data: { organizacionId: orgId, proyectoId, iniciadoPorId: usuarioId, parametros: { pantallas: 30 }, etapas: { create: ETAPAS.map((etapa, i) => ({ etapa, orden: i + 1 })) } },
    });
  }
  const trabajo = (generacionId: string, organizacionId = orgId) => ({
    data: { trabajoId: generacionId, organizacionId, tarea: TAREA_GENERAR }, queueName: 'ia', updateProgress: async () => undefined,
  });
  const etapas = (generacionId: string) => prisma.generacionEtapa.findMany({ where: { generacionId }, orderBy: { orden: 'asc' } });
  /** Lo mismo que hace la API al cancelar (GeneracionesService.cancelar). */
  const cancelarComoApi = (generacionId: string) =>
    prisma.$transaction([
      prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'CANCELADO' } }),
      prisma.generacionEtapa.updateMany({ where: { generacionId, estado: { in: ['EN_COLA', 'EN_CURSO'] } }, data: { estado: 'CANCELADO' } }),
    ]);
  /** Lo mismo que hace la API al continuar (GeneracionesService.continuar). */
  const continuarComoApi = (generacionId: string) =>
    prisma.$transaction([
      prisma.generacionEtapa.updateMany({ where: { generacionId, estado: { in: ['ERROR', 'CANCELADO'] } }, data: { estado: 'EN_COLA' } }),
      prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA', terminadoEn: null } }),
    ]);

  // Proveedor con consumo real (12 000 de entrada y 2 500 de salida = 0,098 USD con claude-opus-5-5).
  const base = proveedorSimulado();
  const conCosto: ProveedorTexto = {
    nombre: 'anthropic', modeloPara: () => 'claude-opus-5-5',
    completar: async (p) => ({ ...(await base.completar(p)), modelo: 'claude-opus-5-5', consumo: { tokensEntrada: 12_000, tokensSalida: 2_500, tokensCacheLeidos: 0, tokensCacheEscritos: 0 } }),
  };

  it('una etapa sin ejecutor no frena las siguientes que ya existen (Ilustraciones en espera, la voz corre)', async () => {
    const g = await nuevaGeneracion();
    const hecha: EjecutorEtapa = async () => ({ texto: 'hecho' });
    const ejecutores = Object.fromEntries(['RESUMEN_MATERIAL', 'OBJETIVOS_ESTRUCTURA', 'STORYBOARD_GUION', 'PANTALLAS', 'VOZ_ES'].map((e) => [e, hecha]));
    const generar = crearGenerador({ bd: prisma, redis, revisionHumana: false, proveedor: conCosto, ejecutores });
    expect(await generar(trabajo(g.id))).toEqual({ estado: 'COMPLETADO' });
    const lista = await etapas(g.id);
    const estado = Object.fromEntries(lista.map((e) => [e.etapa, e.estado]));
    expect(estado).toMatchObject({ PANTALLAS: 'COMPLETADO', ILUSTRACIONES: 'EN_COLA', VOZ_ES: 'COMPLETADO', BOCA: 'EN_COLA', PAQUETE: 'EN_COLA' });
    expect((lista.find((e) => e.etapa === 'ILUSTRACIONES')!.detalle as { texto: string }).texto).toBe(DETALLE_PROXIMAMENTE);
    // Continuar no repite la voz y vuelve a saltar Ilustraciones.
    await continuarComoApi(g.id);
    expect(await generar(trabajo(g.id))).toEqual({ estado: 'COMPLETADO' });
    expect((await etapas(g.id)).find((e) => e.etapa === 'VOZ_ES')!.estado).toBe('COMPLETADO');
  });

  it('CP-036 · corre las etapas en orden, suma el costo y deja en cola las que aún no existen', async () => {
    const g = await nuevaGeneracion();
    let recibido: unknown;
    const resumen: EjecutorEtapa = async (ctx) => {
      const r = await ctx.ia('IA-01', variables);
      return { texto: 'Resumen de 1 documento', datos: { temas: (r.datos as { temas: unknown[] }).temas.length } };
    };
    const estructura: EjecutorEtapa = async (ctx) => {
      recibido = ctx.anteriores.RESUMEN_MATERIAL;
      return { texto: '30 pantallas', datos: { pantallas: ctx.parametros.pantallas } };
    };
    const generar = crearGenerador({ bd: prisma, redis, revisionHumana: false, proveedor: conCosto, ejecutores: { RESUMEN_MATERIAL: resumen, OBJETIVOS_ESTRUCTURA: estructura } });

    expect(await generar(trabajo(g.id))).toEqual({ estado: 'COMPLETADO' });
    const lista = await etapas(g.id);
    expect(lista.slice(0, 2).map((e) => e.estado)).toEqual(['COMPLETADO', 'COMPLETADO']);
    expect(Number(lista[0]!.costoUsd)).toBe(0.098);
    expect(lista[1]!.detalle).toEqual({ texto: '30 pantallas', datos: { pantallas: 30 } });
    expect(recibido).toEqual((lista[0]!.detalle as { datos: unknown }).datos);
    expect(lista.slice(2).every((e) => e.estado === 'EN_COLA' && (e.detalle as { texto: string }).texto === DETALLE_PROXIMAMENTE)).toBe(true);

    const final = await prisma.generacion.findUniqueOrThrow({ where: { id: g.id } });
    expect(final.estado).toBe('COMPLETADO');
    expect(Number(final.costoUsd)).toBe(0.098);
    // Faltan etapas por habilitar: el proyecto vuelve a borrador, no a revisión.
    expect((await prisma.proyecto.findUniqueOrThrow({ where: { id: proyectoId } })).estado).toBe('BORRADOR');
    expect(await prisma.trabajoIA.count({ where: { generacionId: g.id, proyectoId, tarea: 'IA-01' } })).toBe(1);

    expect(eventos.map((e) => `${e.tarea}:${e.estado}`)).toEqual([
      'GENERAR:EN_CURSO', 'RESUMEN_MATERIAL:EN_CURSO', 'RESUMEN_MATERIAL:COMPLETADO', 'OBJETIVOS_ESTRUCTURA:EN_CURSO', 'OBJETIVOS_ESTRUCTURA:COMPLETADO', 'GENERAR:COMPLETADO',
    ]);
    expect(eventos.every((e) => e.trabajoId === g.id && e.organizacionId === orgId && e.cola === 'ia')).toBe(true);
    // SUP-373 · Las etapas sin ejecutor no cuentan en el avance: las 2 habilitadas están hechas.
    expect(eventos.at(-1)!.progreso).toBe(100);
  });

  it('SUP-373 · con todo habilitado menos Ilustraciones el avance llega a 100 % y el proyecto no pasa a revisión', async () => {
    const g = await nuevaGeneracion();
    // SUP-461 · Las etapas 9 y 11 corren solo si se pidieron al lanzar la generación.
    await prisma.generacion.update({ where: { id: g.id }, data: { parametros: { pantallas: 30, automatico: { ingles: true, paquete: true } } } });
    const progresos: number[] = [];
    const hecha: EjecutorEtapa = async () => ({ texto: 'hecho' });
    const ejecutores = Object.fromEntries(ETAPAS.filter((e) => e !== 'ILUSTRACIONES').map((e) => [e, hecha]));
    const generar = crearGenerador({ bd: prisma, redis, revisionHumana: false, proveedor: proveedorSimulado(), ejecutores });
    expect(await generar({ ...trabajo(g.id), updateProgress: async (p: number) => void progresos.push(p) })).toEqual({ estado: 'COMPLETADO' });
    expect(progresos.at(-1)).toBe(100);
    // El avance nunca retrocede, aunque Ilustraciones deje de contar a mitad de camino.
    expect(progresos).toEqual([...progresos].sort((a, b) => a - b));
    expect(eventos.at(-1)).toMatchObject({ tarea: TAREA_GENERAR, estado: 'COMPLETADO', progreso: 100 });
    expect((await etapas(g.id)).filter((e) => e.estado === 'COMPLETADO')).toHaveLength(10);
    // La revisión sigue pidiendo las 11 etapas hechas.
    expect((await prisma.proyecto.findUniqueOrThrow({ where: { id: proyectoId } })).estado).toBe('BORRADOR');
  });

  it('CP-045 · cancelar a mitad de la etapa 3 conserva las etapas 1 y 2 y no guarda la 3', async () => {
    const g = await nuevaGeneracion();
    const llamadas: string[] = [];
    const hecho = (etapa: string): EjecutorEtapa => async () => (llamadas.push(etapa), { texto: `${etapa} lista`, datos: etapa });
    const generar = crearGenerador({ revisionHumana: false,
      bd: prisma, redis, proveedor: proveedorSimulado(),
      ejecutores: {
        RESUMEN_MATERIAL: hecho('1'), OBJETIVOS_ESTRUCTURA: hecho('2'),
        STORYBOARD_GUION: async () => {
          llamadas.push('3');
          await cancelarComoApi(g.id);
          return { texto: 'no debe guardarse' };
        },
        PANTALLAS: hecho('4'),
      },
    });

    expect(await generar(trabajo(g.id))).toEqual({ estado: 'CANCELADO' });
    expect(llamadas).toEqual(['1', '2', '3']);
    const lista = await etapas(g.id);
    expect(lista.slice(0, 4).map((e) => e.estado)).toEqual(['COMPLETADO', 'COMPLETADO', 'CANCELADO', 'CANCELADO']);
    expect(lista[2]!.detalle).toBeNull();
    expect((await prisma.generacion.findUniqueOrThrow({ where: { id: g.id } })).estado).toBe('CANCELADO');
  });

  it('HU-0408 · un error detiene la generación y al continuar no se repite lo terminado', async () => {
    const g = await nuevaGeneracion();
    const llamadas: string[] = [];
    let falla = true;
    const generar = crearGenerador({ revisionHumana: false,
      bd: prisma, redis, proveedor: proveedorSimulado(),
      ejecutores: {
        RESUMEN_MATERIAL: async () => (llamadas.push('1'), { texto: 'resumen', datos: { ok: true } }),
        OBJETIVOS_ESTRUCTURA: async (ctx) => {
          llamadas.push('2');
          if (falla) throw new Error('El proveedor no respondió (529)');
          return { texto: `estructura con ${JSON.stringify(ctx.anteriores.RESUMEN_MATERIAL)}` };
        },
      },
    });

    expect(await generar(trabajo(g.id))).toEqual({ estado: 'ERROR' });
    let lista = await etapas(g.id);
    expect(lista[1]).toMatchObject({ estado: 'ERROR', detalle: { texto: 'El proveedor no respondió (529)' } });
    expect(lista[2]!.estado).toBe('EN_COLA');
    expect((await prisma.generacion.findUniqueOrThrow({ where: { id: g.id } })).estado).toBe('ERROR');
    expect((await prisma.proyecto.findUniqueOrThrow({ where: { id: proyectoId } })).estado).toBe('BORRADOR');
    expect(eventos.at(-1)).toMatchObject({ tarea: TAREA_GENERAR, estado: 'ERROR', mensaje: 'El proveedor no respondió (529)' });

    falla = false;
    await continuarComoApi(g.id);
    expect(await generar(trabajo(g.id))).toEqual({ estado: 'COMPLETADO' });
    expect(llamadas).toEqual(['1', '2', '2']);
    lista = await etapas(g.id);
    // La etapa 2 recibe los datos de la 1 aunque se haya hecho en la corrida anterior.
    expect(lista[1]).toMatchObject({ estado: 'COMPLETADO', detalle: { texto: 'estructura con {"ok":true}' } });
  });

  it('no arranca una generación cancelada antes de empezar', async () => {
    const g = await nuevaGeneracion();
    await cancelarComoApi(g.id);
    let llamado = false;
    const generar = crearGenerador({ bd: prisma, redis, revisionHumana: false, proveedor: proveedorSimulado(), ejecutores: { RESUMEN_MATERIAL: async () => ((llamado = true), { texto: '' }) } });
    expect(await generar(trabajo(g.id))).toEqual({ estado: 'CANCELADO' });
    expect(llamado).toBe(false);
    expect(eventos).toHaveLength(0);
  });

  it('nunca procesa la generación de otra organización', async () => {
    const g = await nuevaGeneracion();
    const generar = crearGenerador({ bd: prisma, redis, revisionHumana: false, proveedor: proveedorSimulado(), ejecutores: {} });
    await expect(generar(trabajo(g.id, otraOrgId))).rejects.toBeInstanceOf(Error);
    expect((await prisma.generacion.findUniqueOrThrow({ where: { id: g.id } })).estado).toBe('EN_COLA');
  });

  describe('ADR-017 · revisión humana en cada etapa', () => {
    const ronda = async (etapaId: string, decision: 'APROBADA' | 'REHACER', indicaciones?: object) => {
      const n = await prisma.revisionEtapa.count({ where: { etapaId } });
      return prisma.revisionEtapa.create({ data: { etapaId, ronda: n + 1, decision, autorId: usuarioId, ...(indicaciones ? { indicaciones } : {}) } });
    };
    /** Lo mismo que hace la API al aprobar (GeneracionesService.aprobar). */
    const aprobarComoApi = async (generacionId: string, orden: number, datos?: unknown) => {
      const e = (await etapas(generacionId))[orden - 1]!;
      await ronda(e.id, 'APROBADA');
      await prisma.generacionEtapa.update({ where: { id: e.id }, data: { estado: 'COMPLETADO', ...(datos !== undefined ? { detalle: { texto: 'Aprobada con cambios', datos } as object } : {}) } });
      await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
    };
    /** Lo mismo que hace la API al pedir rehacer (GeneracionesService.rehacer). */
    const rehacerComoApi = async (generacionId: string, orden: number, indicaciones: object) => {
      const e = (await etapas(generacionId))[orden - 1]!;
      await ronda(e.id, 'REHACER', indicaciones);
      await prisma.generacionEtapa.update({ where: { id: e.id }, data: { estado: 'EN_COLA', inicio: null, fin: null } });
      await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
    };

    it('cada etapa termina en revisión y la generación se detiene hasta que una persona aprueba', async () => {
      const g = await nuevaGeneracion();
      const llamadas: string[] = [];
      let recibido: unknown;
      const generar = crearGenerador({
        bd: prisma, redis, proveedor: proveedorSimulado(),
        ejecutores: {
          RESUMEN_MATERIAL: async () => (llamadas.push('1'), { texto: 'resumen', datos: { temas: 3 } }),
          OBJETIVOS_ESTRUCTURA: async (ctx) => ((recibido = ctx.anteriores.RESUMEN_MATERIAL), llamadas.push('2'), { texto: 'estructura', datos: { pantallas: 30 } }),
        },
      });
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'EN_REVISION' });
      expect(llamadas).toEqual(['1']);
      let lista = await etapas(g.id);
      expect(lista[0]).toMatchObject({ estado: 'EN_REVISION', detalle: { texto: 'resumen', datos: { temas: 3 } } });
      expect(lista[1]!.estado).toBe('EN_COLA');
      expect((await prisma.generacion.findUniqueOrThrow({ where: { id: g.id } })).estado).toBe('EN_REVISION');
      expect(eventos.slice(-2).map((e) => `${e.tarea}:${e.estado}`)).toEqual(['RESUMEN_MATERIAL:EN_REVISION', 'GENERAR:EN_REVISION']);
      expect(eventos.at(-1)!.mensaje).toBe('Leer y resumir el material: lista para tu revisión');

      // Aprobada con un cambio: la etapa 2 recibe la versión de la persona.
      await aprobarComoApi(g.id, 1, { temas: 2 });
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'EN_REVISION' });
      expect(llamadas).toEqual(['1', '2']);
      expect(recibido).toEqual({ temas: 2 });
      lista = await etapas(g.id);
      expect(lista.slice(0, 2).map((e) => e.estado)).toEqual(['COMPLETADO', 'EN_REVISION']);
    });

    it('rehacer pasa las indicaciones y la propuesta anterior a la etapa, sin reutilizarla como avance, y vuelve a revisión', async () => {
      const g = await nuevaGeneracion();
      const contextos: { indicaciones?: unknown; anterior?: unknown; parcial?: unknown }[] = [];
      let version = 0;
      const generar = crearGenerador({
        bd: prisma, redis, proveedor: proveedorSimulado(),
        ejecutores: {
          RESUMEN_MATERIAL: async (ctx) => {
            contextos.push({ indicaciones: ctx.indicaciones, anterior: ctx.anterior, parcial: ctx.parcial });
            version += 1;
            return { texto: `resumen v${version}`, datos: { version } };
          },
        },
      });
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'EN_REVISION' });
      const indicaciones = { quitar: [{ ref: 't04', texto: 'el tema de bodega' }], comentario: 'Más corto' };
      await rehacerComoApi(g.id, 1, indicaciones);
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'EN_REVISION' });
      expect(contextos).toEqual([
        { indicaciones: undefined, anterior: undefined, parcial: undefined },
        { indicaciones, anterior: { version: 1 }, parcial: undefined },
      ]);
      expect((await etapas(g.id))[0]).toMatchObject({ estado: 'EN_REVISION', detalle: { texto: 'resumen v2', datos: { version: 2 } } });
      // Aprobar después de rehacer: ya no hay indicaciones pendientes.
      await aprobarComoApi(g.id, 1);
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'COMPLETADO' });
      expect(contextos).toHaveLength(2);
    });

    it('cancelar mientras espera revisión no deja que el worker siga', async () => {
      const g = await nuevaGeneracion();
      const generar = crearGenerador({ bd: prisma, redis, proveedor: proveedorSimulado(), ejecutores: { RESUMEN_MATERIAL: async () => ({ texto: 'r' }), OBJETIVOS_ESTRUCTURA: async () => ({ texto: 'e' }) } });
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'EN_REVISION' });
      await prisma.generacion.update({ where: { id: g.id }, data: { estado: 'CANCELADO' } });
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'CANCELADO' });
      expect((await etapas(g.id))[1]!.estado).toBe('EN_COLA');
    });

    it('la regeneración de voz (pedida por una persona sobre un curso revisado) no se detiene', async () => {
      const g = await nuevaGeneracion();
      await prisma.generacion.update({ where: { id: g.id }, data: { parametros: { pantallas: 30, regenerarVoz: { forzar: false } } } });
      const generar = crearGenerador({ bd: prisma, redis, proveedor: proveedorSimulado(), ejecutores: { RESUMEN_MATERIAL: async () => ({ texto: 'r' }), OBJETIVOS_ESTRUCTURA: async () => ({ texto: 'e' }) } });
      expect(await generar(trabajo(g.id))).toEqual({ estado: 'COMPLETADO' });
      expect((await etapas(g.id)).slice(0, 2).map((e) => e.estado)).toEqual(['COMPLETADO', 'COMPLETADO']);
    });
  });
});
