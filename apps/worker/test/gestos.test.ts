// HU-1825 · CP-186 · Gestos según el contenido (IA-23): con los elementos de p04 (pantalla de riesgo), su personaje y la
// narración numerada dentro de <material_cliente>, el worker guarda la Propuesta de tipo `gestos` con la línea ya
// calculada con las marcas de la voz, sin tocar el curso. Una salida que señala un elemento que no está se reintenta
// con el error; sin personaje, falla sin llamar a la IA. PostgreSQL real; IA con las salidas grabadas del caso LOTO.
import { readFileSync } from 'node:fs';
import { prisma } from '@aptio/db';
import { marcasDePantalla, type PantallaAnimable } from '@aptio/schema/animacion';
import { lineaGestos, TAREA_GESTOS, TIPO_GESTOS } from '@aptio/schema/gestos';
import { huellaPantalla } from '@aptio/schema/propuesta';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import type { ProveedorTexto } from '@aptio/ai';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearGestos } from '../src/gestos.js';
import { AI, baseLista, comoReal, escenario } from './apoyo-generacion.js';

const loto = () => JSON.parse(readFileSync(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')) as CursoDoc;
const grabada = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-23-gestos-p04.json`, 'utf8'));
const redis = { publish: async () => 1 } as unknown as Redis;

describe.skipIf(!baseLista && !process.env.CI)('gestos según el contenido (HU-1825)', () => {
  const e = escenario('gestos');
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

  const pedir = async (proveedor: ProveedorTexto, pantallaId = 'p04') => {
    const t = await prisma.trabajoIA.create({ data: { organizacionId: e.ids.orgId, proyectoId, tarea: TAREA_GESTOS, tipo: 'TEXTO', proveedor: '-', modelo: '-' } });
    const correr = crearGestos({ bd: prisma, redis, proveedor });
    const r = correr({ data: { trabajoId: t.id, organizacionId: e.ids.orgId, tarea: TAREA_GESTOS, pantallaId, propuesta: { cursoId, tipo: TIPO_GESTOS } }, queueName: 'ia', updateProgress: async () => undefined });
    return { trabajoId: t.id, r };
  };

  it('CP-186 · guarda la línea de gestos con los segundos de la voz y no cambia el curso', async () => {
    const proveedor = comoReal();
    const { trabajoId, r } = await pedir(proveedor);
    const p = await prisma.propuesta.findUniqueOrThrow({ where: { id: (await r).propuestaId } });
    expect(p).toMatchObject({ cursoId, pantallaId: 'p04', tipo: 'gestos', titulo: 'Gestos según la narración: 5 gestos, señala 2 veces', descripcion: grabada.resumen, versionBase: 4, estado: 'PENDIENTE', trabajoIAId: trabajoId });
    const p04 = pantallasDe(loto()).find((x) => x.id === 'p04') as unknown as PantallaAnimable;
    const linea = lineaGestos(grabada, marcasDePantalla(p04));
    expect(p.cambios).toEqual({ personajeId: 'p04-ana', gestos: grabada.gestos, linea, huella: huellaPantalla((await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento as unknown as CursoDoc, 'p04') });
    // Advierte desde «Ojo» y señala el dato cuando la voz dice «energía».
    expect(linea.slice(0, 2)).toEqual([{ gesto: 'advertir', s: 0, palabra: 0 }, { gesto: 'senalar_derecha', s: 1.69, hacia: 'p04-dato-grande', palabra: 4 }]);
    expect((await prisma.curso.findUniqueOrThrow({ where: { id: cursoId } })).documento).toEqual(loto());
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', versionPrompt: 'IA-23.v1', intentos: 1 });
    // El prompt lleva el personaje, los elementos y la narración numerada dentro de <material_cliente>.
    const mensaje = proveedor.llamadas[0]!.mensajes[0]!.texto;
    expect(mensaje).toContain('personajeId = "p04-ana"');
    expect(mensaje).toContain('p04-dato-grande · texto (destacado) · Apagado ≠ energía cero');
    expect(mensaje).toContain('[0] Ojo: [1] apagado [2] no');
    expect(mensaje.indexOf('<material_cliente')).toBeLessThan(mensaje.indexOf('[0] Ojo:'));
  });

  it('señalar un elemento que no está se reintenta con el error y la segunda respuesta vale', async () => {
    const mala = structuredClone(grabada);
    mala.gestos[1].hacia = 'p05-dato';
    const proveedor = comoReal({ [TAREA_GESTOS]: [JSON.stringify(mala)] });
    const { trabajoId, r } = await pedir(proveedor);
    await r;
    expect(proveedor.llamadas).toHaveLength(2);
    expect(proveedor.llamadas[1]!.mensajes.at(-1)!.texto).toContain('gestos/1/hacia: la pantalla no tiene el elemento «p05-dato»');
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'COMPLETADO', intentos: 2 });
  });

  it('una pantalla sin personaje no llama a la IA y el trabajo queda en error', async () => {
    const proveedor = comoReal();
    const { trabajoId, r } = await pedir(proveedor, 'p05');
    await expect(r).rejects.toThrow('no tiene personaje');
    expect(proveedor.llamadas).toHaveLength(0);
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } })).toMatchObject({ estado: 'ERROR' });
  });
});
