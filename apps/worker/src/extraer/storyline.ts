// HU-2018 · Importar un curso anterior de Storyline (CP-273). Se lee la publicación HTML5 de Storyline 3 o 360 como
// datos: `html5/data/js/data.js` da las escenas y las diapositivas, y cada `html5/data/js/<id>.js` da los textos y los
// medios de una diapositiva. Esos archivos son JavaScript del tipo `window.globalProvideData('slide', '<json>')`: el
// literal de texto se decodifica a mano y se lee con JSON.parse; nunca se ejecuta nada del paquete (ni eval, ni
// Function, ni un intérprete). Se aplican los mismos topes que al ZIP del kit (HU-0206) contra ZIP bomb y rutas trampa.
import { LIMITES_ZIP } from '@aptio/schema/extraccion-kit';
import JSZip from 'jszip';
import { leerConTope, leible, tamanoDeclarado } from './kit.js';
import type { Pagina } from './tipos.js';

type Limites = typeof LIMITES_ZIP;

/** El ZIP no es una publicación de Storyline que se pueda leer: el mensaje se muestra tal cual al equipo. */
export class StorylineNoValido extends Error {}

const DATOS = 'html5/data/js/data.js';
const MEDIO = /\.(mp4|webm|mp3|m4a|wav|png|jpe?g|gif|svg)$/i;
/** Campos donde Storyline guarda el texto que ve o escucha el alumno. */
const CAMPOS_TEXTO = new Set(['altText', 'accText', 'html', 'text']);

/** Decodifica un literal de texto de JavaScript ('…' o "…") que empieza en `desde`. Devuelve el texto y dónde termina. */
export function literalJs(fuente: string, desde: number): { valor: string; fin: number } {
  const comilla = fuente[desde];
  if (comilla !== "'" && comilla !== '"') throw new StorylineNoValido('Se esperaba un texto entre comillas');
  let valor = '';
  let i = desde + 1;
  while (i < fuente.length) {
    const c = fuente[i]!;
    if (c === comilla) return { valor, fin: i + 1 };
    if (c === '\n' || c === '\r') break;
    if (c !== '\\') {
      valor += c;
      i += 1;
      continue;
    }
    const e = fuente[i + 1];
    i += 2;
    switch (e) {
      case 'n': valor += '\n'; break;
      case 'r': valor += '\r'; break;
      case 't': valor += '\t'; break;
      case 'b': valor += '\b'; break;
      case 'f': valor += '\f'; break;
      case 'v': valor += '\v'; break;
      case '0': valor += '\0'; break;
      case '\r': if (fuente[i] === '\n') i += 1; break;
      case '\n': case ' ': case ' ': break;
      case 'x': {
        const h = fuente.slice(i, i + 2);
        if (!/^[0-9a-fA-F]{2}$/.test(h)) throw new StorylineNoValido('Escape \\x no válido');
        valor += String.fromCharCode(parseInt(h, 16));
        i += 2;
        break;
      }
      case 'u': {
        if (fuente[i] === '{') {
          const cierre = fuente.indexOf('}', i);
          const h = fuente.slice(i + 1, cierre);
          if (cierre < 0 || !/^[0-9a-fA-F]{1,6}$/.test(h) || parseInt(h, 16) > 0x10ffff) throw new StorylineNoValido('Escape \\u{} no válido');
          valor += String.fromCodePoint(parseInt(h, 16));
          i = cierre + 1;
        } else {
          const h = fuente.slice(i, i + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(h)) throw new StorylineNoValido('Escape \\u no válido');
          valor += String.fromCharCode(parseInt(h, 16));
          i += 4;
        }
        break;
      }
      case undefined: throw new StorylineNoValido('Texto sin cerrar');
      default: valor += e;
    }
  }
  throw new StorylineNoValido('Texto sin cerrar');
}

/** Lee `globalProvideData('tipo', '<json>')` de un archivo de datos de Storyline, sin ejecutarlo. */
export function datosStoryline(fuente: string): { tipo: string; datos: unknown } {
  const llamada = /globalProvideData\s*\(\s*/.exec(fuente);
  if (!llamada) throw new StorylineNoValido('El archivo no tiene datos de Storyline');
  const tipo = literalJs(fuente, llamada.index + llamada[0].length);
  const coma = /^\s*,\s*/.exec(fuente.slice(tipo.fin));
  if (!coma) throw new StorylineNoValido('El archivo no tiene datos de Storyline');
  const json = literalJs(fuente, tipo.fin + coma[0].length);
  try {
    return { tipo: tipo.valor, datos: JSON.parse(json.valor) as unknown };
  } catch {
    throw new StorylineNoValido(`Los datos «${tipo.valor}» no son JSON válido`);
  }
}

const sinHtml = (t: string) =>
  t.replace(/<\/?(b|i|u|em|strong|span|a|font|sup|sub)\b[^>]*>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const limpiar = (t: string) => t.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');

/** Recorre el JSON de una diapositiva sin recursión (puede venir muy anidado): textos visibles y medios usados. */
function contenidoDe(datos: unknown): { textos: string[]; medios: string[] } {
  const textos: string[] = [];
  const medios = new Set<string>();
  const pila: unknown[] = [datos];
  while (pila.length) {
    const nodo = pila.pop();
    if (Array.isArray(nodo)) {
      for (let i = nodo.length - 1; i >= 0; i -= 1) pila.push(nodo[i]);
    } else if (nodo && typeof nodo === 'object') {
      const pares = Object.entries(nodo as Record<string, unknown>);
      for (const [clave, valor] of pares) {
        if (typeof valor !== 'string') continue;
        if (MEDIO.test(valor) && !/\s/.test(valor)) medios.add(valor.replace(/\\/g, '/').split('/').pop()!);
        else if (CAMPOS_TEXTO.has(clave)) {
          const texto = limpiar(clave === 'html' ? sinHtml(valor) : valor);
          if (texto && /\p{L}/u.test(texto)) textos.push(texto);
        }
      }
      for (let i = pares.length - 1; i >= 0; i -= 1) if (typeof pares[i]![1] === 'object') pila.push(pares[i]![1]);
    }
  }
  // El mismo texto suele venir dos veces (texto alternativo y líneas dibujadas): se deja la primera aparición.
  const unicos: string[] = [];
  for (const t of textos) if (!unicos.some((u) => u.includes(t))) unicos.push(t);
  return { textos: unicos, medios: [...medios].sort() };
}

interface Diapositiva { id: string; titulo: string; escena: string }

/** Escenas y diapositivas de data.js, en el orden del curso. */
function estructura(datos: unknown): Diapositiva[] {
  const escenas = (datos as { scenes?: unknown })?.scenes;
  if (!Array.isArray(escenas)) return [];
  const lista: Diapositiva[] = [];
  for (const [i, e] of escenas.entries()) {
    const escena = e as { title?: unknown; slides?: unknown };
    const nombreEscena = typeof escena.title === 'string' && escena.title.trim() ? escena.title.trim() : `Escena ${i + 1}`;
    if (!Array.isArray(escena.slides)) continue;
    for (const s of escena.slides as { id?: unknown; title?: unknown }[]) {
      if (typeof s?.id !== 'string') continue;
      lista.push({ id: s.id, titulo: typeof s.title === 'string' ? limpiar(s.title) : '', escena: nombreEscena });
    }
  }
  return lista;
}

/**
 * Una página por diapositiva, en el orden de las escenas: «Escena · Título» y luego los textos de la diapositiva. Los
 * medios que usa (video, audio, imágenes) se listan aparte para que el generador los tenga en cuenta.
 */
export async function extraerStoryline(bytes: Uint8Array, limites: Limites = LIMITES_ZIP): Promise<Pagina[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes, { checkCRC32: false, createFolders: false });
  } catch {
    throw new StorylineNoValido('El archivo no es un ZIP que se pueda leer');
  }
  const entradas = Object.values(zip.files);
  if (entradas.length > limites.entradas) throw new StorylineNoValido(`El ZIP tiene ${entradas.length} entradas; se leen como mucho ${limites.entradas}`);
  // La publicación puede venir dentro de una carpeta: se toma el data.js menos profundo.
  const datos = entradas.filter((e) => leible(e) && (e.name === DATOS || e.name.endsWith(`/${DATOS}`))).sort((a, b) => a.name.length - b.name.length)[0];
  if (!datos) throw new StorylineNoValido('El ZIP no es una publicación de Storyline: falta html5/data/js/data.js');
  const carpeta = datos.name.slice(0, -'data.js'.length);

  let total = 0;
  let leidos = 0;
  const leer = async (e: JSZip.JSZipObject) => {
    const resta = limites.bytesTotal - total;
    if (leidos >= limites.archivos || resta <= 0) return null;
    if (tamanoDeclarado(e) > limites.bytesArchivo) return null;
    const { texto, cortado } = await leerConTope(e, Math.min(limites.bytesArchivo, resta));
    leidos += 1;
    total += Buffer.byteLength(texto);
    return cortado ? null : texto;
  };

  const fuenteDatos = await leer(datos);
  if (fuenteDatos === null) throw new StorylineNoValido('El data.js de Storyline supera el tamaño que se lee');
  const diapositivas = estructura(datosStoryline(fuenteDatos).datos);

  // Archivos de datos de cada diapositiva, por el id que traen dentro (no se confía en el nombre del archivo).
  const porId = new Map<string, { titulo: string; textos: string[]; medios: string[] }>();
  const sinId: { titulo: string; textos: string[]; medios: string[] }[] = [];
  const archivos = entradas
    .filter((e) => leible(e) && e !== datos && e.name.startsWith(carpeta) && !e.name.slice(carpeta.length).includes('/') && e.name.endsWith('.js'))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const e of archivos) {
    const fuente = await leer(e);
    if (fuente === null) continue;
    let leido;
    try {
      leido = datosStoryline(fuente);
    } catch {
      continue;
    }
    if (leido.tipo !== 'slide') continue;
    const d = leido.datos as { id?: unknown; title?: unknown };
    const contenido = { titulo: typeof d.title === 'string' ? limpiar(d.title) : '', ...contenidoDe(leido.datos) };
    if (typeof d.id === 'string') porId.set(d.id, contenido);
    else sinId.push(contenido);
  }

  const ordenadas = diapositivas.length
    ? diapositivas.map((s) => {
      const c = porId.get(s.id);
      return { encabezado: `${s.escena} · ${s.titulo || c?.titulo || 'Sin título'}`, textos: c?.textos ?? [], medios: c?.medios ?? [] };
    })
    : [...porId.values(), ...sinId].map((c, i) => ({ encabezado: c.titulo || `Diapositiva ${i + 1}`, textos: c.textos, medios: c.medios }));
  if (!ordenadas.length) throw new StorylineNoValido('La publicación de Storyline no tiene diapositivas que se puedan leer');

  return ordenadas.map((d, i) => {
    const cuerpo = d.textos.filter((t) => t !== d.encabezado.split(' · ').pop());
    const texto = [d.encabezado, ...cuerpo, ...(d.medios.length ? [`Medios: ${d.medios.join(', ')}`] : [])].join('\n');
    return { n: i + 1, texto, escaneada: false, ...(d.medios.length ? { medios: d.medios } : {}) };
  });
}
