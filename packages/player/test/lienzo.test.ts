// @vitest-environment happy-dom
// ADR-030 · Escenario 16:9: cuándo se usa, dónde va el lienzo, qué escena le toca a cada pantalla y cómo se encaja el
// contenido sin scroll.
import { describe, expect, it } from 'vitest';
import { AJUSTE_CUADRO, AJUSTE_MAXIMO, AJUSTE_MINIMO, ajustarAlLienzo, colocarLienzo, escenaDeColor, escenaPara, LIENZO_CUADRO, usaEscenario } from '../src/lienzo.ts';
import type { EscenaReproductor, Pantalla } from '../src/tipos.ts';

const escena = (ancho: number, alto: number, nombre: string): EscenaReproductor => ({ url: `${nombre}.webp`, zona: { x: 0, y: 0, ancho, alto }, personaje: 'izquierda' });
const pantalla = (tipo: string, actividad = false) => ({ tipo, bloques: actividad ? [{ tipo: 'interaccion' }] : [{ tipo: 'texto' }] }) as unknown as Pick<Pantalla, 'tipo' | 'bloques'>;

describe('escenario 16:9 (ADR-030)', () => {
  it('se usa en horizontal desde 560 px; en vertical o angosto se apila', () => {
    expect(usaEscenario(1280, 720)).toBe(true);
    expect(usaEscenario(560, 400)).toBe(true);
    expect(usaEscenario(559, 300)).toBe(false);
    expect(usaEscenario(800, 1200)).toBe(false);
  });

  it('CP-415 · ADR-036 · el lienzo crece a lo ancho o a lo alto para llenar la ventana, sin franjas', () => {
    expect(colocarLienzo(1280, 720)).toEqual({ ancho: 1280, alto: 720, escala: 1, x: 0, y: 0 });
    expect(colocarLienzo(1600, 720)).toEqual({ ancho: 1600, alto: 720, escala: 1, x: 0, y: 0 });
    expect(colocarLienzo(640, 480)).toEqual({ ancho: 1280, alto: 960, escala: 0.5, x: 0, y: 0 });
    // La ventana de SCORM Cloud donde se vieron las franjas: llena los 1920 × 842 que quedan.
    const l = colocarLienzo(1920, 842);
    expect(l.ancho * l.escala).toBeCloseTo(1920, -0.5);
    expect(l.alto * l.escala).toBeCloseTo(842, -0.5);
    // Un monitor ultra ancho no estira la lectura sin fin.
    expect(colocarLienzo(3440, 900).ancho).toBe(2016);
  });

  it('lo puesto a mano en el editor conserva 16:9 exacto, centrado', () => {
    const colocarLienzo16 = (w: number, a: number) => { const { escala, x, y } = colocarLienzo(w, a, true); return { escala, x, y }; };
    expect(colocarLienzo16(1280, 720)).toEqual({ escala: 1, x: 0, y: 0 });
    expect(colocarLienzo16(1920, 1080)).toEqual({ escala: 1.5, x: 0, y: 0 });
    // Más ancho que 16:9: franjas a los lados.
    expect(colocarLienzo16(1600, 720)).toEqual({ escala: 1, x: 160, y: 0 });
    // Más alto: franjas arriba y abajo.
    const c = colocarLienzo16(640, 600);
    expect(c.escala).toBe(0.5);
    expect(c).toMatchObject({ x: 0, y: 120 });
  });

  it('la portada y el cierre usan la primera escena, las actividades la de zona más ancha y las demás se alternan', () => {
    const [pizarra, panel, sala] = [escena(40, 60, 'pizarra'), escena(70, 80, 'panel'), escena(50, 60, 'sala')];
    const escenas = [pizarra, panel, sala];
    expect(escenaPara(pantalla('portada'), 0, escenas)).toBe(pizarra);
    expect(escenaPara(pantalla('cierre'), 7, escenas)).toBe(pizarra);
    expect(escenaPara(pantalla('interactiva', true), 2, escenas)).toBe(panel);
    expect([1, 2, 3].map((i) => escenaPara(pantalla('contenido'), i, escenas))).toEqual([panel, sala, pizarra]);
    expect(escenaPara(pantalla('contenido'), 0, [])).toBeNull();
  });

  it('reduce la letra de la zona desde 1,2 hasta que cabe y, si no cabe ni al 80 %, la deja desplazable', () => {
    const zona = document.createElement('div');
    zona.className = 'ap-escenario-zona';
    const pant = document.createElement('section');
    pant.append(zona);
    // El alto del contenido baja con el ajuste: cabe a 0,8.
    let alto = 0;
    Object.defineProperty(zona, 'clientHeight', { get: () => 400 });
    Object.defineProperty(zona, 'clientWidth', { get: () => 600 });
    Object.defineProperty(zona, 'scrollWidth', { get: () => 600 });
    Object.defineProperty(zona, 'scrollHeight', { get: () => Math.round(alto * Number(zona.style.getPropertyValue('--ap-ajuste') || 1)) });
    alto = 500;
    expect(ajustarAlLienzo(pant)).toBe(0.8);
    expect(zona.classList.contains('ap-desborda')).toBe(false);
    alto = 900;
    expect(ajustarAlLienzo(pant)).toBe(AJUSTE_MINIMO);
    expect(zona.classList.contains('ap-desborda')).toBe(true);
    alto = 300;
    expect(ajustarAlLienzo(pant)).toBe(AJUSTE_MAXIMO);
    expect(zona.classList.contains('ap-desborda')).toBe(false);
  });
});

describe('cuadro de un video (SUP-486)', () => {
  it('CP-420 · el lienzo tiene la proporción del formato; la letra puede crecer y bajar más que en el curso', () => {
    expect(LIENZO_CUADRO['1:1'].ancho).toBe(LIENZO_CUADRO['1:1'].alto);
    expect(LIENZO_CUADRO['9:16'].ancho / LIENZO_CUADRO['9:16'].alto).toBeCloseTo(9 / 16, 6);
    for (const c of ['completo', '16:9'] as const) expect(LIENZO_CUADRO[c].ancho / LIENZO_CUADRO[c].alto).toBeCloseTo(16 / 9, 6);
    const el = document.createElement('section');
    // Cabe solo con la letra al 60 %.
    Object.defineProperties(el, { clientHeight: { get: () => 100 }, clientWidth: { get: () => 100 }, scrollWidth: { get: () => 100 }, scrollHeight: { get: () => (Number(el.style.getPropertyValue('--ap-ajuste')) > 0.6 ? 200 : 100) } });
    expect(ajustarAlLienzo(el, AJUSTE_CUADRO.corto)).toBe(0.6);
    expect(el.classList.contains('ap-desborda')).toBe(false);
    expect(ajustarAlLienzo(el)).toBe(AJUSTE_MINIMO);
    expect(el.classList.contains('ap-desborda')).toBe(true);
  });

  it('CP-420 · sin escenas en el kit, el fondo del video corto sale de sus colores', () => {
    const e = escenaDeColor({ primario: '#0B3D91', secundario: '#117755', acento: '#F28C28' });
    expect(decodeURIComponent(e.url!)).toContain('fill="#0B3D91"');
    expect(e.url).toMatch(/^data:image\/svg\+xml,/);
  });
});
