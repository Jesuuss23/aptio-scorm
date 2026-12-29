// HU-2020 · CP-403 · Ningún modelo que se pueda elegir en Conexiones IA queda sin tarifa, y llamadas conocidas dan el
// costo esperado con las tarifas publicadas (consultadas el 29-12-2026).
import { costoTexto, costoTranscripcion, TARIFAS } from '@aptio/ai';
import { CONEXIONES, modelosDe } from '@aptio/schema/conexiones';
import { describe, expect, it } from 'vitest';

describe('CP-403 · tarifas de los modelos', () => {
  it('todos los modelos de texto del catálogo tienen tarifa', () => {
    const deTexto = CONEXIONES.filter((c) => c.modelos.length);
    const modelos = new Set(deTexto.flatMap((c) => c.opciones.flatMap((o) => modelosDe(c, o.proveedor))));
    expect(modelos.size).toBeGreaterThan(10);
    expect([...modelos].filter((m) => !TARIFAS[m])).toEqual([]);
  });

  it.each([['claude-opus-5-6', 6.02], ['claude-sonnet-5-5', 3.01], ['gpt-6.2-astra', 12.04], ['gemini-4-carbon', 6.02], ['gemini-3.8-flash', 2.265]])('%s: 1 M de entrada, 100 mil de salida y 100 mil de caché cuestan US$ %s', (modelo, usd) => {
    expect(costoTexto(modelo, { tokensEntrada: 1_000_000, tokensSalida: 100_000, tokensCacheLeidos: 100_000, tokensCacheEscritos: 0 })).toBe(usd);
  });

  it('una hora de transcripción cuesta US$ 1.44 (sin registro de datos)', () => {
    expect(costoTranscripcion('google', 3600)).toBe(1.44);
  });
});
