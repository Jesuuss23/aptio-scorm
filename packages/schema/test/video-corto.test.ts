// HU-1901 · Videos cortos para redes (IA-24): la salida grabada de LOTO valida contra su esquema y pasa las reglas, dura
// cerca de los 45 s pedidos, y un guion con pantallas que no van en un video (actividades, sin voz), repetidas o fuera de
// 30 a 90 s se rechaza con un error que la IA o el diseñador puedan corregir.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { type CursoDoc, pantallasDe } from '../src/revision.js';
import {
  DURACION_CORTO, duracionGuion, erroresGuionCorto, erroresPlantilla, NOMBRE_PLANTILLA, type PlantillaCorto, PLANTILLAS, REGLAS_PLANTILLA, formatoSegundos, type GuionCorto, guionDe, motivoNoElegible, pantallasElegibles, relacionEnNombre,
  type SalidaVideoCorto, TARJETA_S, POSICIONES_LLAMADO, NOMBRE_POSICION_LLAMADO, costoNarracionHistoria, costoVozUsd, duracionEstimadaMs, escenaCorto, NOMBRE_ESCENA_CORTO,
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

// HU-1902 · Plantillas de video corto: cada salida grabada de LOTO valida contra el esquema y pasa las reglas de su
// plantilla; un guion que no sigue la plantilla se rechaza con un error que nombra la plantilla y lo que falta.
describe('IA-24 v2 · plantillas de video corto (HU-1902)', () => {
  const conPlantilla = (p: Exclude<PlantillaCorto, 'libre'>): GuionCorto => guionDe(leer(`../../ai/casos/loto/salidas/X-IA-24-video-corto-${p}.json`), p);
  const otras = PLANTILLAS.filter((p): p is Exclude<PlantillaCorto, 'libre'> => p !== 'libre');

  it('CP-201 · las salidas grabadas validan contra el esquema y pasan las reglas de su plantilla', () => {
    const validar = new Ajv2020({ strict: false }).compile(leer('../../ai/esquemas/IA-24.salida.schema.json'));
    expect(otras).toHaveLength(6);
    for (const p of otras) {
      const s = leer(`../../ai/casos/loto/salidas/X-IA-24-video-corto-${p}.json`);
      const g = conPlantilla(p);
      const d = duracionGuion(g, doc);
      expect({ p, valida: validar(s), plantilla: g.plantilla, errores: erroresGuionCorto(g, doc), dentro: d >= DURACION_CORTO.minima && d <= DURACION_CORTO.maxima })
        .toEqual({ p, valida: true, plantilla: p, errores: [], dentro: true });
      expect(NOMBRE_PLANTILLA[p]).toBeTruthy();
      expect(REGLAS_PLANTILLA[p].length).toBeGreaterThan(0);
    }
    // Sin plantilla («libre») el guion no la guarda y no tiene reglas extra.
    expect(guion()).not.toHaveProperty('plantilla');
    expect(erroresPlantilla(guion(), doc)).toEqual([]);
  });

  it('CP-201 · un guion que no sigue su plantilla se rechaza con lo que falta', () => {
    const dato = conPlantilla('dato-impactante');
    expect(erroresGuionCorto({ ...dato, gancho: 'Muchas energías pueden lastimarte' }, doc)).toEqual(['Dato impactante: el gancho lleva la cifra en números (por ejemplo «6 tipos de energía…»)']);

    const mito = conPlantilla('mito-realidad');
    const sinRealidad = { ...mito, escenas: mito.escenas.map((e) => ({ ...e, rotulo: 'Mito: algo' })) };
    expect(erroresPlantilla(sinRealidad, doc)).toEqual(['Mito o realidad: al menos un rótulo empieza con «Realidad»']);
    const mezcla = { ...mito, escenas: mito.escenas.map((e, i) => (i === 1 ? { ...e, rotulo: 'Otra cosa' } : e)) };
    expect(erroresPlantilla(mezcla, doc)[0]).toMatch(/cada rótulo empieza con «Mito» o «Realidad» \(no lo hacen «p08»\)/);

    const pasos = conPlantilla('paso-a-paso');
    const desordenado = { ...pasos, escenas: [pasos.escenas[1]!, pasos.escenas[0]!, ...pasos.escenas.slice(2)] };
    expect(erroresPlantilla(desordenado, doc)).toEqual(['Paso a paso: las pantallas van en el orden del curso']);

    const pregunta = conPlantilla('pregunta');
    expect(erroresPlantilla({ ...pregunta, gancho: 'Apagar no basta.', cierre: '¿Y ahora?' }, doc)).toEqual([
      'Pregunta al espectador: el gancho es una pregunta (termina en «?»)', 'Pregunta al espectador: el cierre responde la pregunta, no termina en «?»',
    ]);

    const caso = conPlantilla('caso');
    expect(erroresPlantilla({ ...caso, escenas: caso.escenas.slice(0, 2) }, doc)).toEqual(['Caso: lleva al menos 3 pantallas (qué pasó, por qué y qué aprender)']);
    expect(erroresPlantilla({ ...caso, escenas: caso.escenas.map((e, i) => (i === 2 ? { ...e, rotulo: null } : e)) }, doc)[0]).toMatch(/^Caso: cada pantalla lleva un rótulo/);
    // El mismo guion sin plantilla vale: las reglas solo se aplican con la plantilla elegida.
    const { plantilla: _p, ...libre } = { ...pregunta, gancho: 'Apagar no basta.' };
    expect(erroresPlantilla(libre, doc)).toEqual([]);
  });
});

// ADR-027 fase 4 · El video para redes contado como historia y el llamado a la acción.
describe('IA-24 v3 · historia y llamado a la acción (ADR-027 fase 4)', () => {
  const historia = (): GuionCorto => guionDe(leer('../../ai/casos/loto/salidas/X-IA-24-video-corto-historia.json'), 'historia');

  it('CP-310 · la historia lleva al menos 3 pantallas, cada una con su parte de la historia', () => {
    const h = historia();
    expect(erroresGuionCorto(h, doc)).toEqual([]);
    expect(h.escenas.map((e) => e.rotulo?.split(':')[0])).toEqual(['El problema', 'Lo que pasó', 'Cómo lo resolvió', 'Cómo lo resolvió']);
    expect(NOMBRE_PLANTILLA.historia).toBe('Historia');
    expect(erroresPlantilla({ ...h, escenas: h.escenas.slice(0, 2) }, doc)).toEqual(['Historia: lleva al menos 3 pantallas (el problema, lo que pasa y cómo lo resuelve)']);
    expect(erroresPlantilla({ ...h, escenas: h.escenas.map((e, i) => (i === 1 ? { ...e, rotulo: null } : e)) }, doc)).toEqual(['Historia: cada pantalla lleva un rótulo con su parte de la historia (faltan en «p08»)']);
  });

  it('CP-311 · el llamado a la acción se valida y suma su tarjeta a la duración', () => {
    const h = historia();
    const llamado = { texto: 'Inscríbete en el curso completo', enlace: 'aulas.example.com/loto', posicion: 'final' as const };
    expect(erroresGuionCorto({ ...h, llamado }, doc)).toEqual([]);
    expect(duracionGuion({ ...h, llamado }, doc)).toBeCloseTo(duracionGuion(h, doc) + TARJETA_S.llamado, 2);
    expect(erroresGuionCorto({ ...h, llamado: { ...llamado, texto: ' ' } }, doc)).toEqual(['Falta el texto del llamado a la acción']);
    expect(erroresGuionCorto({ ...h, llamado: { ...llamado, texto: 'x'.repeat(61) } }, doc)).toEqual(['El texto del llamado a la acción tiene 61 caracteres; el máximo es 60']);
    expect(erroresGuionCorto({ ...h, llamado: { ...llamado, enlace: 'x'.repeat(81) } }, doc)).toEqual(['El enlace del llamado a la acción tiene 81 caracteres; el máximo es 80']);
    expect(erroresGuionCorto({ ...h, llamado: { ...llamado, posicion: 'arriba' as never } }, doc)).toEqual(['El llamado a la acción va al inicio, en medio o al final']);
    const { enlace: _e, ...sinEnlace } = llamado;
    expect(erroresGuionCorto({ ...h, llamado: sinEnlace }, doc)).toEqual([]);
    expect(POSICIONES_LLAMADO.map((p) => NOMBRE_POSICION_LLAMADO[p])).toEqual(['Al inicio, después del gancho', 'En medio del video', 'Al final, después del cierre']);
  });
});

// ADR-027 fase 4, entrega 2 · La historia narrada con voz nueva: cada pantalla con su narración, la duración estimada
// por el largo del texto y el costo de la voz de cada pantalla.
describe('IA-24 v4 · historia narrada con voz nueva (ADR-027 fase 4, entrega 2)', () => {
  const historia = (): GuionCorto => guionDe(leer('../../ai/casos/loto/salidas/X-IA-24-video-corto-historia.json'), 'historia');

  it('CP-314 · con la voz nueva cada pantalla lleva su narración, la duración se estima por el texto y el costo por la voz de cada pantalla', () => {
    const h = historia();
    expect(h.escenas.every((e) => (e.narracion ?? '').length >= 100)).toBe(true);
    const nueva = { ...h, voz: 'historia' as const };
    expect(erroresGuionCorto(nueva, doc)).toEqual([]);
    const caracteres = h.escenas.reduce((s, e) => s + e.narracion!.length, 0);
    // LOTO usa Google Neural2 (16 US$ por millón de caracteres).
    expect(costoNarracionHistoria(nueva, doc)).toEqual({ caracteres, usd: Math.round(caracteres * 16) / 1_000_000 });
    expect(costoNarracionHistoria(h, doc)).toEqual({ caracteres: 0, usd: 0 });
    expect(duracionEstimadaMs('x'.repeat(150))).toBe(10_000);
    const conTexto = duracionGuion(nueva, doc);
    expect(conTexto).not.toBe(duracionGuion(h, doc));
    expect(duracionGuion({ ...nueva, escenas: nueva.escenas.map((e) => ({ ...e, narracion: `${e.narracion} ${'más texto '.repeat(6)}`.slice(0, 400) })) }, doc)).toBeGreaterThan(conTexto);
    expect(erroresGuionCorto({ ...nueva, escenas: nueva.escenas.map((e, i) => (i === 1 ? { ...e, narracion: ' ' } : e)) }, doc)).toEqual(['Con la voz nueva, cada pantalla lleva su narración (falta en «p08»)']);
    expect(erroresGuionCorto({ ...nueva, escenas: nueva.escenas.map((e, i) => (i === 0 ? { ...e, narracion: 'x'.repeat(401) } : e)) }, doc)).toEqual(['La narración de «p09» tiene 401 caracteres; el máximo es 400']);
    expect(erroresGuionCorto({ ...h, voz: 'robot' as never }, doc)).toEqual(['La voz del video es la del curso o la historia narrada']);
    expect(costoVozUsd(1_000_000, { proveedor: 'eleven-v4', voz: 'x' })).toBe(80);
    expect(costoVozUsd(1_000_000, { proveedor: 'google', voz: 'es-US-Chirp3-HD-A' })).toBe(30);
    expect(costoVozUsd(1_000_000, { proveedor: 'simulado' })).toBe(0);
  });
});

// ADR-027 fase 4, entrega 3 · La escena de cada pantalla: el clip del personaje primero, después la ilustración.
describe('escenas del video corto (ADR-027 fase 4, entrega 3)', () => {
  it('CP-318 · el clip hablado no saca a la pantalla del video y es su escena; sin clip, la pantalla compuesta; con la voz nueva, nunca el clip', () => {
    const pantalla = (id: string) => structuredClone(pantallasDe(doc).find((p) => p.id === id)!);
    const p04 = pantalla('p04');
    const clip = { id: 'b-clip', tipo: 'video', recursoId: 'clip-p04', narracionIncluida: true } as unknown as (typeof p04.bloques)[number];
    expect(escenaCorto(p04)).toBe('pantalla');
    p04.bloques.push(clip);
    expect(motivoNoElegible(p04)).toBeNull();
    expect(escenaCorto(p04)).toBe('clip');
    expect(escenaCorto(p04, true)).toBe('pantalla');
    // Un video que se mira (sin la narración) sigue fuera.
    p04.bloques.push({ id: 'b-vid', tipo: 'video', recursoId: 'vid-x' } as unknown as (typeof p04.bloques)[number]);
    expect(motivoNoElegible(p04)).toMatch(/actividad o un video/);
    // SUP-455 · Sin clip se graba la pantalla compuesta, también con ilustración.
    expect(escenaCorto(pantalla('p05'))).toBe('pantalla');
    expect(escenaCorto(pantalla('p16'))).toBe('pantalla');
    expect(escenaCorto(pantalla('p09'))).toBe('pantalla');
    expect(NOMBRE_ESCENA_CORTO.clip).toBe('Clip del personaje');
  });
});
