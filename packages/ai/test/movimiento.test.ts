// HU-2025 (ADR-037) · CP-427 · Gemini Omni: la ilustración va como primer y último cuadro, 16:9 a 720p y 8 s; el video y
// sus tokens vuelven; los errores dicen qué revisar. Con respuestas simuladas: no se llamó a Google.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImagenNoDisponible } from '../src/imagen.js';
import { generadorMovimientoDesdeEntorno, generarMovimientoGemini } from '../src/movimiento.js';

const MODELO_MOVIMIENTO = 'gemini-omni-1.2-flash';
const pedido = { modelo: MODELO_MOVIMIENTO, prompt: 'Animate this', imagen: { datos: new Uint8Array([1, 2, 3]), mime: 'image/jpeg' }, segundos: 8 };
const respuesta = {
  id: 'i1', object: 'interaction', status: 'completed', model: MODELO_MOVIMIENTO,
  steps: [{ type: 'model_output', content: [{ type: 'video', mime_type: 'video/mp4', data: Buffer.from('mp4').toString('base64') }] }],
  usage: { total_input_tokens: 700, total_output_tokens: 46_336, output_tokens_by_modality: [{ modality: 'video', tokens: 46_336 }] },
};
afterEach(() => vi.unstubAllGlobals());

describe('HU-2025 · CP-427 · Gemini Omni', () => {
  it('en modo real manda la imagen dos veces con el formato pedido y devuelve el video y sus tokens', async () => {
    const llamadas: { url: string; cuerpo: Record<string, unknown> }[] = [];
    vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
      const cuerpo = url instanceof Request ? await url.text() : String(init?.body);
      llamadas.push({ url: String(url instanceof Request ? url.url : url), cuerpo: JSON.parse(cuerpo) as Record<string, unknown> });
      return Response.json(respuesta);
    });
    const r = await generadorMovimientoDesdeEntorno({ PROVEEDORES_MODO: 'real', GEMINI_API_KEY: 'llave-de-prueba' })(pedido);
    expect(Buffer.from(r.datos!).toString()).toBe('mp4');
    expect(r.tokens).toEqual({ entrada: 700, video: 46_336 });
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]!.url).toContain('/interactions');
    const imagen = { type: 'image', data: 'AQID', mime_type: 'image/jpeg' };
    expect(llamadas[0]!.cuerpo).toMatchObject({
      model: MODELO_MOVIMIENTO, input: [imagen, imagen, { type: 'text', text: 'Animate this' }],
      response_format: { type: 'video', aspect_ratio: '16:9', resolution: '720p', duration: '8s' },
    });
  });

  it('sin llave, sin cuota o sin video dice qué revisar', async () => {
    await expect(generadorMovimientoDesdeEntorno({ PROVEEDORES_MODO: 'real' })(pedido)).rejects.toThrow(/GEMINI_API_KEY/);
    const con = (create: () => Promise<unknown>) => generarMovimientoGemini(pedido, { cliente: { interactions: { create } } as never }).catch((e: unknown) => e as Error);
    const cuota = await con(async () => { throw Object.assign(new Error('quota'), { status: 429 }); });
    expect(cuota).toBeInstanceOf(ImagenNoDisponible);
    expect((cuota as Error).message).toContain('facturación');
    expect(((await con(async () => { throw Object.assign(new Error('mal'), { status: 400 }); })) as Error).message).toContain('rechazó el pedido');
    expect(((await con(async () => ({ status: 'failed' }))) as Error).message).toContain('no devolvió un video (failed)');
  });

  it('simulado: sin red ni costo', async () => {
    vi.stubGlobal('fetch', () => { throw new Error('no debe llamar'); });
    expect(await generadorMovimientoDesdeEntorno({})(pedido)).toEqual({ datos: null, tokens: { entrada: 0, video: 0 }, simulada: true });
  });
});
