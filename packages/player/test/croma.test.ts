// @vitest-environment happy-dom
// ADR-031 · CP-346 · El clip «solo el personaje» en el reproductor: el verde de la clave queda transparente, el
// personaje (piel, ropa, pelo, blanco) queda opaco y el verde que rebota en el borde baja; la pantalla pone el clip con
// croma como presentador recortado (en la escena o junto al texto), con su botón y sin los controles del video.
import { afterEach, describe, expect, it } from 'vitest';
import { alfaCroma, presentadorCroma, quitarCroma, rgbDeHex } from '../src/croma.ts';
import { montar } from '../src/reproductor.ts';
import type { BloqueVideo, CursoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const VERDE = rgbDeHex('#00b140');
const rgb = (r: number, g: number, b: number) => ({ r: r / 255, g: g / 255, b: b / 255 });

describe('recorte del verde (CP-346)', () => {
  it('el verde de la clave y sus sombras suaves son fondo; el personaje es opaco', () => {
    expect(VERDE).toEqual({ r: 0, g: 177 / 255, b: 64 / 255 });
    expect(alfaCroma(VERDE, VERDE)).toBe(0);
    expect(alfaCroma(rgb(0, 140, 50), VERDE)).toBe(0); // verde en sombra
    expect(alfaCroma(rgb(20, 190, 80), VERDE)).toBe(0); // ruido de compresión
    for (const c of [rgb(230, 180, 150), rgb(217, 199, 167), rgb(40, 26, 20), rgb(255, 255, 255), rgb(30, 60, 140), rgb(200, 30, 30)]) {
      expect(alfaCroma(c, VERDE)).toBe(1);
    }
  });

  it('en el lienzo 2D, el fondo queda con alfa 0 y el borde pierde el verde que rebota', () => {
    const d = new Uint8ClampedArray([0, 177, 64, 255, 230, 180, 150, 255, 120, 170, 110, 255]);
    quitarCroma(d, VERDE);
    expect(d[3]).toBe(0);
    expect([...d.slice(4, 8)]).toEqual([230, 180, 150, 255]);
    // Un píxel del borde, verdoso: su verde no pasa del mayor entre rojo y azul más una parte.
    expect(d[9]!).toBeLessThan(170);
  });
});

describe('presentador recortado (CP-346)', () => {
  afterEach(() => document.body.replaceChildren());

  it('envuelve el video: lo deja transparente con su lienzo, un botón para escucharlo y sin controles', () => {
    const figura = document.createElement('figure');
    figura.className = 'ap-video';
    const video = document.createElement('video');
    video.controls = true;
    video.src = 'https://cdn/clip.mp4';
    figura.append(video);
    const p = presentadorCroma(figura, '#00b140', { escuchar: 'Escuchar narración', pausar: 'Pausar narración' });
    expect(p.classList.contains('ap-personaje-clip')).toBe(true);
    expect(p.classList.contains('ap-croma-activo')).toBe(true);
    expect(p.dataset.croma).toBe('#00b140');
    expect(video.controls).toBe(false);
    expect(video.crossOrigin).toBe('anonymous');
    expect(p.querySelector('canvas.ap-croma-lienzo')).not.toBeNull();
    expect(p.querySelector('button.ap-clip-control')!.getAttribute('aria-label')).toBe('Escuchar narración');
  });

  it('en la pantalla, el clip con croma va como presentador y no a pantalla completa', () => {
    const c: CursoReproductor = cursoLotoBase();
    const p = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p18')!;
    const v = p.bloques.find((b) => b.tipo === 'video') as BloqueVideo;
    Object.assign(v, { recursoId: 'vid-clip', poster: 'poster-clip', narracionIncluida: true, croma: '#00b140', marcadores: [] });
    const contenedor = document.createElement('div');
    document.body.append(contenedor);
    const urls: Record<string, string> = { 'vid-clip': 'https://cdn/clip.mp4', 'poster-clip': 'https://cdn/clip.webp' };
    const r = montar(contenedor, c, { idioma: 'es', revision: true, urlRecurso: (id) => urls[id], kit: { modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' } } });
    r.ir('p18');
    const pantalla = contenedor.shadowRoot!.querySelector('[data-pantalla="p18"]')!;
    expect(pantalla.classList.contains('ap-pantalla-completa')).toBe(false);
    expect(pantalla.querySelector('.ap-clip-fondo')).toBeNull();
    const presentador = pantalla.querySelector('.ap-personaje-clip')!;
    expect(presentador.querySelector('[data-bloque] video')).not.toBeNull();
  });
});
