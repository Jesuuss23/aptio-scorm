// `pnpm kit:listo`: carga en una organización el cliente «Kit listo · calidad alta con personaje propio» con su kit
// completo (SUP-471). Necesita la base ya migrada y las variables del almacén de la API (S3_BUCKET_NAME, AWS_*…).
// KIT_ORGANIZACION=<slug> elige la organización cuando hay más de una. No gasta en IA. Sale con 0 si cargó o si ya estaba.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Almacen } from '@aptio/almacen';
import { cargarKitListo } from '../src/kit-listo.js';

const bd = new PrismaClient();
try {
  const carpeta = join(dirname(fileURLToPath(import.meta.url)), '..', 'recursos', 'kit-listo');
  const r = await cargarKitListo(bd, new Almacen(), { organizacion: process.env.KIT_ORGANIZACION, carpeta });
  if (!r.cargado) console.log(r.motivo);
  else {
    console.log(`Kit listo cargado en ${r.organizacion}: cliente «${r.cliente}» con ${r.imagenes} imágenes en su biblioteca.`);
    console.log('Falta, en Clientes › Kit de marca (cada paso muestra su costo): generar y aprobar la ficha del personaje, pedir la toma sobre verde y, ya en el curso, generar los clips del personaje hablado.');
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await bd.$disconnect();
}
