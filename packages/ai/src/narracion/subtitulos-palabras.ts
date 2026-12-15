/**
 * HU-2008 (ADR-025) · Segmentación de subtítulos a partir de palabras con tiempo, y salida WebVTT. Código del zip
 * (`docs/ia-multimedia/codigo/apps/worker/src/etapas/narracion/subtitulos.ts`); reglas en
 * `docs/ia-multimedia/04-videos-audio-voz.md`, apartado 3.
 */
import type { Subtitulo as SubtituloVtt } from '../subtitulos.js';
import type { PalabraConTiempo } from './tiempos-voz.js';

export interface ReglasSubtitulos {
  maxLineas: number;
  maxCaracteresLinea: number;
  /** Segundos. */
  duracionMin: number;
  duracionMax: number;
}

export const REGLAS_HORIZONTAL: ReglasSubtitulos = { maxLineas: 2, maxCaracteresLinea: 42, duracionMin: 1, duracionMax: 6 };
export const REGLAS_VERTICAL: ReglasSubtitulos = { maxLineas: 1, maxCaracteresLinea: 28, duracionMin: 0.6, duracionMax: 3 };

export interface TramoSubtitulo {
  inicio: number;
  fin: number;
  lineas: string[];
  /** Índices (en la lista de palabras) de la primera y la última palabra. */
  desde: number;
  hasta: number;
}

const FIN_FRASE = /[.!?…]["»”)]?$/;
const PAUSA = /[,;:]["»”)]?$/;
/** Tokens que no se separan de un número anterior: «40 %», «25 kg», «30 °C». */
const UNIDAD = /^(%|‰|°[CF]?|º|kg|g|mg|t|mm|cm|m|km|ha|l|ml|m2|m²|m3|m³|h|min|s)[.,;:!?)]*$/i;
const NUMERO = /^[\d.,]+$/;
/** Palabras que no deben quedar al final de un subtítulo (se van con la siguiente). */
const NO_FINAL = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'a', 'al', 'en', 'y', 'o', 'que', 'su', 'sus', 'con', 'por', 'para']);

function unidaConAnterior(palabras: PalabraConTiempo[], i: number): boolean {
  return i > 0 && UNIDAD.test(palabras[i]!.palabra) && NUMERO.test(palabras[i - 1]!.palabra);
}

function largo(palabras: PalabraConTiempo[], desde: number, hasta: number): number {
  let n = 0;
  for (let i = desde; i <= hasta; i++) n += palabras[i]!.palabra.length + (i > desde ? 1 : 0);
  return n;
}

/** ¿Se puede cortar después de la palabra `i`? */
function corteValido(palabras: PalabraConTiempo[], i: number): boolean {
  if (i + 1 < palabras.length && unidaConAnterior(palabras, i + 1)) return false;
  return true;
}

/** Puntaje de un corte después de `i` (más alto = mejor). */
function calidadCorte(palabras: PalabraConTiempo[], i: number): number {
  const p = palabras[i]!.palabra;
  if (FIN_FRASE.test(p)) return 3;
  if (PAUSA.test(p)) return 2;
  if (NO_FINAL.has(p.toLowerCase())) return 0;
  return 1;
}

/** Reparte las palabras de un subtítulo en líneas equilibradas. */
function aLineas(palabras: PalabraConTiempo[], desde: number, hasta: number, r: ReglasSubtitulos): string[] {
  const todas = palabras.slice(desde, hasta + 1).map((p) => p.palabra);
  const unaLinea = todas.join(' ');
  if (r.maxLineas === 1 || unaLinea.length <= r.maxCaracteresLinea) return [unaLinea];
  let mejor: string[] = [unaLinea];
  let peor = Infinity;
  for (let k = 1; k < todas.length; k++) {
    const a = todas.slice(0, k).join(' ');
    const b = todas.slice(k).join(' ');
    // No dejar un número separado de su unidad entre líneas.
    if (unidaConAnterior(palabras, desde + k)) continue;
    const m = Math.max(a.length, b.length);
    if (m < peor) {
      peor = m;
      mejor = [a, b];
    }
  }
  return mejor;
}

export function segmentarSubtitulos(palabras: PalabraConTiempo[], r: ReglasSubtitulos = REGLAS_HORIZONTAL): TramoSubtitulo[] {
  const maxCaracteres = r.maxLineas * r.maxCaracteresLinea;
  const subs: TramoSubtitulo[] = [];
  let desde = 0;
  while (desde < palabras.length) {
    // 1) Extender mientras quepa en caracteres y duración.
    let hasta = desde;
    while (
      hasta + 1 < palabras.length &&
      largo(palabras, desde, hasta + 1) <= maxCaracteres &&
      palabras[hasta + 1]!.fin - palabras[desde]!.inicio <= r.duracionMax
    ) {
      hasta++;
      // Fin de frase con duración suficiente: cortar aquí aunque quepa más.
      if (FIN_FRASE.test(palabras[hasta]!.palabra) && palabras[hasta]!.fin - palabras[desde]!.inicio >= r.duracionMin) break;
    }
    // 2) Si no se llegó al final, buscar el mejor corte dentro del tramo.
    if (hasta + 1 < palabras.length && !FIN_FRASE.test(palabras[hasta]!.palabra)) {
      let mejorI = -1;
      let mejorQ = -1;
      for (let i = hasta; i >= desde; i--) {
        if (!corteValido(palabras, i)) continue;
        // Preferir cortes en la segunda mitad del tramo para no dejar subtítulos muy cortos.
        const enSegundaMitad = largo(palabras, desde, i) >= largo(palabras, desde, hasta) * 0.4 ? 1 : 0;
        const q = calidadCorte(palabras, i) * 2 + enSegundaMitad;
        if (q > mejorQ) {
          mejorQ = q;
          mejorI = i;
        }
      }
      if (mejorI >= desde) hasta = mejorI;
    }
    // 3) Un número nunca se separa de su unidad, aunque se pase un poco del límite.
    while (hasta + 1 < palabras.length && unidaConAnterior(palabras, hasta + 1)) hasta++;

    subs.push({ inicio: palabras[desde]!.inicio, fin: palabras[hasta]!.fin, lineas: aLineas(palabras, desde, hasta, r), desde, hasta });
    desde = hasta + 1;
  }
  // 4) Duración mínima: alargar el final sin pisar el siguiente.
  subs.forEach((s, i) => {
    const siguiente = subs[i + 1]?.inicio ?? Infinity;
    if (s.fin - s.inicio < r.duracionMin) s.fin = Math.min(s.inicio + r.duracionMin, siguiente);
  });
  return subs;
}

/** El texto viene del cliente o de la IA: se escapan los caracteres que WebVTT interpreta. */
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function tiempoVtt(seg: number): string {
  const ms = Math.round(seg * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = ms % 1000;
  const p = (n: number, d = 2) => String(n).padStart(d, '0');
  return `${p(h)}:${p(m)}:${p(s)}.${p(r, 3)}`;
}

/** WebVTT para accesibilidad (cursos SCORM y reproductor de video). `desfase` suma segundos (posición de la escena en el video). */
export function aWebVtt(subs: TramoSubtitulo[], desfase = 0): string {
  const cuerpo = subs
    .map((s) => `${tiempoVtt(s.inicio + desfase)} --> ${tiempoVtt(s.fin + desfase)}\n${s.lineas.map(escapar).join('\n')}`)
    .join('\n\n');
  return `WEBVTT\n\n${cuerpo}\n`;
}

/** Los tramos en el formato de `aVtt` (milisegundos, una línea por renglón), para guardar el WebVTT numerado del curso. */
export function aSubtitulosVtt(subs: TramoSubtitulo[]): SubtituloVtt[] {
  return subs.map((s) => ({ inicioMs: Math.round(s.inicio * 1000), finMs: Math.round(s.fin * 1000), texto: s.lineas.join('\n') }));
}
