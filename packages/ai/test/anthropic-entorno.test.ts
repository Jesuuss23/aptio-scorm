// HU-1801 · El proveedor de Claude lee ANTHROPIC_API_KEY en cada llamada: la llave guardada en Configuración › Llaves
// vale sin reiniciar el worker, y al cambiarla se usa la nueva.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { proveedorDesdeEntorno } from '../src/anthropic.js';
import { proveedorSimulado } from '../src/texto.js';

afterEach(() => vi.unstubAllGlobals());

describe('proveedorDesdeEntorno', () => {
  it('en modo simulado no usa la clave', () => {
    expect(proveedorDesdeEntorno({ ANTHROPIC_API_KEY: 'x' }, () => proveedorSimulado()).nombre).not.toBe('anthropic');
  });

  it('en modo real toma la clave vigente en cada llamada', async () => {
    const claves: (string | null)[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
      // Según la versión y el entorno, el SDK manda la clave en x-api-key o como Bearer.
      const h = init?.headers as Headers;
      claves.push(h.get('x-api-key') ?? h.get('authorization')?.replace(/^Bearer /, '') ?? null);
      return new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'no' } }), { status: 401, headers: { 'content-type': 'application/json' } });
    }));
    const env: NodeJS.ProcessEnv = { PROVEEDORES_MODO: 'real', ANTHROPIC_API_KEY: 'del-env' };
    const p = proveedorDesdeEntorno(env, () => proveedorSimulado());
    const pedido = { tarea: 'IA-01', modelo: 'claude-opus-5-5', sistema: 's', mensajes: [{ rol: 'user' as const, texto: 'hola' }], maxTokens: 10 };
    await expect(p.completar(pedido)).rejects.toThrow('401');
    env.ANTHROPIC_API_KEY = 'de-la-boveda';
    await expect(p.completar(pedido)).rejects.toThrow('401');
    expect(claves).toEqual(['del-env', 'de-la-boveda']);
    expect(p.modeloPara('ANTHROPIC_MODEL_TEXTO')).toBe('claude-opus-5-5');
  });
});
