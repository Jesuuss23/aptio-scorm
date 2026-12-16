// @vitest-environment happy-dom
// HU-2015 (ADR-025) · CP-261 · El clip hablado del personaje en el reproductor: el video muestra su póster y los
// subtítulos del idioma (pista de captions activa), no se reproduce solo, y como trae la narración de la pantalla, la
// pantalla no la reproduce aparte (no hay botón «Escuchar»).
import { afterEach, describe, expect, it } from 'vitest';
import { montar } from '../src/reproductor.ts';
import type { BloqueVideo, CursoReproductor, ModoPersonajeReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const URLS: Record<string, string> = { 'vid-clip': 'https://cdn/clip.mp4', 'poster-clip': 'https://cdn/clip.webp', 'vtt-p18': 'https://cdn/p18.vtt', 'audio-p18': 'https://cdn/p18.mp3' };

function curso(narracionIncluida: boolean): CursoReproductor {
  const c = cursoLotoBase();
  const p = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p18')!;
  const v = p.bloques.find((b) => b.tipo === 'video') as BloqueVideo;
  Object.assign(v, { recursoId: 'vid-clip', poster: 'poster-clip', subtitulos: { es: 'vtt-p18' }, narracionIncluida, marcadores: [] });
  // El personaje del kit también está en la pantalla, como bloque y como elemento extra del modo libre.
  p.bloques.push({ id: 'p18-personaje', tipo: 'personaje', recursoId: 'personaje-kit', pose: 'neutral' } as never);
  p.extras = [{ id: 'p18-extra-personaje', tipo: 'personaje', recursoId: 'personaje-kit', x: 0.7, y: 0.6, ancho: 0.25 } as never];
  p.narracion = { texto: { es: 'Hola, soy tu presentadora.' }, porIdioma: { es: { estado: 'generado', voz: { proveedor: 'eleven-v4', voz: 'roxas' }, hashTexto: 'abcdef12', recursoAudioId: 'audio-p18', duracionMs: 3000, bocas: [[0, 'X']], subtitulosId: 'vtt-p18' } } } as never;
  return c;
}

function abrir(narracionIncluida: boolean, modoPersonaje?: ModoPersonajeReproductor, pantalla = 'p18') {
  const contenedor = document.createElement('div');
  document.body.replaceChildren(contenedor);
  const c = curso(narracionIncluida);
  // Otra pantalla, sin clip, también con el personaje del kit.
  c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p01')!.bloques.push({ id: 'p01-personaje', tipo: 'personaje', recursoId: 'personaje-kit' } as never);
  const r = montar(contenedor, c, { idioma: 'es', revision: true, urlRecurso: (id) => URLS[id], ...(modoPersonaje ? { kit: { modoPersonaje } } : {}) });
  r.ir(pantalla);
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

  // SUP-438 · Con el clip del personaje del cliente, el clip es el personaje: el SVG del kit no aparece al lado.
  it('con el clip hablado no se dibuja el personaje SVG; sin clip, sí', () => {
    const con = abrir(true);
    expect(con.querySelectorAll('.ap-personaje')).toHaveLength(0);
    expect(con.querySelector('[data-pantalla="p18"]')!.classList.contains('ap-con-clip')).toBe(true);
    const sin = abrir(false);
    expect(sin.querySelectorAll('.ap-personaje').length).toBeGreaterThan(0);
    expect(sin.querySelector('[data-pantalla="p18"]')!.classList.contains('ap-con-clip')).toBe(false);
  });

  // ADR-027 · CP-289 · En el modo «personaje del cliente» el clip va a pantalla completa y el contenido encima.
  it('con el personaje del cliente en video, el clip es el fondo y el contenido va en la zona del kit', () => {
    const raiz = abrir(true, { modo: 'cliente', zona: 'arriba' });
    const seccion = raiz.querySelector('[data-pantalla="p18"]')!;
    expect([...seccion.classList]).toEqual(expect.arrayContaining(['ap-pantalla-completa', 'ap-zona-arriba']));
    expect(seccion.querySelector('.ap-clip-fondo video')!.getAttribute('src')).toBe('https://cdn/clip.mp4');
    const capa = seccion.querySelector('.ap-capa-contenido')!;
    expect(capa.querySelector('.ap-titulo-pantalla')).not.toBeNull();
    expect(capa.querySelector('video')).toBeNull();
    expect(raiz.querySelectorAll('.ap-personaje')).toHaveLength(0);
  });

  it('en ese modo, una pantalla sin clip tampoco muestra el personaje SVG; con el narrador, sí', () => {
    const cliente = abrir(true, { modo: 'cliente', zona: 'izquierda' }, 'p01');
    expect(cliente.querySelector('[data-pantalla="p01"]')!.classList.contains('ap-pantalla-completa')).toBe(false);
    expect(cliente.querySelectorAll('[data-pantalla="p01"] .ap-personaje')).toHaveLength(0);
    const narrador = abrir(true, { modo: 'narrador', zona: 'izquierda' }, 'p01');
    expect(narrador.querySelectorAll('[data-pantalla="p01"] .ap-personaje').length).toBeGreaterThan(0);
    // Con el narrador, la pantalla del clip no va a pantalla completa (SUP-438).
    const conClip = abrir(true, { modo: 'narrador', zona: 'izquierda' });
    expect(conClip.querySelector('[data-pantalla="p18"]')!.classList.contains('ap-pantalla-completa')).toBe(false);
  });
});
