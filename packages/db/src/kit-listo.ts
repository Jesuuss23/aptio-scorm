// SUP-471 · `pnpm kit:listo`: deja en una organización un cliente con su kit completo de calidad alta y personaje propio
// (los datos están en `@aptio/schema/kit-listo`). Sube las imágenes del personaje y de las escenas a la biblioteca del
// cliente y guarda el kit con las mismas formas que la API. No gasta en IA: la ficha del personaje, la toma sobre verde
// y los clips los pide una persona. Si el cliente ya existe en la organización, no toca nada.
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Prisma, PrismaClient } from '@prisma/client';
import { erroresKitListo, escenasKitListo, type ImagenKitListo, KIT_LISTO, personajeKitListo } from '@aptio/schema/kit-listo';

/** Lo único que se usa del almacén: subir un objeto (el de `@aptio/almacen` lo cumple). */
export interface AlmacenKitListo {
  subir(clave: string, cuerpo: Uint8Array, mime: string): Promise<void>;
}

export type ResultadoKitListo =
  | { cargado: true; organizacion: string; clienteId: string; cliente: string; imagenes: number }
  | { cargado: false; motivo: string };

export interface OpcionesKitListo {
  /** Slug de la organización. Sin él, vale solo si hay una única organización. */
  organizacion?: string | undefined;
  /** Carpeta con las imágenes (`packages/db/recursos/kit-listo`). */
  carpeta: string;
}

export async function cargarKitListo(bd: PrismaClient, almacen: AlmacenKitListo, o: OpcionesKitListo): Promise<ResultadoKitListo> {
  const errores = erroresKitListo();
  if (errores.length) throw new Error(`El kit listo no pasa sus reglas: ${errores.join('; ')}`);

  const organizaciones = await bd.organizacion.findMany({ select: { id: true, nombre: true, slug: true }, orderBy: { slug: 'asc' } });
  const slug = o.organizacion?.trim();
  const org = slug ? organizaciones.find((x) => x.slug === slug) : organizaciones.length === 1 ? organizaciones[0] : undefined;
  if (!org) {
    const lista = organizaciones.map((x) => x.slug).join(', ') || 'ninguna';
    throw new Error(slug
      ? `No hay una organización con el slug «${slug}». Existen: ${lista}.`
      : `Indica la organización con KIT_ORGANIZACION=<slug>. Existen: ${lista}.`);
  }

  const k = KIT_LISTO;
  const ya = await bd.cliente.findFirst({ where: { organizacionId: org.id, nombre: k.cliente.nombre }, select: { id: true } });
  if (ya) return { cargado: false, motivo: `«${k.cliente.nombre}» ya existe en ${org.nombre}: no se tocó. Para cargarlo de nuevo, cambia el nombre del cliente existente.` };

  // Las imágenes se leen antes de escribir nada: si falta una, no queda un cliente a medias.
  const imagenes: ImagenKitListo[] = [...k.personaje.referencias, ...k.escenas];
  const bytes = await Promise.all(imagenes.map((i) => readFile(join(o.carpeta, i.archivo))));

  const clienteId = randomUUID();
  const recursos = imagenes.map((img, i) => {
    const id = randomUUID();
    return {
      id, organizacionId: org.id, clienteId, tipo: 'IMAGEN' as const, origen: 'SUBIDO' as const, claveS3: `org/${org.id}/${clienteId}/${id}`,
      mime: 'image/png', bytes: BigInt(bytes[i]!.byteLength), ancho: img.ancho, alto: img.alto, hash: createHash('sha256').update(bytes[i]!).digest('hex'),
      nombre: img.nombre, licencia: k.personaje.derechos.titular,
    };
  });
  for (const [i, r] of recursos.entries()) await almacen.subir(r.claveS3, bytes[i]!, r.mime);

  const nRef = k.personaje.referencias.length;
  const ids = recursos.map((r) => r.id);
  const json = (v: unknown) => v as Prisma.InputJsonValue;
  await bd.$transaction(async (tx) => {
    await tx.cliente.create({ data: { id: clienteId, organizacionId: org.id, nombre: k.cliente.nombre, idiomas: [...k.cliente.idiomas], notas: k.cliente.notas } });
    await tx.recurso.createMany({ data: recursos });
    await tx.kitMarca.create({
      data: {
        clienteId, estilo: k.estilo, paleta: json(k.paleta), tipografias: json(k.tipografias), voces: json(k.voces),
        direccionArte: json(k.direccionArte), nivelCalidad: k.nivelCalidad, modoPersonaje: json(k.modoPersonaje),
        personajeCliente: json(personajeKitListo(ids.slice(0, nRef))), escenas: json(escenasKitListo(ids.slice(nRef))),
      },
    });
  });
  return { cargado: true, organizacion: org.nombre, clienteId, cliente: k.cliente.nombre, imagenes: recursos.length };
}
