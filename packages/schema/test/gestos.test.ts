// HU-1825 · Gestos según el contenido (IA-23): la salida grabada de LOTO (p04, pantalla de riesgo) pasa las reglas, los
// segundos salen de las marcas de la voz (señala cuando la voz nombra el elemento), las salidas mal formadas se rechazan
// con un error que la IA pueda corregir, al aplicar se conserva el resto del ajuste del personaje, y los cambios del
// equipo en la pista «Gestos» (mover con imán, cambiar, agregar y quitar) dejan la línea ordenada.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { marcasDePantalla, type PantallaAnimable } from '../src/animacion.js';
import {
  agregarGesto, aplicarGestos, cambiarGesto, erroresGestos, GESTOS_CATALOGO, GESTOS_IA, lineaGestos, MAX_GESTOS, moverGesto, NOMBRE_GESTO,
  type PasoGesto, personajesDe, quitarGesto, type SalidaGestos,
} from '../src/gestos.js';
import { pantallasDe, type CursoDoc } from '../src/revision.js';

const leer = (ruta: string) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const doc = leer('../../ai/casos/loto/curso-esperado-es.json') as CursoDoc;
type P = Parameters<typeof erroresGestos>[1];
const p04 = pantallasDe(doc).find((p) => p.id === 'p04') as unknown as P;
const salida = (): SalidaGestos => leer('../../ai/casos/loto/salidas/X-IA-23-gestos-p04.json');
const marcas = marcasDePantalla(p04 as PantallaAnimable);

describe('IA-23 · gestos según el contenido (HU-1825)', () => {
  it('la salida de LOTO valida contra su esquema y pasa las reglas', () => {
    const validar = new Ajv2020({ strict: false }).compile(leer('../../ai/esquemas/IA-23.salida.schema.json'));
    expect(validar(salida())).toBe(true);
    expect(personajesDe(p04)).toEqual(['p04-ana']);
    expect(erroresGestos(salida(), p04, 'p04-ana', marcas)).toEqual([]);
  });

  it('advierte desde «Ojo» y señala el dato en el segundo en que la voz dice «energía»', () => {
    const linea = lineaGestos(salida(), marcas);
    expect(linea[0]).toEqual({ gesto: 'advertir', s: 0, palabra: 0 });
    const energia = marcas.find((m) => m.texto === 'energía')!;
    expect(linea[1]).toEqual({ gesto: 'senalar_derecha', s: Math.round(energia.inicioS * 100) / 100, hacia: 'p04-dato-grande', palabra: 4 });
    expect(Math.abs(linea[1]!.s - energia.inicioS) * 1000).toBeLessThan(10);
    expect(linea.map((x) => x.gesto)).toEqual(['advertir', 'senalar_derecha', 'explicar', 'senalar_derecha', 'advertir']);
    // Ordenada y con tiempo para que cada gesto se vea.
    for (let i = 1; i < linea.length; i++) expect(linea[i]!.s - linea[i - 1]!.s).toBeGreaterThanOrEqual(0.8);
  });

  it('el catálogo es el del reproductor y la IA elige un solo «senalar»', () => {
    const curso = leer('../esquemas/curso-v0.schema.json') as { $defs: { gesto: { enum: string[] } } };
    expect([...GESTOS_CATALOGO]).toEqual(curso.$defs.gesto.enum);
    expect(Object.keys(NOMBRE_GESTO)).toEqual([...GESTOS_CATALOGO]);
    expect(GESTOS_IA.filter((g) => g.startsWith('senalar'))).toEqual(['senalar']);
  });

  it('rechaza una palabra corrida, un elemento que no está, gestos seguidos y uno que se señala a sí mismo', () => {
    const corrida = salida();
    corrida.gestos[1]!.palabra = { indice: 5, palabra: 'energía' };
    expect(erroresGestos(corrida, p04, 'p04-ana', marcas)).toEqual(['gestos/1/palabra: la palabra 5 es «cero.», no «energía»']);
    const fuera = salida();
    fuera.gestos[1]!.hacia = 'p05-dato';
    fuera.gestos[3]!.hacia = 'p04-ana';
    fuera.gestos[2]!.hacia = 'p04-texto';
    expect(erroresGestos(fuera, p04, 'p04-ana', marcas)).toEqual([
      'gestos/1/hacia: la pantalla no tiene el elemento «p05-dato»',
      'gestos/2/hacia: solo «senalar» apunta a un elemento',
      'gestos/3/hacia: el personaje no se señala a sí mismo',
    ]);
    const seguidos = salida();
    seguidos.gestos[2]!.palabra = { indice: 5, palabra: 'cero.' };
    expect(erroresGestos(seguidos, p04, 'p04-ana', marcas)).toEqual([expect.stringContaining('gestos/2: empieza 0.52 s después del gesto anterior; deja al menos 0.8 s')]);
    const desordenados = salida();
    desordenados.gestos[3]!.palabra = { indice: 1, palabra: 'apagado' };
    expect(erroresGestos(desordenados, p04, 'p04-ana', marcas)[0]).toContain('gestos/3: empieza antes que el gesto anterior');
    const otra = { ...salida(), pantallaId: 'p05', personajeId: 'p03-ana' };
    expect(erroresGestos(otra, p04, 'p04-ana', marcas)).toEqual([
      'pantallaId: la pantalla pedida es «p04», no «p05»',
      'personajeId: el personaje de la pantalla es «p04-ana», no «p03-ana»',
    ]);
  });

  it('solo el primero empieza sin palabra, «senalar» pide su elemento y hay como mucho 8', () => {
    const s = salida();
    s.gestos[2]!.palabra = null;
    s.gestos[1]!.hacia = null;
    expect(erroresGestos(s, p04, 'p04-ana', marcas)).toEqual([
      'gestos/1/hacia: al señalar, indica el elemento al que apunta',
      'gestos/2/palabra: solo el primer gesto puede empezar sin palabra',
    ]);
    const muchos = salida();
    muchos.gestos = Array.from({ length: MAX_GESTOS + 1 }, (_, i) => ({ gesto: 'explicar' as const, palabra: { indice: i, palabra: marcas[i]!.texto }, hacia: null, motivo: 'x' }));
    expect(erroresGestos(muchos, p04, 'p04-ana', marcas)).toContain('gestos: 9 gestos; como mucho 8 por pantalla');
  });

  it('al aplicar reemplaza la línea del personaje y conserva el resto de su ajuste y los demás elementos', () => {
    const linea = lineaGestos(salida(), marcas);
    const antes = { 'p04-ana': { escala: 1.2, gesto: 'pensar', gestos: [{ gesto: 'saludar', s: 1 }] }, 'p04-texto': { color: 'primario' } };
    const r = aplicarGestos(antes, 'p04-ana', linea, personajesDe(p04));
    expect(r).toEqual({ omitido: false, ajustes: { 'p04-ana': { escala: 1.2, gesto: 'pensar', gestos: linea }, 'p04-texto': { color: 'primario' } } });
    expect(antes['p04-ana'].gestos).toEqual([{ gesto: 'saludar', s: 1 }]);
    expect(aplicarGestos(antes, 'p04-ana', linea, [])).toEqual({ omitido: true, ajustes: antes });
  });
});

describe('pista «Gestos» de la línea de tiempo (HU-1825)', () => {
  const linea: PasoGesto[] = [{ gesto: 'advertir', s: 0, palabra: 0 }, { gesto: 'senalar_derecha', s: 1.69, hacia: 'p04-dato-grande', palabra: 4 }, { gesto: 'explicar', s: 2.8, palabra: 7 }];

  it('mover se imanta a la palabra más cercana; con Alt queda libre y olvida la palabra', () => {
    const imantado = moverGesto(linea, 1, 2.15, marcas, 6);
    expect(imantado[1]).toEqual({ gesto: 'senalar_derecha', s: 2.21, hacia: 'p04-dato-grande', palabra: 5 });
    expect(moverGesto(linea, 1, 2.15, marcas, 6, true)[1]).toEqual({ gesto: 'senalar_derecha', s: 2.15, hacia: 'p04-dato-grande' });
  });

  it('mover más allá de otro gesto reordena la línea y no sale de la pantalla', () => {
    const r = moverGesto(linea, 0, 4, marcas, 6, true);
    expect(r.map((x) => x.gesto)).toEqual(['senalar_derecha', 'explicar', 'advertir']);
    expect(moverGesto(linea, 2, 99, marcas, 6, true)[2]!.s).toBe(6);
    expect(moverGesto(linea, 1, -3, marcas, 6, true)[0]!.s).toBe(0);
  });

  it('cambiar, agregar y quitar', () => {
    expect(cambiarGesto(linea, 1, 'senalar_izquierda')[1]).toEqual({ gesto: 'senalar_izquierda', s: 1.69, hacia: 'p04-dato-grande', palabra: 4 });
    expect(cambiarGesto(linea, 1, 'pensar')[1]).toEqual({ gesto: 'pensar', s: 1.69, palabra: 4 });
    expect(agregarGesto(linea, 'celebrar', 1.234, 6).map((x) => [x.gesto, x.s])).toEqual([['advertir', 0], ['celebrar', 1.23], ['senalar_derecha', 1.69], ['explicar', 2.8]]);
    expect(quitarGesto(linea, 0).map((x) => x.gesto)).toEqual(['senalar_derecha', 'explicar']);
  });
});
