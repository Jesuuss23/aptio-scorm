// Piloto LOTO · La copia de una imagen para el paquete: WebP de hasta 1920 px; las chicas van tal cual.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { claveImagenPaquete, comoWebp, convierteImagen, imagenPaqueteSharp } from '../src/imagen-paquete.js';

const png = (ancho: number, alto: number, ruido = false, nivel = 0) => {
  const datos = Buffer.alloc(ancho * alto * 3);
  if (ruido) for (let i = 0; i < datos.length; i++) datos[i] = (i * 2654435761) >>> 24;
  return sharp(datos, { raw: { width: ancho, height: alto, channels: 3 } }).png({ compressionLevel: nivel }).toBuffer().then((b) => new Uint8Array(b));
};

describe('imagen para el paquete', () => {
  it('una escena de 5504 × 3072 baja a 1920 px de ancho en WebP y pesa mucho menos', async () => {
    const original = await png(5504, 3072, true);
    const copia = (await imagenPaqueteSharp(original))!;
    const meta = await sharp(copia).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1920);
    expect(meta.height).toBe(Math.round((3072 * 1920) / 5504));
    expect(copia.byteLength).toBeLessThan(original.byteLength / 5);
  }, 30_000);

  it('una imagen chica y liviana va tal cual', async () => {
    expect(await imagenPaqueteSharp(await png(800, 600, false, 9))).toBeNull();
  });

  it('solo se convierten PNG, JPEG y WebP; la copia se guarda con extensión .webp junto a la original', () => {
    expect(convierteImagen({ mime: 'image/png' })).toBe(true);
    expect(convierteImagen({ mime: 'image/svg+xml' })).toBe(false);
    expect(convierteImagen({ mime: 'image/gif' })).toBe(false);
    expect(claveImagenPaquete('org/1/c/abc')).toBe('org/1/c/abc.paquete-v1.webp');
    expect(comoWebp('p01-escena.png')).toBe('p01-escena.webp');
  });
});
