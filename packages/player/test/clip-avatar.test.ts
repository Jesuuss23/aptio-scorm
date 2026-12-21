// @vitest-environment happy-dom
// HU-2015 (ADR-025) · CP-261 · El clip hablado del personaje en el reproductor: el video muestra su póster y los
// subtítulos del idioma. ADR-033 · CP-370: con la narración de la pantalla, el clip es el personaje y la sigue mudo.
import { afterEach, describe, expect, it } from 'vitest';
import { aplanar, motivoBloqueo } from '../src/navegacion.ts';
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
  // ADR-033 · CP-370 · El clip es el personaje de la pantalla: sigue a la narración, mudo y sin controles propios.
  it('con la narración de la pantalla, el clip va mudo, sin controles ni subtítulos propios, y manda «Escuchar narración»', () => {
    const raiz = abrir(true);
    const video = raiz.querySelector('video')!;
    expect(video.getAttribute('src')).toBe('https://cdn/clip.mp4');
    expect(video.getAttribute('poster')).toBe('https://cdn/clip.webp');
    expect(video.hasAttribute('autoplay')).toBe(false);
    expect([video.muted, video.controls, video.getAttribute('aria-hidden')]).toEqual([true, false, 'true']);
    expect(video.querySelector('track')).toBeNull();
    expect(video.closest('.ap-clip-esclavo')).not.toBeNull();
    expect(raiz.querySelector<HTMLElement>('.ap-narracion')!.hidden).toBe(false);
  });

  it('el clip arranca, se pausa y se alinea con la narración', () => {
    const contenedor = document.createElement('div');
    document.body.replaceChildren(contenedor);
    const sonidos: HTMLAudioElement[] = [];
    const crear = document.createElement.bind(document);
    document.createElement = ((nombre: string, o?: ElementCreationOptions) => {
      const el = crear(nombre, o);
      if (nombre === 'audio') sonidos.push(el as HTMLAudioElement);
      return el;
    }) as typeof document.createElement;
    try {
      const r = montar(contenedor, curso(true), { idioma: 'es', revision: true, urlRecurso: (id) => URLS[id] });
      r.ir('p18');
    } finally {
      document.createElement = crear;
    }
    const video = contenedor.shadowRoot!.querySelector('video')!;
    const audio = sonidos.find((a) => a.getAttribute('src') === 'https://cdn/p18.mp3')!;
    const llamadas: string[] = [];
    video.play = () => { llamadas.push('play'); return Promise.resolve(); };
    video.pause = () => { llamadas.push('pause'); };
    Object.defineProperty(audio, 'currentTime', { value: 2, writable: true });
    audio.dispatchEvent(new Event('play'));
    expect(llamadas).toEqual(['play']);
    expect(video.currentTime).toBe(2);
    audio.dispatchEvent(new Event('pause'));
    expect(llamadas).toEqual(['play', 'pause']);
  });

  it('un desfase chico de la boca se corrige con el ritmo del clip, sin salto; al igualarse vuelve al ritmo normal', () => {
    const contenedor = document.createElement('div');
    document.body.replaceChildren(contenedor);
    const sonidos: HTMLAudioElement[] = [];
    const crear = document.createElement.bind(document);
    document.createElement = ((nombre: string, o?: ElementCreationOptions) => {
      const el = crear(nombre, o);
      if (nombre === 'audio') sonidos.push(el as HTMLAudioElement);
      return el;
    }) as typeof document.createElement;
    try {
      montar(contenedor, curso(true), { idioma: 'es', revision: true, urlRecurso: (id) => URLS[id] }).ir('p18');
    } finally {
      document.createElement = crear;
    }
    const video = contenedor.shadowRoot!.querySelector('video')!;
    const audio = sonidos.find((a) => a.getAttribute('src') === 'https://cdn/p18.mp3')!;
    const en = (deAudio: number, deVideo: number) => {
      Object.defineProperty(audio, 'currentTime', { value: deAudio, writable: true, configurable: true });
      Object.defineProperty(video, 'currentTime', { value: deVideo, writable: true, configurable: true });
      audio.dispatchEvent(new Event('timeupdate'));
    };
    en(2, 1.9);
    expect([video.currentTime, video.playbackRate]).toEqual([1.9, 1.1]);
    en(2, 2.12);
    expect([video.currentTime, Math.round(video.playbackRate * 100)]).toEqual([2.12, 88]);
    en(2, 2.01);
    expect(video.playbackRate).toBe(1);
    en(5, 2);
    expect([video.currentTime, video.playbackRate]).toEqual([5, 1]);
  });

  // El clip es el personaje, no un video que mirar: la pantalla obligatoria no queda bloqueada con «Mira el video».
  it('el clip hablado no cuenta como actividad ni bloquea «Siguiente»; un video de contenido, sí', () => {
    const plana = (narracionIncluida: boolean) => {
      const c = curso(narracionIncluida);
      const p = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p18')!;
      p.obligatoria = true;
      p.bloques = p.bloques.filter((b) => b.tipo !== 'interaccion');
      const lista = aplanar(c);
      const x = lista.find((y) => y.pantalla.id === 'p18')!;
      return { conActividad: x.conActividad, conVideo: x.conVideo, motivo: motivoBloqueo(lista, { actual: x.indice, maxima: x.indice, resultados: new Map() }, 'secuencial', x.indice + 1) };
    };
    expect(plana(true)).toEqual({ conActividad: false, conVideo: false, motivo: null });
    expect(plana(false)).toEqual({ conActividad: true, conVideo: true, motivo: 'video' });
  });

  it('sin audio de narración en el idioma, el clip queda con sus controles y su sonido; sin clip, la narración suena normal', () => {
    const contenedor = document.createElement('div');
    document.body.replaceChildren(contenedor);
    const c = curso(true);
    delete c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p18')!.narracion;
    montar(contenedor, c, { idioma: 'es', revision: true, urlRecurso: (id) => URLS[id] }).ir('p18');
    const video = contenedor.shadowRoot!.querySelector('video')!;
    expect([video.muted, video.controls]).toEqual([false, true]);
    expect(video.querySelector('track')!.getAttribute('src')).toBe('https://cdn/p18.vtt');
    expect(contenedor.shadowRoot!.querySelector<HTMLElement>('.ap-narracion')!.hidden).toBe(true);
    expect(abrir(false).querySelector<HTMLElement>('.ap-narracion')!.hidden).toBe(false);
    expect(abrir(false).querySelector('.ap-clip-esclavo')).toBeNull();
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
