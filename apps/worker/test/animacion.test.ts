// HU-1819 · Animación con intención (IA-22): con los elementos de p05 y la narración numerada dentro de
// <material_cliente>, el worker guarda la Propuesta de tipo `animacion` con los ajustes ya calculados con las marcas de
// la voz, sin tocar el curso. Una salida con una palabra corrida se reintenta con los errores; sin voz, falla.
// PostgreSQL real; IA con las salidas grabadas del caso LOTO.
import { readFileSync } from 'node:fs';
import { prisma } from '@aptio/db';
import { ajustesAnimacion, marcasDePantalla, type PantallaAnimable, TAREA_ANIMACION, TIPO_ANIMACION } from '@aptio/schema/animacion';
import { huellaPantalla } from '@aptio/schema/propuesta';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import type { ProveedorTexto } from '@aptio/ai';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearAnimacion } from '../src/animacion.js';
import { AI, baseLista, comoReal, escenario } from './apoyo-generacion.js';

const loto = () => JSON.parse(readFileSync(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')) as CursoDoc;
const grabada = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-22-animacion-p05.json`, 'utf8'));
const redis = { publish: async () => 1 } as unknown as Redis;

describe.skipIf(!baseLista && !process.env.CI)('animación con intención (HU-1819)', () => {
  const e = escenario('animacion');
  let cursoId = '';
  let proyectoId = '';
  beforeAll(async () => {
    await e.crear();
    proyectoId = (await e.preparar()).proyectoId;
    cursoId = (await prisma.curso.create({ data: { organizacionId: e.ids.orgId, proyectoId, versionEsquema: '0.2.0', documento: loto() as object, version: 4 } })).id;
  });
  afterAll(async () => {
    await prisma.propuesta.deleteMany({ where: { cursoId } });
    await e.borrar();
  });

  const pedir = async (proveedor: ProveedorTexto, pantallaId = 'p05') => {
    const t = await prisma.trabajoIA.create({ data: { organizacionId: e.ids.orgId, proyectoId, tarea: TAREA_ANIMACION, tipo: 'TEXTO', proveedor: '-', modelo: '-' } });
    const correr = crearAnimacion({ bd: prisma, redis, proveedor });
    const r = correr({ data: { trabajoId: t.id, organizacionId: e.ids.orgId, tarea: TAREA_ANIMACION, pantallaId, propuesta: { cursoId, tipo: TIPO_ANIMACION } }, queueName: 'ia', updateProgress: async () => undefined });
    return { trabajoId: t.id, r };
  };

  it('CP-175 · guarda la propuesta con los segundos de la voz y no cambia el curso', async () => {
    const proveedor = comoReal();
    const { trabajoId, r } = await pedir(proveedor);
    const p = await prisma.propuesta.findUniqueOrThrow({ where: { id: (await r).propuestaId } });
    expect(p).toMatchObject({ cursoId, pantallaId: 'p05', tipo: 'animacion', titulo: 'Animación con intención: 4 elementos, 1 resalte', descripcion: grabada.resumen, versionBase: 4, estado: 'PENDIENTE', trabajoIAId: trabajoId });
    const p05 = pantallasDe(loto()).find((x) => x.id === 'p05') as unknown as PantallaAnimable;
    expect(p.cambios).toEqual({ transicion: 'deslizar', elementos: grabada.elementos, ajustes: ajustesAnimacion(grabada, marcasDePantalla(p05)), huella: huellaPantalla((await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento as unknown as CursoDoc, 'p05') });
    expect((await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento).toEqual(loto());
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', versionPrompt: 'IA-22.v1', intentos: 1 });
    // El prompt lleva los elementos y la narración numerada dentro de <material_cliente>.
    const mensaje = proveedor.llamadas[0]!.mensajes[0]!.texto;
    expect(mensaje).toContain('pantallaId = "p05"');
    expect(mensaje).toContain('p05-dato · texto (destacado) · Si puede moverse, calentarse o descargarse, se bloquea.');
    expect(mensaje).toContain('[0] Es [1] cualquier [2] energía [3] que [4] puede [5] mover,');
    expect(mensaje.indexOf('<material_cliente')).toBeLessThan(mensaje.indexOf('[0] Es'));
  });

  it('una palabra corrida se reintenta con el error y la segunda respuesta vale', async () => {
    const corrida = structuredClone(grabada);
    corrida.elementos[3].resaltar = { indice: 6, palabra: 'mover' };
    const proveedor = comoReal({ [TAREA_ANIMACION]: [JSON.stringify(corrida)] });
    const { trabajoId, r } = await pedir(proveedor);
    await r;
    expect(proveedor.llamadas).toHaveLength(2);
    expect(proveedor.llamadas[1]!.mensajes.at(-1)!.texto).toContain('elementos/3/resaltar: la palabra 6 es «calentar», no «mover»');
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', intentos: 2 });
  });

  it('una pantalla sin voz no llama a la IA y el trabajo queda en error', async () => {
    const sinVoz = loto();
    delete (pantallasDe(sinVoz).find((x) => x.id === 'p01') as { narracion?: unknown }).narracion;
    await prisma.curso.update({ where: { id: cursoId }, data: { documento: sinVoz as object } });
    const proveedor = comoReal();
    const { trabajoId, r } = await pedir(proveedor, 'p01');
    await expect(r).rejects.toThrow('genera la narración primero');
    expect(proveedor.llamadas).toHaveLength(0);
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'ERROR' });
  });
});
