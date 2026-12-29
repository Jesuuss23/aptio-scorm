/**
 * HU-2021 · Las dos imágenes fijas de las muestras del producto (la portada y las capacidades), en WebP y alojadas por
 * nosotros. Como las fuentes, el nombre publicado lleva un trozo de su sha256: se guardan en caché un año. Su origen y
 * licencia están en `recursos/LEEME.md`. Para cambiar una, se reemplaza el archivo de `recursos/` con las mismas medidas.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface ImagenSitio { clave: 'ana' | 'ilustracion'; archivo: string; origen: string; ancho: number; alto: number }

const DEFINICION = [
  { clave: 'ana', base: 'ana', ancho: 360, alto: 478 },
  { clave: 'ilustracion', base: 'ilustracion-generador', ancho: 960, alto: 540 },
] as const;

let cache: ImagenSitio[] | null = null;

/** Las imágenes con su nombre publicado (se calcula una vez por proceso). */
export function imagenes(): ImagenSitio[] {
  cache ??= DEFINICION.map((d) => {
    const origen = fileURLToPath(new URL(`../recursos/${d.base}.webp`, import.meta.url));
    const hash = createHash('sha256').update(readFileSync(origen)).digest('hex').slice(0, 8);
    return { clave: d.clave, archivo: `${d.base}-${hash}.webp`, origen, ancho: d.ancho, alto: d.alto };
  });
  return cache;
}

export const imagen = (clave: ImagenSitio['clave']): ImagenSitio => imagenes().find((x) => x.clave === clave)!;

/** Carpeta pública de las imágenes, dentro de la base del sitio. */
export const CARPETA_IMAGENES = '_imagenes';

/** Los bytes de una imagen por su nombre publicado, o `null` si no es una de las nuestras. */
export function leerImagen(archivo: string): Uint8Array | null {
  const i = imagenes().find((x) => x.archivo === archivo);
  return i ? readFileSync(i.origen) : null;
}
