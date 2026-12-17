// Piloto LOTO · En el nivel máximo, la etapa 1 se detenía con «La respuesta se cortó por el límite de tokens»: el
// razonamiento agotaba el límite de salida. Ahora se reintenta una vez con un esfuerzo menor.
import { describe, expect, it } from 'vitest';
import { CorteTokens } from '../src/corte.js';
import { esfuerzoMenor, ejecutarTarea, proveedorSimulado } from '../src/texto.js';

const variables = {
  cliente: { nombre: 'Minera Andina' }, glosario: [],
  proyecto: { tema: 'Bloqueo y etiquetado', publico: 'Operarios', metaMinutos: 8 },
  documento: { id: 'doc-1', nombre: 'manual.pdf', rango: '1-84', texto_por_pagina: '[p. 1] Aplica el candado.' },
};

/** El simulado, pero las primeras `cortes` llamadas se cortan por el límite de tokens. */
function conCortes(cortes: number) {
  const base = proveedorSimulado();
  let n = 0;
  return { ...base, completar: async (p: Parameters<typeof base.completar>[0]) => (n++ < cortes ? (base.llamadas.push({ ...p, mensajes: [] }), Promise.reject(new CorteTokens())) : base.completar(p)) };
}

describe('corte por el límite de tokens', () => {
  it('baja «max» y «xhigh» a «high», y «high» al esfuerzo del modelo', () => {
    expect(esfuerzoMenor('max')).toBe('high');
    expect(esfuerzoMenor('xhigh')).toBe('high');
    expect(esfuerzoMenor('high')).toBeUndefined();
  });

  it('con esfuerzo máximo, un corte se reintenta con esfuerzo alto y la tarea termina', async () => {
    const prov = conCortes(1);
    const r = await ejecutarTarea(prov, 'IA-01', variables, { calidad: { esfuerzo: 'max', intentos: 5, segundaPasada: false, maxTokensMinimo: 64_000 } });
    expect(r.datos).toBeTruthy();
    expect(prov.llamadas.map((l) => l.esfuerzo)).toEqual(['max', 'high']);
  });

  it('si el reintento también se corta, el error llega igual', async () => {
    const e = await ejecutarTarea(conCortes(2), 'IA-01', variables, { calidad: { esfuerzo: 'max', intentos: 5, segundaPasada: false, maxTokensMinimo: 64_000 } }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(CorteTokens);
  });

  it('sin esfuerzo pedido (estándar) no se reintenta', async () => {
    const e = await ejecutarTarea(conCortes(1), 'IA-01', variables, { calidad: { esfuerzo: null, intentos: 3, segundaPasada: false, maxTokensMinimo: 16_000 } }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(CorteTokens);
  });
});
