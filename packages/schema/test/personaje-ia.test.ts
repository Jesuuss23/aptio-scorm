// HU-1827 · CP-206 · Personajes armados con piezas sobre la plantilla de Ana: cada combinación del catálogo da un SVG
// con todas las capas obligatorias, las 9 bocas y el esqueleto completo (pasa `revisarPersonaje` como uno subido), con
// la piel, la cabeza, los colores de la ropa del kit y el accesorio pedidos. Las 3 propuestas de LOTO (IA-25) validan
// contra su esquema y sus reglas; un diseño fuera del catálogo o 3 personajes iguales se rechazan con su error.
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { BOCAS, CAPAS_ESQUELETO, revisarPersonaje } from '../src/marca.js';
import {
  ACCESORIOS, CABEZAS, COLORES_KIT, type DisenoPersonaje, disenoDe, erroresDiseno, erroresPropuestas, PIELES, type Piel, type SalidaPersonajes, svgPersonajeDiseno,
} from '../src/personaje-ia.js';
import { svgConColores } from '../src/personajes-base.js';

const leer = (ruta: string) => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const salida = (): SalidaPersonajes => leer('../../ai/casos/loto/salidas/X-IA-25-personajes.json');
const ids = (svg: string) => [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!);
const BASE: DisenoPersonaje = { nombre: 'Julio', papel: 'Técnico', estilo: 'plano', piel: 'oscura', cabeza: { pieza: 'gorra', color: 'primario' }, ropa: { principal: 'secundario', detalle: 'primario' }, accesorio: 'lentes' };

describe('personaje armado con piezas (HU-1827)', () => {
  it('CP-206 · cada pieza, piel, estilo y accesorio da un personaje completo, articulado y sin ids repetidos', () => {
    const casos: DisenoPersonaje[] = [];
    for (const pieza of CABEZAS) for (const accesorio of ACCESORIOS) casos.push({ ...BASE, cabeza: { pieza, color: 'castano' }, accesorio, estilo: casos.length % 2 ? 'ilustrado' : 'plano' });
    for (const piel of Object.keys(PIELES) as Piel[]) casos.push({ ...BASE, piel });
    for (const d of casos) {
      const svg = svgPersonajeDiseno(d);
      const lista = ids(svg);
      const r = revisarPersonaje({ ids: lista, viewBox: '0 0 300 400', bytes: svg.length });
      expect({ d: `${d.cabeza.pieza}/${d.accesorio}/${d.piel}`, errores: r.errores, faltan: r.bocasFaltantes, articulado: r.articulado, repetidos: lista.length - new Set(lista).size })
        .toEqual({ d: `${d.cabeza.pieza}/${d.accesorio}/${d.piel}`, errores: [], faltan: [], articulado: true, repetidos: 0 });
      expect(svg).toContain(`fill="${PIELES[d.piel]}"`);
      expect(svg).not.toContain('§');
      expect(d.piel === 'media' || !svg.includes('#C68B62')).toBe(true);
    }
    expect(BOCAS.every((b) => ids(svgPersonajeDiseno(BASE)).includes(`boca_${b}`))).toBe(true);
    expect(CAPAS_ESQUELETO.every((c) => ids(svgPersonajeDiseno(BASE)).includes(c))).toBe(true);
  });

  it('pone la cabeza, la ropa y el accesorio pedidos con los colores del kit', () => {
    const svg = svgPersonajeDiseno(BASE);
    expect(ids(svg)).toEqual(expect.arrayContaining(['gorra', 'lentes']));
    expect(ids(svg)).not.toContain('casco');
    expect(svg).toMatch(/<g id="gorra"><path [^>]*fill="#0000FE"/);
    // La ropa principal es el secundario del kit; el cuello, el primario; la franja, el acento.
    expect(svg).toContain('<rect x="16" y="52" width="40" height="44" rx="12" fill="#00FE00"/><rect x="31" y="52" width="10" height="16" fill="#0000FE"/><rect x="16" y="78" width="40" height="3" fill="#FE0000"/>');
    const conKit = svgConColores(svg, { primario: '#0B3D91', secundario: '#2E8B57', acento: '#F28C28' });
    expect(conKit).not.toMatch(/#0000FE|#00FE00|#FE0000/);
    // El chaleco va en cada pose fija y en el torso del esqueleto (se mueve con él).
    expect(svgPersonajeDiseno({ ...BASE, accesorio: 'chaleco' }).match(/class="chaleco"/g)).toHaveLength(6);
    // El ilustrado suma contorno y mejillas.
    expect(ids(svgPersonajeDiseno({ ...BASE, estilo: 'ilustrado' }))).toContain('mejillas');
    // Sin cabello, la cabeza queda solo con la cara.
    expect(ids(svgPersonajeDiseno({ ...BASE, cabeza: { pieza: 'sin-cabello', color: 'negro' } })).filter((x) => ['casco', 'gorra', 'cabello', 'flequillo'].includes(x))).toEqual([]);
    // El nombre va escapado en el título.
    expect(svgPersonajeDiseno({ ...BASE, nombre: 'Ana <b>' })).toContain('<title>Ana &lt;b&gt; ·');
    expect(Object.keys(COLORES_KIT)).toEqual(['primario', 'secundario', 'acento']);
  });

  it('CP-206 · las 3 propuestas de LOTO validan contra el esquema y las reglas; lo que sale del catálogo se rechaza', () => {
    const validar = new Ajv2020({ strict: false }).compile(leer('../../ai/esquemas/IA-25.salida.schema.json'));
    expect(validar(salida())).toBe(true);
    expect(erroresPropuestas(salida())).toEqual([]);
    expect(salida().propuestas.map((p) => p.nombre)).toEqual(['Carmen', 'Julio', 'Lucía']);
    expect(disenoDe(salida().propuestas[0]!)).not.toHaveProperty('motivo');

    expect(erroresDiseno({ ...BASE, ropa: { principal: 'acento', detalle: 'acento' } })).toEqual(['El personaje: la ropa lleva dos colores distintos del kit (principal y detalle)']);
    expect(erroresDiseno({ ...BASE, cabeza: { pieza: 'sombrero' as never, color: 'negro' } })[0]).toMatch(/^El personaje: la cabeza es una de casco, gorra/);
    expect(erroresDiseno({ ...BASE, nombre: '  ' })).toEqual(['El personaje: el nombre va de 1 a 30 caracteres']);
    expect(erroresDiseno(null)).toEqual(['El personaje no tiene diseño']);
    const dos = { propuestas: salida().propuestas.slice(0, 2) };
    expect(erroresPropuestas(dos)).toEqual(['Propón exactamente 3 personajes']);
    const iguales = { propuestas: salida().propuestas.map((p, i) => ({ ...salida().propuestas[0]!, nombre: `${p.nombre}${i}` })) };
    expect(erroresPropuestas(iguales)).toEqual(['Los 3 personajes deben verse distintos: cambia la piel, la cabeza, la ropa o el accesorio']);
    const mismoNombre = { propuestas: salida().propuestas.map((p) => ({ ...p, nombre: 'Ana' })) };
    expect(erroresPropuestas(mismoNombre)).toEqual(['Cada personaje lleva un nombre distinto']);
    const mala = structuredClone(salida());
    mala.propuestas[2]!.accesorio = 'capa' as never;
    expect(erroresPropuestas(mala)[0]).toMatch(/^El personaje 3: el accesorio es uno de/);
  });
});
