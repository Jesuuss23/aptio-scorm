// QA 2026-12-31 · La copia del reproductor de la regla de `@aptio/schema` (sin dependencias): los mismos casos del paquete v5.
import { describe, expect, it } from 'vitest';
import { dicenLoMismo } from '../src/repeticion.ts';

const REPETIDAS: [string, string][] = [
  ['Toca los tres puntos de la faja 3 para ver cada energía y cómo se aísla.', 'Un equipo suele tener varias energías. Toca cada punto de la faja 3 y descubre qué energía tiene y cómo se aísla.'],
  ['Arrastra cada fuente de la planta a su tipo de energía.', 'Arrastra cada fuente de la planta a su tipo de energía. Luego, arrastra cada dispositivo a «aísla» o «no aísla».'],
  ['Elige qué hacer en cada situación y observa la consecuencia.', 'Elige qué hacer y mira la consecuencia de tu decisión.'],
  ['Responde cada pregunta del reto final eligiendo la opción u opciones correctas.', 'Responde cada pregunta sobre energías, orden de los pasos y reglas del candado. Al final verás tu puntaje.'],
];
const DISTINTAS: [string, string][] = [
  ['Toca los tres puntos de la faja 3 para ver cada energía y cómo se aísla.', 'Recuerda: se aíslan todas.'],
  ['Arrastra cada fuente de la planta a su tipo de energía.', 'Ahora te toca a ti. Ojo: un pulsador de parada no es un dispositivo de aislamiento.'],
  ['Ordena los seis pasos del bloqueo.', 'Piensa como lo haría el técnico de la faja 3.'],
];

describe('instrucción repetida', () => {
  it('reconoce las cuatro repeticiones del paquete v5 y no confunde los textos que agregan algo', () => {
    expect(REPETIDAS.map(([a, b]) => dicenLoMismo(a, b))).toEqual([true, true, true, true]);
    expect(DISTINTAS.map(([a, b]) => dicenLoMismo(a, b))).toEqual([false, false, false]);
    expect(dicenLoMismo('', 'algo')).toBe(false);
  });
});
