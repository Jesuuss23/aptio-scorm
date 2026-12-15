// ADR-015 · Gemini (Google) como proveedor de texto: el mismo flujo que Claude y ChatGPT (prompt versionado con el
// esquema, JSON y validación contra el esquema), el consumo con la caché aparte y el razonamiento como salida, el modelo
// de la tarifa, los bloqueos y los cortes como error, y la elección desde el entorno con la clave leída en cada llamada.
import type { GenerateContentResponse, GoogleGenAI } from '@google/genai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proveedorDesdeEntorno } from '../src/anthropic.js';
import { MODELO_GEMINI_POR_DEFECTO, probarGemini, proveedorGemini, textoDeGemini, variableGemini } from '../src/gemini.js';
import { leerSalidaSimulada } from '../src/simulado.js';
import { costoTexto, ejecutarTarea, modeloVigente, proveedorSimulado } from '../src/texto.js';

afterEach(() => vi.unstubAllGlobals());

const variables = {
  cliente: { nombre: 'Minera Andina' }, glosario: [{ termino: 'LOTO', noTraducir: true }],
  proyecto: { tema: 'Bloqueo y etiquetado', publico: 'Operarios', metaMinutos: 8 },
  documento: { id: 'doc-1', nombre: 'manual.pdf', rango: '1-84', texto_por_pagina: '[p. 1] Aplica el candado.' },
};
type Respuesta = Pick<GenerateContentResponse, 'candidates' | 'promptFeedback' | 'usageMetadata' | 'modelVersion'>;
const respuesta = (texto: string, extra: Partial<Respuesta> = {}): Respuesta => ({
  candidates: [{ finishReason: 'STOP' as never, content: { role: 'model', parts: [{ text: 'pensando…', thought: true }, { text: texto }] } }],
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 },
  ...extra,
});
const clienteCon = (respuestas: Respuesta[], pedidos: unknown[] = []) => ({
  models: { generateContent: async (p: unknown) => { pedidos.push(p); return respuestas.shift()!; } },
}) as unknown as Pick<GoogleGenAI, 'models'>;

describe('proveedor Gemini', () => {
  it('CP-278 · el modelo retirado gemini-4-argon (Google responde 404) se cambia por gemini-4-carbon, también desde el entorno', () => {
    expect(proveedorGemini({ cliente: clienteCon([], []) }).modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe('gemini-4-carbon');
    expect(proveedorGemini({ cliente: clienteCon([], []), modelos: { GEMINI_MODEL_TEXTO: 'gemini-4-argon' } }).modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe('gemini-4-carbon');
    expect(proveedorGemini({ cliente: clienteCon([], []), modelos: { GEMINI_MODEL_TEXTO: 'gemini-3.8-flash' } }).modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe('gemini-3.8-flash');
    expect(modeloVigente('gemini-4-argon')).toBe('gemini-4-carbon');
    expect(modeloVigente('claude-opus-5-5')).toBe('claude-opus-5-5');
  });

  it('ejecuta IA-01 con JSON, informa el consumo (la caché aparte, el razonamiento como salida) y cobra con la tarifa', async () => {
    const pedidos: unknown[] = [];
    const datos = JSON.stringify(leerSalidaSimulada('IA-01').datos);
    const cliente = clienteCon([respuesta(datos, {
      modelVersion: 'gemini-4-carbon-001',
      usageMetadata: { promptTokenCount: 20_000, cachedContentTokenCount: 5_000, candidatesTokenCount: 2_000, thoughtsTokenCount: 1_000, totalTokenCount: 23_000 },
    })], pedidos);
    const r = await ejecutarTarea(proveedorGemini({ cliente }), 'IA-01', variables);
    expect(r).toMatchObject({ proveedor: 'gemini', modelo: 'gemini-4-carbon', intentos: 1 });
    expect(r.datos).toEqual(JSON.parse(datos));
    expect(r.consumo).toEqual({ tokensEntrada: 15_000, tokensSalida: 3_000, tokensCacheLeidos: 5_000, tokensCacheEscritos: 0 });
    // 15 000 × 4 + 5 000 × 0,2 + 3 000 × 20, por millón.
    expect(r.costoUsd).toBe(0.121);
    expect(pedidos[0]).toMatchObject({
      model: 'gemini-4-carbon',
      config: { responseMimeType: 'application/json', maxOutputTokens: 16000, thinkingConfig: { thinkingLevel: 'MEDIUM' } },
      contents: [{ role: 'user', parts: [{ text: expect.stringContaining('manual.pdf') }] }],
    });
    // El esquema de salida va en el sistema, como con los otros proveedores.
    expect((pedidos[0] as { config: { systemInstruction: string } }).config.systemInstruction).toContain('<esquema_salida>');
  });

  it('una salida que no valida se reintenta con los errores, y la respuesta anterior va con el rol model', async () => {
    const pedidos: unknown[] = [];
    const bien = JSON.stringify(leerSalidaSimulada('IA-01').datos);
    const cliente = clienteCon([respuesta('{"nada": true}'), respuesta(bien)], pedidos);
    const r = await ejecutarTarea(proveedorGemini({ cliente, modelos: { GEMINI_MODEL_TEXTO: 'gemini-3.5-flash-lite' }, esfuerzo: 'max' }), 'IA-01', variables);
    expect(r).toMatchObject({ modelo: 'gemini-3.5-flash-lite', intentos: 2 });
    const segundo = pedidos[1] as { contents: { role: string; parts: { text: string }[] }[]; config: { thinkingConfig: unknown } };
    expect(segundo.contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
    expect(segundo.contents[2]!.parts[0]!.text).toContain('falta el campo');
    expect(segundo.config.thinkingConfig).toEqual({ thinkingLevel: 'HIGH' });
  });

  it('un pedido bloqueado o una respuesta cortada no se toman como salida', () => {
    expect(() => textoDeGemini({ promptFeedback: { blockReason: 'SAFETY' as never } })).toThrow('bloqueó el pedido (SAFETY)');
    expect(() => textoDeGemini({ candidates: [] })).toThrow('no devolvió respuesta');
    expect(() => textoDeGemini({ candidates: [{ finishReason: 'MAX_TOKENS' as never, content: { parts: [{ text: '{"a":' }] } }] })).toThrow('límite de tokens');
    expect(() => textoDeGemini({ candidates: [{ finishReason: 'SAFETY' as never }] })).toThrow('no completó la respuesta (SAFETY)');
    expect(textoDeGemini({ candidates: [{ finishReason: 'STOP' as never, content: { parts: [{ text: 'resumen', thought: true }, { text: '{"a":' }, { text: '1}' }] } }] })).toBe('{"a":1}');
  });

  it('usa los modelos GEMINI_MODEL_* por la variable del prompt, con tarifa registrada', () => {
    expect(variableGemini('ANTHROPIC_MODEL_PANTALLAS')).toBe('GEMINI_MODEL_PANTALLAS');
    const p = proveedorGemini({ cliente: clienteCon([]), modelos: { GEMINI_MODEL_RAPIDO: 'gemini-3.8-flash' } });
    expect(p.modeloPara('ANTHROPIC_MODEL_RAPIDO')).toBe('gemini-3.8-flash');
    expect(p.modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe(MODELO_GEMINI_POR_DEFECTO);
    for (const m of ['gemini-4-carbon', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']) expect(costoTexto(m, { tokensEntrada: 1_000_000, tokensSalida: 0, tokensCacheLeidos: 0, tokensCacheEscritos: 0 })).toBeGreaterThan(0);
  });

  it('la prueba de conexión informa solo el estado HTTP', async () => {
    await expect(probarGemini({ apiKey: 'x', cliente: { models: { list: async () => ({}) } } as unknown as Pick<GoogleGenAI, 'models'> })).resolves.toBeUndefined();
    const falla = { models: { list: async () => { throw Object.assign(new Error('API key not valid: AIza-secreta'), { status: 400 }); } } } as unknown as Pick<GoogleGenAI, 'models'>;
    await expect(probarGemini({ apiKey: 'AIza-secreta', cliente: falla })).rejects.toThrow(/^Gemini respondió 400$/);
  });
});

describe('elegir Gemini desde el entorno', () => {
  it('con IA_TEXTO_PROVEEDOR=gemini, Gemini; y `con(gemini)` lo da desde Claude', () => {
    const real = { PROVEEDORES_MODO: 'real', ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g' };
    expect(proveedorDesdeEntorno(real, () => proveedorSimulado()).con?.('gemini')?.nombre).toBe('gemini');
    const gemini = proveedorDesdeEntorno({ ...real, IA_TEXTO_PROVEEDOR: 'Gemini', GEMINI_MODEL_TEXTO: 'gemini-3.8-flash' }, () => proveedorSimulado());
    expect(gemini.nombre).toBe('gemini');
    expect(gemini.modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe('gemini-3.8-flash');
  });

  it('Gemini toma la clave vigente en cada llamada (la de Configuración › Llaves sin reiniciar)', async () => {
    const claves: (string | null)[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
      claves.push(new Headers(init?.headers).get('x-goog-api-key'));
      return new Response(JSON.stringify({ error: { code: 400, message: 'API key not valid', status: 'INVALID_ARGUMENT' } }), { status: 400, headers: { 'content-type': 'application/json' } });
    }));
    const env: NodeJS.ProcessEnv = { PROVEEDORES_MODO: 'real', GEMINI_API_KEY: 'del-env' };
    const p = proveedorDesdeEntorno(env, () => proveedorSimulado()).con!('gemini')!;
    const pedido = { tarea: 'IA-01', modelo: 'gemini-4-carbon', sistema: 'Responde en JSON', mensajes: [{ rol: 'user' as const, texto: 'hola' }], maxTokens: 10 };
    await expect(p.completar(pedido)).rejects.toThrow('API key not valid');
    env.GEMINI_API_KEY = 'de-la-boveda';
    await expect(p.completar(pedido)).rejects.toThrow('API key not valid');
    expect(claves.filter(Boolean)[0]).toBe('del-env');
    expect(claves.at(-1)).toBe('de-la-boveda');
  });
});
