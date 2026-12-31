// El reproductor como sale en los paquetes, recién empaquetado, para las pruebas que lo montan suelto.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function paqueteReproductor(): string {
  execFileSync(process.execPath, [fileURLToPath(new URL('../../../packages/player/scripts/construir.mjs', import.meta.url))]);
  return readFileSync(fileURLToPath(new URL('../../../packages/player/dist/aptio-reproductor.js', import.meta.url)), 'utf8');
}
