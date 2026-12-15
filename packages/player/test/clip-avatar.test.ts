// @vitest-environment happy-dom
// HU-2015 (ADR-025) · CP-261 · El clip hablado del personaje en el reproductor: el video muestra su póster y los
// subtítulos del idioma (pista de captions activa), no se reproduce solo, y como trae la narración de la pantalla, la
// pantalla no la reproduce aparte (no hay botón «Escuchar»).
import { afterEach, describe, expect, it } from 'vitest';
import { montar } from '../src/reproductor.ts';
import type { BloqueVideo, CursoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const URLS: Record<string, string> = { 'vid-clip': 'https://cdn/clip.mp4', 'poster-clip': 'https://cdn/clip.webp', 'vtt-p18': 'https://cdn/p18.vtt', 'audio-p18': 'https://cdn/p18.mp3' };

function curso(narracionIncluida: boolean): CursoReproductor {
  const c = cursoLotoBase();
  const p = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p18')!;
  const v = p.bloques.find((b) => b.tipo === 'video') as BloqueVideo;
  Object.assign(v, { recursoId: 'vid-clip', poster: 'poster-clip', subtitulos: { es: 'vtt-p18' }, narracionIncluida, marcadores: [] });
  p.narracion = { texto: { es: 'Hola, soy tu presentadora.' }, porIdioma: { es: { estado: 'generado', voz: { proveedor: 'eleven-v4', voz: 'roxas' }, hashTexto: 'abcdef12', recursoAudioId: 'audio-p18', duracionMs: 3000, bocas: [[0, 'X']], subtitulosId: 'vtt-p18' } } } as never;
  return c;
}

function abrir(narracionIncluida: boolean) {
  const contenedor = document.createElement('div');
  document.body.replaceChildren(contenedor);
  const r = montar(contenedor, curso(narracionIncluida), { idioma: 'es', revision: true, urlRecurso: (id) => URLS[id] });
  r.ir('p18');
  return contenedor.shadowRoot!;
}

afterEach(() => { document.body.replaceChildren(); });

describe('clip hablado en el reproductor (CP-261)', () => {
  it('el video lleva su póster y los subtítulos del idioma, y no se reproduce solo', () => {
    const video = abrir(true).querySelector('video')!;
    expect(video.getAttribute('src')).toBe('https://cdn/clip.mp4');
    expect(video.getAttribute('poster')).toBe('https://cdn/clip.webp');
    expect(video.hasAttribute('autoplay')).toBe(false);
    const pista = video.querySelector('track')!;
    expect([pista.getAttribute('kind'), pista.getAttribute('srclang'), pista.getAttribute('src'), pista.hasAttribute('default')]).toEqual(['captions', 'es', 'https://cdn/p18.vtt', true]);
    expect(pista.getAttribute('label')).toBe('Subtítulos');
  });

  it('con la narración incluida, la pantalla no ofrece «Escuchar»; sin ella, sí', () => {
    expect(abrir(true).querySelector<HTMLElement>('.ap-narracion')!.hidden).toBe(true);
    expect(abrir(false).querySelector<HTMLElement>('.ap-narracion')!.hidden).toBe(false);
  });
});
