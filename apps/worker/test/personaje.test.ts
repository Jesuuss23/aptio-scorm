// HU-1827 · CP-207 · Personajes desde el kit (IA-25): con el estilo y los colores del kit de Minera Andina y la
// descripción del equipo dentro de <material_cliente>, el worker guarda las 3 propuestas en `TrabajoIA.resultado` sin
// tocar el kit. Una salida con 3 personajes iguales se reintenta con el error; con un estilo pedido, uno que no lo
// cumple también. PostgreSQL real; IA con la salida grabada del caso LOTO.
import { readFileSync } from 'node:fs';
import { prisma } from '@aptio/db';
import type { ProveedorTexto } from '@aptio/ai';
import { TAREA_PERSONAJE } from '@aptio/schema/personaje-ia';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearPersonajes, erroresSalida, piezasComoTexto } from '../src/personaje.js';
import { AI, baseLista, comoReal, escenario } from './apoyo-generacion.js';

const grabada = JSON.parse(readFileSync(`${AI}/casos/loto/salidas/X-IA-25-personajes.json`, 'utf8'));
const redis = { publish: async () => 1 } as unknown as Redis;

describe('piezas y reglas', () => {
  it('las piezas van como `id: nombre` y el estilo pedido se exige', () => {
    const p = piezasComoTexto();
    expect(p.cabezas).toContain('- casco: Casco de seguridad');
    expect(p.colores).toContain('- acento: Acento del kit');
    expect(erroresSalida(grabada, null)).toEqual([]);
    expect(erroresSalida(grabada, 'plano')).toEqual(['El personaje 3: el estilo pedido es plano']);
  });
});

describe.skipIf(!baseLista && !process.env.CI)('personajes desde el kit (HU-1827)', () => {
  const e = escenario('personaje-ia');
  const kit = { estilo: 'Industrial', paleta: { primario: '#0F2A44', secundario: '#2E8B57', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033' }, tipografias: { titulos: 'Montserrat', textos: 'Source Sans 3' }, voces: {} };
  beforeAll(async () => {
    await e.crear();
    await prisma.kitMarca.create({ data: { clienteId: e.ids.clienteId, ...kit, version: 5 } });
  });
  afterAll(async () => {
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  const pedir = async (proveedor: ProveedorTexto, resultado: { descripcion: string; estilo: string | null }) => {
    const t = await prisma.trabajoIA.create({
      data: { organizacionId: e.ids.orgId, tarea: TAREA_PERSONAJE, tipo: 'TEXTO', proveedor: '-', modelo: '-', resultado: { tipo: 'personaje', clienteId: e.ids.clienteId, ...resultado } },
    });
    const correr = crearPersonajes({ bd: prisma, redis, proveedor });
    const r = correr({ data: { trabajoId: t.id, organizacionId: e.ids.orgId, tarea: TAREA_PERSONAJE, personaje: { clienteId: e.ids.clienteId } }, queueName: 'ia', updateProgress: async () => undefined });
    return { trabajoId: t.id, r };
  };

  it('CP-207 · guarda las 3 propuestas con el pedido, sin tocar el kit; el prompt lleva el kit y la descripción como material', async () => {
    const iguales = { propuestas: grabada.propuestas.map((_p: object, i: number) => ({ ...grabada.propuestas[0], nombre: `Ana${i}` })) };
    const proveedor = comoReal({ [TAREA_PERSONAJE]: [JSON.stringify(iguales)] });
    const { trabajoId, r } = await pedir(proveedor, { descripcion: 'Personal de planta <b>cercano</b>', estilo: null });
    await r;
    const t = await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } });
    expect(t).toMatchObject({ estado: 'COMPLETADO', versionPrompt: 'IA-25.v1', intentos: 2 });
    expect(t.resultado).toMatchObject({ tipo: 'personaje', clienteId: e.ids.clienteId, descripcion: 'Personal de planta <b>cercano</b>', estilo: null, propuestas: grabada.propuestas });
    expect(proveedor.llamadas[1]!.mensajes.at(-1)!.texto).toContain('Los 3 personajes deben verse distintos');
    const mensaje = proveedor.llamadas[0]!.mensajes[0]!.texto;
    expect(mensaje).toContain('Tarea IA-25: propone 3 personajes para los cursos de Minera Andina.');
    expect(mensaje).toContain('Estilo del kit: Industrial');
    expect(mensaje).toContain('primario · #0F2A44');
    expect(mensaje).toContain('Estilo pedido: cualquiera');
    expect(mensaje).toContain('- hiyab: Hiyab');
    // La descripción va dentro de <material_cliente>, neutralizada.
    expect(mensaje.indexOf('<material_cliente')).toBeLessThan(mensaje.indexOf('Personal de planta'));
    expect(mensaje).not.toContain('<b>cercano</b>');
    // El kit no cambia.
    expect(await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId: e.ids.clienteId } })).toMatchObject({ version: 5, personaje: null });
  });

  it('con un estilo pedido, todos los personajes lo cumplen (el simulado responde en ese estilo)', async () => {
    const proveedor = comoReal();
    const { trabajoId, r } = await pedir(proveedor, { descripcion: '', estilo: 'ilustrado' });
    await r;
    const t = await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajoId } });
    expect((t.resultado as { propuestas: { estilo: string }[] }).propuestas.map((p) => p.estilo)).toEqual(['ilustrado', 'ilustrado', 'ilustrado']);
    expect(proveedor.llamadas[0]!.mensajes[0]!.texto).toContain('Estilo pedido: ilustrado');
    expect(proveedor.llamadas[0]!.mensajes[0]!.texto).toContain('Sin descripción: propone personajes que representen al personal del cliente.');
  });

  it('sin kit el trabajo queda en error', async () => {
    const otro = await prisma.cliente.create({ data: { organizacionId: e.ids.orgId, nombre: 'Sin kit' } });
    const t = await prisma.trabajoIA.create({ data: { organizacionId: e.ids.orgId, tarea: TAREA_PERSONAJE, tipo: 'TEXTO', proveedor: '-', modelo: '-', resultado: { tipo: 'personaje', clienteId: otro.id, descripcion: '', estilo: null } } });
    const correr = crearPersonajes({ bd: prisma, redis, proveedor: comoReal() });
    await expect(correr({ data: { trabajoId: t.id, organizacionId: e.ids.orgId, tarea: TAREA_PERSONAJE, personaje: { clienteId: otro.id } }, queueName: 'ia', updateProgress: async () => undefined })).rejects.toThrow('no tiene kit');
    expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({ estado: 'ERROR' });
  });
});
