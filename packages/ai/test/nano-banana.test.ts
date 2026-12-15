// HU-2004 (ADR-025) · CP-225 · Generador de Nano Banana Pro por la cola de fal: lo que envía (16:9, resolución, PNG,
// referencias y, al rehacer, la ilustración actual primero), espera del resultado, y qué errores se reintentan.
import { describe, expect, it } from 'vitest';
import { type ClienteFal, clienteFalSimulado } from '../src/fal/cliente.js';
import { generadorImagenDesdeEntorno, generarNanoBanana, ImagenNoDisponible, licenciaImagen, MODELO_NANO_BANANA, type PedidoImagenProveedor } from '../src/imagen.js';

const pedido: PedidoImagenProveedor = {
  prompt: 'Create a new educational illustration… New subject: a red padlock on a valve.', formato: 'png', relacionAspecto: '16:9', colores: [], fondo: '#FFFFFF',
  proveedor: 'nano-banana', referencias: ['https://almacen/r1', 'https://almacen/r2'], resolucion: '2K', variantes: 2,
};

describe('CP-225 · Nano Banana Pro', () => {
  it('envía las referencias, 16:9, la resolución y PNG, y devuelve las propuestas con su petición', async () => {
    const c = clienteFalSimulado();
    const r = await generarNanoBanana(pedido, { cliente: c, intervaloMs: 0 });
    expect(c.enviados[0]).toMatchObject({ endpoint: MODELO_NANO_BANANA, input: { image_urls: ['https://almacen/r1', 'https://almacen/r2'], aspect_ratio: '16:9', resolution: '2K', output_format: 'png', num_images: 2 } });
    expect(c.enviados[0]!.webhookUrl).toBeUndefined();
    expect(r).toMatchObject({ mime: 'image/png', proveedor: 'nano-banana', modelo: MODELO_NANO_BANANA, simulada: true });
    expect(r.extras).toHaveLength(1);
    expect(r.fal).toEqual({ requestId: c.enviados[0]!.requestId, endpoint: MODELO_NANO_BANANA, entrada: c.enviados[0]!.input });
    expect(licenciaImagen('nano-banana')).toContain('fal.ai');
  });

  it('al rehacer, la ilustración actual va primero; sin ninguna imagen usa texto a imagen (SUP-431)', async () => {
    const c = clienteFalSimulado();
    await generarNanoBanana({ ...pedido, editar: 'https://almacen/actual.png', variantes: 1, resolucion: '4K' }, { cliente: c, intervaloMs: 0 });
    expect(c.enviados[0]!.input).toMatchObject({ image_urls: ['https://almacen/actual.png', 'https://almacen/r1', 'https://almacen/r2'], resolution: '4K', num_images: 1 });
    expect(c.enviados[0]!.endpoint).toBe('fal-ai/nano-banana-pro/edit');
    const sinReferencias = await generarNanoBanana({ ...pedido, referencias: [] }, { cliente: c, intervaloMs: 0 });
    expect(c.enviados[1]!.endpoint).toBe('fal-ai/nano-banana-pro');
    expect(c.enviados[1]!.input).not.toHaveProperty('image_urls');
    expect(c.enviados[1]!.input).toMatchObject({ aspect_ratio: pedido.relacionAspecto, output_format: 'png' });
    expect(sinReferencias).toMatchObject({ proveedor: 'nano-banana', modelo: 'fal-ai/nano-banana-pro', fal: { endpoint: 'fal-ai/nano-banana-pro' } });
  });

  it('espera en la cola; el tiempo agotado y un 503 se reintentan, el filtro de contenido no', async () => {
    let consultas = 0;
    const lento: ClienteFal = { nombre: 'fal', enviar: async () => ({ requestId: 'r' }), estado: async () => (++consultas < 3 ? 'EN_CURSO' : 'COMPLETADA'), resultado: async () => ({ images: [{ url: 'data:image/png;base64,iVBORw0KGgo=', content_type: 'image/png' }] }) };
    expect((await generarNanoBanana(pedido, { cliente: lento, intervaloMs: 1 })).simulada).toBe(false);
    expect(consultas).toBe(3);
    const nunca: ClienteFal = { ...lento, estado: async () => 'EN_COLA' };
    await expect(generarNanoBanana(pedido, { cliente: nunca, intervaloMs: 1, esperaMaxMs: 5 })).rejects.toBeInstanceOf(ImagenNoDisponible);
    const caido: ClienteFal = { ...lento, enviar: async () => { throw Object.assign(new Error('Service Unavailable'), { status: 503 }); } };
    await expect(generarNanoBanana(pedido, { cliente: caido })).rejects.toBeInstanceOf(ImagenNoDisponible);
    const filtro: ClienteFal = { ...lento, enviar: async () => { throw Object.assign(new Error('content_policy_violation'), { status: 422 }); } };
    const e = await generarNanoBanana(pedido, { cliente: filtro }).catch((x: unknown) => x);
    expect(e).not.toBeInstanceOf(ImagenNoDisponible);
    expect((e as Error).message).toContain('filtro de contenido');
    const vacio: ClienteFal = { ...lento, resultado: async () => ({ images: [] }) };
    await expect(generarNanoBanana(pedido, { cliente: vacio, intervaloMs: 0 })).rejects.toThrow('no devolvió una imagen');
  });

  it('el generador del entorno usa fal para Nano Banana: simulado sin gasto, y sin FAL_KEY en modo real avisa', async () => {
    const sim = await generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'simulado' })(pedido);
    expect(sim).toMatchObject({ proveedor: 'nano-banana', simulada: true, mime: 'image/png' });
    await expect(generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'real' })(pedido)).rejects.toThrow('FAL_KEY');
    expect((await generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'simulado' })({ ...pedido, proveedor: 'recraft' })).mime).toBe('image/svg+xml');
  });
});
