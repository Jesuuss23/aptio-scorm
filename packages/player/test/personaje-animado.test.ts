// @vitest-environment happy-dom
// ADR-032 · CP-352 · El personaje del cliente animado en el reproductor: una figura con sus cuadros apilados y uno solo a
// la vista; la boca sigue las marcas de la narración, en silencio vuelve al gesto de la pantalla, parpadea solo en el
// cuadro base, y reemplaza al narrador dibujado y al clip de video. SUP-456 (CP-350) · La zona útil de la escena.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mostrarBoca } from '../src/boca.ts';
import { ZONA_MINIMA, zonaUtil } from '../src/lienzo.ts';
import { animadoListo, bocaAnimada, cuadroDeBoca, ESPERA_GESTO_MS, figuraAnimada, gestoDePantalla, mostrarCuadro, parpadeoAnimado } from '../src/personaje-animado.ts';
import { montar } from '../src/reproductor.ts';
import type { BloqueVideo, CursoReproductor, PersonajeAnimadoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const NOMBRES = ['neutral', 'boca_media', 'boca_abierta', 'boca_o', 'parpadeo', 'saluda', 'senala', 'piensa'];
const animado = (nombres = NOMBRES): PersonajeAnimadoReproductor => ({ cuadros: Object.fromEntries(nombres.map((c) => [c, { recursoId: `cuadro-${c}` }])) });
// URL de datos: happy-dom intenta descargar las imágenes con dirección de red.
const DATOS = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';
const url = (c: { recursoId?: string; url?: string }) => c.url ?? (c.recursoId ? `${DATOS}#${c.recursoId}` : undefined);
const visible = (f: Element) => [...f.querySelectorAll('img.ap-pa-visible')].map((i) => (i as HTMLElement).dataset.cuadro);

describe('zona útil de la escena (CP-350)', () => {
  it('una zona chica crece hasta el mínimo, sin pisar al presentador ni salirse del lienzo', () => {
    const chica = { x: 23, y: 12, ancho: 42, alto: 50 };
    const z = zonaUtil(chica, { presentador: 'izquierda' });
    expect(z.ancho).toBe(ZONA_MINIMA.contenido.ancho);
    expect(z.alto).toBe(ZONA_MINIMA.contenido.alto);
    expect(z.x).toBeGreaterThanOrEqual(31);
    expect(z.x + z.ancho).toBeLessThanOrEqual(97);
    expect(z.y).toBeGreaterThanOrEqual(4);
    expect(z.y + z.alto).toBeLessThanOrEqual(96);
    // Con actividad, más: las tarjetas y las opciones necesitan lugar.
    const act = zonaUtil(chica, { presentador: 'izquierda', actividad: true });
    expect(act.ancho).toBe(ZONA_MINIMA.actividad.ancho);
    expect(act.alto).toBe(ZONA_MINIMA.actividad.alto);
    // A la derecha, el presentador limita por el otro lado.
    const der = zonaUtil(chica, { presentador: 'derecha', actividad: true });
    expect(der.x + der.ancho).toBeLessThanOrEqual(69);
  });

  it('una zona que ya es amplia no cambia', () => {
    const amplia = { x: 32, y: 6, ancho: 64, alto: 88 };
    expect(zonaUtil(amplia, { presentador: 'izquierda' })).toEqual(amplia);
  });
});

describe('figura del personaje animado (CP-352)', () => {
  afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });

  it('apila los cuadros y muestra solo el del gesto; oculta al lector de pantalla', () => {
    const f = figuraAnimada(animado(), url, { gesto: 'saluda', lado: 'izquierda' });
    expect(f.classList.contains('ap-personaje')).toBe(true);
    expect(f.getAttribute('aria-hidden')).toBe('true');
    expect(f.querySelectorAll('img[data-cuadro]')).toHaveLength(8);
    expect(f.querySelector('img')!.getAttribute('src')).toBe(`${DATOS}#cuadro-neutral`);
    expect(visible(f)).toEqual(['saluda']);
    expect(f.dataset.cuadro).toBe('saluda');
  });

  it('si falta un cuadro usa el más parecido, y al final el base', () => {
    const f = figuraAnimada(animado(['neutral', 'boca_media', 'boca_abierta']), url, { gesto: 'saluda', lado: 'izquierda' });
    expect(visible(f)).toEqual(['neutral']);
    expect(mostrarCuadro(f, 'boca_o')).toBe('boca_media');
    expect(animadoListo(animado(['neutral', 'boca_media', 'boca_abierta']), url)).toBe(true);
    expect(animadoListo(animado(['neutral', 'boca_media']), url)).toBe(false);
    expect(animadoListo(animado(), () => undefined)).toBe(false);
  });

  it('la boca sigue las marcas; en silencio queda el base un momento y luego vuelve el gesto', () => {
    vi.useFakeTimers();
    const f = figuraAnimada(animado(), url, { gesto: 'senala', lado: 'izquierda' });
    expect(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X'].map(cuadroDeBoca)).toEqual(['neutral', 'boca_media', 'boca_abierta', 'boca_abierta', 'boca_o', 'boca_o', 'boca_media', 'boca_media', 'neutral']);
    // El reproductor le habla con la misma función que al SVG del narrador.
    mostrarBoca(f, 'D');
    expect(visible(f)).toEqual(['boca_abierta']);
    mostrarBoca(f, 'F');
    expect(visible(f)).toEqual(['boca_o']);
    mostrarBoca(f, 'A');
    expect(visible(f)).toEqual(['neutral']);
    mostrarBoca(f, 'X');
    expect(visible(f)).toEqual(['neutral']);
    vi.advanceTimersByTime(ESPERA_GESTO_MS - 50);
    expect(visible(f)).toEqual(['neutral']);
    // Si vuelve a hablar antes, no salta al gesto.
    mostrarBoca(f, 'C');
    vi.advanceTimersByTime(ESPERA_GESTO_MS + 50);
    expect(visible(f)).toEqual(['boca_abierta']);
    mostrarBoca(f, 'X');
    vi.advanceTimersByTime(ESPERA_GESTO_MS + 50);
    expect(visible(f)).toEqual(['senala']);
    // Con la aguja quieta, en el acto.
    bocaAnimada(f, 'B');
    bocaAnimada(f, 'X', true);
    expect(visible(f)).toEqual(['senala']);
  });

  it('parpadea solo con el cuadro base a la vista', () => {
    const f = figuraAnimada(animado(), url, { gesto: 'neutral', lado: 'izquierda' });
    expect(parpadeoAnimado(f, true)).toBe(true);
    expect(visible(f)).toEqual(['parpadeo']);
    parpadeoAnimado(f, false);
    expect(visible(f)).toEqual(['neutral']);
    mostrarCuadro(f, 'boca_abierta');
    expect(parpadeoAnimado(f, true)).toBe(false);
    expect(visible(f)).toEqual(['boca_abierta']);
  });

  it('el gesto sale del tipo de pantalla y de la pose que eligió el equipo', () => {
    expect(gestoDePantalla('portada', false)).toBe('saluda');
    expect(gestoDePantalla('cierre', false)).toBe('saluda');
    expect(gestoDePantalla('interactiva', true)).toBe('senala');
    expect(gestoDePantalla('contenido', false)).toBe('neutral');
    expect(gestoDePantalla('contenido', false, 'pensando')).toBe('piensa');
    expect(gestoDePantalla('contenido', false, 'explicando')).toBe('senala');
  });
});

describe('personaje animado en la pantalla (CP-352)', () => {
  afterEach(() => document.body.replaceChildren());
  const ESCENA = { id: 'a', nombre: 'a', url: DATOS, zona: { x: 23, y: 12, ancho: 42, alto: 50 }, personaje: 'izquierda' as const };
  const kit = (extra: object = {}) => ({ modoPersonaje: { modo: 'animado' as const, zona: 'izquierda' as const }, personajeAnimado: animado(), ...extra });
  const montarEn = (c: CursoReproductor, k: object, id: string) => {
    const contenedor = document.createElement('div');
    document.body.append(contenedor);
    const r = montar(contenedor, c, { idioma: 'es', revision: true, urlRecurso: (rid) => `${DATOS}#${rid}`, kit: k });
    r.ir(id);
    return contenedor.shadowRoot!.querySelector(`[data-pantalla="${id}"]`)!;
  };

  it('reemplaza al narrador dibujado: va parado en la escena y la zona del contenido es amplia', () => {
    const p = montarEn(cursoLotoBase() as CursoReproductor, kit({ escenas: [ESCENA] }), 'p07');
    const figura = p.querySelector('.ap-escenario-personaje .ap-personaje-animado') as HTMLElement;
    expect(figura).not.toBeNull();
    expect(p.querySelector('.ap-personaje svg')).toBeNull();
    expect(p.classList.contains('ap-con-presentador')).toBe(true);
    // p07 tiene una actividad: señala el contenido, y la zona chica de la imagen crece al mínimo.
    expect(figura.dataset.gesto).toBe('senala');
    expect((p as HTMLElement).style.getPropertyValue('--ap-ez-ancho')).toBe(`${ZONA_MINIMA.actividad.ancho}%`);
    expect(p.querySelector('.ap-escenario-zona .ap-actividad')).not.toBeNull();
  });

  it('a la derecha del contenido no señala (el cuadro apunta hacia afuera)', () => {
    const p = montarEn(cursoLotoBase() as CursoReproductor, kit({ escenas: [{ ...ESCENA, personaje: 'derecha' }] }), 'p07');
    expect((p.querySelector('.ap-personaje-animado') as HTMLElement).dataset.gesto).toBe('neutral');
  });

  it('el clip de video del personaje no se muestra: la pantalla usa su narración y la figura', () => {
    const c = cursoLotoBase() as CursoReproductor;
    const p02 = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p02')!;
    p02.bloques.unshift({ id: 'p02-avatar', tipo: 'video', recursoId: 'vid-clip', narracionIncluida: true, croma: '#00b140', marcadores: [], reglas: { impedirAdelantar: false, porcentajeMinimo: 0 } } as BloqueVideo);
    const p = montarEn(c, kit(), 'p02');
    expect(p.querySelector('video')).toBeNull();
    expect(p.querySelector('.ap-personaje-clip')).toBeNull();
    expect(p.querySelector('.ap-personaje-animado')).not.toBeNull();
  });

  it('sin los cuadros mínimos, sigue el narrador dibujado', () => {
    const p = montarEn(cursoLotoBase() as CursoReproductor, { modoPersonaje: { modo: 'animado', zona: 'izquierda' }, personajeAnimado: animado(['neutral']) }, 'p02');
    expect(p.querySelector('.ap-personaje-animado')).toBeNull();
  });
});
