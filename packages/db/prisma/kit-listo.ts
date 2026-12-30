// `pnpm kit:listo`: carga en una organización el cliente «Kit listo · calidad alta con personaje propio» con su kit
// completo (SUP-471), que genera cursos sin fal (SUP-474). Necesita la base ya migrada y las variables del almacén de la
// API (S3_BUCKET_NAME, AWS_*…). No gasta en IA. Sale con 0 si cargó o si ya estaba.
//   KIT_ORGANIZACION=<slug>   la organización, cuando hay más de una
//   KIT_COMPLETAR=1           a un kit que ya existe, ponerle solo lo que le falta para generar sin fal
//   KIT_CLIENTE="<nombre>"    qué cliente crear o completar (sin él, el del kit listo). Si ya existe, sin KIT_COMPLETAR,
//                             solo vuelve a subir los archivos del kit listo (SUP-484)
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { Almacen } from '@aptio/almacen';
import { cargarKitListo, completarKit } from '../src/kit-listo.js';

const bd = new PrismaClient();
try {
  const o = { organizacion: process.env.KIT_ORGANIZACION, carpeta: join(dirname(fileURLToPath(import.meta.url)), '..', 'recursos', 'kit-listo') };
  if (process.env.KIT_COMPLETAR === '1') {
    const r = await completarKit(bd, new Almacen(), { ...o, cliente: process.env.KIT_CLIENTE });
    console.log(r.cambios.length ? `Kit de «${r.cliente}» completado: ${r.cambios.join(', ')}.` : `El kit de «${r.cliente}» ya estaba completo: no se tocó.`);
  } else {
    const r = await cargarKitListo(bd, new Almacen(), { ...o, cliente: process.env.KIT_CLIENTE });
    console.log(r.cargado ? `Kit listo cargado en ${r.organizacion}: cliente «${r.cliente}» con ${r.imagenes} imágenes en su biblioteca. Ya sirve para generar un curso.` : r.motivo);
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await bd.$disconnect();
}
