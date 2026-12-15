// HU-2008 (ADR-025) · Plan B de los subtítulos: si la voz no trajo tiempos o su texto no coincide con el enviado, se
// transcribe el audio generado con ElevenLabs Scribe v2 en fal (US$ 0,008 por minuto, tiempos por palabra). No se usa la
// alineación forzada de fal: cobra la hora completa aunque el audio dure un minuto (`04-videos-audio-voz.md`, apartado 3).
import type { ClienteFal } from '../fal/cliente.js';
import { ErrorTiemposVoz, MODELO_SCRIBE_V2, type PalabraConTiempo, palabrasDesdeScribe } from './tiempos-voz.js';

/** US$ por minuto de audio transcrito. */
export const TARIFA_SCRIBE_V2_USD_MINUTO = 0.008;

export function costoScribe(duracionMs: number): number {
  return Math.round((duracionMs / 60_000) * TARIFA_SCRIBE_V2_USD_MINUTO * 10_000) / 10_000;
}

export interface Transcripcion {
  palabras: PalabraConTiempo[];
  requestId: string;
  endpoint: string;
  entrada: Record<string, unknown>;
}

/** Transcribe un audio (URL firmada del almacén propio) y espera el resultado consultando la cola. */
export async function transcribirScribe(audioUrl: string, idioma: 'es' | 'en', o: { cliente: ClienteFal; intervaloMs?: number; esperaMaxMs?: number }): Promise<Transcripcion> {
  const entrada = { audio_url: audioUrl, language_code: idioma === 'es' ? 'spa' : 'eng', tag_audio_events: false, diarize: false };
  const limite = Date.now() + (o.esperaMaxMs ?? 2 * 60_000);
  const { requestId } = await o.cliente.enviar(MODELO_SCRIBE_V2, entrada);
  while ((await o.cliente.estado(MODELO_SCRIBE_V2, requestId)) !== 'COMPLETADA') {
    if (Date.now() > limite) throw new ErrorTiemposVoz('Scribe v2 no terminó a tiempo');
    await new Promise((r) => setTimeout(r, o.intervaloMs ?? 2000));
  }
  const palabras = palabrasDesdeScribe(await o.cliente.resultado(MODELO_SCRIBE_V2, requestId));
  return { palabras, requestId, endpoint: MODELO_SCRIBE_V2, entrada };
}
