// HU-1805 (ADR-018, DA-03) · Proveedor de imágenes: Recraft, con SVG nativo para respetar el color exacto del kit.
// El modo simulado dibuja un SVG pequeño con la paleta del pedido; el modo real llama a la API de Recraft con
// `RECRAFT_API_KEY`. La forma de esa API está tomada de su documentación pública y se probó solo con `fetch`
// simulado: falta probarla con una clave real (SUP-392). Adobe Firefly queda para el cliente que exija indemnización
// y todavía no está conectado.
import { createHash } from 'node:crypto';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';
import OpenAI, { toFile } from 'openai';
import { archivosDeSalidaFal, type ClienteFal, clasificarErrorFal, clienteFalSdk, clienteFalSimulado } from './fal/cliente.js';

export type RelacionAspecto = '1:1' | '4:3' | '16:9' | '3:4' | '9:16';

export interface PedidoImagenProveedor {
  /** Prompt completo en inglés: sujeto y escena de IA-11 más el estilo común de la dirección de arte. */
  prompt: string;
  evitar?: string;
  formato: 'svg' | 'png';
  relacionAspecto: RelacionAspecto;
  /** Colores hex que la imagen debe usar (la paleta del kit); el primero de fondo. */
  colores: string[];
  fondo: string;
  proveedor: string;
  /** HU-1806 · Variantes en la misma llamada (1 a 4); cada una se cobra como una imagen. */
  variantes?: number;
  /** HU-2004 · Nano Banana Pro: URLs firmadas de las referencias de estilo del kit (1 a 3). */
  referencias?: string[];
  /** HU-2004 · Nano Banana Pro: 2K por defecto; 4K en el nivel máximo (cuesta el doble). */
  resolucion?: '1K' | '2K' | '4K';
  /** HU-2004 · Rehacer con indicaciones: URL firmada de la ilustración actual, que va como primera imagen. */
  editar?: string;
}

export interface ImagenGenerada {
  datos: Uint8Array;
  mime: string;
  proveedor: string;
  modelo: string;
  simulada: boolean;
  /** HU-1806 · Las demás variantes de la misma llamada, en el mismo formato (vacío si se pidió una). */
  extras?: Uint8Array[];
  /** HU-2004 · La petición a fal: request_id, endpoint y la entrada (para registrar el costo y la trazabilidad). */
  fal?: { requestId: string; endpoint: string; entrada: Record<string, unknown> };
  /** HU-2005 · La llamada directa a OpenAI: tamaño pedido y tokens de uso que trae la respuesta (el costo sale de ellos). */
  openai?: { tamano: string; tokens: { entrada: number; salida: number } };
  /** HU-2019 · La llamada directa a Google: resolución pedida y tokens de uso (`imagen` es la parte de `salida` que es imagen). */
  google?: { resolucion: '1K' | '2K' | '4K'; tokens: { entrada: number; salida: number; imagen: number } };
}

export type GeneradorImagen = (pedido: PedidoImagenProveedor) => Promise<ImagenGenerada>;

export class ImagenNoDisponible extends Error {}

/** Modelo de Recraft que se usa (V3 tiene los estilos vectoriales). */
export const MODELO_RECRAFT = 'recraftv3';

/**
 * USD por imagen de Recraft según el formato. Supuesto SUP-392: tarifas de lista sin verificar contra una factura;
 * se confirman al contratar el plan de pago (ADR-010).
 */
export const TARIFA_RECRAFT_USD = { svg: 0.08, png: 0.04 } as const;

export function costoImagen(formato: 'svg' | 'png', proveedor: string, imagenes = 1): number {
  if (proveedor === 'simulado') return 0;
  return Math.round(TARIFA_RECRAFT_USD[formato] * imagenes * 100) / 100;
}

/** Licencia que guarda cada imagen generada (ADR-010). */
export function licenciaImagen(proveedor: string): string {
  if (proveedor === 'simulado') return 'Imagen simulada de prueba';
  if (proveedor === 'nano-banana') return 'Nano Banana Pro en fal.ai · uso comercial (plan de pago)';
  if (proveedor === 'gemini-image') return 'Gemini 3 Pro Image en Google · uso comercial (plan de pago)';
  if (proveedor === 'gpt-image') return 'GPT Image en OpenAI · uso comercial (plan de pago)';
  if (proveedor === 'firefly') return 'Adobe Firefly · uso comercial con indemnización (plan de pago)';
  return 'Recraft · uso comercial (plan de pago)';
}

const TAMANOS: Record<RelacionAspecto, [number, number]> = { '1:1': [1024, 1024], '4:3': [1365, 1024], '3:4': [1024, 1365], '16:9': [1820, 1024], '9:16': [1024, 1820] };

const rgb = (hex: string) => [Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5, 7), 16)];

/**
 * Recraft, API REST v1 `images/generations` con la clave en `Authorization: Bearer`. Pide el estilo vectorial para SVG
 * y el de ilustración digital para PNG, con los colores del kit en `controls`. Devuelve la imagen descargada.
 */
export async function generarRecraft(pedido: PedidoImagenProveedor, opciones: { apiKey: string; fetch?: typeof fetch }): Promise<ImagenGenerada> {
  const f = opciones.fetch ?? fetch;
  const [ancho, alto] = TAMANOS[pedido.relacionAspecto];
  const r = await f('https://external.api.recraft.ai/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opciones.apiKey}` },
    body: JSON.stringify({
      prompt: pedido.prompt.slice(0, 1000),
      model: MODELO_RECRAFT,
      style: pedido.formato === 'svg' ? 'vector_illustration' : 'digital_illustration',
      size: `${ancho}x${alto}`,
      n: Math.min(4, Math.max(1, pedido.variantes ?? 1)),
      controls: { colors: pedido.colores.map((c) => ({ rgb: rgb(c) })), background_color: { rgb: rgb(pedido.fondo) } },
    }),
  });
  if (!r.ok) throw new ImagenNoDisponible(`Recraft respondió ${r.status}`);
  const cuerpo = (await r.json()) as { data?: { url?: string; b64_json?: string }[] };
  const todas: Uint8Array[] = [];
  for (const item of cuerpo.data ?? []) {
    let datos: Uint8Array | undefined;
    if (item.b64_json) datos = Uint8Array.from(Buffer.from(item.b64_json, 'base64'));
    else if (item.url) {
      const d = await f(item.url);
      if (!d.ok) throw new ImagenNoDisponible(`No se pudo descargar la imagen de Recraft (${d.status})`);
      datos = new Uint8Array(await d.arrayBuffer());
    }
    if (datos?.byteLength) todas.push(datos);
  }
  const [datos, ...extras] = todas;
  if (!datos) throw new ImagenNoDisponible('Recraft no devolvió una imagen');
  return { datos, mime: pedido.formato === 'svg' ? 'image/svg+xml' : 'image/png', proveedor: 'recraft', modelo: MODELO_RECRAFT, simulada: false, extras };
}

/**
 * Imagen simulada: un SVG liviano con los colores del pedido. Cambia con el prompt (dos pedidos distintos no dan la
 * misma figura) y es la misma para el mismo prompt, para que las pruebas sean estables. No lleva texto.
 */
export function imagenSimulada(pedido: PedidoImagenProveedor): ImagenGenerada {
  const n = Math.min(4, Math.max(1, pedido.variantes ?? 1));
  const [datos, ...extras] = Array.from({ length: n }, (_, i) => svgSimulado(pedido, i ? `${pedido.prompt}#${i}` : pedido.prompt));
  return { datos: datos!, mime: 'image/svg+xml', proveedor: 'simulado', modelo: 'simulado', simulada: true, extras };
}

function svgSimulado(pedido: PedidoImagenProveedor, semilla: string): Uint8Array {
  const h = createHash('sha256').update(semilla).digest();
  const [ancho, alto] = TAMANOS[pedido.relacionAspecto].map((x) => Math.round(x / 4)) as [number, number];
  const colores = pedido.colores.length ? pedido.colores : ['#12355B', '#2E7D6B', '#F2A900'];
  const color = (i: number) => colores[h[i]! % colores.length]!;
  const formas = [0, 1, 2].map((i) => {
    const x = Math.round((h[3 + i]! / 255) * ancho * 0.7 + ancho * 0.15);
    const y = Math.round((h[6 + i]! / 255) * alto * 0.5 + alto * 0.3);
    const r = Math.round(Math.min(ancho, alto) * (0.12 + (h[9 + i]! / 255) * 0.15));
    return i === 1
      ? `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="${Math.round(r / 4)}" fill="${color(12 + i)}"/>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="${color(12 + i)}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}">`
    + `<rect width="${ancho}" height="${alto}" fill="${pedido.fondo}"/>`
    + `<rect y="${Math.round(alto * 0.78)}" width="${ancho}" height="${Math.round(alto * 0.22)}" fill="${color(15)}" opacity="0.35"/>`
    + formas.join('') + '</svg>';
  return new TextEncoder().encode(svg);
}

/** HU-2004 · Endpoint de edición de Nano Banana Pro en fal (recibe las referencias de estilo). */
export const MODELO_NANO_BANANA = 'fal-ai/nano-banana-pro/edit';
/** SUP-431 · Endpoint de texto a imagen: el cliente aún no tiene referencias de estilo y no se rehace una ilustración. */
export const MODELO_NANO_BANANA_TEXTO = 'fal-ai/nano-banana-pro';

/**
 * HU-2004 (ADR-025) · Nano Banana Pro por la cola de fal: la ilustración actual (al rehacer) y las referencias del kit
 * como imágenes, 16:9 y la resolución enviadas siempre (por defecto fal usa `auto` y 1K), PNG y sin texto. Espera el
 * resultado consultando la cola (sin webhook: la etapa ya corre en un trabajo del worker) y descarga los archivos, que
 * en fal caducan a las 24 h. Un error temporal o de tiempo es `ImagenNoDisponible` (la etapa reintenta); un rechazo del
 * filtro de contenido o de validación no se reintenta igual.
 */
export async function generarNanoBanana(
  pedido: PedidoImagenProveedor,
  o: { cliente: ClienteFal; intervaloMs?: number; esperaMaxMs?: number; descargar?: (url: string) => Promise<Uint8Array> },
): Promise<ImagenGenerada> {
  const imagenes = [...(pedido.editar ? [pedido.editar] : []), ...(pedido.referencias ?? [])];
  // SUP-431 · Sin imágenes (cliente sin referencias de estilo) se usa el endpoint de texto a imagen.
  const MODELO = imagenes.length ? MODELO_NANO_BANANA : MODELO_NANO_BANANA_TEXTO;
  const entrada: Record<string, unknown> = {
    prompt: pedido.prompt.slice(0, 5000), ...(imagenes.length ? { image_urls: imagenes.slice(0, 14) } : {}), aspect_ratio: pedido.relacionAspecto,
    resolution: pedido.resolucion ?? '2K', output_format: 'png', num_images: Math.min(4, Math.max(1, pedido.variantes ?? 1)),
  };
  const intervalo = o.intervaloMs ?? 3000;
  const limite = Date.now() + (o.esperaMaxMs ?? 5 * 60_000);
  let requestId: string;
  let salida: unknown;
  try {
    requestId = (await o.cliente.enviar(MODELO, entrada)).requestId;
    while ((await o.cliente.estado(MODELO, requestId)) !== 'COMPLETADA') {
      if (Date.now() > limite) throw new ImagenNoDisponible('Nano Banana Pro no terminó a tiempo: tiempo agotado');
      await new Promise((r) => setTimeout(r, intervalo));
    }
    salida = await o.cliente.resultado(MODELO, requestId);
  } catch (e) {
    if (e instanceof ImagenNoDisponible) throw e;
    const tipo = clasificarErrorFal(e);
    const texto = e instanceof Error ? e.message : String(e);
    if (tipo === 'contenido') throw new Error(`El filtro de contenido de Nano Banana Pro rechazó la ilustración: revisa el asunto (${texto})`);
    if (tipo === 'validacion') throw new Error(`Nano Banana Pro rechazó los parámetros: ${texto}`);
    throw new ImagenNoDisponible(`Nano Banana Pro no respondió: ${texto}`);
  }
  const archivos = archivosDeSalidaFal(salida).filter((a) => a.tipo === 'imagen');
  const descargar = o.descargar ?? (async (url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new ImagenNoDisponible(`No se pudo descargar la ilustración de fal (${r.status})`);
    return new Uint8Array(await r.arrayBuffer());
  });
  const [datos, ...extras] = await Promise.all(archivos.map((a) => descargar(a.url)));
  if (!datos?.byteLength) throw new ImagenNoDisponible('Nano Banana Pro no devolvió una imagen');
  return {
    datos, mime: archivos[0]!.mime, proveedor: 'nano-banana', modelo: MODELO, simulada: o.cliente.nombre === 'simulado', extras,
    fal: { requestId, endpoint: MODELO, entrada },
  };
}

/** HU-2005 · Modelo del respaldo de ilustraciones, directo en la cuenta de OpenAI de Aptio (endpoint de edición). */
export const MODELO_GPT_IMAGE = 'gpt-image-2.6-sunburst';
/**
 * HU-2005 · Tamaño que se pide siempre (por defecto sale cuadrada). Supuesto SUP-417: los tamaños horizontales y
 * verticales que documenta la API de imágenes; el WebP del paquete recorta luego a la proporción exacta.
 */
export const TAMANO_GPT_IMAGE: Record<RelacionAspecto, string> = { '16:9': '1536x1024', '4:3': '1536x1024', '1:1': '1024x1024', '3:4': '1024x1536', '9:16': '1024x1536' };
/** HU-2005 · US$ por millón de tokens de GPT Image (diciembre de 2026, `docs/ia-multimedia/00-ADR`). */
export const TARIFA_GPT_IMAGE_USD_MILLON = { entrada: 8, salida: 30 } as const;

export function costoGptImage(tokens: { entrada: number; salida: number }): number {
  return Math.round(((tokens.entrada * TARIFA_GPT_IMAGE_USD_MILLON.entrada + tokens.salida * TARIFA_GPT_IMAGE_USD_MILLON.salida) / 1_000_000) * 10_000) / 10_000;
}
/** HU-2005 · Costo previsto de una imagen de GPT Image en calidad alta (la prueba en fal: unos US$ 0.12 a 2K). */
export const PREVISTO_GPT_IMAGE_USD = 0.12;

/** PNG de 1 × 1 que devuelve el respaldo simulado. */
const PNG_SIMULADO = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqP9fDwAEIgGXUjCqfwAAAABJRU5ErkJggg==', 'base64'));

/**
 * HU-2005 (ADR-025) · GPT Image directo en OpenAI, el respaldo de Nano Banana Pro: el mismo prompt base, las mismas
 * referencias (descargadas y enviadas como archivos al endpoint de edición), el tamaño horizontal siempre indicado y
 * `quality: high`. La imagen llega en base64 y el costo sale de los tokens de uso. Un rechazo de moderación o de
 * parámetros no se reintenta; un error temporal, de conexión o de límite de velocidad es `ImagenNoDisponible`.
 */
export async function generarGptImage(
  pedido: PedidoImagenProveedor,
  o: { cliente: Pick<OpenAI, 'images'>; descargar?: (url: string) => Promise<Uint8Array> },
): Promise<ImagenGenerada> {
  const urls = [...(pedido.editar ? [pedido.editar] : []), ...(pedido.referencias ?? [])];
  if (!urls.length) throw new Error('GPT Image necesita al menos una referencia de estilo en el kit del cliente');
  const descargar = o.descargar ?? (async (url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new ImagenNoDisponible(`No se pudo leer una referencia del almacén (${r.status})`);
    return new Uint8Array(await r.arrayBuffer());
  });
  const imagenes = await Promise.all(urls.slice(0, 16).map(async (u, i) => toFile(await descargar(u), `referencia-${i + 1}.png`, { type: 'image/png' })));
  const tamano = TAMANO_GPT_IMAGE[pedido.relacionAspecto];
  let r: OpenAI.ImagesResponse;
  try {
    r = await o.cliente.images.edit({
      model: MODELO_GPT_IMAGE, prompt: pedido.prompt.slice(0, 32_000), image: imagenes, size: tamano, quality: 'high', output_format: 'png',
      n: Math.min(4, Math.max(1, pedido.variantes ?? 1)),
    });
  } catch (e) {
    const estado = (e as { status?: number }).status;
    const codigo = (e as { code?: string }).code;
    const texto = e instanceof Error ? e.message : String(e);
    if (codigo === 'moderation_blocked' || /safety|moderation/i.test(texto)) throw new Error(`El filtro de contenido de GPT Image rechazó la ilustración: revisa el asunto (${texto})`);
    if (estado === 400 || estado === 404 || estado === 422) throw new Error(`GPT Image rechazó los parámetros: ${texto}`);
    throw new ImagenNoDisponible(`GPT Image no respondió: ${texto}`);
  }
  const [datos, ...extras] = (r.data ?? []).filter((d) => d.b64_json).map((d) => Uint8Array.from(Buffer.from(d.b64_json!, 'base64')));
  if (!datos?.byteLength) throw new ImagenNoDisponible('GPT Image no devolvió una imagen');
  return {
    datos, mime: 'image/png', proveedor: 'gpt-image', modelo: MODELO_GPT_IMAGE, simulada: false, extras,
    openai: { tamano, tokens: { entrada: r.usage?.input_tokens ?? 0, salida: r.usage?.output_tokens ?? 0 } },
  };
}

/** HU-2005 · GPT Image simulado: un PNG pequeño por imagen pedida, sin red ni costo. */
export function gptImageSimulado(pedido: PedidoImagenProveedor): ImagenGenerada {
  const n = Math.min(4, Math.max(1, pedido.variantes ?? 1));
  return {
    datos: PNG_SIMULADO, mime: 'image/png', proveedor: 'gpt-image', modelo: MODELO_GPT_IMAGE, simulada: true, extras: Array.from({ length: n - 1 }, () => PNG_SIMULADO),
    openai: { tamano: TAMANO_GPT_IMAGE[pedido.relacionAspecto], tokens: { entrada: 0, salida: 0 } },
  };
}

/** HU-2019 (ADR-035) · El modelo que fal vende como Nano Banana Pro, comprado directo en la cuenta de Google. */
export const MODELO_GEMINI_IMAGE = 'gemini-3-pro-image';
/**
 * HU-2019 · US$ por millón de tokens, nivel de pago estándar (https://aistudio.google.com/docs/pricing, consultado el
 * 29-12-2026): entrada de texto e imagen, salida de texto y razonamiento, y salida de imagen.
 */
export const TARIFA_GEMINI_IMAGE_USD_MILLON = { entrada: 2, texto: 12, imagen: 120 } as const;
/** HU-2019 · Tokens de salida de una imagen según la resolución (misma página): US$ 0.134 en 1K y 2K, US$ 0.24 en 4K. */
export const TOKENS_GEMINI_IMAGE = { '1K': 1120, '2K': 1120, '4K': 2000 } as const;
/** HU-2019 · Costo previsto de una imagen, para el tope de gasto: la imagen más un margen para referencias y razonamiento. */
export const PREVISTO_GEMINI_IMAGE_USD = { '1K': 0.15, '2K': 0.15, '4K': 0.26 } as const;

export function costoGeminiImage({ tokens }: NonNullable<ImagenGenerada['google']>): number {
  const t = TARIFA_GEMINI_IMAGE_USD_MILLON;
  const usd = (tokens.entrada * t.entrada + tokens.imagen * t.imagen + Math.max(0, tokens.salida - tokens.imagen) * t.texto) / 1_000_000;
  return Math.round(usd * 10_000) / 10_000;
}

/** Motivos con los que Gemini corta una imagen por su contenido: repetir el mismo pedido no sirve. */
const BLOQUEOS_GEMINI = new Set(['SAFETY', 'IMAGE_SAFETY', 'PROHIBITED_CONTENT', 'IMAGE_PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION', 'IMAGE_RECITATION']);

/** El tipo de una referencia por sus primeros bytes (el almacén guarda PNG, WebP y JPEG). */
function mimeDeImagen(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp';
  return 'image/png';
}

/** El SDK de Google deja el cuerpo JSON del error como mensaje: se toma solo su texto. */
function textoErrorGoogle(e: unknown): string {
  const texto = e instanceof Error ? e.message : String(e);
  try {
    return (JSON.parse(texto) as { error?: { message?: string } }).error?.message || texto;
  } catch {
    return texto;
  }
}

function errorGeminiImage(e: unknown): Error {
  const estado = (e as { status?: number }).status;
  const texto = textoErrorGoogle(e).slice(0, 400);
  if (estado === 429) {
    return new ImagenNoDisponible(`Se agotó la cuota de Google para Gemini 3 Pro Image (429): revisa en Google AI Studio que el proyecto tenga la facturación activa y cuánto queda de su límite de uso y de su presupuesto. Google dice: ${texto}`);
  }
  if (estado === 401 || estado === 403 || /api key/i.test(texto)) {
    return new ImagenNoDisponible(`Google rechazó la llave de Gemini 3 Pro Image: revisa GEMINI_API_KEY, sus restricciones y que la API de Gemini esté habilitada. Google dice: ${texto}`);
  }
  if (estado === 400 || estado === 404 || estado === 422) return new Error(`Gemini 3 Pro Image rechazó los parámetros: ${texto}`);
  return new ImagenNoDisponible(`Gemini 3 Pro Image no respondió: ${texto}`);
}

/**
 * HU-2019 (ADR-035) · Gemini 3 Pro Image directo en Google: el mismo modelo, el mismo prompt y las mismas referencias que
 * Nano Banana Pro por fal (la ilustración que se rehace va primero), enviadas como datos en línea. Cada propuesta es una
 * llamada, porque el modelo devuelve una imagen por respuesta. Un rechazo de contenido o de parámetros no se reintenta;
 * la cuota agotada, la llave rechazada y los errores temporales son `ImagenNoDisponible`.
 */
export async function generarGeminiImage(
  pedido: PedidoImagenProveedor,
  o: { cliente: Pick<GoogleGenAI, 'models'>; descargar?: (url: string) => Promise<Uint8Array> },
): Promise<ImagenGenerada> {
  const descargar = o.descargar ?? (async (url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new ImagenNoDisponible(`No se pudo leer una referencia del almacén (${r.status})`);
    return new Uint8Array(await r.arrayBuffer());
  });
  const urls = [...(pedido.editar ? [pedido.editar] : []), ...(pedido.referencias ?? [])].slice(0, 14);
  const imagenes = await Promise.all(urls.map(async (u) => {
    const datos = await descargar(u);
    return { inlineData: { mimeType: mimeDeImagen(datos), data: Buffer.from(datos).toString('base64') } };
  }));
  const resolucion = pedido.resolucion ?? '2K';
  const una = async () => {
    let r: GenerateContentResponse;
    try {
      r = await o.cliente.models.generateContent({
        model: MODELO_GEMINI_IMAGE,
        contents: [{ role: 'user', parts: [{ text: pedido.prompt.slice(0, 32_000) }, ...imagenes] }],
        config: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: pedido.relacionAspecto, imageSize: resolucion } },
      });
    } catch (e) {
      throw errorGeminiImage(e);
    }
    const c = r.candidates?.[0];
    const bloqueo = r.promptFeedback?.blockReason ?? (c?.finishReason && BLOQUEOS_GEMINI.has(c.finishReason) ? c.finishReason : undefined);
    if (bloqueo) throw new Error(`El filtro de contenido de Gemini 3 Pro Image rechazó la ilustración: revisa el asunto (${bloqueo})`);
    // La respuesta puede traer texto y bocetos del razonamiento (`thought`): solo sirve la imagen final.
    const parte = (c?.content?.parts ?? []).filter((x) => !x.thought && x.inlineData?.data && x.inlineData.mimeType?.startsWith('image/')).at(-1);
    if (!parte) throw new ImagenNoDisponible(`Gemini 3 Pro Image no devolvió una imagen${c?.finishReason ? ` (${c.finishReason})` : ''}`);
    const u = r.usageMetadata;
    const imagen = u?.candidatesTokensDetails?.find((d) => d.modality === 'IMAGE')?.tokenCount ?? TOKENS_GEMINI_IMAGE[resolucion];
    const salida = Math.max(imagen, (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0));
    return { datos: Uint8Array.from(Buffer.from(parte.inlineData!.data!, 'base64')), mime: parte.inlineData!.mimeType!, tokens: { entrada: u?.promptTokenCount ?? 0, salida, imagen } };
  };
  const n = Math.min(4, Math.max(1, pedido.variantes ?? 1));
  const resultados = await Promise.allSettled(Array.from({ length: n }, una));
  // Si una propuesta falla y otra salió, se usa la que salió: ya está cobrada.
  const hechas = resultados.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!hechas.length) throw (resultados[0] as PromiseRejectedResult).reason;
  const suma = (campo: 'entrada' | 'salida' | 'imagen') => hechas.reduce((t, h) => t + h.tokens[campo], 0);
  return {
    datos: hechas[0]!.datos, mime: hechas[0]!.mime, proveedor: 'gemini-image', modelo: MODELO_GEMINI_IMAGE, simulada: false, extras: hechas.slice(1).map((h) => h.datos),
    google: { resolucion, tokens: { entrada: suma('entrada'), salida: suma('salida'), imagen: suma('imagen') } },
  };
}

/** HU-2019 · Gemini 3 Pro Image simulado: un PNG pequeño por imagen pedida, sin red ni costo. */
export function geminiImageSimulado(pedido: PedidoImagenProveedor): ImagenGenerada {
  const n = Math.min(4, Math.max(1, pedido.variantes ?? 1));
  return {
    datos: PNG_SIMULADO, mime: 'image/png', proveedor: 'gemini-image', modelo: MODELO_GEMINI_IMAGE, simulada: true, extras: Array.from({ length: n - 1 }, () => PNG_SIMULADO),
    google: { resolucion: pedido.resolucion ?? '2K', tokens: { entrada: 0, salida: 0, imagen: 0 } },
  };
}

/**
 * El generador del entorno: simulado por defecto; en modo real, Recraft con `RECRAFT_API_KEY` (leída en cada pedido,
 * nunca guardada). Adobe Firefly todavía no está conectado.
 */
export function generadorImagenDesdeEntorno(env: NodeJS.ProcessEnv, opciones: { fetch?: typeof fetch } = {}): GeneradorImagen {
  if ((env.PROVEEDORES_MODO ?? 'simulado') === 'simulado') {
    const falSimulado = clienteFalSimulado();
    return async (p) => (p.proveedor === 'nano-banana' ? generarNanoBanana(p, { cliente: falSimulado, intervaloMs: 0 }) : p.proveedor === 'gemini-image' ? geminiImageSimulado(p) : p.proveedor === 'gpt-image' ? gptImageSimulado(p) : imagenSimulada(p));
  }
  return async (p) => {
    // HU-2004 · Nano Banana Pro por la cola de fal, con la FAL_KEY leída en cada pedido.
    if (p.proveedor === 'nano-banana') {
      if (!env.FAL_KEY) throw new ImagenNoDisponible('Las ilustraciones de Nano Banana Pro no están configuradas en este entorno (FAL_KEY)');
      return generarNanoBanana(p, { cliente: clienteFalSdk({ apiKey: env.FAL_KEY, ...(opciones.fetch ? { fetch: opciones.fetch } : {}) }) });
    }
    // HU-2019 · Gemini 3 Pro Image directo en Google, con la misma GEMINI_API_KEY del texto, leída en cada pedido.
    if (p.proveedor === 'gemini-image') {
      if (!env.GEMINI_API_KEY) throw new ImagenNoDisponible('Las ilustraciones de Gemini 3 Pro Image no están configuradas en este entorno (GEMINI_API_KEY)');
      return generarGeminiImage(p, { cliente: new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { timeout: 120_000 } }) });
    }
    // HU-2005 · GPT Image directo en OpenAI, con OPENAI_API_KEY leída en cada pedido.
    if (p.proveedor === 'gpt-image') {
      if (!env.OPENAI_API_KEY) throw new ImagenNoDisponible('El respaldo de ilustraciones en OpenAI no está configurado en este entorno (OPENAI_API_KEY)');
      return generarGptImage(p, { cliente: new OpenAI({ apiKey: env.OPENAI_API_KEY, maxRetries: 0, timeout: 120_000, ...(opciones.fetch ? { fetch: opciones.fetch } : {}) }) });
    }
    if (p.proveedor === 'firefly') throw new ImagenNoDisponible('Adobe Firefly todavía no está conectado: usa Recraft en la dirección de arte');
    const apiKey = env.RECRAFT_API_KEY;
    if (!apiKey) throw new ImagenNoDisponible('Las ilustraciones de Recraft no están configuradas en este entorno (RECRAFT_API_KEY)');
    return generarRecraft(p, { apiKey, ...opciones });
  };
}
