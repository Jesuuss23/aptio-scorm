import { createHash } from 'node:crypto';
import { archivosDeSalidaFal, type ClienteFal, clasificarErrorFal, clienteFalSdk } from './fal/cliente.js';

// Proveedores de voz (ADR-010, decisión 8): Google Text-to-Speech por defecto. Aquí solo la síntesis de una
// muestra; la narración completa, la boca y los subtítulos llegan con M07 (S4).

export interface PedidoVoz {
  ssml: string;
  idioma: 'es' | 'en';
  voz: string;
  velocidad?: number;
  /** HU-1304 · Proveedor de la voz (`google` si falta) y, en ElevenLabs, el modelo de la conexión. */
  proveedor?: string;
  modelo?: string;
}

export interface AudioVoz {
  audio: Uint8Array;
  mime: string;
  proveedor: string;
  modelo: string;
  caracteres: number;
  simulada: boolean;
  /** HU-2007 · Eleven v4: la petición a fal (para el registro y la conciliación) y los tiempos por carácter en bloques. */
  fal?: { requestId: string; endpoint: string; entrada: Record<string, unknown> };
  tiempos?: unknown[];
}

export class VozNoDisponible extends Error {}
/** HU-2007 · La voz ya no existe o no está disponible (su dueño la retiró): se pasa a la siguiente del kit. */
export class VozRetirada extends Error {}

/** Código de idioma de la voz: «es-US-Neural2-A» → «es-US». */
export function idiomaDeVoz(voz: string, idioma: 'es' | 'en'): string {
  const m = /^([a-z]{2,3}-[A-Z]{2})-/.exec(voz);
  return m ? m[1]! : idioma === 'es' ? 'es-US' : 'en-US';
}

/** Google Cloud Text-to-Speech, API REST v1 `text:synthesize` con clave de API. */
export async function sintetizarGoogle(pedido: PedidoVoz, opciones: { apiKey: string; fetch?: typeof fetch }): Promise<AudioVoz> {
  const f = opciones.fetch ?? fetch;
  const r = await f(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(opciones.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { ssml: pedido.ssml },
      voice: { languageCode: idiomaDeVoz(pedido.voz, pedido.idioma), name: pedido.voz },
      audioConfig: { audioEncoding: 'MP3', speakingRate: pedido.velocidad ?? 1 },
    }),
  });
  if (!r.ok) throw new VozNoDisponible(`Google Text-to-Speech respondió ${r.status}`);
  const cuerpo = (await r.json()) as { audioContent?: string };
  if (!cuerpo.audioContent) throw new VozNoDisponible('Google Text-to-Speech no devolvió audio');
  return {
    audio: Uint8Array.from(Buffer.from(cuerpo.audioContent, 'base64')),
    mime: 'audio/mpeg', proveedor: 'google', modelo: pedido.voz, caracteres: pedido.ssml.length, simulada: false,
  };
}

/** Modelo de ElevenLabs cuando la conexión no indica otro (habla español e inglés). */
export const MODELO_ELEVENLABS = 'eleven_multilingual_v2';

/**
 * HU-1304 · ElevenLabs, API REST v1 `text-to-speech/{voice_id}` con la clave en `xi-api-key`. No lee SSML: recibe el
 * texto que se dice, con el diccionario del cliente ya aplicado (los alias de `<sub>`). Probado con `fetch` simulado
 * hasta tener una clave real (supuesto del ESTADO).
 */
export async function sintetizarElevenLabs(pedido: PedidoVoz, opciones: { apiKey: string; fetch?: typeof fetch }): Promise<AudioVoz> {
  const f = opciones.fetch ?? fetch;
  const texto = textoHablado(pedido.ssml);
  const modelo = pedido.modelo || MODELO_ELEVENLABS;
  const r = await f(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(pedido.voz)}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg', 'xi-api-key': opciones.apiKey },
    body: JSON.stringify({ text: texto, model_id: modelo, ...(pedido.velocidad && pedido.velocidad !== 1 ? { voice_settings: { speed: pedido.velocidad } } : {}) }),
  });
  if (!r.ok) throw new VozNoDisponible(`ElevenLabs respondió ${r.status}`);
  const audio = new Uint8Array(await r.arrayBuffer());
  if (!audio.byteLength) throw new VozNoDisponible('ElevenLabs no devolvió audio');
  return { audio, mime: 'audio/mpeg', proveedor: 'elevenlabs', modelo, caracteres: texto.length, simulada: false };
}

/** Milisegundos por carácter de la voz simulada: la misma cuenta que el caso LOTO grabado (`06-voz-es.json`). */
export const MS_POR_CARACTER_SIMULADO = 65;

/** Lo que dirá la voz, sin etiquetas SSML (el alias de `<sub>` reemplaza al texto escrito). */
export function textoHablado(ssml: string): string {
  return ssml
    .replace(/<sub\s+alias="([^"]*)"\s*>[\s\S]*?<\/sub>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .trim();
}

/**
 * Modo simulado: silencio en WAV (8 kHz, 8 bits) con la duración que tendría la voz (65 ms por carácter, mínimo medio
 * segundo), para probar el flujo sin proveedor ni costo. Es determinista: el mismo texto da el mismo audio.
 */
export function vozSimulada(pedido: PedidoVoz): AudioVoz {
  const ms = Math.max(500, Math.round(textoHablado(pedido.ssml).length * MS_POR_CARACTER_SIMULADO / (pedido.velocidad ?? 1)));
  const muestras = Math.round((8000 * ms) / 1000);
  const datos = new Uint8Array(44 + muestras);
  const v = new DataView(datos.buffer);
  const texto = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  texto(0, 'RIFF'); v.setUint32(4, 36 + muestras, true); texto(8, 'WAVE'); texto(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); texto(36, 'data'); v.setUint32(40, muestras, true);
  datos.fill(128, 44);
  return { audio: datos, mime: 'audio/wav', proveedor: 'simulado', modelo: pedido.voz, caracteres: pedido.ssml.length, simulada: true };
}

// ---------- Duración del audio (HU-0701): la da el archivo, no una estimación ----------

const KBPS_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const KBPS_MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const HZ: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/** Duración en ms de un MP3 (capa III) sumando sus cuadros; salta la etiqueta ID3v2. null si no hay cuadros. */
function duracionMp3(b: Uint8Array): number | null {
  let i = 0;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 && b.length > 10) {
    i = 10 + (((b[6]! & 0x7f) << 21) | ((b[7]! & 0x7f) << 14) | ((b[8]! & 0x7f) << 7) | (b[9]! & 0x7f));
  }
  let segundos = 0;
  let cuadros = 0;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff || (b[i + 1]! & 0xe0) !== 0xe0) {
      i++;
      continue;
    }
    const version = (b[i + 1]! >> 3) & 0x03; // 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
    const capa = (b[i + 1]! >> 1) & 0x03; // 1 = capa III
    const indiceBitrate = (b[i + 2]! >> 4) & 0x0f;
    const indiceHz = (b[i + 2]! >> 2) & 0x03;
    const relleno = (b[i + 2]! >> 1) & 0x01;
    const hz = HZ[version]?.[indiceHz];
    const kbps = (version === 3 ? KBPS_MPEG1_L3 : KBPS_MPEG2_L3)[indiceBitrate];
    if (capa !== 1 || !hz || !kbps) {
      i++;
      continue;
    }
    const muestras = version === 3 ? 1152 : 576;
    const largo = Math.floor(((muestras / 8) * kbps * 1000) / hz) + relleno;
    segundos += muestras / hz;
    cuadros++;
    i += largo;
  }
  return cuadros ? Math.round(segundos * 1000) : null;
}

/** Duración en ms de un WAV PCM: bytes de datos / bytes por segundo. */
function duracionWav(b: Uint8Array): number | null {
  if (b.length < 44) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const porSegundo = v.getUint32(28, true);
  let i = 12;
  while (i + 8 <= b.length) {
    const id = String.fromCharCode(b[i]!, b[i + 1]!, b[i + 2]!, b[i + 3]!);
    const largo = v.getUint32(i + 4, true);
    if (id === 'data') return porSegundo ? Math.round((Math.min(largo, b.length - i - 8) / porSegundo) * 1000) : null;
    i += 8 + largo + (largo % 2);
  }
  return null;
}

/** Duración en ms de un audio MP3 o WAV; null si el formato no se reconoce. */
export function duracionAudio(audio: Uint8Array, mime: string): number | null {
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return duracionWav(audio);
  if (mime === 'audio/mpeg') return duracionMp3(audio);
  return null;
}

// ---------- Costo (decisión 12) ----------

/**
 * USD por millón de caracteres de Google Text-to-Speech por familia de voz (HU-2020, consultado el 29-12-2026 en
 * https://cloud.google.com/text-to-speech/pricing). No descuenta el tramo gratuito del mes. La misma tabla está en
 * `@aptio/schema/video-corto`.
 */
export const TARIFA_VOZ_USD_MILLON = { 'Chirp3-HD': 30, Neural2: 16, Wavenet: 4, Standard: 4, Studio: 160, otra: 16 } as const;

/** USD por millón de caracteres de ElevenLabs Multilingual v2 (HU-2020, consultado el 29-12-2026 en https://elevenlabs.io/pricing/api). */
export const TARIFA_ELEVENLABS_USD_MILLON = 80;
/** HU-2007 · Eleven v4 en fal: US$ 0,08 por cada 1.000 caracteres (medido en la prueba 3). */
export const TARIFA_ELEVEN_V4_USD_MILLON = 80;

export function costoVoz(caracteres: number, voz: string, proveedor: string): number {
  if (proveedor === 'simulado') return 0;
  if (proveedor === 'elevenlabs') return Math.round((caracteres / 1_000_000) * TARIFA_ELEVENLABS_USD_MILLON * 1_000_000) / 1_000_000;
  if (proveedor === 'eleven-v4') return Math.round((caracteres / 1_000_000) * TARIFA_ELEVEN_V4_USD_MILLON * 1_000_000) / 1_000_000;
  const familia = (['Chirp3-HD', 'Neural2', 'Wavenet', 'Standard', 'Studio'] as const).find((f) => voz.includes(f)) ?? 'otra';
  const tarifa = TARIFA_VOZ_USD_MILLON[familia];
  return Math.round((caracteres / 1_000_000) * tarifa * 1_000_000) / 1_000_000;
}

export type Sintetizador = (pedido: PedidoVoz) => Promise<AudioVoz>;

/** HU-2007 · Endpoint de Eleven v4 en fal. */
export const MODELO_ELEVEN_V4 = 'elevenlabs/tts/eleven-v4';

/**
 * La entrada que se envía siempre a Eleven v4 (`04-videos-audio-voz.md`, apartado 2): los valores probados. SUP-458 · Sin
 * `speed`: el esquema del endpoint no tiene velocidad de lectura; el ritmo de los cursos se aplica después (`conRitmo`).
 */
export function entradaElevenV4(texto: string, voz: string, idioma: 'es' | 'en'): Record<string, unknown> {
  return {
    text: texto, voice: voz, stability: 0.5, similarity_boost: 0.75, language_code: idioma, timestamps: true,
    apply_text_normalization: 'auto', output_format: 'mp3_44100_128', enable_safety_checker: true,
  };
}

/**
 * HU-2007 (ADR-025) · Eleven v4 por la cola de fal: una petición por narración (nunca llega al límite de 5.000
 * caracteres), con el diccionario ya aplicado (los alias de `<sub>`), los parámetros probados y los tiempos por carácter.
 * Espera consultando la cola y descarga el MP3 (en fal caduca a las 24 h). Una voz inexistente es `VozRetirada`; un
 * error temporal, `VozNoDisponible`; un rechazo de contenido o de parámetros, `Error` (no se reintenta igual).
 */
export async function sintetizarElevenV4(
  pedido: PedidoVoz,
  o: { cliente: ClienteFal; intervaloMs?: number; esperaMaxMs?: number; descargar?: (url: string) => Promise<Uint8Array> },
): Promise<AudioVoz> {
  const texto = textoHablado(pedido.ssml);
  const entrada = entradaElevenV4(texto, pedido.voz, pedido.idioma);
  const limite = Date.now() + (o.esperaMaxMs ?? 3 * 60_000);
  let requestId: string;
  let salida: unknown;
  try {
    requestId = (await o.cliente.enviar(MODELO_ELEVEN_V4, entrada)).requestId;
    while ((await o.cliente.estado(MODELO_ELEVEN_V4, requestId)) !== 'COMPLETADA') {
      if (Date.now() > limite) throw new VozNoDisponible('Eleven v4 no terminó a tiempo: tiempo agotado');
      await new Promise((r) => setTimeout(r, o.intervaloMs ?? 2000));
    }
    salida = await o.cliente.resultado(MODELO_ELEVEN_V4, requestId);
  } catch (e) {
    if (e instanceof VozNoDisponible) throw e;
    const tipo = clasificarErrorFal(e);
    const mensaje = e instanceof Error ? e.message : String(e);
    // Supuesto SUP-419: fal responde 400, 404 o 422 con un mensaje sobre la voz cuando su dueño la retiró.
    const estado = (e as { status?: number }).status;
    if ((tipo === 'validacion' || estado === 404) && /voice|voz/i.test(mensaje)) throw new VozRetirada(`La voz ${pedido.voz} no está disponible: ${mensaje}`);
    if (tipo === 'contenido') throw new Error(`El filtro de contenido de Eleven v4 rechazó la narración: ${mensaje}`);
    if (tipo === 'validacion') throw new Error(`Eleven v4 rechazó los parámetros: ${mensaje}`);
    throw new VozNoDisponible(`Eleven v4 no respondió: ${mensaje}`);
  }
  const archivo = archivosDeSalidaFal(salida).find((a) => a.tipo === 'audio');
  if (!archivo) throw new VozNoDisponible('Eleven v4 no devolvió audio');
  const descargar = o.descargar ?? (async (url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new VozNoDisponible(`No se pudo descargar la narración de fal (${r.status})`);
    return new Uint8Array(await r.arrayBuffer());
  });
  const audio = await descargar(archivo.url);
  if (!audio.byteLength) throw new VozNoDisponible('Eleven v4 no devolvió audio');
  const tiempos = (salida as { timestamps?: unknown[] }).timestamps;
  return {
    audio, mime: archivo.mime || 'audio/mpeg', proveedor: 'eleven-v4', modelo: MODELO_ELEVEN_V4, caracteres: texto.length, simulada: o.cliente.nombre === 'simulado',
    fal: { requestId, endpoint: MODELO_ELEVEN_V4, entrada }, ...(Array.isArray(tiempos) ? { tiempos } : {}),
  };
}

/** Los límites del cambio de ritmo: fuera de ellos la voz deja de sonar natural. */
export const RITMO_VOZ = { minimo: 0.7, maximo: 1.3 } as const;
const tiemposDeBloque = ['character_start_times_seconds', 'character_end_times_seconds'] as const;

/** Los tiempos por carácter de Eleven v4 tras cambiar el ritmo: a 0,9 todo ocurre un 11 % más tarde. */
export function escalarTiempos(tiempos: unknown[], velocidad: number): unknown[] {
  return tiempos.map((b) => {
    if (!b || typeof b !== 'object') return b;
    const copia = { ...(b as Record<string, unknown>) };
    for (const k of tiemposDeBloque) if (Array.isArray(copia[k])) copia[k] = (copia[k] as unknown[]).map((t) => (typeof t === 'number' ? Math.round((t / velocidad) * 1000) / 1000 : t));
    return copia;
  });
}

/**
 * SUP-458 · El ritmo de la narración de Eleven v4, que no tiene velocidad de lectura: el audio ya sintetizado se
 * alarga o acorta sin cambiar el tono (`cambiarRitmo`, ffmpeg en el worker) y sus tiempos por carácter se escalan igual,
 * para que los subtítulos sigan calzando. Los demás proveedores reciben la velocidad en su propia petición.
 */
export function conRitmo(sintetizar: Sintetizador, cambiarRitmo: (audio: Uint8Array, velocidad: number) => Promise<Uint8Array>): Sintetizador {
  return async (pedido) => {
    const r = await sintetizar(pedido);
    const velocidad = Math.min(RITMO_VOZ.maximo, Math.max(RITMO_VOZ.minimo, pedido.velocidad ?? 1));
    if (r.proveedor !== 'eleven-v4' || r.simulada || Math.abs(velocidad - 1) < 0.005) return r;
    return { ...r, audio: await cambiarRitmo(r.audio, velocidad), mime: 'audio/mpeg', ...(r.tiempos ? { tiempos: escalarTiempos(r.tiempos, velocidad) } : {}) };
  };
}

/** Licencia que guarda el recurso de audio según el proveedor (ADR-010). */
export function licenciaVoz(proveedor: string): string {
  if (proveedor === 'simulado') return 'Audio simulado de prueba';
  if (proveedor === 'elevenlabs') return 'ElevenLabs · uso comercial (plan de pago)';
  if (proveedor === 'eleven-v4') return 'ElevenLabs Eleven v4 en fal.ai · uso comercial (plan de pago)';
  return 'Google Cloud Text-to-Speech · uso comercial (servicio de pago)';
}

/**
 * El sintetizador del entorno: simulado por defecto; en modo real, según el proveedor del pedido, Google con
 * `GOOGLE_TTS_API_KEY` o ElevenLabs con `ELEVENLABS_API_KEY`. La clave se lee en cada pedido (nunca se guarda).
 */
export function sintetizadorDesdeEntorno(env: NodeJS.ProcessEnv, opciones: { fetch?: typeof fetch } = {}): Sintetizador {
  if ((env.PROVEEDORES_MODO ?? 'simulado') === 'simulado') return async (p) => vozSimulada(p);
  return async (p) => {
    // HU-2007 · Eleven v4 por fal, con la FAL_KEY leída en cada pedido.
    if (p.proveedor === 'eleven-v4') {
      if (!env.FAL_KEY) throw new VozNoDisponible('La voz Eleven v4 no está configurada en este entorno (FAL_KEY)');
      return sintetizarElevenV4(p, { cliente: clienteFalSdk({ apiKey: env.FAL_KEY, ...(opciones.fetch ? { fetch: opciones.fetch } : {}) }) });
    }
    if (p.proveedor === 'elevenlabs') {
      const apiKey = env.ELEVENLABS_API_KEY;
      if (!apiKey) throw new VozNoDisponible('La voz de ElevenLabs no está configurada en este entorno (ELEVENLABS_API_KEY)');
      return sintetizarElevenLabs(p, { apiKey, ...opciones });
    }
    const apiKey = env.GOOGLE_TTS_API_KEY;
    if (!apiKey) throw new VozNoDisponible('La voz de Google no está configurada en este entorno (GOOGLE_TTS_API_KEY)');
    return sintetizarGoogle(p, { apiKey, ...opciones });
  };
}

/**
 * RN-07-1 · Hash que liga el audio a lo que se dijo: texto, voz, velocidad y los términos del diccionario aplicados
 * («LOTO=lo-to»). Si cualquiera cambia, la narración queda desactualizada (HU-0703). Sin términos da lo mismo que el
 * hash que guarda la etapa 4.
 */
export function hashNarracion(texto: string, voz: string, velocidad = 1, pronunciaciones: { escrito: string; pronunciado: string }[] = []): string {
  const terminos = pronunciaciones.map((t) => `${t.escrito.trim().toLocaleLowerCase('es')}=${t.pronunciado.trim()}`).sort();
  return createHash('sha256').update(`${texto}|${voz}|${velocidad}${terminos.length ? `|${terminos.join(';')}` : ''}`).digest('hex');
}
