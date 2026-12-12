// HU-1901 · Videos cortos para redes (IA-24): la salida grabada de LOTO valida contra su esquema y pasa las reglas, dura
// cerca de los 45 s pedidos, y un guion con pantallas que no van en un video (actividades, sin voz), repetidas o fuera de
// 30 a 90 s se rechaza con un error que la IA o el diseñador puedan corregir.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { type CursoDoc, pantallasDe } from '../src/revision.js';
import {
  DURACION_CORTO, duracionGuion, erroresGuionCorto, formatoSegundos, type GuionCorto, guionDe, motivoNoElegible, pantallasElegibles, relacionEnNombre,
  type SalidaVideoCorto, TARJETA_S,
} from '../src/video-corto.js';

const leer = (ruta: string) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const doc = leer('../../ai/casos/loto/curso-esperado-es.json') as CursoDoc;
const salida = (): SalidaVideoCorto => leer('../../ai/casos/loto/salidas/X-IA-24-video-corto.json');
const guion = (): GuionCorto => guionDe(salida());

describe('IA-24 · guion de video corto (HU-1901)', () => {
  it('CP-195 · la salida de LOTO valida contra su esquema, pasa las reglas y dura cerca de 45 s', () => {
    const validar = new Ajv2020({ strict: false }).compile(leer('../../ai/esquemas/IA-24.salida.schema.json'));
    expect(validar(salida())).toBe(true);
    expect(erroresGuionCorto(guion(), doc)).toEqual([]);
    const d = duracionGuion(guion(), doc);
    expect(d).toBeGreaterThanOrEqual(40);
    expect(d).toBeLessThanOrEqual(50);
    // Las dos tarjetas sin voz más lo que dura cada pantalla (su voz + 1 s).
    const p04 = pantallasDe(doc).find((p) => p.id === 'p04')!;
    expect(duracionGuion({ escenas: [{ pantallaId: 'p04', rotulo: null }] }, doc)).toBeCloseTo(TARJETA_S.gancho + TARJETA_S.cierre + 5.98 + 1, 2);
    expect(motivoNoElegible(p04)).toBeNull();
    expect(guion().escenas[0]).toEqual({ pantallaId: 'p04', rotulo: null });
  });

  it('solo ofrece pantallas sin actividades ni videos y con voz en el idioma', () => {
    const ids = pantallasElegibles(doc).map((p) => p.id);
    expect(ids).toContain('p05');
    expect(ids).not.toContain('p07');
    expect(ids).not.toContain('p18');
    expect(ids).not.toContain('p28');
    const p07 = pantallasDe(doc).find((p) => p.id === 'p07')!;
    expect(motivoNoElegible(p07)).toMatch(/actividad/);
    const { narracion: _n, ...sinVoz } = pantallasDe(doc).find((p) => p.id === 'p05')!;
    expect(motivoNoElegible(sinVoz)).toBe('no tiene narración en español');
  });

  it('rechaza pantallas que no existen, repetidas o con actividad, textos largos y duraciones fuera de 30 a 90 s', () => {
    const g = guion();
    expect(erroresGuionCorto({ ...g, escenas: [...g.escenas, { pantallaId: 'p99', rotulo: null }] }, doc)).toContain('La pantalla «p99» no existe en el curso');
    expect(erroresGuionCorto({ ...g, escenas: [...g.escenas, { pantallaId: 'p04', rotulo: null }] }, doc)).toContain('La pantalla «p04» está repetida');
    expect(erroresGuionCorto({ ...g, escenas: [...g.escenas.slice(0, 5), { pantallaId: 'p07', rotulo: null }] }, doc)[0]).toMatch(/«p07» no puede ir en el video: tiene una actividad/);
    expect(erroresGuionCorto({ ...g, gancho: 'x'.repeat(81) }, doc)).toEqual(['El gancho tiene 81 caracteres; el máximo es 80']);
    expect(erroresGuionCorto({ ...g, cierre: '  ' }, doc)).toEqual(['Falta el cierre']);
    expect(erroresGuionCorto({ ...g, escenas: [{ ...g.escenas[0]!, rotulo: 'r'.repeat(51) }, ...g.escenas.slice(1)] }, doc)).toEqual(['El rótulo de «p04» tiene 51 caracteres; el máximo es 50']);
    // Dos pantallas: unos 18 s, por debajo del mínimo.
    const corto = erroresGuionCorto({ ...g, escenas: g.escenas.slice(0, 2) }, doc);
    expect(corto).toHaveLength(1);
    expect(corto[0]).toMatch(new RegExp(`debe durar de ${DURACION_CORTO.minima} a ${DURACION_CORTO.maxima} s`));
    expect(erroresGuionCorto({ ...g, escenas: [g.escenas[0]!] }, doc)[0]).toBe('El video lleva de 2 a 8 pantallas; tiene 1');
  });

  it('escribe la duración y el formato para las personas y los archivos', () => {
    expect(formatoSegundos(42.9)).toBe('43 s');
    expect(formatoSegundos(75)).toBe('1:15 min');
    expect(relacionEnNombre('9:16')).toBe('9x16');
    expect(guionDe({ ...salida(), gancho: '  ¿Apagaste?  ', escenas: [{ pantallaId: 'p05', rotulo: '  ', motivo: 'm' }] }).escenas).toEqual([{ pantallaId: 'p05', rotulo: null }]);
  });
});
