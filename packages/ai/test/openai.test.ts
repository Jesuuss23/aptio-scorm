// ADR-014 · ChatGPT (OpenAI) como proveedor de texto: el mismo flujo que Claude (prompt versionado, JSON y validación
// contra el esquema), el consumo con la caché aparte, el modelo de la tarifa, los rechazos y las respuestas cortadas
// como error, y la elección entre Claude y ChatGPT desde el entorno con la clave leída en cada llamada.
import type OpenAI from 'openai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proveedorDesdeEntorno } from '../src/anthropic.js';
import { MODELO_OPENAI_POR_DEFECTO, probarOpenAI, proveedorOpenAI, textoDeRespuesta, variableOpenAI } from '../src/openai.js';
import { leerSalidaSimulada } from '../src/simulado.js';
import { costoTexto, ejecutarTarea, proveedorSimulado } from '../src/texto.js';

afterEach(() => vi.unstubAllGlobals());

const variables = {
  cliente: { nombre: 'Minera Andina' }, glosario: [{ termino: 'LOTO', noTraducir: true }],
  proyecto: { tema: 'Bloqueo y etiquetado', publico: 'Operarios', metaMinutos: 8 },
  documento: { id: 'doc-1', nombre: 'manual.pdf', rango: '1-84', texto_por_pagina: '[p. 1] Aplica el candado.' },
};
type Respuesta = Pick<OpenAI.Responses.Response, 'status' | 'incomplete_details' | 'output'> & { model: string; usage?: unknown };
const mensaje = (texto: string): OpenAI.Responses.Response['output'] => [
  { type: 'reasoning', id: 'r1', summary: [] } as unknown as OpenAI.Responses.ResponseOutputItem,
  { type: 'message', id: 'm1', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: texto, annotations: [] }] } as unknown as OpenAI.Responses.ResponseOutputItem,
];
const clienteCon = (respuestas: Respuesta[], pedidos: unknown[] = []) => ({
  responses: { stream: (p: unknown) => { pedidos.push(p); return { finalResponse: async () => respuestas.shift()! }; } },
}) as unknown as Pick<OpenAI, 'responses'>;

describe('proveedor OpenAI', () => {
  it('ejecuta IA-01 con JSON, informa el consumo (la caché aparte) y cobra con la tarifa del modelo pedido', async () => {
    const pedidos: unknown[] = [];
    const datos = JSON.stringify(leerSalidaSimulada('IA-01').datos);
    const cliente = clienteCon([{
      model: 'gpt-6.2-astra-2026-11-20', status: 'completed', incomplete_details: null, output: mensaje(datos),
      usage: { input_tokens: 20_000, input_tokens_details: { cached_tokens: 5_000, cache_write_tokens: 0 }, output_tokens: 3_000, output_tokens_details: { reasoning_tokens: 1_000 }, total_tokens: 23_000 },
    }], pedidos);
    const r = await ejecutarTarea(proveedorOpenAI({ cliente }), 'IA-01', variables);
    expect(r).toMatchObject({ proveedor: 'openai', modelo: 'gpt-6.2-astra', intentos: 1 });
    expect(r.consumo).toEqual({ tokensEntrada: 15_000, tokensSalida: 3_000, tokensCacheLeidos: 5_000, tokensCacheEscritos: 0 });
    // 15 000 × 8 + 5 000 × 0,4 + 3 000 × 40, por millón.
    expect(r.costoUsd).toBe(0.242);
    expect(pedidos[0]).toMatchObject({ model: 'gpt-6.2-astra', text: { format: { type: 'json_object' } }, reasoning: { effort: 'medium' }, store: false, max_output_tokens: 16000 });
    expect((pedidos[0] as { instructions: string }).instructions).toContain('JSON');
    expect((pedidos[0] as { input: unknown[] }).input).toEqual([{ role: 'user', content: expect.stringContaining('manual.pdf') }]);
  });

  it('una salida que no valida se reintenta con los errores, como con Claude', async () => {
    const pedidos: unknown[] = [];
    const bien = JSON.stringify(leerSalidaSimulada('IA-01').datos);
    const uso = { input_tokens: 10, input_tokens_details: { cached_tokens: 0 }, output_tokens: 10 };
    const cliente = clienteCon([
      { model: 'gpt-6-luna', status: 'completed', incomplete_details: null, output: mensaje('{"nada": true}'), usage: uso },
      { model: 'gpt-6-luna', status: 'completed', incomplete_details: null, output: mensaje(bien), usage: uso },
    ], pedidos);
    const r = await ejecutarTarea(proveedorOpenAI({ cliente, modelos: { OPENAI_MODEL_TEXTO: 'gpt-6-luna' } }), 'IA-01', variables);
    expect(r).toMatchObject({ modelo: 'gpt-6-luna', intentos: 2 });
    expect((pedidos[1] as { input: unknown[] }).input).toHaveLength(3);
  });

  it('un rechazo o una respuesta cortada no se toman como salida', () => {
    expect(() => textoDeRespuesta({ status: 'completed', incomplete_details: null, output: [{ type: 'message', id: 'm', role: 'assistant', status: 'completed', content: [{ type: 'refusal', refusal: 'no' }] } as unknown as OpenAI.Responses.ResponseOutputItem] })).toThrow('declinó la tarea');
    expect(() => textoDeRespuesta({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [] })).toThrow('límite de tokens');
    expect(() => textoDeRespuesta({ status: 'incomplete', incomplete_details: { reason: 'content_filter' }, output: [] })).toThrow('incompleta (content_filter)');
    expect(() => textoDeRespuesta({ status: 'failed', incomplete_details: null, output: [] })).toThrow('no completó la respuesta (failed)');
  });

  it('usa los modelos OPENAI_MODEL_* por la variable del prompt, con tarifa registrada', () => {
    expect(variableOpenAI('ANTHROPIC_MODEL_PANTALLAS')).toBe('OPENAI_MODEL_PANTALLAS');
    const p = proveedorOpenAI({ cliente: clienteCon([]), modelos: { OPENAI_MODEL_RAPIDO: 'gpt-6.2-sol' } });
    expect(p.modeloPara('ANTHROPIC_MODEL_RAPIDO')).toBe('gpt-6.2-sol');
    expect(p.modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe(MODELO_OPENAI_POR_DEFECTO);
    for (const m of ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6-luna']) expect(costoTexto(m, { tokensEntrada: 1_000_000, tokensSalida: 0, tokensCacheLeidos: 0, tokensCacheEscritos: 0 })).toBeGreaterThan(0);
  });

  it('la prueba de conexión informa solo el estado HTTP', async () => {
    await expect(probarOpenAI({ apiKey: 'x', cliente: { models: { list: async () => ({}) } } as unknown as Pick<OpenAI, 'models'> })).resolves.toBeUndefined();
    const falla = { models: { list: async () => { throw Object.assign(new Error('Incorrect API key provided: sk-secreta'), { status: 401 }); } } } as unknown as Pick<OpenAI, 'models'>;
    await expect(probarOpenAI({ apiKey: 'sk-secreta', cliente: falla })).rejects.toThrow(/^OpenAI respondió 401$/);
  });
});

describe('elegir Claude o ChatGPT desde el entorno', () => {
  it('por defecto Claude; con IA_TEXTO_PROVEEDOR=openai, ChatGPT; y `con` da el otro', () => {
    const real = { PROVEEDORES_MODO: 'real', ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o' };
    const claude = proveedorDesdeEntorno(real, () => proveedorSimulado());
    expect(claude.nombre).toBe('anthropic');
    expect(claude.con?.('openai')?.nombre).toBe('openai');
    expect(claude.con?.('otro')).toBeNull();
    const chatgpt = proveedorDesdeEntorno({ ...real, IA_TEXTO_PROVEEDOR: 'openai', OPENAI_MODEL_TEXTO: 'gpt-6.2-sol' }, () => proveedorSimulado());
    expect(chatgpt.nombre).toBe('openai');
    expect(chatgpt.modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe('gpt-6.2-sol');
    expect(proveedorDesdeEntorno({ ...real, IA_TEXTO_PROVEEDOR: 'otro' }, () => proveedorSimulado()).nombre).toBe('anthropic');
    expect(proveedorDesdeEntorno({ IA_TEXTO_PROVEEDOR: 'openai' }, () => proveedorSimulado()).nombre).toBe('simulado');
  });

  it('ChatGPT toma la clave vigente en cada llamada (la de Configuración › Llaves sin reiniciar)', async () => {
    const claves: (string | null)[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
      claves.push(new Headers(init?.headers).get('authorization')?.replace(/^Bearer /, '') ?? null);
      return new Response(JSON.stringify({ error: { message: 'no', type: 'invalid_request_error' } }), { status: 401, headers: { 'content-type': 'application/json' } });
    }));
    const env: NodeJS.ProcessEnv = { PROVEEDORES_MODO: 'real', OPENAI_API_KEY: 'del-env' };
    const p = proveedorDesdeEntorno(env, () => proveedorSimulado()).con!('openai')!;
    const pedido = { tarea: 'IA-01', modelo: 'gpt-6.2-astra', sistema: 'Responde en JSON', mensajes: [{ rol: 'user' as const, texto: 'hola' }], maxTokens: 10 };
    await expect(p.completar(pedido)).rejects.toThrow('401');
    env.OPENAI_API_KEY = 'de-la-boveda';
    await expect(p.completar(pedido)).rejects.toThrow('401');
    expect(claves.filter(Boolean).slice(0, 1)).toEqual(['del-env']);
    expect(claves.at(-1)).toBe('de-la-boveda');
  });
});
