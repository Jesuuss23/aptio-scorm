// HU-2019 (ADR-035) · CP-394, CP-395, CP-397 a CP-399 y CP-402 · Ilustraciones con Gemini 3 Pro Image directo en Google: lo que envía
// (el mismo prompt, las referencias en línea y la proporción y resolución), la imagen y su costo por tokens, y qué
// errores pasan al respaldo y cuáles no. Todo con respuestas simuladas: no se llamó a Google.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  costoGeminiImage, generadorImagenDesdeEntorno, generarGeminiImage, ImagenNoDisponible, licenciaImagen, MODELO_GEMINI_IMAGE, type PedidoImagenProveedor,
} from '../src/imagen.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const pedido: PedidoImagenProveedor = {
  prompt: 'Create a new educational illustration… New subject: a red padlock on a valve.', formato: 'png', relacionAspecto: '16:9', colores: [], fondo: '#FFFFFF',
  proveedor: 'gemini-image', referencias: ['https://almacen/r1', 'https://almacen/r2'],
};
const respuesta = (extra: object = {}) => ({
  candidates: [{
    finishReason: 'STOP',
    content: { parts: [{ text: 'Here it is' }, { thought: true, inlineData: { mimeType: 'image/png', data: 'Ym9jZXRv' } }, { inlineData: { mimeType: 'image/png', data: PNG.toString('base64') } }] },
  }],
  usageMetadata: { promptTokenCount: 1500, candidatesTokenCount: 1120, thoughtsTokenCount: 500, candidatesTokensDetails: [{ modality: 'IMAGE', tokenCount: 1120 }] },
  ...extra,
});
function clienteDePrueba(responder: (n: number) => unknown) {
  const pedidos: { model: string; contents: { parts: Record<string, unknown>[] }[]; config: unknown }[] = [];
  return { pedidos, cliente: { models: { generateContent: async (p: never) => (pedidos.push(p), responder(pedidos.length)) } } as never };
}
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
const descargar = async (url: string) => (url.endsWith('r2') ? WEBP : new Uint8Array(PNG));
const error = (status: number, mensaje: string) => Object.assign(new Error(JSON.stringify({ error: { code: status, message: mensaje } })), { status });
const falla = (e: Error, p = pedido) => generarGeminiImage(p, { cliente: clienteDePrueba(() => { throw e; }).cliente, descargar }).catch((x: unknown) => x as Error);

afterEach(() => vi.unstubAllGlobals());

describe('HU-2019 · Gemini 3 Pro Image en Google', () => {
  it('CP-394 · en modo real pide a Google el modelo, la proporción y la resolución, y devuelve la imagen con sus tokens', async () => {
    const llamadas: { url: string; cuerpo?: { contents: { parts: object[] }[]; generationConfig: object } }[] = [];
    vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url instanceof Request ? url.url : url);
      llamadas.push({ url: u, ...(init?.body ? { cuerpo: JSON.parse(String(init.body)) } : {}) });
      return u.startsWith('https://almacen') ? new Response(new Uint8Array(PNG)) : Response.json(respuesta());
    });
    const r = await generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'real', GEMINI_API_KEY: 'llave-de-prueba' })(pedido);
    const google = llamadas.filter((l) => l.url.includes('generativelanguage.googleapis.com'));
    expect(google).toHaveLength(1);
    expect(google[0]!.url).toContain(`models/${MODELO_GEMINI_IMAGE}:generateContent`);
    expect(google[0]!.url).not.toContain('llave-de-prueba');
    expect(google[0]!.cuerpo!.generationConfig).toMatchObject({ responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '16:9', imageSize: '2K' } });
    expect(google[0]!.cuerpo!.contents[0]!.parts).toHaveLength(3);
    expect(r).toMatchObject({
      mime: 'image/png', proveedor: 'gemini-image', modelo: MODELO_GEMINI_IMAGE, simulada: false, extras: [], google: { resolucion: '2K', tokens: { entrada: 1500, salida: 1620, imagen: 1120 } },
    });
    // Ni el texto ni el boceto del razonamiento: la imagen final.
    expect(Buffer.from(r.datos).equals(PNG)).toBe(true);
    expect(licenciaImagen('gemini-image')).toBe('Gemini 3 Pro Image en Google · uso comercial (plan de pago)');
  });

  it('CP-395 · las referencias van en línea con su tipo, y la ilustración que se rehace va primero', async () => {
    const { pedidos, cliente } = clienteDePrueba(() => respuesta());
    await generarGeminiImage({ ...pedido, editar: 'https://almacen/actual' }, { cliente, descargar });
    const partes = pedidos[0]!.contents[0]!.parts;
    expect(partes[0]).toEqual({ text: pedido.prompt });
    expect(partes.slice(1).map((p) => (p.inlineData as { mimeType: string }).mimeType)).toEqual(['image/png', 'image/png', 'image/webp']);
    // Sin referencias también dibuja, solo con el texto.
    await generarGeminiImage({ ...pedido, referencias: [] }, { cliente, descargar });
    expect(pedidos[1]!.contents[0]!.parts).toHaveLength(1);
  });

  it('una llamada por propuesta; si una falla y otra sale, se usa la que salió', async () => {
    const dos = clienteDePrueba(() => respuesta());
    const r = await generarGeminiImage({ ...pedido, variantes: 2 }, { cliente: dos.cliente, descargar });
    expect(dos.pedidos).toHaveLength(2);
    expect(r.extras).toHaveLength(1);
    expect(r.google!.tokens).toEqual({ entrada: 3000, salida: 3240, imagen: 2240 });
    const una = await generarGeminiImage({ ...pedido, variantes: 2 }, { cliente: clienteDePrueba((n) => { if (n === 1) throw error(500, 'internal'); return respuesta(); }).cliente, descargar });
    expect(una.extras).toHaveLength(0);
  });

  it('el costo sale de los tokens con la tarifa oficial (US$ 0.134 la imagen de 2K, US$ 0.24 la de 4K)', async () => {
    expect(costoGeminiImage({ resolucion: '2K', tokens: { entrada: 0, salida: 1120, imagen: 1120 } })).toBe(0.1344);
    expect(costoGeminiImage({ resolucion: '4K', tokens: { entrada: 0, salida: 2000, imagen: 2000 } })).toBe(0.24);
    expect(costoGeminiImage({ resolucion: '2K', tokens: { entrada: 1500, salida: 1620, imagen: 1120 } })).toBe(0.1434);
    // Si Google no informa los tokens, se cobra al menos la imagen.
    const sinUso = await generarGeminiImage({ ...pedido, resolucion: '4K' }, { cliente: clienteDePrueba(() => respuesta({ usageMetadata: undefined })).cliente, descargar });
    expect(costoGeminiImage(sinUso.google!)).toBe(0.24);
  });

  it('CP-397 · sin GEMINI_API_KEY dice qué falta y no llama a la red', async () => {
    const red = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', red);
    const e = await generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'real' })(pedido).catch((x: unknown) => x as Error);
    expect(e).toBeInstanceOf(ImagenNoDisponible);
    expect((e as Error).message).toContain('GEMINI_API_KEY');
    expect(red).not.toHaveBeenCalled();
  });

  it('CP-398 · la cuota agotada se explica y puede pasar al respaldo; también una llave rechazada o un error temporal', async () => {
    const cuota = await falla(error(429, 'You exceeded your current quota'));
    expect(cuota).toBeInstanceOf(ImagenNoDisponible);
    expect((cuota as Error).message).toMatch(/cuota de Google.*facturación activa.*You exceeded your current quota$/);
    const llave = await falla(error(400, 'API key not valid. Please pass a valid API key.'));
    expect(llave).toBeInstanceOf(ImagenNoDisponible);
    expect((llave as Error).message).toContain('GEMINI_API_KEY');
    expect(await falla(error(503, 'overloaded'))).toBeInstanceOf(ImagenNoDisponible);
    const sinImagen = generarGeminiImage(pedido, { cliente: clienteDePrueba(() => ({ candidates: [{ finishReason: 'NO_IMAGE', content: { parts: [{ text: 'no' }] } }] })).cliente, descargar });
    await expect(sinImagen).rejects.toBeInstanceOf(ImagenNoDisponible);
  });

  it('CP-399 · el filtro de contenido y los parámetros rechazados no se reintentan', async () => {
    for (const r of [{ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } }, { candidates: [{ finishReason: 'IMAGE_SAFETY' }] }]) {
      const e = await generarGeminiImage(pedido, { cliente: clienteDePrueba(() => r).cliente, descargar }).catch((x: unknown) => x as Error);
      expect(e).not.toBeInstanceOf(ImagenNoDisponible);
      expect((e as Error).message).toContain('El filtro de contenido de Gemini 3 Pro Image rechazó la ilustración');
    }
    const parametros = await falla(error(400, 'Invalid aspect ratio'));
    expect(parametros).not.toBeInstanceOf(ImagenNoDisponible);
    expect((parametros as Error).message).toBe('Gemini 3 Pro Image rechazó los parámetros: Invalid aspect ratio');
  });

  it('CP-402 · en modo simulado no hay red ni costo', async () => {
    const red = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', red);
    const sim = await generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'simulado' })({ ...pedido, variantes: 2 });
    expect(sim).toMatchObject({ proveedor: 'gemini-image', simulada: true, mime: 'image/png' });
    expect(sim.extras).toHaveLength(1);
    expect(costoGeminiImage(sim.google!)).toBe(0);
    expect(red).not.toHaveBeenCalled();
  });
});
