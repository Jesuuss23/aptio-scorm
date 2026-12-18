// Se carga con `--import` antes del proceso de producción (SUP-462): si el código fuente cambió desde la última
// compilación (un `git pull` sin `pnpm compilar`), el proceso no arranca y lo dice, en vez de correr el código anterior.
import { desactualizadas } from './compilar.mjs';

const viejas = await desactualizadas();
if (viejas.length) {
  console.error(`El código cambió desde la última compilación (${viejas.join(', ')}). Corre "pnpm compilar" en la raíz del repositorio y vuelve a arrancar.`);
  process.exit(1);
}
