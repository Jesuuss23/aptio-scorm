// HU-1805 (ADR-018, DA-03) · Proveedor de imágenes: simulado y Recraft (con fetch simulado: falta probarlo con una clave
// real, SUP-392).
import { describe, expect, it } from 'vitest';
import { costoImagen, generadorImagenDesdeEntorno, generarRecraft, ImagenNoDisponible, imagenSimulada, licenciaImagen, type PedidoImagenProveedor } from '../src/imagen.js';

const pedido: PedidoImagenProveedor = {
  prompt: 'Electrical panel with a padlock. Technique: flat vector', formato: 'svg', relacionAspecto: '4:3',
  colores: ['#12355B', '#2E7D6B', '#F2A900'], fondo: '#F5F7FA', proveedor: 'recraft',
};

describe('imagen simulada', () => {
  it('es un SVG liviano con el fondo y los colores del pedido, estable para el mismo prompt', () => {
    const a = imagenSimulada(pedido);
    const svg = new TextDecoder().decode(a.datos);
    expect(a).toMatchObject({ mime: 'image/svg+xml', proveedor: 'simulado', simulada: true });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 341 256"/);
    expect(svg).toContain('fill="#F5F7FA"');
    expect(svg).not.toMatch(/<text|<script/);
    expect(a.datos.byteLength).toBeLessThan(2000);
    expect(imagenSimulada(pedido).datos).toEqual(a.datos);
    expect(imagenSimulada({ ...pedido, prompt: 'Otra cosa' }).datos).not.toEqual(a.datos);
    // HU-1806: las variantes simuladas son distintas entre sí y la primera es la de siempre.
    const v = imagenSimulada({ ...pedido, variantes: 3 });
    expect(v.datos).toEqual(a.datos);
    expect(v.extras).toHaveLength(2);
    expect(v.extras![0]).not.toEqual(v.extras![1]);
  });
});

describe('Recraft', () => {
  it('pide el estilo vectorial con los colores del kit y descarga la imagen', async () => {
    const llamadas: { url: string; init?: RequestInit | undefined }[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      llamadas.push({ url, init });
      if (url.endsWith('/generations')) return new Response(JSON.stringify({ data: [{ url: 'https://img.recraft.test/a.svg' }] }), { status: 200 });
      return new Response('<svg/>', { status: 200 });
    }) as typeof fetch;
    const r = await generarRecraft(pedido, { apiKey: 'clave-de-prueba', fetch: f });
    expect(r).toMatchObject({ mime: 'image/svg+xml', proveedor: 'recraft', modelo: 'recraftv3', simulada: false });
    expect(new TextDecoder().decode(r.datos)).toBe('<svg/>');
    const cuerpo = JSON.parse(String(llamadas[0]!.init!.body));
    expect(llamadas[0]!.url).toBe('https://external.api.recraft.ai/v1/images/generations');
    expect((llamadas[0]!.init!.headers as Record<string, string>).Authorization).toBe('Bearer clave-de-prueba');
    expect(cuerpo).toMatchObject({ model: 'recraftv3', style: 'vector_illustration', size: '1365x1024', n: 1 });
    expect(cuerpo.controls.colors[0]).toEqual({ rgb: [0x12, 0x35, 0x5b] });
    expect(cuerpo.controls.background_color).toEqual({ rgb: [0xf5, 0xf7, 0xfa] });
  });

  it('acepta la imagen en base64 y pide ilustración digital para PNG', async () => {
    let cuerpo: { style?: string } = {};
    const f = (async (_url: string, init?: RequestInit) => {
      cuerpo = JSON.parse(String(init!.body));
      return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from('png').toString('base64') }] }), { status: 200 });
    }) as typeof fetch;
    const r = await generarRecraft({ ...pedido, formato: 'png' }, { apiKey: 'k', fetch: f });
    expect(cuerpo.style).toBe('digital_illustration');
    expect(r.mime).toBe('image/png');
    expect(new TextDecoder().decode(r.datos)).toBe('png');
  });

  it('HU-1806 · pide las variantes en la misma llamada y descarga todas', async () => {
    let cuerpo: { n?: number } = {};
    const f = (async (_url: string, init?: RequestInit | undefined) => {
      if (init?.body) {
        cuerpo = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from('a').toString('base64') }, { url: 'https://img/b' }, { b64_json: Buffer.from('c').toString('base64') }] }), { status: 200 });
      }
      return new Response('b', { status: 200 });
    }) as typeof fetch;
    const r = await generarRecraft({ ...pedido, variantes: 3 }, { apiKey: 'k', fetch: f });
    expect(cuerpo.n).toBe(3);
    expect(new TextDecoder().decode(r.datos)).toBe('a');
    expect(r.extras?.map((x) => new TextDecoder().decode(x))).toEqual(['b', 'c']);
  });

  it('un error del servicio o una respuesta sin imagen es ImagenNoDisponible (se reintenta)', async () => {
    const error = (async () => new Response('', { status: 429 })) as unknown as typeof fetch;
    await expect(generarRecraft(pedido, { apiKey: 'k', fetch: error })).rejects.toThrow(new ImagenNoDisponible('Recraft respondió 429'));
    const vacia = (async () => new Response(JSON.stringify({ data: [] }), { status: 200 })) as unknown as typeof fetch;
    await expect(generarRecraft(pedido, { apiKey: 'k', fetch: vacia })).rejects.toBeInstanceOf(ImagenNoDisponible);
  });
});

describe('generador del entorno, costo y licencia', () => {
  it('simulado por defecto; en modo real pide la clave y Firefly todavía no está conectado', async () => {
    expect((await generadorImagenDesdeEntorno({})(pedido)).simulada).toBe(true);
    const real = generadorImagenDesdeEntorno({ PROVEEDORES_MODO: 'real' });
    await expect(real(pedido)).rejects.toThrow(/RECRAFT_API_KEY/);
    await expect(real({ ...pedido, proveedor: 'firefly' })).rejects.toThrow(/Firefly todavía no está conectado/);
  });

  it('cobra por imagen según el formato y registra la licencia de uso comercial', () => {
    expect(costoImagen('svg', 'recraft')).toBe(0.08);
    expect(costoImagen('png', 'recraft')).toBe(0.04);
    expect(costoImagen('svg', 'simulado')).toBe(0);
    // HU-1806: cada variante se cobra como una imagen.
    expect(costoImagen('svg', 'recraft', 3)).toBe(0.24);
    expect(licenciaImagen('recraft')).toMatch(/Recraft · uso comercial/);
    expect(licenciaImagen('simulado')).toBe('Imagen simulada de prueba');
  });
});
