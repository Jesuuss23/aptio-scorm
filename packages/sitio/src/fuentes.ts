/**
 * HU-1508 · Fuentes del sitio público, alojadas por nosotros (licencia SIL OFL 1.1, paquetes `@fontsource`). HU-2021:
 * Commissioner para el texto y los controles (400, 500 y 600), Crimson Pro 600 para los títulos (se precargan las dos que se ven primero) y
 * Spline Sans Mono para rótulos y cifras (500 y 600). Son solo del sitio: la herramienta sigue con las suyas. Solo el
 * subconjunto latino (cubre el español y el inglés). El nombre publicado lleva un trozo de su sha256: el archivo no
 * cambia nunca bajo ese nombre y se puede guardar en caché un año.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const requerir = createRequire(import.meta.url);

export interface Fuente {
  familia: 'Commissioner' | 'Crimson Pro' | 'Spline Sans Mono';
  peso: 400 | 500 | 600;
  /** Nombre publicado, con el trozo del hash: `commissioner-400-1a2b3c4d.woff2`. */
  archivo: string;
  /** Ruta del archivo en `node_modules`. */
  origen: string;
  precargar: boolean;
}

const DEFINICION = [
  { familia: 'Commissioner', paquete: '@fontsource/commissioner', base: 'commissioner', peso: 400, precargar: true },
  { familia: 'Commissioner', paquete: '@fontsource/commissioner', base: 'commissioner', peso: 500, precargar: false },
  { familia: 'Commissioner', paquete: '@fontsource/commissioner', base: 'commissioner', peso: 600, precargar: false },
  { familia: 'Crimson Pro', paquete: '@fontsource/crimson-pro', base: 'crimson-pro', peso: 600, precargar: true },
  { familia: 'Spline Sans Mono', paquete: '@fontsource/spline-sans-mono', base: 'spline-sans-mono', peso: 500, precargar: false },
  { familia: 'Spline Sans Mono', paquete: '@fontsource/spline-sans-mono', base: 'spline-sans-mono', peso: 600, precargar: false },
] as const;

let cache: Fuente[] | null = null;

/** Las fuentes con su nombre publicado (se calcula una vez por proceso). */
export function fuentes(): Fuente[] {
  cache ??= DEFINICION.map((d) => {
    const origen = requerir.resolve(`${d.paquete}/files/${d.base}-latin-${d.peso}-normal.woff2`);
    const hash = createHash('sha256').update(readFileSync(origen)).digest('hex').slice(0, 8);
    return { familia: d.familia, peso: d.peso, archivo: `${d.base}-${d.peso}-${hash}.woff2`, origen, precargar: d.precargar };
  });
  return cache;
}

/** Carpeta pública de las fuentes, dentro de la base del sitio. No choca con una página: las rutas no llevan `_`. */
export const CARPETA_FUENTES = '_fuentes';

/** Los bytes de una fuente por su nombre publicado, o `null` si no es una de las nuestras. */
export function leerFuente(archivo: string): Uint8Array | null {
  const f = fuentes().find((x) => x.archivo === archivo);
  return f ? readFileSync(f.origen) : null;
}
