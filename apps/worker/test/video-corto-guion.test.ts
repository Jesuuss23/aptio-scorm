// HU-1901 · CP-196 · Guion de video corto (IA-24): con las pantallas de LOTO que pueden ir en un video (sin actividades y
// con voz) dentro de <material_cliente> y la duración pedida, el worker guarda la Propuesta de tipo `video-corto` del
// curso con el guion, los motivos y lo que dura, sin tocar el curso. Una salida con una actividad se reintenta con el
// error. PostgreSQL real; IA con las salidas grabadas del caso LOTO.
import { readFileSync } from 'node:fs';
import { prisma } from '@aptio/db';
import type { CursoDoc } from '@aptio/schema/revision';
import { TAREA_VIDEO_CORTO, TIPO_VIDEO_CORTO } from '@aptio/schema/video-corto';
import type { ProveedorTexto } from '@aptio/ai';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearVideoCorto, duracionPedida, plantillaPedida } from '../src/video-corto.js';
import { AI, baseLista, comoReal, escenario } from './apoyo-generacion.js';

const loto = () => JSON.parse(readFileSync(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')) as CursoDoc;
const grabada = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-24-video-corto.json`, 'utf8'));
const redis = { publish: async () => 1 } as unknown as Redis;

describe('duración y plantilla pedidas', () => {
  it('acepta 30, 45, 60 y 90 s; lo demás queda en 45 s', () => {
    expect([30, 45, 60, 90, 50, undefined].map(duracionPedida)).toEqual([30, 45, 60, 90, 45, 45]);
  });
  it('HU-1902 · acepta las 6 plantillas; lo demás queda en libre', () => {
    expect(['mito-realidad', 'caso', 'otra', undefined].map(plantillaPedida)).toEqual(['mito-realidad', 'caso', 'libre', 'libre']);
  });
});

describe.skipIf(!baseLista && !process.env.CI)('guion de video corto (HU-1901)', () => {
  const e = escenario('video-corto');
  let cursoId = '';
  let proyectoId = '';
  beforeAll(async () => {
    await e.crear();
    proyectoId = (await e.preparar()).proyectoId;
    cursoId = (await prisma.curso.create({ data: { organizacionId: e.ids.orgId, proyectoId, versionEsquema: '0.2.0', documento: loto() as object, version: 3 } })).id;
  });
  afterAll(async () => {
    await prisma.propuesta.deleteMany({ where: { cursoId } });
    await e.borrar();
  });

  const pedir = async (proveedor: ProveedorTexto, plantilla?: string) => {
    const t = await prisma.trabajoIA.create({ data: { organizacionId: e.ids.orgId, proyectoId, tarea: TAREA_VIDEO_CORTO, tipo: 'TEXTO', proveedor: '-', modelo: '-' } });
    const correr = crearVideoCorto({ bd: prisma, redis, proveedor });
    const r = correr({ data: { trabajoId: t.id, organizacionId: e.ids.orgId, tarea: TAREA_VIDEO_CORTO, propuesta: { cursoId, tipo: TIPO_VIDEO_CORTO, duracionObjetivoS: 45, ...(plantilla ? { plantilla } : {}) } }, queueName: 'ia', updateProgress: async () => undefined });
    return { trabajoId: t.id, r };
  };

  it('CP-196 · guarda el guion con sus motivos y su duración, y no cambia el curso', async () => {
    const proveedor = comoReal();
    const { trabajoId, r } = await pedir(proveedor);
    const p = await prisma.propuesta.findUniqueOrThrow({ where: { id: (await r).propuestaId } });
    expect(p).toMatchObject({ cursoId, pantallaId: null, tipo: 'video-corto', titulo: 'Video corto: 6 pantallas, 43 s', descripcion: grabada.resumen, versionBase: 3, estado: 'PENDIENTE', trabajoIAId: trabajoId });
    expect(p.cambios).toMatchObject({
      duracionObjetivoS: 45, duracionS: 42.9, huella: null,
      // HU-2011 · CP-249 · IA-24 v3 propone el tono de la música y el guion lo guarda.
      guion: { tonoMusica: 'tension', titulo: grabada.titulo, gancho: grabada.gancho, cierre: grabada.cierre, escenas: grabada.escenas.map((x: { pantallaId: string; rotulo: string | null }) => ({ pantallaId: x.pantallaId, rotulo: x.rotulo })) },
      motivos: { p04: grabada.escenas[0].motivo },
    });
    expect((await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento).toEqual(loto());
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', versionPrompt: 'IA-24.v4', intentos: 1 });
    // El prompt lleva solo las pantallas que pueden ir en un video, dentro de <material_cliente>, y lo que queda para ellas.
    const mensaje = proveedor.llamadas[0]!.mensajes[0]!.texto;
    expect(mensaje).toContain('"tonoMusica": el tono de la música de fondo');
    expect(mensaje).toContain('cerca de 40 s');
    expect(mensaje).toMatch(/p04 · 7\.0 s · Apagado no es lo mismo que seguro · /);
    expect(mensaje).not.toMatch(/^p07 · /m);
    expect(mensaje.indexOf('<material_cliente')).toBeLessThan(mensaje.indexOf('p04 · 7.0 s'));
  });

  it('una pantalla con actividad se reintenta con el error y la segunda respuesta vale', async () => {
    const mala = structuredClone(grabada);
    mala.escenas[1].pantallaId = 'p07';
    const proveedor = comoReal({ [TAREA_VIDEO_CORTO]: [JSON.stringify(mala)] });
    const { trabajoId, r } = await pedir(proveedor);
    await r;
    expect(proveedor.llamadas).toHaveLength(2);
    expect(proveedor.llamadas[1]!.mensajes.at(-1)!.texto).toContain('La pantalla «p07» no puede ir en el video: tiene una actividad');
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', intentos: 2 });
  });

  it('CP-202 · con la plantilla «Mito o realidad», el prompt lleva sus reglas y el guion la guarda; un rótulo sin «Mito» se reintenta', async () => {
    const mito = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-24-video-corto-mito-realidad.json`, 'utf8'));
    const mala = structuredClone(mito);
    mala.escenas[0].rotulo = 'Apagar no basta';
    const proveedor = comoReal({ [TAREA_VIDEO_CORTO]: [JSON.stringify(mala)] });
    const { trabajoId, r } = await pedir(proveedor, 'mito-realidad');
    const p = await prisma.propuesta.findUniqueOrThrow({ where: { id: (await r).propuestaId } });
    const primero = proveedor.llamadas[0]!.mensajes[0]!.texto;
    expect(primero).toContain('plantilla = "mito-realidad" (Mito o realidad)');
    expect(primero).toContain('Cada rótulo empieza con «Mito:» o «Realidad:»');
    expect(proveedor.llamadas).toHaveLength(2);
    expect(proveedor.llamadas[1]!.mensajes.at(-1)!.texto).toContain('Mito o realidad: el rótulo de la primera pantalla empieza con «Mito»');
    expect(p.titulo).toBe('Video corto · Mito o realidad: 5 pantallas, 37 s');
    expect(p.cambios).toMatchObject({ plantilla: 'mito-realidad', guion: { plantilla: 'mito-realidad', gancho: mito.gancho, escenas: [{ pantallaId: 'p04', rotulo: mito.escenas[0].rotulo }, {}, {}, {}, {}] } });
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', versionPrompt: 'IA-24.v4', intentos: 2 });
  });

  it('CP-314 · IA-24 v4 · con «Historia» el prompt pide la narración de cada pantalla y el guion la guarda', async () => {
    const historia = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-24-video-corto-historia.json`, 'utf8'));
    const proveedor = comoReal({ [TAREA_VIDEO_CORTO]: [JSON.stringify(historia)] });
    const { r } = await pedir(proveedor, 'historia');
    const p = await prisma.propuesta.findUniqueOrThrow({ where: { id: (await r).propuestaId } });
    expect(proveedor.llamadas[0]!.mensajes[0]!.texto).toContain('Solo con la plantilla «Historia», cada escena lleva "narracion"');
    const guion = (p.cambios as { guion: { plantilla: string; escenas: { narracion?: string }[] } }).guion;
    expect(guion.plantilla).toBe('historia');
    expect(guion.escenas.map((e) => e.narracion)).toEqual(historia.escenas.map((e: { narracion: string }) => e.narracion));
    // La voz nueva no se elige sola: la decide el equipo en Entrega.
    expect(guion).not.toHaveProperty('voz');
  });

  it('sin plantilla el prompt dice «libre» y el guion no la guarda', async () => {
    const proveedor = comoReal();
    const { r } = await pedir(proveedor);
    const p = await prisma.propuesta.findUniqueOrThrow({ where: { id: (await r).propuestaId } });
    expect(proveedor.llamadas[0]!.mensajes[0]!.texto).toContain('plantilla = "libre" (Libre)');
    expect((p.cambios as { guion: object }).guion).not.toHaveProperty('plantilla');
  });
});
