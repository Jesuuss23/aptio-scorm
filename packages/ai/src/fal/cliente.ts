// HU-2002 (ADR-025) · Cliente de la cola de fal (docs/ia-multimedia/03-integracion-fal.md). Siempre por la cola, nunca
// con llamadas directas: la cola reintenta y deja consultar el estado. Cada envío pide que fal no guarde los JSON de
// entrada y salida (`X-Fal-Store-IO: 0`) y que los archivos generados caduquen a las 24 h: Aptio los copia a su almacén
// en cuanto llegan. Sin FAL_KEY se usa el cliente simulado, que completa al instante con archivos mínimos.
import { ApiError, createFalClient } from '@fal-ai/client';

export type EstadoColaFal = 'EN_COLA' | 'EN_CURSO' | 'COMPLETADA';

export interface ClienteFal {
  /** fal | simulado */
  readonly nombre: string;
  /** Encola la petición; fal llamará a `webhookUrl` al terminar. Devuelve el `request_id`. */
  enviar(endpoint: string, input: Record<string, unknown>, opciones?: { webhookUrl?: string }): Promise<{ requestId: string }>;
  /** Para la consulta de respaldo: el estado en la cola de fal. */
  estado(endpoint: string, requestId: string): Promise<EstadoColaFal>;
  /** La salida del modelo de una petición completada (el mismo `payload` que trae el webhook). */
  resultado(endpoint: string, requestId: string): Promise<unknown>;
}

/** Segundos que fal guarda los archivos generados: 24 h bastan, la copia a nuestro almacén ocurre en segundos. */
export const VIDA_ARCHIVOS_FAL_SEG = 86_400;
/** Cabeceras de cada envío: fal no guarda los JSON de entrada y salida (los prompts del cliente). */
export const CABECERAS_FAL = { 'X-Fal-Store-IO': '0' } as const;

/** El cliente real, con el SDK oficial. La clave vive solo en el servidor (API y worker). */
export function clienteFalSdk(o: { apiKey: string; fetch?: typeof fetch }): ClienteFal {
  const fal = createFalClient({ credentials: o.apiKey, ...(o.fetch ? { fetch: o.fetch } : {}) });
  return {
    nombre: 'fal',
    async enviar(endpoint, input, opciones = {}) {
      try {
        const r = await fal.queue.submit(endpoint, {
          input,
          ...(opciones.webhookUrl ? { webhookUrl: opciones.webhookUrl } : {}),
          headers: { ...CABECERAS_FAL },
          storageSettings: { expiresIn: VIDA_ARCHIVOS_FAL_SEG },
        });
        return { requestId: r.request_id };
      } catch (e) {
        throw errorLegibleFal(e);
      }
    },
    async estado(endpoint, requestId) {
      const s = await fal.queue.status(endpoint, { requestId });
      return s.status === 'COMPLETED' ? 'COMPLETADA' : s.status === 'IN_PROGRESS' ? 'EN_CURSO' : 'EN_COLA';
    },
    async resultado(endpoint, requestId) {
      return (await fal.queue.result(endpoint, { requestId })).data;
    },
  };
}

/** El detalle que fal manda en el cuerpo de un error (`detail` como texto o como lista de `{ msg }`), o '' si no hay. */
function detalleFal(cuerpo: unknown): string {
  const d = (cuerpo as { detail?: unknown } | null | undefined)?.detail;
  if (typeof d === 'string') return d.trim();
  if (Array.isArray(d)) return d.map((x) => (typeof x === 'string' ? x : typeof (x as { msg?: unknown })?.msg === 'string' ? (x as { msg: string }).msg : '')).filter(Boolean).join('; ');
  return '';
}

/**
 * SUP-472 · Un 401 o 403 de fal llega como «Unauthorized» o «Forbidden» a secas, y así quedaba en pantalla. Este error
 * dice qué pasó y qué revisar, con el detalle que mande fal, y conserva el estado para `clasificarErrorFal`. Los demás
 * errores solo suman su detalle si el mensaje no lo trae.
 */
export function errorLegibleFal(e: unknown): unknown {
  if (!(e instanceof ApiError)) return e;
  const detalle = detalleFal(e.body);
  const conDetalle = detalle && !e.message.includes(detalle) ? `: ${detalle}` : '';
  const mensaje = e.status === 401 || e.status === 403
    ? `fal rechazó la petición (${e.status}${conDetalle || `: ${e.message}`}). Revisa en el panel de fal que la cuenta tenga saldo y no esté bloqueada, y que la llave FAL_KEY sea la vigente`
    : `${e.message}${conDetalle}`;
  if (mensaje === e.message) return e;
  return new ApiError({ message: mensaje.slice(0, 500), status: e.status, body: e.body });
}

// ---------- Simulado ----------

/** PNG de 1 × 1 (el simulado no dibuja: prueba el recorrido completo sin gastar). */
const PNG_MINIMO = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==';
/** MP3 mínimo: una trama vacía de MPEG-1 capa III (solo para el recorrido, no suena). */
const MP3_MINIMO = '//uQxAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAACcQCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';

/** La salida simulada según el tipo de endpoint: imagen, voz o video, con la forma que devuelve fal. */
export function salidaSimuladaFal(endpoint: string, input: Record<string, unknown>): Record<string, unknown> {
  // HU-2008 · La transcripción simulada no sabe qué se dijo: sin palabras, los subtítulos se reparten por letras.
  if (/speech-to-text/.test(endpoint)) return { text: '', words: [] };
  // HU-2016 · El diseñador de voces: una vista previa y la voz guardada (id estable por nombre, para las pruebas).
  if (/text-to-voice\/design/.test(endpoint)) {
    const nombre = String(input.voice_name ?? 'voz');
    return {
      text: String(input.text ?? ''), seed: typeof input.seed === 'number' ? input.seed : 42, voice_id: `sim-voz-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      previews: [{ generated_voice_id: 'sim-previa-1', media_type: 'audio/mpeg', duration_seconds: 12, audio: { url: `data:audio/mpeg;base64,${MP3_MINIMO}`, content_type: 'audio/mpeg', file_name: 'preview.mp3' } }],
    };
  }
  if (/tts|speech|text-to-voice/.test(endpoint)) {
    const texto = String(input.text ?? '');
    return { audio: { url: `data:audio/mpeg;base64,${MP3_MINIMO}`, content_type: 'audio/mpeg', file_name: 'output.mp3' }, timestamps: texto ? [{ characters: [...texto], character_start_times_seconds: [...texto].map((_, i) => i * 0.06), character_end_times_seconds: [...texto].map((_, i) => (i + 1) * 0.06) }] : [] };
  }
  if (/avatar|video/.test(endpoint)) return { video: { url: 'data:video/mp4;base64,AAAAGGZ0eXBtcDQyAAAAAG1wNDJpc29t', content_type: 'video/mp4', file_name: 'output.mp4' } };
  if (/music|sound|audio/.test(endpoint)) return { audio: { url: `data:audio/mpeg;base64,${MP3_MINIMO}`, content_type: 'audio/mpeg', file_name: 'output.mp3' } };
  const n = Math.max(1, Math.min(4, Number(input.num_images ?? 1) || 1));
  return { images: Array.from({ length: n }, () => ({ url: `data:image/png;base64,${PNG_MINIMO}`, content_type: 'image/png', file_name: 'output.png', width: 1, height: 1 })), description: '' };
}

/**
 * Cliente simulado: guarda los pedidos y los da por completados al instante. `fallar` permite probar los errores
 * (por endpoint, la lista de errores que tira cada envío, en orden).
 */
export function clienteFalSimulado(o: { fallar?: Partial<Record<string, Error[]>> } = {}): ClienteFal & { enviados: { endpoint: string; input: Record<string, unknown>; webhookUrl?: string; requestId: string }[] } {
  const enviados: { endpoint: string; input: Record<string, unknown>; webhookUrl?: string; requestId: string }[] = [];
  let n = 0;
  return {
    nombre: 'simulado',
    enviados,
    async enviar(endpoint, input, opciones = {}) {
      const error = o.fallar?.[endpoint]?.shift();
      if (error) throw error;
      const requestId = `sim-${++n}-${Date.now().toString(36)}`;
      enviados.push({ endpoint, input, requestId, ...(opciones.webhookUrl ? { webhookUrl: opciones.webhookUrl } : {}) });
      return { requestId };
    },
    async estado() {
      return 'COMPLETADA';
    },
    async resultado(endpoint, requestId) {
      const e = enviados.find((x) => x.requestId === requestId);
      return salidaSimuladaFal(endpoint, e?.input ?? {});
    },
  };
}

/** Sin llave en modo real: cada envío falla y lo dice (no es un error temporal, así que no se reintenta). */
export class FalSinLlave extends Error {
  constructor() {
    super('fal.ai no está configurado en este entorno: falta FAL_KEY (Configuración › Llaves) y los proveedores están en modo real');
    this.name = 'FalSinLlave';
  }
}
export function clienteFalSinLlave(): ClienteFal {
  const fallar = async (): Promise<never> => { throw new FalSinLlave(); };
  return { nombre: 'fal', enviar: fallar, estado: fallar, resultado: fallar };
}

/**
 * El cliente del entorno: el real con FAL_KEY. Sin clave, el simulado solo si los proveedores están en modo simulado
 * (el valor por defecto); con `PROVEEDORES_MODO=real` falla de forma visible, como la voz y las ilustraciones. Antes
 * devolvía el simulado y un despliegue que perdía la clave entregaba imágenes de 1 píxel y audio en silencio como éxito.
 */
export function clienteFalDesdeEntorno(env: NodeJS.ProcessEnv): ClienteFal {
  if (env.FAL_KEY) return clienteFalSdk({ apiKey: env.FAL_KEY });
  return (env.PROVEEDORES_MODO ?? 'simulado') === 'simulado' ? clienteFalSimulado() : clienteFalSinLlave();
}

// ---------- Errores y reintentos (03-integracion-fal.md, apartado 7) ----------

export type TipoErrorFal = 'validacion' | 'contenido' | 'temporal' | 'otro';

/** Esperas de Aptio antes de reintentar un error temporal: 30 s y luego 2 min (2 reintentos). */
export const ESPERAS_REINTENTO_FAL_MS = [30_000, 120_000] as const;

/**
 * Clasifica un error de fal: validación (422, parámetros: no se reintenta, es de programación), contenido rechazado por
 * el filtro del modelo (no se reintenta igual: va a revisión humana), temporal (5xx, tiempo agotado, límite de
 * velocidad: se reintenta) u otro.
 */
export function clasificarErrorFal(e: unknown): TipoErrorFal {
  const status = e instanceof ApiError ? e.status : typeof e === 'object' && e && 'status' in e ? Number((e as { status: unknown }).status) : NaN;
  const texto = (e instanceof Error ? e.message : typeof e === 'string' ? e : JSON.stringify(e ?? '')).toLowerCase();
  if (/content[ _-]?policy|safety|nsfw|moderation|rechazad|flagged|filtro de seguridad/.test(texto)) return 'contenido';
  if (status === 422 || status === 400) return 'validacion';
  if (status === 429 || status === 408 || (status >= 500 && status < 600) || /timeout|timed out|econnreset|etimedout|socket hang up|tiempo agotado/.test(texto)) return 'temporal';
  return 'otro';
}

/** Qué hace Aptio con un error según su tipo y los reintentos ya hechos (0, 1 o 2). */
export function politicaErrorFal(tipo: TipoErrorFal, reintentosHechos: number): { accion: 'reintentar'; esperaMs: number } | { accion: 'revision' | 'respaldo' | 'alerta' } {
  if (tipo === 'contenido') return { accion: 'revision' };
  if (tipo === 'validacion') return { accion: 'alerta' };
  if (tipo === 'temporal' && reintentosHechos < ESPERAS_REINTENTO_FAL_MS.length) return { accion: 'reintentar', esperaMs: ESPERAS_REINTENTO_FAL_MS[reintentosHechos]! };
  return { accion: 'respaldo' };
}

// ---------- Archivos del resultado ----------

export interface ArchivoFal {
  url: string;
  tipo: 'imagen' | 'audio' | 'video' | 'otro';
  mime: string;
  ancho?: number;
  alto?: number;
}

const tipoDeMime = (mime: string): ArchivoFal['tipo'] => (mime.startsWith('image/') ? 'imagen' : mime.startsWith('audio/') ? 'audio' : mime.startsWith('video/') ? 'video' : 'otro');

/**
 * Los archivos que trae la salida de un modelo de fal (`images[]`, `image`, `audio`, `video`), en orden. Sus URLs son
 * del CDN de fal y caducan: hay que copiarlos de inmediato.
 */
export function archivosDeSalidaFal(salida: unknown): ArchivoFal[] {
  if (!salida || typeof salida !== 'object') return [];
  const s = salida as Record<string, unknown>;
  // HU-2016 · El diseñador de voces devuelve el audio dentro de cada vista previa (`previews[].audio`).
  const previas = Array.isArray(s.previews) ? s.previews.map((p) => (p && typeof p === 'object' ? (p as { audio?: unknown }).audio : null)) : [];
  const lista: unknown[] = [...(Array.isArray(s.images) ? s.images : []), s.image, s.audio, s.video, ...previas].filter(Boolean);
  const archivos: ArchivoFal[] = [];
  for (const a of lista) {
    if (!a || typeof a !== 'object' || typeof (a as { url?: unknown }).url !== 'string') continue;
    const f = a as { url: string; content_type?: string; width?: number; height?: number };
    const mime = f.content_type ?? (/^data:([^;,]+)/.exec(f.url)?.[1] ?? 'application/octet-stream');
    archivos.push({ url: f.url, mime, tipo: tipoDeMime(mime), ...(typeof f.width === 'number' ? { ancho: f.width } : {}), ...(typeof f.height === 'number' ? { alto: f.height } : {}) });
  }
  return archivos;
}

/** Extensión del archivo en nuestro almacén según su tipo MIME. */
export function extensionDeMime(mime: string): string {
  const m: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'video/mp4': 'mp4' };
  return m[mime] ?? 'bin';
}

/** Lo que trae el cuerpo del webhook de fal: éxito con salida, éxito sin salida serializada o error. */
export type WebhookFal =
  | { requestId: string; estado: 'OK'; salida: unknown }
  | { requestId: string; estado: 'OK_SIN_SALIDA'; motivo: string }
  | { requestId: string; estado: 'ERROR'; error: string; detalle: unknown };

/** Lee el cuerpo del webhook (`{ request_id, status, payload, error, payload_error }`); null si no tiene la forma. */
export function leerWebhookFal(cuerpo: string): WebhookFal | null {
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(cuerpo) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!d || typeof d !== 'object' || typeof d.request_id !== 'string') return null;
  if (d.status === 'OK') {
    if (d.payload === null || d.payload === undefined) return { requestId: d.request_id, estado: 'OK_SIN_SALIDA', motivo: String(d.payload_error ?? 'sin payload') };
    return { requestId: d.request_id, estado: 'OK', salida: d.payload };
  }
  if (d.status === 'ERROR') return { requestId: d.request_id, estado: 'ERROR', error: String(d.error ?? 'error sin detalle'), detalle: d.payload ?? null };
  return null;
}
