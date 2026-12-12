// HU-1826 (ADR-024) · Los 4 personajes base del catálogo pasan el mismo validador de capas que un personaje del
// cliente, se animan con el esqueleto y están al día con la plantilla de Ana.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAPAS_ESQUELETO, revisarPersonaje } from '../src/marca.js';
import { ESTILOS_PERSONAJE, PERSONAJES_BASE, personajeBase, svgConColores, svgPersonajeBase } from '../src/personajes-base.js';
// @ts-expect-error · script en JavaScript, sin tipos
import { DEFINICIONES, svgPersonaje } from '../scripts/generar-personajes.mjs';

const idsDe = (svg: string) => [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!);
const viewBoxDe = (svg: string) => /viewBox="([^"]+)"/.exec(svg)?.[1] ?? null;

describe('HU-1826 · catálogo de personajes base', () => {
  it('son 4, dos de cada estilo, con ids y nombres distintos', () => {
    expect(PERSONAJES_BASE).toHaveLength(4);
    for (const e of ESTILOS_PERSONAJE) expect(PERSONAJES_BASE.filter((p) => p.estilo === e)).toHaveLength(2);
    expect(new Set(PERSONAJES_BASE.map((p) => p.id)).size).toBe(4);
    expect(new Set(PERSONAJES_BASE.map((p) => p.nombre)).size).toBe(4);
    expect(personajeBase('nadie')).toBeUndefined();
    expect(svgPersonajeBase('nadie')).toBeUndefined();
  });

  it.each(PERSONAJES_BASE.map((p) => [p.id]))('%s pasa el validador de capas, sin avisos, y se anima con gestos', (id) => {
    const svg = svgPersonajeBase(id)!;
    const ids = idsDe(svg);
    const r = revisarPersonaje({ ids, viewBox: viewBoxDe(svg), bytes: Buffer.byteLength(svg) });
    expect(r.errores).toEqual([]);
    expect(r.avisos).toEqual([]);
    expect(r.articulado).toBe(true);
    expect(r.bocasFaltantes).toEqual([]);
    expect(ids[0]).toBe(id);
    for (const c of CAPAS_ESQUELETO) expect(svg).toMatch(new RegExp(`id="${c}" data-pivote="[\\d.]+ [\\d.]+"`));
    // Usa los colores marcadores del kit y no trae scripts ni imágenes.
    expect(svg).toContain('#0000FE');
    expect(svg).not.toMatch(/<script|<image|<foreignObject/);
  });

  it('el catálogo está al día con la plantilla de Ana (node packages/schema/scripts/generar-personajes.mjs)', () => {
    expect(DEFINICIONES.map((d: { id: string }) => d.id)).toEqual(PERSONAJES_BASE.map((p) => p.id));
    for (const d of DEFINICIONES) {
      expect(svgPersonajeBase(d.id)).toBe(svgPersonaje(d));
      expect(readFileSync(new URL(`../../../docs/diseno/personaje/catalogo/${d.id}.svg`, import.meta.url), 'utf8')).toBe(svgPersonaje(d));
    }
  });

  it('se muestra con los colores del kit del cliente', () => {
    const svg = svgConColores(svgPersonajeBase('mateo')!, { primario: '#123456', secundario: '#654321', acento: '#ABCDEF' });
    expect(svg).not.toMatch(/#0000FE|#00FE00|#FE0000/);
    expect(svg).toContain('#123456');
    expect(svg).toContain('#ABCDEF');
  });
});
