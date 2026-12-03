// Se importa antes que todo en index.ts: los import se evalúan en orden, así que esto corre antes de cargar pdfjs-dist.
import { revisarVersionNode } from './version-node.js';

const problema = revisarVersionNode();
if (problema) {
  console.error(problema);
  process.exit(1);
}
