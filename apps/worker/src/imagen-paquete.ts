// Piloto LOTO · Las imágenes grandes van livianas en el paquete. Con el nivel máximo, una escena del kit llega en
// 5504 × 3072 y pesa 15 MB en PNG: tres escenas sumaban 47 MB a un curso de 12 pantallas. Un LMS no muestra más de
// 1920 px de ancho, así que al exportar se reducen a 1920 px como máximo y se guardan en WebP (con transparencia si la
// tienen). Se hace una vez por imagen y la copia queda junto a la original. Las pequeñas van tal cual.
import sharp from 'sharp';

/** Versión de la copia para el paquete: si cambia la conversión, se rehacen. */
export const VERSION_IMAGEN_PAQUETE = 1;
/** El lado mayor de una imagen en el paquete. */
export const LADO_MAXIMO_PAQUETE = 1920;
/** Por debajo de este peso una imagen de hasta 1920 px va sin convertir. */
export const PESO_LIBRE_BYTES = 400 * 1024;

const RASTER = new Set(['image/png', 'image/jpeg', 'image/webp']);

/** Si la imagen se convierte para el paquete (los SVG, los GIF y lo que no es imagen van tal cual). */
export const convierteImagen = (f: { mime: string }) => RASTER.has(f.mime);

/** Dónde queda guardada la copia del paquete, junto a la original. */
export const claveImagenPaquete = (claveS3: string) => `${claveS3}.paquete-v${VERSION_IMAGEN_PAQUETE}.webp`;

/** El nombre de la copia: el mismo con extensión .webp. */
export const comoWebp = (nombre: string) => nombre.replace(/\.[A-Za-z0-9]{1,5}$/, '') + '.webp';

/**
 * La imagen para el paquete, o null si conviene dejar la original (ya es chica, o la copia no pesa menos).
 */
export async function imagenPaqueteSharp(original: Uint8Array): Promise<Uint8Array | null> {
  const meta = await sharp(original).metadata();
  const lado = Math.max(meta.width ?? 0, meta.height ?? 0);
  if (lado <= LADO_MAXIMO_PAQUETE && original.byteLength <= PESO_LIBRE_BYTES) return null;
  const datos = await sharp(original)
    .resize({ width: LADO_MAXIMO_PAQUETE, height: LADO_MAXIMO_PAQUETE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 4 })
    .toBuffer();
  return datos.byteLength < original.byteLength ? new Uint8Array(datos) : null;
}
