// HU-1819 · Animación con intención (IA-22): la salida grabada de LOTO pasa las reglas, los segundos salen de las marcas
// de la voz (el resalte cae a menos de 300 ms de su palabra), las salidas mal formadas se rechazan con un error que la IA
// pueda corregir, y al aplicar se conservan los demás retoques del elemento.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ajustesAnimacion, animacionBase, aplicarAnimacion, elementosAnimables, tieneAnimacion, erroresAnimacion, MARGEN_RESALTE_MS, marcasDePantalla, palabrasNumeradas,
  type PantallaAnimable, type SalidaAnimacion,
} from '../src/animacion.js';
import { pantallasDe, type CursoDoc } from '../src/revision.js';
import { reanclarAjustes, recalcularAnclas, marcasPalabra } from '../src/tiempos.js';

const leer = (ruta: string) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const doc = leer('../../ai/casos/loto/curso-esperado-es.json') as CursoDoc;
const p05 = pantallasDe(doc).find((p) => p.id === 'p05') as unknown as PantallaAnimable;
const salida = (): SalidaAnimacion => leer('../../ai/casos/loto/salidas/X-IA-22-animacion-p05.json');
const marcas = marcasDePantalla(p05);

describe('IA-22 · animación con intención (HU-1819)', () => {
  it('la narración va numerada a la IA y la salida de LOTO pasa las reglas', () => {
    expect(palabrasNumeradas(marcas)).toMatch(/^\[0\] Es \[1\] cualquier \[2\] energía/);
    expect(elementosAnimables(p05).map((e) => e.id)).toEqual(['p05-titulo', 'p05-texto', 'p05-dato', 'p05-imagen']);
    expect(erroresAnimacion(salida(), p05, marcas)).toEqual([]);
  });

  it('cada resalte cae en el segundo de su palabra (margen menor a 300 ms) y cada entrada en el de la suya', () => {
    const s = salida();
    const ajustes = ajustesAnimacion(s, marcas);
    for (const e of s.elementos) expect(ajustes[e.elementoId]!.animacion).toBe(e.entrada);
    const desfases = s.elementos.flatMap((e) => [
      ...(e.aparece ? [Math.abs(ajustes[e.elementoId]!.retardoS - marcas[e.aparece.indice]!.inicioS) * 1000] : []),
      ...(e.resaltar ? [Math.abs(ajustes[e.elementoId]!.resaltarS! - marcas[e.resaltar.indice]!.inicioS) * 1000] : []),
    ]);
    expect(desfases).toHaveLength(4);
    expect(Math.max(...desfases)).toBeLessThan(MARGEN_RESALTE_MS);
    expect(ajustes['p05-titulo']).toEqual({ animacion: 'aparecer', retardoS: 0 });
    expect(ajustes['p05-dato']).toMatchObject({ animacion: 'rebotar', anclaPalabra: 4, resaltarPalabra: 5 });
  });

  it('rechaza elementos que no existen, palabras corridas, resaltes antes de aparecer, de más o en desorden', () => {
    const conCambio = (f: (s: SalidaAnimacion) => void) => {
      const s = salida();
      f(s);
      return erroresAnimacion(s, p05, marcas).join(' | ');
    };
    expect(conCambio((s) => { s.pantallaId = 'p06'; })).toContain('la pantalla pedida es «p05»');
    expect(conCambio((s) => { s.elementos[0]!.elementoId = 'p05-nada'; })).toContain('no tiene el elemento «p05-nada»');
    expect(conCambio((s) => { s.elementos[1]!.elementoId = 'p05-titulo'; })).toContain('se repite');
    expect(conCambio((s) => { s.elementos[3]!.resaltar = { indice: 6, palabra: 'mover' }; })).toContain('la palabra 6 es «calentar», no «mover»');
    expect(conCambio((s) => { s.elementos[3]!.resaltar = { indice: 40, palabra: 'x' }; })).toContain('no tiene la palabra 40');
    expect(conCambio((s) => { s.elementos[3]!.resaltar = { indice: 2, palabra: 'energía' }; })).toContain('antes de aparecer');
    expect(conCambio((s) => { for (const e of s.elementos) e.resaltar = e.aparece ?? { indice: 0, palabra: 'Es' }; })).toContain('como mucho 3');
    expect(conCambio((s) => { s.elementos[2]!.orden = 9; })).toContain('aparecería antes');
    const { narracion: _n, ...sinVoz } = p05;
    expect(erroresAnimacion(salida(), sinVoz, [])).toContain('La pantalla no tiene voz: no hay palabras a las que anclar');
  });

  it('al aplicar cambia entrada, tiempo y resalte y conserva tamaño, color y una salida que sigue después', () => {
    const propuestos = ajustesAnimacion(salida(), marcas);
    const previos = { 'p05-dato': { color: 'acento', escala: 1.2, finS: 1, anclaPalabra: 9, animacion: 'zoom' }, 'p05-texto': { finS: 9 }, otro: { color: 'primario' } };
    const ids = new Set(['p05-titulo', 'p05-texto', 'p05-dato', 'otro']);
    const r = aplicarAnimacion(previos, propuestos, ids);
    expect(r.omitidos).toEqual(['p05-imagen']);
    expect(r.ajustes['p05-dato']).toEqual({ color: 'acento', escala: 1.2, ...propuestos['p05-dato'] });
    expect(r.ajustes['p05-texto']).toEqual({ finS: 9, ...propuestos['p05-texto'] });
    expect(r.ajustes.otro).toEqual({ color: 'primario' });
    expect(previos['p05-dato'].animacion).toBe('zoom');
  });

  it('el resalte sigue a su palabra si cambia la narración, y toma el segundo de la voz nueva', () => {
    const viejo = 'Es cualquier energía que puede mover, calentar o liberar algo.';
    const nuevo = 'Ojo: es cualquier energía que puede mover o calentar algo.';
    const ajustes: Record<string, { retardoS?: number; anclaPalabra?: number; resaltarS?: number; resaltarPalabra?: number }> = {
      dato: { retardoS: 1.6, anclaPalabra: 4, resaltarS: 2, resaltarPalabra: 5 },
      quita: { retardoS: 3, resaltarS: 3.2, resaltarPalabra: 8 },
    };
    expect(reanclarAjustes(ajustes, viejo, nuevo)).toEqual(['quita']);
    expect(ajustes.dato).toMatchObject({ anclaPalabra: 5, resaltarPalabra: 6 });
    expect(ajustes.quita).toEqual({ retardoS: 3, resaltarS: 3.2 });
    const m = marcasPalabra(nuevo, nuevo.length * 65);
    expect(recalcularAnclas(ajustes, m)).toEqual([]);
    expect(ajustes.dato!.resaltarS).toBeCloseTo(m[6]!.inicioS, 2);
  });
});

describe('animación base del generador (QA 2026-12-31)', () => {
  const pantallas = pantallasDe(doc) as unknown as (PantallaAnimable & { tipo: string; disposicion?: string })[];

  it('cada pantalla con voz de LOTO recibe una animación que pasa las reglas de IA-22', () => {
    const conVoz = pantallas.filter((p) => marcasDePantalla(p).length);
    expect(conVoz.length).toBeGreaterThan(10);
    expect(pantallas.filter((p) => !marcasDePantalla(p).length).map((p) => animacionBase(p, []))).toEqual(pantallas.filter((p) => !marcasDePantalla(p).length).map(() => null));
    const errores = conVoz.flatMap((p) => {
      const m = marcasDePantalla(p);
      const s = animacionBase(p, m)!;
      const faltan = elementosAnimables(p).map((e) => e.id).filter((id) => !s.elementos.some((e) => e.elementoId === id));
      return [...erroresAnimacion(s, p, m), ...faltan.map((id) => `falta ${id}`)].map((e) => `${p.id}: ${e}`);
    });
    expect(errores).toEqual([]);
  });

  it('lo que la voz nombra después entra después, el título y las actividades están desde el inicio, y nada pasa del 75 % de la voz', () => {
    const marcas = [...'Hoy veremos tres energías: primero la eléctrica del motor, luego la mecánica de la faja y al final la neumática'.split(' ')]
      .map((texto, indice) => ({ indice, texto, inicioS: indice, finS: indice + 1 }));
    const p = {
      id: 'px', tipo: 'contenido', bloques: [
        { id: 'px-titulo', tipo: 'texto', rol: 'titulo', contenido: { es: 'Tres energías' } },
        { id: 'px-item-1', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Eléctrica: el motor' } },
        { id: 'px-item-2', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Mecánica: la faja' } },
        { id: 'px-item-3', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Neumática' } },
        { id: 'px-act', tipo: 'interaccion', interaccion: {} },
      ],
    };
    const s = animacionBase(p, marcas)!;
    const de = (id: string) => s.elementos.find((e) => e.elementoId === id)!;
    expect(de('px-titulo').aparece).toBeNull();
    expect(de('px-act')).toMatchObject({ aparece: null, entrada: 'ninguna' });
    expect(de('px-item-1').aparece!.palabra).toBe('eléctrica');
    expect(de('px-item-2').aparece!.palabra).toBe('mecánica');
    // «neumática» es la última de 20 palabras de 1 s: entra como tarde en la palabra 15, la del 75 % de la voz.
    expect(de("px-item-3").aparece!.indice).toBe(15);
    expect(de('px-item-1').orden).toBeLessThan(de('px-item-2').orden);
    expect(s.transicion).toBe('deslizar');
    expect(erroresAnimacion(s, p, marcas)).toEqual([]);
  });

  it('no toca una pantalla que ya tiene tiempos, entradas o transición', () => {
    expect(tieneAnimacion({ ajustes: {} })).toBe(false);
    expect(tieneAnimacion({ ajustes: { a: { animacion: 'auto' } } })).toBe(false);
    expect(tieneAnimacion({ ajustes: { a: { retardoS: 2 } } })).toBe(true);
    expect(tieneAnimacion({ ajustes: { a: { animacion: 'zoom' } } })).toBe(true);
    expect(tieneAnimacion({ transicion: 'fundido' })).toBe(true);
  });
});
