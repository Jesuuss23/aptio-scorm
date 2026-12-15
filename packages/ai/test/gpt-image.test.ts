// HU-2005 (ADR-025) · CP-229 · Respaldo de ilustraciones con GPT Image directo en OpenAI: lo que envía (el mismo prompt,
// las referencias como archivos, el tamaño horizontal siempre indicado y calidad alta), la imagen en base64, el costo
// por tokens y qué errores pasan al respaldo y cuáles no.
import { describe, expect, it } from 'vitest';
import {
  costoGptImage, generadorImagenDesdeEntorno, generarGptImage, ImagenNoDisponible, licenciaImagen, MODELO_GPT_IMAGE, type PedidoImagenProveedor, TAMANO_GPT_IMAGE,
} from '../src/imagen.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const pedido: PedidoImagenProveedor = {
  prompt: 'Create a new educational illustration… New subject: a red padlock on a valve.', formato: 'png', relacionAspecto: '16:9', colores: [], fondo: '#FFFFFF',
  proveedor: 'gpt-image', referencias: ['https://almacen/r1', 'https://almacen/r2'], variantes: 2,
};

function clienteDePrueba(respuesta: () => Promise<unknown>) {
  const pedidos: Record<string, unknown>[] = [];
  return { pedidos, cliente: { images: { edit: async (p: Record<string, unknown>) => (pedidos.push(p), respuesta()) } } as never };
}
const descargados: string[] = [];
const descargar = async (url: string) => (descargados.push(url), new Uint8Array(PNG));
const error = (status: number, mensaje: string, code?: string) => Object.assign(new Error(mensaje), { status, ...(code ? { code } : {}) });

describe('CP-229 · GPT Image en OpenAI', () => {
  it('envía el prompt, las referencias como archivos, el tamaño horizontal y calidad alta; cobra por tokens', async () => {
    const { pedidos, cliente } = clienteDePrueba(async () => ({
      created: 1, data: [{ b64_json: PNG.toString('base64') }, { b64_json: PNG.toString('base64') }], usage: { input_tokens: 1000, output_tokens: 10_000, total_tokens: 11_000, input_tokens_details: { image_tokens: 900, text_tokens: 100 } },
    }));
    const r = await generarGptImage({ ...pedido, editar: 'https://almacen/actual.png' }, { cliente, descargar });
    expect(pedidos[0]).toMatchObject({ model: MODELO_GPT_IMAGE, prompt: pedido.prompt, size: '1536x1024', quality: 'high', output_format: 'png', n: 2 });
    // La ilustración actual va primero, después las referencias.
    expect(descargados.slice(-3)).toEqual(['https://almacen/actual.png', 'https://almacen/r1', 'https://almacen/r2']);
    expect((pedidos[0]!.image as { name: string }[]).map((f) => f.name)).toEqual(['referencia-1.png', 'referencia-2.png', 'referencia-3.png']);
    expect(r).toMatchObject({ mime: 'image/png', proveedor: 'gpt-image', modelo: MODELO_GPT_IMAGE, simulada: false, openai: { tamano: '1536x1024', tokens: { entrada: 1000, salida: 10_000 } } });
    expect(Buffer.from(r.datos).equals(PNG)).toBe(true);
    expect(r.extras).toHaveLength(1);
    // US$ 8 por millón de entrada y US$ 30 por millón de salida.
    expect(costoGptImage(r.openai!.tokens)).toBe(0.308);
    expect(TAMANO_GPT_IMAGE['9:16']).toBe('1024x1536');
    expect(licenciaImagen('gpt-image')).toContain('OpenAI');
  });

  it('moderación o parámetros no pasan al respaldo; un error temporal sí', async () => {
    const con = (e: Error) => generarGptImage(pedido, { cliente: clienteDePrueba(async () => { throw e; }).cliente, descargar });
    const moderacion = await con(error(400, 'Your request was rejected by the safety system', 'moderation_blocked')).catch((e: unknown) => e);
    expect(moderacion).not.toBeInstanceOf(ImagenNoDisponible);
    expect((moderacion as Error).message).toContain('El filtro de contenido de GPT Image rechazó la ilustración');
    const parametros = await con(error(400, 'Invalid size')).catch((e: unknown) => e);
    expect(parametros).not.toBeInstanceOf(ImagenNoDisponible);
    await expect(con(error(500, 'server error'))).rejects.toBeInstanceOf(ImagenNoDisponible);
    await expect(con(error(429, 'rate limit'))).rejects.toBeInstanceOf(ImagenNoDisponible);
    await expect(generarGptImage(pedido, { cliente: clienteDePrueba(async () => ({ created: 1, data: [] })).cliente, descargar })).rejects.toBeInstanceOf(ImagenNoDisponible);
    await expect(generarGptImage({ ...pedido, referencias: [] }, { cliente: clienteDePrueba(async () => ({})).cliente, descargar })).rejects.toThrow('al menos una referencia');
  });

  it('el entorno: simulado sin costo; en modo real sin OPENAI_API_KEY no está disponible', async () => {
    const sim = await generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'simulado' })(pedido);
    expect(sim).toMatchObject({ proveedor: 'gpt-image', simulada: true, mime: 'image/png' });
    expect(sim.extras).toHaveLength(1);
    await expect(generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'real' })(pedido)).rejects.toThrow('OPENAI_API_KEY');
  });
});
