// HU-2007 (ADR-025) · CP-235 · Eleven v4 por la cola de fal: los parámetros probados, el texto con el diccionario ya
// aplicado, el audio y los tiempos, el costo por caracteres y qué errores pasan a la siguiente voz.
import { describe, expect, it } from 'vitest';
import { clienteFalSimulado } from '../src/fal/cliente.js';
import { type AudioVoz, conRitmo, costoVoz, escalarTiempos, licenciaVoz, MODELO_ELEVEN_V4, sintetizadorDesdeEntorno, sintetizarElevenV4, VozNoDisponible, VozRetirada } from '../src/voz.js';

const ROXAS = 's5zKfpvYZTWsQohmzZSj';
const pedido = { ssml: '<speak>Use su <sub alias="e pe pe">EPP</sub> antes de subir.</speak>', idioma: 'es' as const, voz: ROXAS, velocidad: 0.9, proveedor: 'eleven-v4' };

describe('CP-235 · Eleven v4 en fal', () => {
  it('envía el texto hablado con los parámetros probados y devuelve el audio, los tiempos y la petición', async () => {
    const c = clienteFalSimulado();
    const r = await sintetizarElevenV4(pedido, { cliente: c, intervaloMs: 0 });
    expect(c.enviados[0]).toMatchObject({
      endpoint: MODELO_ELEVEN_V4,
      input: { text: 'Use su e pe pe antes de subir.', voice: ROXAS, stability: 0.5, similarity_boost: 0.75, language_code: 'es', timestamps: true, apply_text_normalization: 'auto', output_format: 'mp3_44100_128', enable_safety_checker: true },
    });
    // CP-358 · El endpoint no tiene velocidad de lectura: no se envía `speed` (fal lo rechazaría o lo ignoraría).
    expect(c.enviados[0]!.input).not.toHaveProperty('speed');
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

describe('CP-358 · El ritmo de Eleven v4 se aplica al audio ya sintetizado', () => {
  const audio = (extra: Partial<AudioVoz> = {}): AudioVoz => ({
    audio: new Uint8Array([1, 2, 3]), mime: 'audio/mpeg', proveedor: 'eleven-v4', modelo: MODELO_ELEVEN_V4, caracteres: 4, simulada: false,
    tiempos: [{ characters: ['H', 'o', 'l', 'a'], character_start_times_seconds: [0, 0.09, 0.18, 0.27], character_end_times_seconds: [0.09, 0.18, 0.27, 0.9] }],
    ...extra,
  });
  const cambios: number[] = [];
  const cambiar = async (_a: Uint8Array, v: number) => {
    cambios.push(v);
    return new Uint8Array([9, 9, 9, 9]);
  };

  it('a 0,9 cambia el audio y atrasa los tiempos por carácter en la misma proporción', async () => {
    cambios.length = 0;
    const r = await conRitmo(async () => audio(), cambiar)({ ...pedido, velocidad: 0.9 });
    expect(cambios).toEqual([0.9]);
    expect([...r.audio]).toEqual([9, 9, 9, 9]);
    const bloque = r.tiempos![0] as { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
    expect(bloque.characters).toEqual(['H', 'o', 'l', 'a']);
    expect(bloque.character_start_times_seconds).toEqual([0, 0.1, 0.2, 0.3]);
    expect(bloque.character_end_times_seconds).toEqual([0.1, 0.2, 0.3, 1]);
  });

  it('a velocidad 1, con otro proveedor o en simulado deja el audio como llegó', async () => {
    cambios.length = 0;
    expect((await conRitmo(async () => audio(), cambiar)({ ...pedido, velocidad: 1 })).audio).toHaveLength(3);
    expect((await conRitmo(async () => audio({ proveedor: 'google' }), cambiar)({ ...pedido, velocidad: 0.9 })).audio).toHaveLength(3);
    expect((await conRitmo(async () => audio({ simulada: true }), cambiar)({ ...pedido, velocidad: 0.9 })).audio).toHaveLength(3);
    expect(cambios).toEqual([]);
  });

  it('el ritmo se acota entre 0,7 y 1,3 y los tiempos que no son números se respetan', async () => {
    cambios.length = 0;
    await conRitmo(async () => audio(), cambiar)({ ...pedido, velocidad: 0.4 });
    await conRitmo(async () => audio(), cambiar)({ ...pedido, velocidad: 2 });
    expect(cambios).toEqual([0.7, 1.3]);
    expect(escalarTiempos([null, { otra: 1, character_start_times_seconds: [1, 'x'] }], 0.5)).toEqual([null, { otra: 1, character_start_times_seconds: [2, 'x'] }]);
  });
});
