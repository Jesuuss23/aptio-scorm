// SUP-471 · `pnpm kit:listo`: deja en una organización un cliente con su kit completo de calidad alta y personaje propio
// (los datos están en `@aptio/schema/kit-listo`). Sube las imágenes a la biblioteca del cliente y guarda el kit con las
// mismas formas que la API. No gasta en IA. Si el cliente ya existe, no toca su kit, salvo que se pida completarlo.
// SUP-484 · Con otro nombre crea otro cliente; si ya existe, vuelve a subir los archivos del kit listo a su mismo lugar.
// SUP-474 · `completarKit`: a un kit que ya existe le pone solo lo que le falta para generar sin fal.
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Prisma, PrismaClient } from '@prisma/client';
import { sanearSvg } from '@aptio/almacen';
import { type DireccionArte, referenciasActivas, type ReferenciaEstilo } from '@aptio/schema/ilustraciones';
import { type EscenaKit, escenasDe } from '@aptio/schema/escenas-kit';
import { erroresKitListo, escenasKitListo, type ImagenKitListo, KIT_LISTO, personajeKitListo, referenciasKitListo } from '@aptio/schema/kit-listo';
import { revisarPersonaje } from '@aptio/schema/marca';
import { modoPersonajeDe } from '@aptio/schema/modo-personaje';
import type { VozKit } from '@aptio/schema/voz';

/** Lo único que se usa del almacén: subir un objeto (el de `@aptio/almacen` lo cumple). */
export interface AlmacenKitListo {
  subir(clave: string, cuerpo: Uint8Array | string, mime: string): Promise<void>;
}

export type ResultadoKitListo =
  | { cargado: true; organizacion: string; clienteId: string; cliente: string; imagenes: number }
  | { cargado: false; motivo: string; repuestas: number };

export interface OpcionesKitListo {
  /** Slug de la organización. Sin él, vale solo si hay una única organización. */
  organizacion?: string | undefined;
  /** Carpeta con las imágenes (`packages/db/recursos/kit-listo`). */
  carpeta: string;
}

/** Las primeras escenas traían dibujado un panel blanco que se veía doble con la tarjeta del reproductor: sha256 → escena. */
export const ESCENAS_RETIRADAS: Readonly<Record<string, string>> = {
  '72a02119e528ae1025ff0d391b0648307ae1b1d5cbe821d901737c8cb51cb368': 'escena-oficina.png',
  c07d8d4d45eda5090b584b4dadef913f7ecb9808efd719f6610152ecd90905b2: 'escena-estudio.png',
};

const json = (v: unknown) => v as Prisma.InputJsonValue;
type Duenio = { organizacionId: string; clienteId: string };

async function organizacionElegida(bd: PrismaClient, pedida: string | undefined): Promise<{ id: string; nombre: string }> {
  const organizaciones = await bd.organizacion.findMany({ select: { id: true, nombre: true, slug: true }, orderBy: { slug: 'asc' } });
  const slug = pedida?.trim();
  const org = slug ? organizaciones.find((x) => x.slug === slug) : organizaciones.length === 1 ? organizaciones[0] : undefined;
  if (org) return org;
  const lista = organizaciones.map((x) => x.slug).join(', ') || 'ninguna';
  throw new Error(slug
    ? `No hay una organización con el slug «${slug}». Existen: ${lista}.`
    : `Indica la organización con KIT_ORGANIZACION=<slug>. Existen: ${lista}.`);
}

/** Lee las imágenes y arma sus recursos; no escribe nada: si falta un archivo, se detiene antes de dejar algo a medias. */
async function leerImagenes(carpeta: string, d: Duenio, imagenes: readonly ImagenKitListo[]) {
  const cuerpos = await Promise.all(imagenes.map((i) => readFile(join(carpeta, i.archivo))));
  return imagenes.map((img, i) => {
    const id = randomUUID();
    const cuerpo = cuerpos[i]!;
    return {
      cuerpo,
      fila: {
        id, ...d, tipo: 'IMAGEN' as const, origen: 'SUBIDO' as const, claveS3: `org/${d.organizacionId}/${d.clienteId}/${id}`,
        mime: 'image/png', bytes: BigInt(cuerpo.byteLength), ancho: img.ancho, alto: img.alto, hash: createHash('sha256').update(cuerpo).digest('hex'),
        nombre: img.nombre, licencia: KIT_LISTO.personaje.derechos.titular,
      },
    };
  });
}

/** La narradora, saneada y revisada como cualquier SVG que se sube (HU-0203), y cómo se guarda en el kit. */
async function leerNarradora(carpeta: string, d: Duenio) {
  const { archivo, nombre } = KIT_LISTO.narradora;
  const s = sanearSvg(await readFile(join(carpeta, archivo), 'utf8'));
  const bytes = Buffer.byteLength(s.svg);
  const r = revisarPersonaje({ ids: s.ids, viewBox: s.viewBox, bytes });
  if (r.errores.length) throw new Error(`La narradora del kit listo no sirve: ${r.errores.join('; ')}`);
  const id = randomUUID();
  return {
    cuerpo: s.svg,
    fila: {
      id, ...d, tipo: 'SVG' as const, origen: 'BIBLIOTECA' as const, claveS3: `org/${d.organizacionId}/${d.clienteId}/${id}`, mime: 'image/svg+xml',
      bytes: BigInt(bytes), hash: createHash('sha256').update(s.svg).digest('hex'), nombre: archivo, licencia: KIT_LISTO.personaje.derechos.titular,
      metadatos: json({ svg: { eliminados: s.eliminados, ids: s.ids, viewBox: s.viewBox } }),
    },
    personaje: {
      recursoId: id, nombre, bocasDisponibles: r.bocasDisponibles, bocasFaltantes: r.bocasFaltantes, reemplazos: r.reemplazos,
      poses: r.poses, articulado: r.articulado, avisos: r.avisos, eliminadosAlSanear: s.eliminados,
    },
  };
}

const subirTodo = async (almacen: AlmacenKitListo, xs: readonly { cuerpo: Uint8Array | string; fila: { claveS3: string; mime: string } }[]) => {
  for (const x of xs) await almacen.subir(x.fila.claveS3, x.cuerpo, x.fila.mime);
};

const revisarDatos = () => {
  const errores = erroresKitListo();
  if (errores.length) throw new Error(`El kit listo no pasa sus reglas: ${errores.join('; ')}`);
};

/**
 * SUP-484 · Vuelve a subir los archivos del kit listo que el cliente ya tiene en su biblioteca, reconocidos por su sha256 y
 * en su misma clave: repone lo que un almacén reiniciado perdió sin cambiar la base. Los archivos propios no se tocan.
 */
async function reponerArchivos(bd: PrismaClient, almacen: AlmacenKitListo, carpeta: string, d: Duenio): Promise<number> {
  const k = KIT_LISTO;
  const [imagenes, narradora] = await Promise.all([leerImagenes(carpeta, d, [...k.personaje.referencias, ...k.escenas, ...k.referenciasEstilo]), leerNarradora(carpeta, d)]);
  const porHash = new Map([...imagenes, narradora].map((x) => [x.fila.hash, x]));
  const recursos = await bd.recurso.findMany({ where: { ...d, hash: { in: [...porHash.keys()] } }, select: { claveS3: true, mime: true, hash: true } });
  await subirTodo(almacen, recursos.map((r) => ({ cuerpo: porHash.get(r.hash!)!.cuerpo, fila: { claveS3: r.claveS3, mime: r.mime } })));
  return recursos.length;
}

export async function cargarKitListo(bd: PrismaClient, almacen: AlmacenKitListo, o: OpcionesKitListo & { cliente?: string | undefined }): Promise<ResultadoKitListo> {
  revisarDatos();
  const org = await organizacionElegida(bd, o.organizacion);
  const k = KIT_LISTO;
  const nombre = o.cliente?.trim() || k.cliente.nombre;
  const ya = await bd.cliente.findFirst({ where: { organizacionId: org.id, nombre }, select: { id: true } });
  if (ya) {
    const repuestas = await reponerArchivos(bd, almacen, o.carpeta, { organizacionId: org.id, clienteId: ya.id });
    const hecho = repuestas ? `se volvieron a subir sus ${repuestas} archivos del kit listo y el kit quedó igual` : 'no se tocó';
    return { cargado: false, repuestas, motivo: `«${nombre}» ya existe en ${org.nombre}: ${hecho}. Para ponerle solo lo que le falta, corre de nuevo con KIT_COMPLETAR=1.` };
  }

  const clienteId = randomUUID();
  const d = { organizacionId: org.id, clienteId };
  const [refsPersonaje, escenas, estilo, narradora] = await Promise.all([
    leerImagenes(o.carpeta, d, k.personaje.referencias), leerImagenes(o.carpeta, d, k.escenas), leerImagenes(o.carpeta, d, k.referenciasEstilo), leerNarradora(o.carpeta, d),
  ]);
  const imagenes = [...refsPersonaje, ...escenas, ...estilo];
  await subirTodo(almacen, [...imagenes, narradora]);
  const ids = (xs: typeof imagenes) => xs.map((x) => x.fila.id);
  await bd.$transaction(async (tx) => {
    await tx.cliente.create({ data: { id: clienteId, organizacionId: org.id, nombre, idiomas: [...k.cliente.idiomas], notas: k.cliente.notas } });
    await tx.recurso.createMany({ data: imagenes.map((x) => x.fila) });
    await tx.recurso.create({ data: narradora.fila });
    await tx.kitMarca.create({
      data: {
        clienteId, estilo: k.estilo, paleta: json(k.paleta), tipografias: json(k.tipografias), voces: json(k.voces),
        personaje: json(narradora.personaje), direccionArte: json(k.direccionArte), referenciasEstilo: json(referenciasKitListo(ids(estilo))),
        nivelCalidad: k.nivelCalidad, modoPersonaje: json(k.modoPersonaje),
        personajeCliente: json(personajeKitListo(ids(refsPersonaje))), escenas: json(escenasKitListo(ids(escenas))),
      },
    });
  });
  return { cargado: true, organizacion: org.nombre, clienteId, cliente: nombre, imagenes: imagenes.length + 1 };
}

export interface ResultadoCompletar {
  cliente: string;
  clienteId: string;
  /** Lo que se cambió, en palabras; [] si el kit ya estaba completo. */
  cambios: string[];
}

/**
 * SUP-474 · Le pone a un kit existente solo lo que le falta para generar sin fal: narradora (si no tiene), referencias de
 * estilo (si no hay ninguna activa), Gemini 3 Pro Image en lugar de Nano Banana Pro, el fondo libre para el texto, la voz de
 * Google en lugar de Eleven v4 y el modo narrador en lugar del personaje en video. Cambia además la imagen de las primeras
 * escenas del kit listo (`ESCENAS_RETIRADAS`), con su zona intacta. No toca los colores, las letras, el logo, las demás
 * escenas, el personaje del cliente ni lo que el equipo ya haya elegido fuera de fal.
 */
export async function completarKit(bd: PrismaClient, almacen: AlmacenKitListo, o: OpcionesKitListo & { cliente?: string | undefined }): Promise<ResultadoCompletar> {
  revisarDatos();
  const org = await organizacionElegida(bd, o.organizacion);
  const k = KIT_LISTO;
  const nombre = o.cliente?.trim() || k.cliente.nombre;
  const encontrados = await bd.cliente.findMany({ where: { organizacionId: org.id, nombre }, select: { id: true, nombre: true, kit: true } });
  if (encontrados.length !== 1) {
    throw new Error(encontrados.length ? `Hay ${encontrados.length} clientes llamados «${nombre}» en ${org.nombre}: cámbiale el nombre a uno.` : `No hay un cliente llamado «${nombre}» en ${org.nombre}. Indícalo con KIT_CLIENTE="<nombre>".`);
  }
  const { id: clienteId, kit } = encontrados[0]!;
  if (!kit) throw new Error(`«${nombre}» todavía no tiene kit.`);

  const d = { organizacionId: org.id, clienteId };
  const cambios: string[] = [];
  const data: Prisma.KitMarcaUpdateManyMutationInput = {};
  const narradora = kit.personaje ? null : await leerNarradora(o.carpeta, d);
  if (narradora) { data.personaje = json(narradora.personaje); cambios.push(`narradora animada «${k.narradora.nombre}»`); }

  const previas = Array.isArray(kit.referenciasEstilo) ? (kit.referenciasEstilo as unknown as ReferenciaEstilo[]) : [];
  const estilo = referenciasActivas(previas).length ? [] : await leerImagenes(o.carpeta, d, k.referenciasEstilo);
  if (estilo.length) {
    // El kit guarda hasta 12: las inactivas más antiguas ceden su lugar.
    data.referenciasEstilo = json([...referenciasKitListo(estilo.map((x) => x.fila.id)), ...previas].slice(0, 12));
    cambios.push(`${estilo.length} referencias de estilo`);
  }

  const direccion = kit.direccionArte as unknown as DireccionArte | null;
  const conGemini = !direccion || direccion.proveedor === 'nano-banana';
  if (conGemini || !direccion.fondo?.trim()) {
    data.direccionArte = json(direccion ? { ...direccion, ...(conGemini ? { proveedor: k.direccionArte.proveedor } : {}), fondo: direccion.fondo?.trim() || k.direccionArte.fondo } : k.direccionArte);
    cambios.push(conGemini ? 'ilustraciones con Gemini 3 Pro Image (Google)' : 'fondo libre para el texto');
  }

  const voces = (kit.voces ?? {}) as Partial<Record<'es' | 'en', VozKit>>;
  if (!voces.es || voces.es.proveedor === 'eleven-v4') { data.voces = json({ ...voces, es: k.voces.es }); cambios.push('voz de Google en español'); }

  const modo = modoPersonajeDe(kit.modoPersonaje);
  if (modo.modo === 'cliente') { data.modoPersonaje = json({ ...modo, modo: 'narrador' }); cambios.push('modo «Narrador animado»'); }

  const escenas = escenasDe(kit.escenas);
  const imagenesEscena = escenas.length ? await bd.recurso.findMany({ where: { clienteId, id: { in: escenas.map((e) => e.recursoId) } }, select: { id: true, hash: true } }) : [];
  const retiradas = imagenesEscena.flatMap((r) => { const e = k.escenas.find((x) => x.archivo === ESCENAS_RETIRADAS[r.hash]); return e ? [{ id: r.id, escena: e }] : []; });
  const nuevas = await leerImagenes(o.carpeta, d, retiradas.map((r) => r.escena));
  if (nuevas.length) {
    const reemplazo = new Map(retiradas.map((r, i) => [r.id, nuevas[i]!.fila.id]));
    data.escenas = json(escenas.map((e): EscenaKit => ({ ...e, recursoId: reemplazo.get(e.recursoId) ?? e.recursoId })));
    cambios.push('escenas sin el panel doble');
  }

  if (cambios.length) {
    await subirTodo(almacen, [...estilo, ...nuevas, ...(narradora ? [narradora] : [])]);
    await bd.$transaction(async (tx) => {
      if (estilo.length || nuevas.length) await tx.recurso.createMany({ data: [...estilo, ...nuevas].map((x) => x.fila) });
      if (narradora) await tx.recurso.create({ data: narradora.fila });
      const { count } = await tx.kitMarca.updateMany({ where: { clienteId, version: kit.version }, data: { ...data, version: { increment: 1 } } });
      if (!count) throw new Error('El kit cambió mientras se completaba: corre el comando de nuevo.');
    });
  }
  return { cliente: nombre, clienteId, cambios };
}
