// `pnpm sitio:inicial`: carga la landing inicial (Inicio, Precios, Agendar demo y Contacto) en un sitio sin páginas.
// Todo queda en BORRADOR: se revisa y se publica en Sitio › Páginas. Sale con 0 si cargó o si no hacía falta.
import { PrismaClient } from '@prisma/client';
import { cargarSitioInicial } from '../src/sitio-inicial.js';

const bd = new PrismaClient();
try {
  const r = await cargarSitioInicial(bd);
  if (r.cargado) {
    console.log(`Landing inicial cargada en borrador: ${r.paginas} páginas, ${r.bloques} bloques, ${r.elementos} elementos (${r.ficticios} de ejemplo, marcados como ficticios) y ${r.enlaces} enlaces.`);
    console.log('Siguiente paso: revisarla en Sitio › Páginas, reemplazar las cifras y testimonios de ejemplo y publicar cada página.');
  } else console.log(r.motivo);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await bd.$disconnect();
}
