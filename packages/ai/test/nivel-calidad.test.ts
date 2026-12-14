// HU-2001 (ADR-026) · CP-212 · El nivel de calidad en una tarea de texto: esfuerzo y espacio de salida, más intentos y
// la segunda pasada del nivel máximo, que nunca deja algo sin validar.
import { describe, expect, it } from 'vitest';
import { leerSalidaSimulada } from '../src/simulado.js';
import { ejecutarTarea, INSTRUCCION_SEGUNDA_PASADA, proveedorSimulado, SalidaNoValida } from '../src/texto.js';

const variables = {
  cliente: { nombre: 'Minera Andina' }, glosario: [],
  proyecto: { tema: 'Bloqueo y etiquetado', publico: 'Operarios', metaMinutos: 8 },
  documento: { id: 'doc-1', nombre: 'manual.pdf', rango: '1-84', texto_por_pagina: '[p. 1] Aplica el candado.' },
};
const valida = { ...(leerSalidaSimulada('IA-01').datos as Record<string, unknown>), documentoId: 'doc-1' };
const sinTemas = JSON.stringify({ ...valida, temas: undefined });
const MAXIMO = { nivel: 'maximo', esfuerzo: 'max' as const, intentos: 5, segundaPasada: true, maxTokensMinimo: 64_000 };

describe('CP-212 · nivel de calidad en las tareas de texto', () => {
  it('sin nivel (estándar) no pide esfuerzo ni segunda pasada: una sola llamada como antes', async () => {
    const prov = proveedorSimulado();
    const r = await ejecutarTarea(prov, 'IA-01', variables, { calidad: { esfuerzo: null, intentos: 3, segundaPasada: false, maxTokensMinimo: 16_000 } });
    expect(prov.llamadas).toHaveLength(1);
    expect(prov.llamadas[0]!.esfuerzo).toBeUndefined();
    expect(prov.llamadas[0]!.maxTokens).toBe(16_000);
    expect(r.segundaPasada).toBeUndefined();
  });

  it('el nivel alto pide esfuerzo alto y más espacio de salida al proveedor', async () => {
    const prov = proveedorSimulado();
    await ejecutarTarea(prov, 'IA-01', variables, { calidad: { esfuerzo: 'high', intentos: 3, segundaPasada: false, maxTokensMinimo: 32_000 } });
    expect(prov.llamadas[0]).toMatchObject({ esfuerzo: 'high', maxTokens: 32_000 });
  });

  it('con 5 intentos, una salida que falla 4 veces todavía se acepta', async () => {
    const prov = proveedorSimulado({ 'IA-01': [sinTemas, sinTemas, sinTemas, sinTemas] });
    const r = await ejecutarTarea(prov, 'IA-01', variables, { calidad: { intentos: 5 } });
    expect(r.intentos).toBe(5);
    const e = await ejecutarTarea(proveedorSimulado({ 'IA-01': [sinTemas, sinTemas, sinTemas, sinTemas, sinTemas] }), 'IA-01', variables, { calidad: { intentos: 5 } }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(SalidaNoValida);
    expect((e as SalidaNoValida).registro.intentos).toBe(5);
  });

  it('nivel máximo: la IA revisa su salida válida y se queda la versión mejorada, validada', async () => {
    const mejorada = { ...valida, observaciones: ['Revisado: el manual no indica quién autoriza retirar el candado; confirmarlo con el cliente.'] };
    const prov = proveedorSimulado({ 'IA-01': [JSON.stringify(valida), JSON.stringify(mejorada)] });
    const r = await ejecutarTarea(prov, 'IA-01', variables, { calidad: MAXIMO });
    expect(r.segundaPasada).toBe('mejorada');
    expect(r.datos).toEqual(mejorada);
    expect(r.intentos).toBe(2);
    expect(prov.llamadas).toHaveLength(2);
    const revision = prov.llamadas[1]!.mensajes;
    expect(revision.map((m) => m.rol)).toEqual(['user', 'assistant', 'user']);
    expect(revision[2]!.texto).toBe(INSTRUCCION_SEGUNDA_PASADA);
    expect(prov.llamadas.every((l) => l.esfuerzo === 'max' && l.maxTokens === 64_000)).toBe(true);
  });

  it('nivel máximo: si la revisión no cambia nada, se informa «igual»', async () => {
    const r = await ejecutarTarea(proveedorSimulado(), 'IA-01', variables, { calidad: MAXIMO });
    expect(r.segundaPasada).toBe('igual');
    expect(r.datos).toEqual(valida);
  });

  it('nivel máximo: si la revisión no valida ni tras corregirla, queda la primera salida válida', async () => {
    const prov = proveedorSimulado({ 'IA-01': [JSON.stringify(valida), sinTemas, '{ no es json'] });
    const r = await ejecutarTarea(prov, 'IA-01', variables, { calidad: MAXIMO });
    expect(r.segundaPasada).toBe('descartada');
    expect(r.datos).toEqual(valida);
    // Primera, revisión y corrección de la revisión: se cobran las 3 llamadas.
    expect(r.intentos).toBe(3);
    expect(prov.llamadas[2]!.mensajes.at(-1)!.texto).toContain("must have required property 'temas'");
  });
});
