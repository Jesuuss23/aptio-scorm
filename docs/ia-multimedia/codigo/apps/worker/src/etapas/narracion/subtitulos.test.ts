import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ErrorTiemposVoz, palabrasDesdeBloques, type BloqueTiempos } from './tiempos-voz';
import { REGLAS_HORIZONTAL, REGLAS_VERTICAL, aWebVtt, segmentarSubtitulos } from './subtitulos';
import type { PalabraConTiempo } from '../../conexiones/proveedores';

const aqui = dirname(fileURLToPath(import.meta.url));
const TEXTO =
  'El maíz, Zea mays, necesita entre 500 y 800 milímetros de agua durante su ciclo. En la etapa de llenado del grano, una falta de agua puede reducir el rendimiento hasta en un 40 %. ¿Cómo evitarlo? Antes de subir a la escalera, revise que tenga tres puntos de apoyo y use siempre su EPP.';

function bloques(nombre: string): BloqueTiempos[] {
  return JSON.parse(readFileSync(join(aqui, 'fixtures', nombre), 'utf8')).timestamps;
}

for (const f of ['eleven-v4-aria.json', 'eleven-v3-aria.json', 'multilingual-v2-aria.json']) {
  test(`${f}: reconstruye las 55 palabras en orden y con tiempos crecientes`, () => {
    const p = palabrasDesdeBloques(bloques(f), TEXTO);
    assert.equal(p.length, 55);
    assert.equal(p.map((x) => x.palabra).join(' '), TEXTO);
    for (let i = 0; i < p.length; i++) {
      assert.ok(p[i]!.fin >= p[i]!.inicio, `fin >= inicio en ${p[i]!.palabra}`);
      if (i > 0) assert.ok(p[i]!.inicio >= p[i - 1]!.fin - 1e-9, `orden en ${p[i]!.palabra}`);
    }
  });
}

test('eleven-v4: tiempos medidos de palabras clave', () => {
  const p = palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO);
  const buscar = (w: string) => p.find((x) => x.palabra === w)!;
  assert.deepEqual(buscar('¿Cómo'), { palabra: '¿Cómo', inicio: 14.08, fin: 14.32 });
  assert.deepEqual(buscar('EPP.'), { palabra: 'EPP.', inicio: 20.8, fin: 21.68 });
  // El número llega partido entre dos bloques («5» | «00»): se une igual.
  assert.deepEqual(buscar('500'), { palabra: '500', inicio: 3.12, fin: 3.76 });
});

test('rechaza si el texto de los tiempos no es el enviado', () => {
  assert.throws(() => palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO + ' Gracias.'), ErrorTiemposVoz);
});

test('rechaza bloques con listas de distinto largo', () => {
  const malo: BloqueTiempos[] = [{ characters: ['a', 'b'], character_start_times_seconds: [0], character_end_times_seconds: [0.1, 0.2] }];
  assert.throws(() => palabrasDesdeBloques(malo, 'ab'), ErrorTiemposVoz);
});

test('acepta el espacio inicial que devuelve Multilingual v2 y los bloques vacíos de v3', () => {
  assert.doesNotThrow(() => palabrasDesdeBloques(bloques('multilingual-v2-aria.json'), TEXTO));
  assert.doesNotThrow(() => palabrasDesdeBloques(bloques('eleven-v3-aria.json'), TEXTO));
});

for (const [nombre, reglas] of [
  ['horizontal', REGLAS_HORIZONTAL],
  ['vertical', REGLAS_VERTICAL],
] as const) {
  test(`subtítulos ${nombre}: cubren todas las palabras, respetan límites y no separan «40 %»`, () => {
    const p = palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO);
    const subs = segmentarSubtitulos(p, reglas);
    assert.equal(subs[0]!.desde, 0);
    assert.equal(subs.at(-1)!.hasta, p.length - 1);
    for (let i = 0; i < subs.length; i++) {
      const s = subs[i]!;
      if (i > 0) assert.equal(s.desde, subs[i - 1]!.hasta + 1);
      if (i > 0) assert.ok(s.inicio >= subs[i - 1]!.fin, 'sin solaparse');
      assert.ok(s.lineas.length <= reglas.maxLineas);
      for (const l of s.lineas) assert.ok(l.length <= reglas.maxCaracteresLinea, `línea larga: «${l}»`);
      assert.ok(s.fin - s.inicio <= reglas.duracionMax + 1e-9);
      assert.ok(!/\b40$/.test(s.lineas.join(' ')), '«40» no puede cerrar un subtítulo sin su «%»');
    }
  });
}

test('subtítulos horizontales: cortan en la puntuación del guion', () => {
  const p = palabrasDesdeBloques(bloques('eleven-v4-aria.json'), TEXTO);
  const textos = segmentarSubtitulos(p, REGLAS_HORIZONTAL).map((s) => s.lineas.join(' / '));
  assert.deepEqual(textos, [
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
  assert.equal(subs.length, 1);
  assert.deepEqual(subs[0]!.lineas, ['Hola. Adiós.']);
  assert.equal(subs[0]!.fin, 1); // alargado a la duración mínima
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
  assert.equal(subs.length, 2);
  assert.equal(subs[0]!.fin, 0.5); // quería 0.6, pero el siguiente empieza en 0.5
  assert.equal(subs[1]!.fin, 2.0);
});

test('WebVTT con desfase de escena', () => {
  const p: PalabraConTiempo[] = [{ palabra: 'Hola.', inicio: 0.25, fin: 1.5 }];
  const vtt = aWebVtt(segmentarSubtitulos(p), 61);
  assert.equal(vtt, 'WEBVTT\n\n00:01:01.250 --> 00:01:02.500\nHola.\n');
});
