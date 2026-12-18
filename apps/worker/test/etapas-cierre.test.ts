// SUP-461 · CP-366 · Las etapas 9 «Versión en inglés» y 11 «Paquete de prueba» corren dentro de la generación solo si se
// pidieron al lanzarla (`parametros.automatico`): usan el traductor de Idiomas y el exportador de Entrega. Sin pedirlas,
// quedan aparte como hasta ahora. PostgreSQL real; proveedor de texto simulado y almacén en memoria.
import { readFileSync } from 'node:fs';
import { proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { DETALLE_PROXIMAMENTE, ETAPAS, etapaPedida } from '@aptio/schema/generacion';
import { textosDe } from '@aptio/schema/traduccion';
import JSZip from 'jszip';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearEtapaIngles, crearEtapaPaquete } from '../src/etapas/cierre.js';
import { crearExportador } from '../src/exportar.js';
import { crearTraductor } from '../src/traducir.js';
import { AI, baseLista, escenario, etapaDe } from './apoyo-generacion.js';

const redis = { publish: async () => 1 } as unknown as Redis;
const loto = () => JSON.parse(readFileSync(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8'));

describe('SUP-461 · etapas a pedido', () => {
  it('las etapas 9 y 11 solo corren si se pidieron; las demás, siempre', () => {
    expect(etapaPedida('VERSION_EN', { pantallas: 30 })).toBe(false);
    expect(etapaPedida('PAQUETE', null)).toBe(false);
    expect(etapaPedida('PAQUETE', { automatico: { paquete: true } })).toBe(true);
    expect(etapaPedida('VERSION_EN', { automatico: { paquete: true } })).toBe(false);
    expect(etapaPedida('VERSION_EN', { automatico: { ingles: 'si' } })).toBe(false);
    expect(etapaPedida('CONTROL_CALIDAD', {})).toBe(true);
  });
});

describe.skipIf(!baseLista && !process.env.CI)('CP-366 · etapas 9 y 11 dentro de la generación', () => {
  const e = escenario('cierre');
  const almacen = new Map<string, Uint8Array>();
  const ejecutores = {
    VERSION_EN: crearEtapaIngles({ traducir: crearTraductor({ bd: prisma, redis, proveedor: proveedorSimulado() }) }),
    PAQUETE: crearEtapaPaquete({
      exportar: crearExportador({
        bd: prisma, redis, subir: async (clave, cuerpo) => void almacen.set(clave, cuerpo),
        leer: async (clave) => {
          const x = almacen.get(clave);
          if (!x) throw new Error('NoSuchKey');
          return x;
        },
      }),
    }),
  };

  /** Un proyecto con el curso LOTO y una generación a la que solo le faltan las etapas 9 y 11. */
  async function preparar(parametros: Record<string, unknown>, idiomas: string[] = ['es', 'en']) {
    const { proyectoId, generacionId } = await e.preparar(undefined, { pantallas: 30, ...parametros });
    await prisma.proyecto.update({ where: { id: proyectoId }, data: { idiomas } });
    const curso = await prisma.curso.create({ data: { organizacionId: e.ids.orgId, proyectoId, versionEsquema: '0.2.0', documento: loto(), version: 3 } });
    await prisma.generacionEtapa.updateMany({ where: { generacionId, etapa: { notIn: ['VERSION_EN', 'PAQUETE'] } }, data: { estado: 'COMPLETADO' } });
    return { proyectoId, generacionId, cursoId: curso.id };
  }

  beforeAll(async () => { await e.crear(); });
  afterAll(async () => { await e.borrar(); });

  it('sin pedirlas, las dos quedan aparte y no se traduce ni se exporta nada', async () => {
    const { generacionId, cursoId } = await preparar({});
    expect(await e.correr(generacionId, proveedorSimulado(), ejecutores)).toEqual({ estado: 'COMPLETADO' });
    for (const etapa of ['VERSION_EN', 'PAQUETE'] as const) {
      expect(await etapaDe(generacionId, etapa)).toMatchObject({ estado: 'EN_COLA', detalle: { texto: DETALLE_PROXIMAMENTE } });
    }
    expect(await prisma.exportacion.count({ where: { cursoId } })).toBe(0);
    expect(await prisma.traduccion.count({ where: { cursoId } })).toBe(0);
  });

  it('con las dos pedidas, traduce lo pendiente y deja el ZIP del SCORM 1.2 en Entrega', async () => {
    const { generacionId, cursoId, proyectoId } = await preparar({ automatico: { ingles: true, paquete: true } });
    expect(await e.correr(generacionId, proveedorSimulado(), ejecutores)).toEqual({ estado: 'COMPLETADO' });

    const ingles = await etapaDe(generacionId, 'VERSION_EN');
    expect(ingles.estado).toBe('COMPLETADO');
    const datosIngles = (ingles.detalle as { texto: string; datos: { aplica: boolean; traducidos: number } });
    expect(datosIngles.datos).toMatchObject({ aplica: true });
    expect(datosIngles.datos.traducidos).toBeGreaterThan(0);
    expect(datosIngles.texto).toContain(`${datosIngles.datos.traducidos} textos traducidos al inglés por la IA`);
    expect(datosIngles.texto).toContain('revísalos en Idiomas');
    // Lo traducido queda en el curso y como «Traducido por IA»: nada se da por revisado.
    const curso = await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } });
    expect(textosDe(curso.documento).filter((t) => t.en).length).toBe(datosIngles.datos.traducidos);
    expect(await prisma.traduccion.count({ where: { cursoId, estado: 'REVISADA' } })).toBe(0);
    // El consumo de la traducción queda ligado a la generación.
    expect(await prisma.trabajoIA.count({ where: { generacionId, tarea: 'IA-10', estado: 'COMPLETADO' } })).toBeGreaterThan(0);

    const paquete = await etapaDe(generacionId, 'PAQUETE');
    expect(paquete.estado).toBe('COMPLETADO');
    const datosPaquete = (paquete.detalle as { texto: string; datos: { exportacionId: string; recursoId: string; versionCurso: number } });
    expect(datosPaquete.texto).toMatch(/^Paquete de prueba listo: bloqueo-y-etiquetado-scorm12-v\d+\.zip \(\d+\.\d MB\)/);
    expect(datosPaquete.texto).toContain('Descárgalo en Entrega');
    // La exportación es de la versión que dejó la traducción, a nombre de quien lanzó la generación.
    const exp = await prisma.exportacion.findUniqueOrThrow({ where: { id: datosPaquete.datos.exportacionId } });
    expect(exp).toMatchObject({ estado: 'COMPLETADO', formato: 'SCORM12', perfilLms: 'generico', modoIdioma: 'unico', versionCurso: curso.version, creadoPorId: e.ids.usuarioId, recursoId: datosPaquete.datos.recursoId });
    const recurso = await prisma.recurso.findUniqueOrThrow({ where: { id: datosPaquete.datos.recursoId } });
    expect(recurso).toMatchObject({ tipo: 'PAQUETE', proyectoId });
    const zip = await JSZip.loadAsync(almacen.get(recurso.claveS3)!);
    expect(Object.keys(zip.files)).toContain('imsmanifest.xml');
    // Con las 11 hechas, el proyecto pasa a revisión.
    expect((await prisma.proyecto.findUniqueOrThrow({ where: { id: proyectoId } })).estado).toBe('REVISION');
    expect((await prisma.generacionEtapa.count({ where: { generacionId, estado: 'COMPLETADO' } }))).toBe(ETAPAS.length);
  });

  it('solo el paquete: la 9 queda aparte; en un proyecto sin inglés, la 9 pedida no traduce', async () => {
    const a = await preparar({ automatico: { paquete: true } });
    expect(await e.correr(a.generacionId, proveedorSimulado(), ejecutores)).toEqual({ estado: 'COMPLETADO' });
    expect(await etapaDe(a.generacionId, 'VERSION_EN')).toMatchObject({ estado: 'EN_COLA', detalle: { texto: DETALLE_PROXIMAMENTE } });
    expect((await etapaDe(a.generacionId, 'PAQUETE')).estado).toBe('COMPLETADO');
    expect(await prisma.traduccion.count({ where: { cursoId: a.cursoId } })).toBe(0);

    const b = await preparar({ automatico: { ingles: true } }, ['es']);
    expect(await e.correr(b.generacionId, proveedorSimulado(), ejecutores)).toEqual({ estado: 'COMPLETADO' });
    expect(await etapaDe(b.generacionId, 'VERSION_EN')).toMatchObject({ estado: 'COMPLETADO', detalle: { texto: 'El proyecto es solo en español: no hay versión en inglés que preparar', datos: { aplica: false } } });
    expect(await prisma.trabajoIA.count({ where: { generacionId: b.generacionId } })).toBe(0);
  });

  it('en una prueba gratuita sin descarga, la 11 no arma el paquete y lo dice', async () => {
    const { generacionId, cursoId } = await preparar({ automatico: { paquete: true } });
    await prisma.pruebaGratuita.create({ data: { organizacionId: e.ids.orgId, correo: 'prueba@cierre.test', rol: 'DISENADOR_INSTRUCCIONAL', dias: 7, capsulas: 1, permiteDescarga: false, iniciaEn: new Date(), venceEn: new Date(Date.now() + 86_400_000) } });
    try {
      expect(await e.correr(generacionId, proveedorSimulado(), ejecutores)).toEqual({ estado: 'COMPLETADO' });
      expect(await etapaDe(generacionId, 'PAQUETE')).toMatchObject({ estado: 'COMPLETADO', detalle: { datos: { aplica: false } } });
      expect(await prisma.exportacion.count({ where: { cursoId } })).toBe(0);
    } finally {
      await prisma.pruebaGratuita.deleteMany({ where: { organizacionId: e.ids.orgId } });
    }
  });
});
