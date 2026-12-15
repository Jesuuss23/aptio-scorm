// HU-1301 · Cada tarea de IA deja su TrabajoIA con proveedor, modelo, consumo y costo, también si falla (CP-096, CP-041).
import { leerSalidaSimulada, type ProveedorTexto, proveedorSimulado, SalidaNoValida } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { proveedorDe, tareaRegistrada } from '../src/ia.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const variables = { cliente: { nombre: 'Minera Andina' }, documento: { id: 'doc-1', nombre: 'm.pdf', rango: '1-2', texto_por_pagina: 'x' } };

describe.skipIf(!baseLista && !process.env.CI)('registro de trabajos de IA', () => {
  const sufijo = Math.random().toString(36).slice(2, 8);
  let orgId: string;

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org IA', slug: `ia-${sufijo}` } })).id;
  });
  afterAll(async () => {
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-096 · una tarea terminada deja proveedor, modelo, versión, consumo y costo', async () => {
    // Un proveedor con consumo real, como lo informaría la API.
    const base = proveedorSimulado();
    const proveedor: ProveedorTexto = {
      nombre: 'anthropic', modeloPara: () => 'claude-opus-5-5',
      completar: async (p) => ({ ...(await base.completar(p)), modelo: 'claude-opus-5-5', consumo: { tokensEntrada: 12_000, tokensSalida: 2_500, tokensCacheLeidos: 0, tokensCacheEscritos: 0 } }),
    };
    const r = await tareaRegistrada(prisma, { organizacionId: orgId }, proveedor, 'IA-01', variables);
    expect(r.datos).toEqual({ ...(leerSalidaSimulada('IA-01').datos as object), documentoId: 'doc-1' });
    const t = await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.trabajoId } });
    expect(t).toMatchObject({
      tarea: 'IA-01', tipo: 'TEXTO', proveedor: 'anthropic', modelo: 'claude-opus-5-5', versionPrompt: 'IA-01.v1', estado: 'COMPLETADO',
      tokensEntrada: 12_000, tokensSalida: 2_500, intentos: 1, error: null,
    });
    expect(Number(t.costoUsd)).toBe(0.098);
  });

  it('CP-041 · tras 3 salidas inválidas queda en ERROR con los intentos y el motivo', async () => {
    const malo = JSON.stringify({ documentoId: 'd' });
    const e = await tareaRegistrada(prisma, { organizacionId: orgId }, proveedorSimulado({ 'IA-01': [malo, malo, malo] }), 'IA-01', variables).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(SalidaNoValida);
    const t = await prisma.trabajoIA.findFirstOrThrow({ where: { organizacionId: orgId, estado: 'ERROR' } });
    expect(t).toMatchObject({ intentos: 3, proveedor: 'simulado' });
    expect(t.error).toContain('no validó tras 3 intentos');
  });

  it('un error del proveedor también queda registrado', async () => {
    const roto: ProveedorTexto = { nombre: 'anthropic', modeloPara: () => 'claude-opus-5-5', completar: () => Promise.reject(new Error('529 sobrecargado')) };
    await expect(tareaRegistrada(prisma, { organizacionId: orgId }, roto, 'IA-01', variables)).rejects.toThrow('529');
    expect(await prisma.trabajoIA.count({ where: { organizacionId: orgId, error: '529 sobrecargado' } })).toBe(1);
  });

  it('ADR-014 · la organización que eligió ChatGPT en Conexiones IA usa OpenAI con su modelo, y queda registrado', async () => {
    const base = proveedorSimulado();
    const llamados: string[] = [];
    const conConsumo = (nombre: string): ProveedorTexto => ({
      nombre, modeloPara: () => (nombre === 'openai' ? 'gpt-6.2-astra' : 'claude-opus-5-5'),
      completar: async (p) => { llamados.push(`${nombre}:${p.modelo}`); return { ...(await base.completar(p)), modelo: p.modelo, consumo: { tokensEntrada: 1_000_000, tokensSalida: 0, tokensCacheLeidos: 0, tokensCacheEscritos: 0 } }; },
    });
    const otro = conConsumo('openai');
    const proveedor: ProveedorTexto = { ...conConsumo('anthropic'), con: (n) => (n === 'openai' ? otro : null) };
    await prisma.configProveedor.create({ data: { organizacionId: orgId, tarea: 'TEXTO', proveedor: 'openai', modelo: 'gpt-6.2-sol' } });
    try {
      const r = await tareaRegistrada(prisma, { organizacionId: orgId }, proveedor, 'IA-01', variables);
      expect(llamados).toEqual(['openai:gpt-6.2-sol']);
      expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.trabajoId } })).toMatchObject({ proveedor: 'openai', modelo: 'gpt-6.2-sol', estado: 'COMPLETADO' });
      expect(Number((await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.trabajoId } })).costoUsd)).toBe(2);
      // Sin el otro proveedor disponible, el trabajo falla con un mensaje claro en lugar de usar el que no se eligió.
      const solo: ProveedorTexto = conConsumo('anthropic');
      await expect(tareaRegistrada(prisma, { organizacionId: orgId }, solo, 'IA-01', variables)).rejects.toThrow('El proveedor openai no está disponible');
      expect(proveedorDe(proveedorSimulado(), 'openai').nombre).toBe('simulado');
    } finally {
      await prisma.configProveedor.deleteMany({ where: { organizacionId: orgId } });
    }
  });

  it('ADR-015 · la organización que eligió Gemini usa Gemini con su modelo y su tarifa', async () => {
    const base = proveedorSimulado();
    const llamados: string[] = [];
    const conConsumo = (nombre: string): ProveedorTexto => ({
      nombre, modeloPara: () => (nombre === 'gemini' ? 'gemini-4-carbon' : 'claude-opus-5-5'),
      completar: async (p) => { llamados.push(`${nombre}:${p.modelo}`); return { ...(await base.completar(p)), modelo: p.modelo, consumo: { tokensEntrada: 1_000_000, tokensSalida: 0, tokensCacheLeidos: 0, tokensCacheEscritos: 0 } }; },
    });
    const gemini = conConsumo('gemini');
    const proveedor: ProveedorTexto = { ...conConsumo('anthropic'), con: (n) => (n === 'gemini' ? gemini : null) };
    await prisma.configProveedor.create({ data: { organizacionId: orgId, tarea: 'TEXTO', proveedor: 'gemini', modelo: 'gemini-3.8-flash' } });
    try {
      const r = await tareaRegistrada(prisma, { organizacionId: orgId }, proveedor, 'IA-01', variables);
      expect(llamados).toEqual(['gemini:gemini-3.8-flash']);
      const fila = await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r.trabajoId } });
      expect(fila).toMatchObject({ proveedor: 'gemini', modelo: 'gemini-3.8-flash', estado: 'COMPLETADO' });
      expect(Number(fila.costoUsd)).toBe(1.5);
    } finally {
      await prisma.configProveedor.deleteMany({ where: { organizacionId: orgId } });
    }
  });

  it('CP-213 · HU-2001 · el nivel del kit del cliente y el del curso se aplican a la tarea y quedan en el trabajo', async () => {
    const cliente = await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Minera nivel' } });
    const usuario = await prisma.usuario.create({ data: { nombre: 'di', email: `nivel-${sufijo}@prueba.test`, rol: 'DISENADOR_INSTRUCCIONAL', organizacionId: orgId } });
    await prisma.kitMarca.create({ data: { clienteId: cliente.id, estilo: 'Industrial', voces: {}, paleta: {}, tipografias: {}, nivelCalidad: 'alto' } });
    const proyecto = await prisma.proyecto.create({ data: { organizacionId: orgId, clienteId: cliente.id, nombre: 'LOTO', creadoPorId: usuario.id } });
    try {
      // Sin nivel propio, el curso hereda el del cliente: esfuerzo alto, una sola llamada.
      const alto = proveedorSimulado();
      const r1 = await tareaRegistrada(prisma, { organizacionId: orgId, proyectoId: proyecto.id }, alto, 'IA-01', variables);
      expect(alto.llamadas.map((l) => l.esfuerzo)).toEqual(['high']);
      expect((await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r1.trabajoId } })).nivelCalidad).toBe('alto');
      // El curso pide el máximo: esfuerzo máximo y la segunda pasada (dos llamadas).
      await prisma.proyecto.update({ where: { id: proyecto.id }, data: { nivelCalidad: 'maximo' } });
      const maximo = proveedorSimulado();
      const r2 = await tareaRegistrada(prisma, { organizacionId: orgId, proyectoId: proyecto.id }, maximo, 'IA-01', variables);
      expect(maximo.llamadas.map((l) => l.esfuerzo)).toEqual(['max', 'max']);
      expect(r2.segundaPasada).toBe('igual');
      expect(await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r2.trabajoId } })).toMatchObject({ nivelCalidad: 'maximo', intentos: 2 });
      // Sin curso (tareas de la organización), el estándar: sin esfuerzo pedido.
      const sinCurso = proveedorSimulado();
      const r3 = await tareaRegistrada(prisma, { organizacionId: orgId }, sinCurso, 'IA-01', variables);
      expect(sinCurso.llamadas[0]!.esfuerzo).toBeUndefined();
      expect((await prisma.trabajoIA.findUniqueOrThrow({ where: { id: r3.trabajoId } })).nivelCalidad).toBe('estandar');
    } finally {
      await prisma.trabajoIA.deleteMany({ where: { organizacionId: orgId } });
      await prisma.proyecto.delete({ where: { id: proyecto.id } });
      await prisma.cliente.delete({ where: { id: cliente.id } });
      await prisma.usuario.delete({ where: { id: usuario.id } });
    }
  });
});
