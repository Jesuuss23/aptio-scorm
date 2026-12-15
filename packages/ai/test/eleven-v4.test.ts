// HU-2007 (ADR-025) · CP-235 · Eleven v4 por la cola de fal: los parámetros probados, el texto con el diccionario ya
// aplicado, el audio y los tiempos, el costo por caracteres y qué errores pasan a la siguiente voz.
import { describe, expect, it } from 'vitest';
import { clienteFalSimulado } from '../src/fal/cliente.js';
import { costoVoz, licenciaVoz, MODELO_ELEVEN_V4, sintetizadorDesdeEntorno, sintetizarElevenV4, VozNoDisponible, VozRetirada } from '../src/voz.js';

const ROXAS = 's5zKfpvYZTWsQohmzZSj';
const pedido = { ssml: '<speak>Use su <sub alias="e pe pe">EPP</sub> antes de subir.</speak>', idioma: 'es' as const, voz: ROXAS, velocidad: 0.9, proveedor: 'eleven-v4' };

describe('CP-235 · Eleven v4 en fal', () => {
  it('envía el texto hablado con los parámetros probados y devuelve el audio, los tiempos y la petición', async () => {
    const c = clienteFalSimulado();
    const r = await sintetizarElevenV4(pedido, { cliente: c, intervaloMs: 0 });
    expect(c.enviados[0]).toMatchObject({
      endpoint: MODELO_ELEVEN_V4,
      input: { text: 'Use su e pe pe antes de subir.', voice: ROXAS, stability: 0.5, similarity_boost: 0.75, speed: 0.9, language_code: 'es', timestamps: true, apply_text_normalization: 'auto', output_format: 'mp3_44100_128', enable_safety_checker: true },
    });
    expect(r).toMatchObject({ proveedor: 'eleven-v4', modelo: MODELO_ELEVEN_V4, mime: 'audio/mpeg', caracteres: 30, simulada: true });
    expect(r.fal).toEqual({ requestId: c.enviados[0]!.requestId, endpoint: MODELO_ELEVEN_V4, entrada: c.enviados[0]!.input });
    expect(r.tiempos).toHaveLength(1);
    expect(r.audio.byteLength).toBeGreaterThan(0);
  });

  it('una voz inexistente es VozRetirada; un error temporal, VozNoDisponible; un rechazo de contenido, ninguno de los dos', async () => {
    const con = (e: Error) => sintetizarElevenV4(pedido, { cliente: clienteFalSimulado({ fallar: { [MODELO_ELEVEN_V4]: [e] } }), intervaloMs: 0 });
    await expect(con(Object.assign(new Error('Voice s5zK not found'), { status: 422 }))).rejects.toBeInstanceOf(VozRetirada);
    await expect(con(Object.assign(new Error('voice_id does not exist'), { status: 404 }))).rejects.toBeInstanceOf(VozRetirada);
    await expect(con(Object.assign(new Error('Service Unavailable'), { status: 503 }))).rejects.toBeInstanceOf(VozNoDisponible);
    const contenido = await con(Object.assign(new Error('content policy violation'), { status: 422 })).catch((e: unknown) => e);
    expect(contenido).not.toBeInstanceOf(VozNoDisponible);
    expect(contenido).not.toBeInstanceOf(VozRetirada);
    expect((contenido as Error).message).toContain('El filtro de contenido de Eleven v4 rechazó la narración');
  });

  it('cuesta US$ 0,08 por cada 1.000 caracteres; sin FAL_KEY no está disponible', async () => {
    expect(costoVoz(1000, MODELO_ELEVEN_V4, 'eleven-v4')).toBe(0.08);
    expect(costoVoz(285, MODELO_ELEVEN_V4, 'eleven-v4')).toBeCloseTo(0.0228, 6);
    expect(licenciaVoz('eleven-v4')).toContain('fal.ai');
    await expect(sintetizadorDesdeEntorno({ PROVEEDORES_MODO: 'real' })(pedido)).rejects.toThrow('FAL_KEY');
  });
});
