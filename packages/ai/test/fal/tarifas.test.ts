// HU-2003 · CP-220 · Tarifas y uso desde la API de plataforma de fal: unidades reconocidas, lectura tolerante de las
// respuestas (y error si no trae nada reconocible), consulta de 50 en 50 con la clave, diferencia de conciliación y
// costo previsto con las tarifas que se pasen.
import { describe, expect, it } from 'vitest';
import {
  consultarTarifasFal, consultarUsoFal, costoPrevistoFal, diferenciaRelativa, leerTarifasApiFal, leerUsoApiFal, TARIFAS_FAL_REFERENCIA, UMBRAL_CONCILIACION, unidadDesdeFal, URL_API_PLATAFORMA_FAL,
} from '../../src/fal/tarifas.js';

describe('CP-220 · tarifas de la API de fal', () => {
  it('reconoce las unidades de cobro y deja en null las que no conoce', () => {
    expect(['image', 'images', 'per image', '1k characters', '1000 characters', 'second', 'seconds', 'minute', 'Minutes', 'megapixel', 'token'].map(unidadDesdeFal))
      .toEqual(['imagen', 'imagen', 'imagen', 'mil_caracteres', 'mil_caracteres', 'segundo', 'segundo', 'minuto', 'minuto', null, null]);
  });

  it('lee `prices` y descarta filas sin endpoint o con precio inválido', () => {
    expect(leerTarifasApiFal({ prices: [
      { endpoint_id: 'fal-ai/nano-banana-pro', unit_price: 0.15, unit: 'image', currency: 'USD' },
      { endpoint_id: 'elevenlabs/tts/eleven-v4', unit_price: '0.1', unit: '1k characters', currency: 'usd' },
      { endpoint_id: 'fal-ai/x', unit_price: 0.02, unit: 'megapixel' },
      { unit_price: 1 }, { endpoint_id: 'fal-ai/y', unit_price: -1, unit: 'image' }, null,
    ] })).toEqual([
      { endpoint: 'fal-ai/nano-banana-pro', unidadFal: 'image', unidad: 'imagen', precioUsd: 0.15, moneda: 'USD' },
      { endpoint: 'elevenlabs/tts/eleven-v4', unidadFal: '1k characters', unidad: 'mil_caracteres', precioUsd: 0.1, moneda: 'USD' },
      { endpoint: 'fal-ai/x', unidadFal: 'megapixel', unidad: null, precioUsd: 0.02, moneda: 'USD' },
    ]);
    expect(() => leerTarifasApiFal({ data: [] })).toThrow('prices');
  });

  it('consulta de 50 en 50 con «Authorization: Key» y falla con un estado de error', async () => {
    const pedidos: { url: string; auth: string }[] = [];
    const fetchFalso = (async (url: string, init?: RequestInit) => {
      pedidos.push({ url, auth: new Headers(init?.headers).get('Authorization') ?? '' });
      const ids = new URL(url).searchParams.getAll('endpoint_id');
      return new Response(JSON.stringify({ prices: ids.map((e) => ({ endpoint_id: e, unit_price: 1, unit: 'image', currency: 'USD' })) }));
    }) as typeof fetch;
    const endpoints = Array.from({ length: 51 }, (_, i) => `fal-ai/modelo-${i}`);
    const r = await consultarTarifasFal({ apiKey: 'clave-de-prueba', endpoints, fetch: fetchFalso });
    expect(r).toHaveLength(51);
    expect(pedidos).toHaveLength(2);
    expect(pedidos[0]!.url.startsWith(`${URL_API_PLATAFORMA_FAL}/models/pricing?endpoint_id=fal-ai%2Fmodelo-0&`)).toBe(true);
    expect(pedidos[0]!.auth).toBe('Key clave-de-prueba');
    const roto = (async () => new Response('{}', { status: 401 })) as typeof fetch;
    await expect(consultarTarifasFal({ apiKey: 'x', endpoints: ['a'], fetch: roto })).rejects.toThrow('401');
  });
});

describe('CP-220 · uso informado y conciliación', () => {
  it('suma el costo por endpoint de la serie de tiempo o de una lista plana', async () => {
    const serie = { time_series: [
      { bucket: '2026-12-07', results: [{ endpoint_id: 'a', cost: 1.5 }, { endpoint_id: 'b', cost: 0.25 }] },
      { bucket: '2026-12-08', results: [{ endpoint_id: 'a', cost: 0.5 }] },
    ] };
    expect(Object.fromEntries(leerUsoApiFal(serie))).toEqual({ a: 2, b: 0.25 });
    expect(Object.fromEntries(leerUsoApiFal({ items: [{ endpoint_id: 'c', cost: '3' }] }))).toEqual({ c: 3 });
    expect(() => leerUsoApiFal({ total: 3 })).toThrow('time_series');
    let url = '';
    const fetchFalso = (async (u: string) => { url = u; return new Response(JSON.stringify(serie)); }) as typeof fetch;
    const r = await consultarUsoFal({ apiKey: 'k', desde: new Date('2026-12-07T00:00:00Z'), hasta: new Date('2026-12-14T00:00:00Z'), fetch: fetchFalso });
    expect(r.get('a')).toBe(2);
    expect(url).toContain('/models/usage?start=2026-12-07T00%3A00%3A00.000Z&end=2026-12-14T00%3A00%3A00.000Z');
  });

  it('la diferencia es relativa a lo informado; el umbral es 5 %', () => {
    expect(UMBRAL_CONCILIACION).toBe(0.05);
    expect(diferenciaRelativa(105, 100)).toBeCloseTo(0.05);
    expect(diferenciaRelativa(94, 100)).toBeCloseTo(0.06);
    expect(diferenciaRelativa(0, 0)).toBe(0);
    expect(diferenciaRelativa(3, 0)).toBe(1);
  });

  it('el costo previsto usa las tarifas que recibe: una tarifa nueva lo cambia sin tocar código', () => {
    const pedidos = [
      { endpoint: 'fal-ai/nano-banana-pro/edit', entrada: { num_images: 1 } },
      { endpoint: 'fal-ai/nano-banana-pro/edit', entrada: { num_images: 1, resolution: '4K' } },
      { endpoint: 'elevenlabs/tts/eleven-v4', entrada: { text: 'a'.repeat(1500) } },
      { endpoint: 'fal-ai/sin-tarifa', entrada: {} },
    ];
    expect(costoPrevistoFal(pedidos, TARIFAS_FAL_REFERENCIA)).toEqual({ totalUsd: 0.57, sinTarifa: ['fal-ai/sin-tarifa'] });
    const nuevas = TARIFAS_FAL_REFERENCIA.map((t) => (t.endpoint === 'fal-ai/nano-banana-pro/edit' ? { ...t, precioUsd: 0.2 } : t));
    expect(costoPrevistoFal(pedidos, nuevas).totalUsd).toBe(0.72);
  });
});
