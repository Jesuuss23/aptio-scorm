// HU-2008 · Tiempos por palabra y subtítulos (CP-238): las 13 pruebas del zip (node:test pasado a Vitest) con las
// respuestas reales de la prueba 3, más el diccionario de pronunciación y el plan B con Scribe v2.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
  aSubtitulosVtt, aVtt, type BloqueTiempos, ErrorTiemposVoz, type PalabraConTiempo, palabrasConPosicion, palabrasDesdeBloques, palabrasDesdeScribe, posicionarPalabras,
  REGLAS_HORIZONTAL, REGLAS_VERTICAL, restaurarEscrito, segmentarSubtitulos, aWebVtt,
} from '../src/index.js';

const TEXTO =
  'El maíz, Zea mays, necesita entre 500 y 800 milímetros de agua durante su ciclo. En la etapa de llenado del grano, una falta de agua puede reducir el rendimiento hasta en un 40 %. ¿Cómo evitarlo? Antes de subir a la escalera, revise que tenga tres puntos de apoyo y use siempre su EPP.';

function bloques(nombre: string): BloqueTiempos[] {
  return JSON.parse(readFileSync(new URL(`./fixtures/tiempos-voz/${nombre}`, import.meta.url), 'utf8')).timestamps;
}

for (const f of ['eleven-v4-aria.json', 'eleven-v3-aria.json', 'multilingual-v2-aria.json']) {
  test(`${f}: reconstruye las 55 palabras en orden y con tiempos crecientes`, () => {
    const p = palabrasDesdeBloques(bloques(f), TEXTO);
    expect(p.length).toBe(55);
    expect(p.map((x) => x.palabra).join(' ')).toBe(TEXTO);
    for (let i = 0; i < p.length; i++) {
      expect(p[i]!.fin >= p[i]!.inicio, `fin >= inicio en ${p[i]!.palabra}`).toBe(true);
      expect(i === 0 || p[i]!.inicio >= p[i - 1]!.fin - 1e-9, `orden en ${p[i]!.palabra}`).toBe(true);
    }
  });
}

test('eleven-v4: tiempos medidos de palabras clave', () => {
  const p = palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO);
  const buscar = (w: string) => p.find((x) => x.palabra === w)!;
  expect(buscar('¿Cómo')).toEqual({ palabra: '¿Cómo', inicio: 14.08, fin: 14.32 });
  expect(buscar('EPP.')).toEqual({ palabra: 'EPP.', inicio: 20.8, fin: 21.68 });
  // El número llega partido entre dos bloques («5» | «00»): se une igual.
  expect(buscar('500')).toEqual({ palabra: '500', inicio: 3.12, fin: 3.76 });
});

test('rechaza si el texto de los tiempos no es el enviado', () => {
  expect(() => palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO + ' Gracias.')).toThrow(ErrorTiemposVoz);
});

test('rechaza bloques con listas de distinto largo', () => {
  const malo: BloqueTiempos[] = [{ characters: ['a', 'b'], character_start_times_seconds: [0], character_end_times_seconds: [0.1, 0.2] }];
  expect(() => palabrasDesdeBloques(malo, 'ab')).toThrow(ErrorTiemposVoz);
});

test('acepta el espacio inicial que devuelve Multilingual v2 y los bloques vacíos de v3', () => {
  expect(() => palabrasDesdeBloques(bloques('multilingual-v2-aria.json'), TEXTO)).not.toThrow();
  expect(() => palabrasDesdeBloques(bloques('eleven-v3-aria.json'), TEXTO)).not.toThrow();
});

for (const [nombre, reglas] of [
  ['horizontal', REGLAS_HORIZONTAL],
  ['vertical', REGLAS_VERTICAL],
] as const) {
  test(`subtítulos ${nombre}: cubren todas las palabras, respetan límites y no separan «40 %»`, () => {
    const p = palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO);
    const subs = segmentarSubtitulos(p, reglas);
    expect(subs[0]!.desde).toBe(0);
    expect(subs.at(-1)!.hasta).toBe(p.length - 1);
    for (let i = 0; i < subs.length; i++) {
      const s = subs[i]!;
      expect(s.desde).toBe(i === 0 ? 0 : subs[i - 1]!.hasta + 1);
      expect(i === 0 || s.inicio >= subs[i - 1]!.fin, 'sin solaparse').toBe(true);
      expect(s.lineas.length <= reglas.maxLineas).toBe(true);
      for (const l of s.lineas) expect(l.length <= reglas.maxCaracteresLinea, `línea larga: «${l}»`).toBe(true);
      expect(s.fin - s.inicio <= reglas.duracionMax + 1e-9).toBe(true);
      expect(!/\b40$/.test(s.lineas.join(' ')), '«40» no puede cerrar un subtítulo sin su «%»').toBe(true);
    }
  });
}

test('subtítulos horizontales: cortan en la puntuación del guion', () => {
  const p = palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO);
  const textos = segmentarSubtitulos(p, REGLAS_HORIZONTAL).map((s) => s.lineas.join(' / '));
  expect(textos).toEqual([
    'El maíz, Zea mays,',
    'necesita entre 500 y 800 milímetros / de agua durante su ciclo.',
    'En la etapa de llenado del grano,',
    'una falta de agua puede reducir / el rendimiento hasta en un 40 %.',
    '¿Cómo evitarlo?',
    'Antes de subir a la escalera,',
    'revise que tenga tres puntos / de apoyo y use siempre su EPP.',
  ]);
});

test('frases muy cortas seguidas se juntan en un subtítulo (evita parpadeo)', () => {
  const p: PalabraConTiempo[] = [
    { palabra: 'Hola.', inicio: 0, fin: 0.3 },
    { palabra: 'Adiós.', inicio: 0.5, fin: 0.9 },
  ];
  const subs = segmentarSubtitulos(p, REGLAS_HORIZONTAL);
  expect(subs.length).toBe(1);
  expect(subs[0]!.lineas).toEqual(['Hola. Adiós.']);
  expect(subs[0]!.fin).toBe(1); // alargado a la duración mínima
});

test('duración mínima: alarga sin pisar el siguiente', () => {
  const p: PalabraConTiempo[] = [
    { palabra: 'Atención.', inicio: 0, fin: 0.3 },
    { palabra: 'Revise', inicio: 0.5, fin: 0.8 },
    { palabra: 'el', inicio: 0.8, fin: 0.9 },
    { palabra: 'equipo', inicio: 0.9, fin: 1.5 },
    { palabra: 'hoy.', inicio: 1.5, fin: 2.0 },
  ];
  const subs = segmentarSubtitulos(p, REGLAS_VERTICAL); // «Atención. Revise el equipo hoy.» no cabe en 28 caracteres
  expect(subs.length).toBe(2);
  expect(subs[0]!.fin).toBe(0.5); // quería 0.6, pero el siguiente empieza en 0.5
  expect(subs[1]!.fin).toBe(2.0);
});

test('WebVTT con desfase de escena', () => {
  const p: PalabraConTiempo[] = [{ palabra: 'Hola.', inicio: 0.25, fin: 1.5 }];
  const vtt = aWebVtt(segmentarSubtitulos(p), 61);
  expect(vtt).toBe('WEBVTT\n\n00:01:01.250 --> 00:01:02.500\nHola.\n');
});

/** Bloques sintéticos de 60 ms por carácter, partidos cada 7 caracteres (como los de fal, que no siguen las palabras). */
function bloquesDe(texto: string, inicial = ''): BloqueTiempos[] {
  const chars = [...(inicial + texto)];
  const out: BloqueTiempos[] = [];
  for (let i = 0; i < chars.length; i += 7) {
    const trozo = chars.slice(i, i + 7);
    out.push({ characters: trozo, character_start_times_seconds: trozo.map((_, k) => (i + k) * 0.06), character_end_times_seconds: trozo.map((_, k) => (i + k + 1) * 0.06) });
  }
  return out;
}

test('CP-238 · el diccionario se deshace en el subtítulo: «e pe pe» vuelve a ser «EPP» con el inicio de «e» y el fin de «pe»', () => {
  const dicho = 'Use siempre su e pe pe. Cargue hasta 25 kg.';
  const desde = dicho.indexOf('e pe pe');
  const p = palabrasConPosicion(bloquesDe(dicho, ' '), dicho);
  expect(p.find((x) => x.palabra === 'su')).toMatchObject({ desde: 12, hasta: 14 });
  const escritas = restaurarEscrito(p, [{ desde, hasta: desde + 'e pe pe'.length, escrito: 'EPP' }]);
  expect(escritas.map((x) => x.palabra).join(' ')).toBe('Use siempre su EPP. Cargue hasta 25 kg.');
  const epp = escritas.find((x) => x.palabra === 'EPP.')!;
  expect(epp.inicio).toBe(p.find((x) => x.desde === desde)!.inicio);
  expect(epp.fin).toBe(p.find((x) => x.palabra === 'pe.')!.fin);
});

test('CP-238 · «25 kg» nunca se separa, ni entre subtítulos ni entre líneas', () => {
  const texto = 'Antes de levantar la caja revise que la carga no pase de 25 kg y pida ayuda si la caja supera ese peso de 25 kg.';
  const p = palabrasDesdeBloques(bloquesDe(texto), texto);
  for (const reglas of [REGLAS_HORIZONTAL, REGLAS_VERTICAL]) {
    const subs = segmentarSubtitulos(p, reglas);
    for (const s of subs) for (const l of s.lineas) expect(l).not.toMatch(/(^kg|\b25$)/);
  }
});

test('CP-238 · el WebVTT del curso sale numerado, con dos renglones y en milisegundos', () => {
  const texto = 'El maíz necesita entre 500 y 800 milímetros de agua durante su ciclo.';
  const vtt = aVtt(aSubtitulosVtt(segmentarSubtitulos(palabrasDesdeBloques(bloquesDe(texto), texto))));
  expect(vtt.startsWith('WEBVTT\n\n1\n00:00:00.000 --> ')).toBe(true);
  expect(vtt).toContain('\nEl maíz necesita entre 500 y 800\nmilímetros de agua durante su ciclo.\n');
});

test('CP-238 · plan B: Scribe v2 da las palabras y se ponen sobre el guion; si no cuadran, no se adivina', () => {
  const salida = { text: 'use siempre su e pe pe', words: [
    { text: 'use', start: 0.1, end: 0.3, type: 'word' }, { text: ' ', start: 0.3, end: 0.35, type: 'spacing' },
    { text: 'siempre', start: 0.35, end: 0.8, type: 'word' }, { text: 'su', start: 0.85, end: 0.95, type: 'word' },
    { text: 'e', start: 1.0, end: 1.1, type: 'word' }, { text: 'pe', start: 1.15, end: 1.3, type: 'word' }, { text: 'pe', start: 1.35, end: 1.6, type: 'word' },
    { text: '(risa)', start: 1.6, end: 1.7, type: 'audio_event' },
  ] };
  const transcritas = palabrasDesdeScribe(salida);
  expect(transcritas).toHaveLength(6);
  const dicho = 'Use siempre su e pe pe.';
  const p = posicionarPalabras(dicho, transcritas);
  expect(restaurarEscrito(p, [{ desde: 15, hasta: 22, escrito: 'EPP' }])).toEqual([
    { palabra: 'Use', inicio: 0.1, fin: 0.3 }, { palabra: 'siempre', inicio: 0.35, fin: 0.8 }, { palabra: 'su', inicio: 0.85, fin: 0.95 }, { palabra: 'EPP.', inicio: 1, fin: 1.6 },
  ]);
  expect(() => posicionarPalabras('Use siempre su EPP hoy.', transcritas)).toThrow(ErrorTiemposVoz);
  expect(() => palabrasDesdeScribe({ text: 'x' })).toThrow(ErrorTiemposVoz);
});
