// HU-2002 y HU-2003 (ADR-025) · Costo de cada petición a fal: unidades × precio unitario. Las tarifas de referencia son
// las medidas en diciembre de 2026 (docs/ia-multimedia/00-ADR-proveedores-ia-multimedia.md); en producción las
// reemplaza la tabla que la tarea diaria lee de la API de fal (HU-2003), así que nunca quedan fijas en el código.

/** Cómo cobra un endpoint: por imagen, por 1.000 caracteres, por segundo de salida, por minuto de audio o por pedido (HU-2010, música). */
export type UnidadTarifa = 'imagen' | 'mil_caracteres' | 'segundo' | 'minuto' | 'generacion';

export interface TarifaFal {
  endpoint: string;
  unidad: UnidadTarifa;
  precioUsd: number;
  /** Las imágenes en 4K cuestan el doble (Nano Banana Pro). */
  factor4K?: number;
}

/** Referencia de diciembre de 2026. La tarea de HU-2003 las actualiza desde la API de fal. */
export const TARIFAS_FAL_REFERENCIA: TarifaFal[] = [
  { endpoint: 'fal-ai/nano-banana-pro/edit', unidad: 'imagen', precioUsd: 0.15, factor4K: 2 },
  { endpoint: 'fal-ai/nano-banana-pro', unidad: 'imagen', precioUsd: 0.15, factor4K: 2 },
  { endpoint: 'elevenlabs/tts/eleven-v4', unidad: 'mil_caracteres', precioUsd: 0.08 },
  { endpoint: 'fal-ai/elevenlabs/speech-to-text/scribe-v2', unidad: 'minuto', precioUsd: 0.008 },
  { endpoint: 'fal-ai/elevenlabs/sound-effects/v2', unidad: 'segundo', precioUsd: 0.002 },
  // HU-2010 · Música de la biblioteca (SUP-422: endpoints y precios de la documentación de fal, sin verificar con llave).
  { endpoint: 'fal-ai/minimax-music/v2', unidad: 'generacion', precioUsd: 0.03 },
  { endpoint: 'fal-ai/stable-audio-25/text-to-audio', unidad: 'generacion', precioUsd: 0.2 },
  { endpoint: 'fal-ai/kling-video/ai-avatar/v2/pro', unidad: 'segundo', precioUsd: 0.115 },
  { endpoint: 'fal-ai/kling-video/ai-avatar/v2/standard', unidad: 'segundo', precioUsd: 0.0562 },
  // HU-2016 · Diseñador de voces (SUP-428: precio de la documentación de fal, sin verificar con llave).
  { endpoint: 'fal-ai/elevenlabs/text-to-voice/design/eleven-v3', unidad: 'mil_caracteres', precioUsd: 0.1 },
];

const redondear = (n: number) => Math.round(n * 10_000) / 10_000;

/** Segundos de un audio o video de la salida, si fal los informa (`duration`, `audio.duration`, `video.duration`). */
function segundosDeSalida(salida: Record<string, unknown> | null, entrada: Record<string, unknown>): number {
  const de = (o: unknown) => (o && typeof o === 'object' && typeof (o as { duration?: unknown }).duration === 'number' ? (o as { duration: number }).duration : null);
  return de(salida) ?? de(salida?.video) ?? de(salida?.audio) ?? (typeof entrada.duration === 'number' ? entrada.duration : typeof entrada.duration_seconds === 'number' ? entrada.duration_seconds : typeof entrada.duracionSeg === 'number' ? entrada.duracionSeg : 0);
}

/**
 * Unidades que cobra la petición según su tarifa: imágenes generadas, miles de caracteres del texto enviado, segundos o
 * minutos de la salida. `segundosMedidos` permite pasar la duración medida del archivo cuando fal no la informa.
 */
export function unidadesFal(t: TarifaFal, entrada: Record<string, unknown>, salida: unknown, segundosMedidos?: number): number {
  const s = salida && typeof salida === 'object' ? (salida as Record<string, unknown>) : null;
  switch (t.unidad) {
    case 'imagen': {
      const n = Array.isArray(s?.images) ? s.images.length : s?.image ? 1 : Number(entrada.num_images ?? 1);
      return n * (t.factor4K && String(entrada.resolution ?? '').toUpperCase() === '4K' ? t.factor4K : 1);
    }
    case 'mil_caracteres':
      return String(entrada.text ?? '').length / 1000;
    case 'segundo':
      return segundosMedidos ?? segundosDeSalida(s, entrada);
    case 'minuto':
      return (segundosMedidos ?? segundosDeSalida(s, entrada)) / 60;
    case 'generacion':
      return 1;
  }
}

/**
 * Costo estimado en USD de una petición: unidades × precio. Sin tarifa conocida para el endpoint devuelve null: el
 * costo no se inventa, se registra 0 con la marca de estimado y se avisa (HU-2003).
 */
export function costoFal(endpoint: string, entrada: Record<string, unknown>, salida: unknown, tarifas: TarifaFal[] = TARIFAS_FAL_REFERENCIA, segundosMedidos?: number): number | null {
  const t = tarifas.find((x) => x.endpoint === endpoint);
  if (!t) return null;
  return redondear(unidadesFal(t, entrada, salida, segundosMedidos) * t.precioUsd);
}

// ---------- HU-2003 · Tarifas y uso desde la API de plataforma de fal ----------

/** API de plataforma de fal (tarifas y uso). La clave es la misma FAL_KEY. */
export const URL_API_PLATAFORMA_FAL = 'https://api.fal.ai/v1';

/** Tarifa leída de fal: la unidad tal como la informa fal y su equivalente en Aptio (null si no se reconoce). */
export interface TarifaLeidaFal { endpoint: string; unidadFal: string; unidad: UnidadTarifa | null; precioUsd: number; moneda: string }

/**
 * La unidad de fal en la de Aptio. fal informa la unidad como texto («image», «1k characters», «second», «minute»,
 * «megapixel»…); lo que no se reconoce queda en null y no se usa para el costo (se avisa para revisarlo a mano).
 */
export function unidadDesdeFal(unidad: string): UnidadTarifa | null {
  const u = unidad.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (/^(per )?(images?|imagen(es)?)$/.test(u)) return 'imagen';
  if (/^(per )?(1k|1 ?000|thousand|mil) (characters?|chars?|caracteres)$/.test(u)) return 'mil_caracteres';
  if (/^(per )?(seconds?|secs?|s|segundos?)$/.test(u)) return 'segundo';
  if (/^(per )?(minutes?|mins?|minutos?)$/.test(u)) return 'minuto';
  if (/^(per )?(generations?|requests?|generaci(o|ó)n(es)?)$/.test(u)) return 'generacion';
  return null;
}

/** Lee el cuerpo de `GET /models/pricing` (`{ prices: [{ endpoint_id, unit_price, unit, currency }] }`). */
export function leerTarifasApiFal(cuerpo: unknown): TarifaLeidaFal[] {
  const lista = cuerpo && typeof cuerpo === 'object' && Array.isArray((cuerpo as { prices?: unknown }).prices) ? (cuerpo as { prices: unknown[] }).prices : null;
  if (!lista) throw new Error('La respuesta de tarifas de fal no trae «prices»');
  const tarifas: TarifaLeidaFal[] = [];
  for (const x of lista) {
    if (!x || typeof x !== 'object') continue;
    const f = x as { endpoint_id?: unknown; unit_price?: unknown; unit?: unknown; currency?: unknown };
    const precio = Number(f.unit_price);
    if (typeof f.endpoint_id !== 'string' || !Number.isFinite(precio) || precio < 0) continue;
    const unidadFal = typeof f.unit === 'string' ? f.unit : '';
    tarifas.push({ endpoint: f.endpoint_id, unidadFal, unidad: unidadDesdeFal(unidadFal), precioUsd: precio, moneda: typeof f.currency === 'string' ? f.currency.toUpperCase() : 'USD' });
  }
  return tarifas;
}

type Fetch = typeof fetch;

async function pedirFal(ruta: string, o: { apiKey: string; fetch?: Fetch }): Promise<unknown> {
  const r = await (o.fetch ?? fetch)(`${URL_API_PLATAFORMA_FAL}${ruta}`, { headers: { Authorization: `Key ${o.apiKey}`, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`La API de plataforma de fal respondió ${r.status} en ${ruta.split('?')[0]}`);
  return r.json();
}

/** Las tarifas vigentes de los endpoints pedidos, de 50 en 50 (`endpoint_id` repetido en la consulta). */
export async function consultarTarifasFal(o: { apiKey: string; endpoints: string[]; fetch?: Fetch }): Promise<TarifaLeidaFal[]> {
  const todas: TarifaLeidaFal[] = [];
  for (let i = 0; i < o.endpoints.length; i += 50) {
    const q = o.endpoints.slice(i, i + 50).map((e) => `endpoint_id=${encodeURIComponent(e)}`).join('&');
    todas.push(...leerTarifasApiFal(await pedirFal(`/models/pricing?${q}`, o)));
  }
  return todas;
}

/**
 * Lee el cuerpo de `GET /models/usage`: suma el costo por endpoint de las filas que traen `endpoint_id` y `cost`
 * (en `time_series[].results[]` o en una lista plana `items`/`usage`). Si no reconoce la forma, error: la conciliación
 * no debe dar «sin diferencia» por no haber leído nada.
 */
export function leerUsoApiFal(cuerpo: unknown): Map<string, number> {
  if (!cuerpo || typeof cuerpo !== 'object') throw new Error('La respuesta de uso de fal no es un objeto');
  const c = cuerpo as { time_series?: unknown; items?: unknown; usage?: unknown };
  let filas: unknown[] | null = null;
  if (Array.isArray(c.time_series)) filas = c.time_series.flatMap((b) => (b && typeof b === 'object' && Array.isArray((b as { results?: unknown }).results) ? (b as { results: unknown[] }).results : []));
  else if (Array.isArray(c.items)) filas = c.items;
  else if (Array.isArray(c.usage)) filas = c.usage;
  if (!filas) throw new Error('La respuesta de uso de fal no trae «time_series», «items» ni «usage»');
  const total = new Map<string, number>();
  for (const x of filas) {
    if (!x || typeof x !== 'object') continue;
    const f = x as { endpoint_id?: unknown; cost?: unknown };
    const costo = Number(f.cost);
    if (typeof f.endpoint_id !== 'string' || !Number.isFinite(costo)) continue;
    total.set(f.endpoint_id, (total.get(f.endpoint_id) ?? 0) + costo);
  }
  return total;
}

/** El costo que fal informa por endpoint entre dos fechas. */
export async function consultarUsoFal(o: { apiKey: string; desde: Date; hasta: Date; fetch?: Fetch }): Promise<Map<string, number>> {
  const q = `start=${encodeURIComponent(o.desde.toISOString())}&end=${encodeURIComponent(o.hasta.toISOString())}&timeframe=day&expand=time_series`;
  return leerUsoApiFal(await pedirFal(`/models/usage?${q}`, o));
}

/** Diferencia relativa entre lo registrado y lo que informa el proveedor (0,05 = 5 %). Sin uso informado ni registrado, 0. */
export function diferenciaRelativa(registrado: number, informado: number): number {
  if (informado === 0) return registrado === 0 ? 0 : 1;
  return Math.abs(registrado - informado) / informado;
}

/** Umbral de la conciliación semanal: sobre el 5 % se avisa. */
export const UMBRAL_CONCILIACION = 0.05;

/**
 * Costo previsto de un conjunto de pedidos antes de empezar (pantallas × tarifa, caracteres × tarifa): se calcula con
 * las tarifas vigentes, así que una tarifa nueva cambia el previsto sin tocar código. Los endpoints sin tarifa se listan.
 */
export function costoPrevistoFal(pedidos: { endpoint: string; entrada: Record<string, unknown>; segundos?: number }[], tarifas: TarifaFal[]): { totalUsd: number; sinTarifa: string[] } {
  let total = 0;
  const sinTarifa = new Set<string>();
  for (const p of pedidos) {
    const c = costoFal(p.endpoint, p.entrada, null, tarifas, p.segundos);
    if (c === null) sinTarifa.add(p.endpoint);
    else total += c;
  }
  return { totalUsd: redondear(total), sinTarifa: [...sinTarifa] };
}
