// HU-2002 y HU-2003 (ADR-025) · Costo de cada petición a fal: unidades × precio unitario. Las tarifas de referencia son
// las medidas en diciembre de 2026 (docs/ia-multimedia/00-ADR-proveedores-ia-multimedia.md); en producción las
// reemplaza la tabla que la tarea diaria lee de la API de fal (HU-2003), así que nunca quedan fijas en el código.

/** Cómo cobra un endpoint: por imagen, por 1.000 caracteres, por segundo de salida o por minuto de audio. */
export type UnidadTarifa = 'imagen' | 'mil_caracteres' | 'segundo' | 'minuto';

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
  { endpoint: 'fal-ai/kling-video/ai-avatar/v2/pro', unidad: 'segundo', precioUsd: 0.115 },
  { endpoint: 'fal-ai/kling-video/ai-avatar/v2/standard', unidad: 'segundo', precioUsd: 0.0562 },
];

const redondear = (n: number) => Math.round(n * 10_000) / 10_000;

/** Segundos de un audio o video de la salida, si fal los informa (`duration`, `audio.duration`, `video.duration`). */
function segundosDeSalida(salida: Record<string, unknown> | null, entrada: Record<string, unknown>): number {
  const de = (o: unknown) => (o && typeof o === 'object' && typeof (o as { duration?: unknown }).duration === 'number' ? (o as { duration: number }).duration : null);
  return de(salida) ?? de(salida?.video) ?? de(salida?.audio) ?? (typeof entrada.duration === 'number' ? entrada.duration : typeof entrada.duracionSeg === 'number' ? entrada.duracionSeg : 0);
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
