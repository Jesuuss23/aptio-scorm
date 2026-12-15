/**
 * HU-2008 (ADR-025) · Tiempos por palabra a partir de la respuesta de ElevenLabs en fal (`elevenlabs/tts/eleven-v4`,
 * `fal-ai/elevenlabs/tts/eleven-v3`, `fal-ai/elevenlabs/tts/multilingual-v2`) con `timestamps: true`. Código del zip
 * (`docs/ia-multimedia/codigo/apps/worker/src/etapas/narracion/tiempos-voz.ts`).
 *
 * Formato medido en la prueba 3 (13/12/2026): `timestamps` es una lista de BLOQUES; cada bloque trae `characters`,
 * `character_start_times_seconds` y `character_end_times_seconds`. Los bloques NO coinciden con palabras (un bloque
 * puede cortar una palabra o un número a la mitad) y puede haber bloques vacíos. Al concatenar todos los caracteres se
 * obtiene el texto enviado, tal cual (sin normalizar números), a veces con un espacio inicial.
 *
 * Agregado en Aptio: la posición de cada palabra en el texto enviado, para devolver al subtítulo la palabra escrita
 * cuando el diccionario de pronunciación la cambió («EPP» se dice «e pe pe»), y la lectura de Scribe v2 (plan B).
 */

/** Una palabra con su inicio y su fin en segundos. */
export interface PalabraConTiempo {
  palabra: string;
  inicio: number;
  fin: number;
}

/** La palabra con su posición en el texto enviado (`desde` incluido, `hasta` excluido). */
export interface PalabraConPosicion extends PalabraConTiempo {
  desde: number;
  hasta: number;
}

/** Un reemplazo del diccionario de pronunciación: el rango del texto dicho que reemplaza a `escrito`. */
export interface RangoPronunciacion {
  desde: number;
  hasta: number;
  escrito: string;
}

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
    const n = b.characters?.length ?? 0;
    if (b.character_start_times_seconds?.length !== n || b.character_end_times_seconds?.length !== n) {
      throw new ErrorTiemposVoz(`bloque ${i}: listas de distinto largo`);
    }
    for (let k = 0; k < n; k++) {
      salida.push({ c: b.characters[k]!, inicio: b.character_start_times_seconds[k]!, fin: b.character_end_times_seconds[k]! });
    }
  });
  return salida;
}

/**
 * Las palabras con su tiempo y su posición en el texto enviado. Verifica que el texto que devuelve el modelo sea el
 * enviado: si no coincide, el subtítulo quedaría desalineado, así que lanza `ErrorTiemposVoz` y la etapa usa el plan B.
 */
export function palabrasConPosicion(bloques: BloqueTiempos[], textoEnviado: string): PalabraConPosicion[] {
  if (!Array.isArray(bloques)) throw new ErrorTiemposVoz('la voz no devolvió tiempos');
  const chars = aplanarBloques(bloques);
  const texto = chars.map((x) => x.c).join('');
  if (texto.trim() !== textoEnviado.trim()) {
    throw new ErrorTiemposVoz('el texto de los tiempos no coincide con el texto enviado');
  }
  // El modelo a veces agrega un espacio inicial: las posiciones se cuentan sobre el texto enviado.
  const corrimiento = texto.length - texto.trimStart().length - (textoEnviado.length - textoEnviado.trimStart().length);
  const palabras: PalabraConPosicion[] = [];
  for (const m of texto.matchAll(/\S+/g)) {
    const ini = m.index;
    const fin = ini + m[0].length - 1;
    palabras.push({ palabra: m[0], inicio: redondear(chars[ini]!.inicio), fin: redondear(chars[fin]!.fin), desde: ini - corrimiento, hasta: fin + 1 - corrimiento });
  }
  return palabras;
}

/** Convierte los bloques en palabras con tiempo (el contrato del zip). */
export function palabrasDesdeBloques(bloques: BloqueTiempos[], textoEnviado: string): PalabraConTiempo[] {
  return palabrasConPosicion(bloques, textoEnviado).map(({ palabra, inicio, fin }) => ({ palabra, inicio, fin }));
}

/**
 * Devuelve la palabra escrita donde el diccionario la cambió: las palabras dichas que caen en un rango se juntan en una
 * sola con el texto escrito, el inicio de la primera y el fin de la última. Lo que la palabra traía fuera del rango
 * (la puntuación de «pe.») se conserva.
 */
export function restaurarEscrito(palabras: PalabraConPosicion[], rangos: RangoPronunciacion[]): PalabraConTiempo[] {
  const ordenados = [...rangos].sort((a, b) => a.desde - b.desde);
  const salida: PalabraConTiempo[] = [];
  let i = 0;
  while (i < palabras.length) {
    const p = palabras[i]!;
    const r = ordenados.find((x) => p.desde < x.hasta && p.hasta > x.desde);
    if (!r) {
      salida.push({ palabra: p.palabra, inicio: p.inicio, fin: p.fin });
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < palabras.length && palabras[j + 1]!.desde < r.hasta) j++;
    const ultima = palabras[j]!;
    const antes = p.palabra.slice(0, Math.max(0, r.desde - p.desde));
    const despues = ultima.palabra.slice(Math.max(0, r.hasta - ultima.desde));
    salida.push({ palabra: `${antes}${r.escrito}${despues}`, inicio: p.inicio, fin: ultima.fin });
    i = j + 1;
  }
  return salida;
}

/** HU-2008 · Plan B: Scribe v2 en fal. Supuesto SUP-420: `words[]` con `text`, `start`, `end` y `type` («word» o «spacing»). */
export const MODELO_SCRIBE_V2 = 'fal-ai/elevenlabs/speech-to-text/scribe-v2';

/** Las palabras de la transcripción de Scribe v2 (sin los espacios ni los sonidos). */
export function palabrasDesdeScribe(salida: unknown): PalabraConTiempo[] {
  const words = (salida as { words?: unknown })?.words;
  if (!Array.isArray(words)) throw new ErrorTiemposVoz('Scribe v2 no devolvió palabras');
  return words
    .filter((w): w is { text: string; start: number; end: number; type?: string } => typeof w?.text === 'string' && typeof w.start === 'number' && typeof w.end === 'number')
    .filter((w) => (w.type ?? 'word') === 'word' && w.text.trim())
    .map((w) => ({ palabra: w.text.trim(), inicio: redondear(w.start), fin: redondear(w.end) }));
}

/** Los tiempos llegan con ruido de coma flotante (p. ej. 1.6800000000000002). */
function redondear(s: number): number {
  return Math.round(s * 1000) / 1000;
}

/**
 * Pone los tiempos de una transcripción sobre las palabras del texto enviado, una a una. Así el subtítulo muestra el
 * guion (y no lo que entendió el transcriptor) y el diccionario se puede deshacer igual. Si no tienen la misma cantidad
 * de palabras, no se puede alinear sin adivinar: lanza `ErrorTiemposVoz`.
 */
export function posicionarPalabras(textoEnviado: string, transcritas: PalabraConTiempo[]): PalabraConPosicion[] {
  const escritas = [...textoEnviado.matchAll(/\S+/g)];
  if (escritas.length !== transcritas.length) {
    throw new ErrorTiemposVoz(`la transcripción tiene ${transcritas.length} palabras y el texto enviado ${escritas.length}`);
  }
  return escritas.map((m, i) => ({ palabra: m[0], inicio: transcritas[i]!.inicio, fin: transcritas[i]!.fin, desde: m.index, hasta: m.index + m[0].length }));
}
