/**
 * Tiempos por palabra a partir de la respuesta de ElevenLabs en fal
 * (`elevenlabs/tts/eleven-v4`, `fal-ai/elevenlabs/tts/eleven-v3`,
 * `fal-ai/elevenlabs/tts/multilingual-v2`) con `timestamps: true`.
 *
 * Formato medido en la prueba 3 (13/12/2026): `timestamps` es una lista de
 * BLOQUES; cada bloque trae `characters`, `character_start_times_seconds` y
 * `character_end_times_seconds`. Los bloques NO coinciden con palabras (un
 * bloque puede cortar una palabra o un número a la mitad) y puede haber
 * bloques vacíos. Al concatenar todos los caracteres se obtiene el texto
 * enviado, tal cual (sin normalizar números), a veces con un espacio inicial.
 */
import type { PalabraConTiempo } from '../../conexiones/proveedores';

export interface BloqueTiempos {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

export interface CaracterConTiempo {
  c: string;
  inicio: number;
  fin: number;
}

export class ErrorTiemposVoz extends Error {}

/** Aplana los bloques en una sola lista de caracteres con su tiempo. */
export function aplanarBloques(bloques: BloqueTiempos[]): CaracterConTiempo[] {
  const salida: CaracterConTiempo[] = [];
  bloques.forEach((b, i) => {
    const n = b.characters.length;
    if (b.character_start_times_seconds.length !== n || b.character_end_times_seconds.length !== n) {
      throw new ErrorTiemposVoz(`bloque ${i}: listas de distinto largo`);
    }
    for (let k = 0; k < n; k++) {
      salida.push({
        c: b.characters[k]!,
        inicio: b.character_start_times_seconds[k]!,
        fin: b.character_end_times_seconds[k]!,
      });
    }
  });
  return salida;
}

/**
 * Convierte los bloques en palabras con tiempo. Verifica que el texto que
 * devuelve el modelo sea el enviado: si no coincide, el subtítulo quedaría
 * desalineado, así que se lanza un error y el ejecutor usa el plan B
 * (transcripción con Scribe v2).
 */
export function palabrasDesdeBloques(bloques: BloqueTiempos[], textoEnviado: string): PalabraConTiempo[] {
  const chars = aplanarBloques(bloques);
  const texto = chars.map((x) => x.c).join('');
  if (texto.trim() !== textoEnviado.trim()) {
    throw new ErrorTiemposVoz('el texto de los tiempos no coincide con el texto enviado');
  }
  const palabras: PalabraConTiempo[] = [];
  for (const m of texto.matchAll(/\S+/g)) {
    const ini = m.index;
    const fin = ini + m[0].length - 1;
    palabras.push({ palabra: m[0], inicio: redondear(chars[ini]!.inicio), fin: redondear(chars[fin]!.fin) });
  }
  return palabras;
}

/** Los tiempos llegan con ruido de coma flotante (p. ej. 1.6800000000000002). */
function redondear(s: number): number {
  return Math.round(s * 1000) / 1000;
}
