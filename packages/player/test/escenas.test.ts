// @vitest-environment happy-dom
// HU-1817 · Escenas por capas: portada, contenido y cierre se arman con fondo y plano medio decorativos detrás del
// contenido (objetos y personaje delante). Cada capa tiene su animación de entrada y su paralaje con el ratón; las
// pantallas que piden una respuesta no llevan capas; el editor las dibuja quietas; «reducir movimiento» las quita.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ContextoPantalla, dibujarPantalla, TIPOS_CON_CAPAS } from '../src/pantalla.ts';
import { ESTILOS } from '../src/estilos.ts';
import { textos } from '../src/textos.ts';
import type { Pantalla, RolColor } from '../src/tipos.ts';

const paleta = { primario: '#0b3d91', secundario: '#1b7f3a', acento: '#ffb000', fondo: '#ffffff', texto: '#102033', blanco: '#ffffff' } as Record<RolColor, string>;

const ctx = (extra: Partial<ContextoPantalla> = {}): ContextoPantalla => ({
  idioma: 'es', tx: textos('es'), paleta, urlRecurso: () => undefined, revision: false,
  actividad: () => document.createElement('div'), ...extra,
});

const pantalla = (tipo: Pantalla['tipo']): Pantalla => ({
  id: 'p1', tipo, titulo: { es: 'Bloqueo y etiquetado' },
  bloques: [
    { id: 'p1-texto', tipo: 'texto', rol: 'parrafo', contenido: { es: 'Corta la energía antes de intervenir.' } },
    { id: 'p1-img', tipo: 'imagen', recursoId: 'img1', alt: { es: 'Candado en el interruptor' } },
    { id: 'p1-pj', tipo: 'personaje', recursoId: 'pj1', lado: 'derecha' },
  ],
} as Pantalla);

/** La línea de estilos (sin @media) que nombra un selector y anima. */
const reglaDe = (selector: string) => ESTILOS.split('\n').find((l) => l.includes(selector) && l.includes('animation') && !l.startsWith('@media'));

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('escenas por capas (HU-1817)', () => {
  it('una pantalla de contenido lleva fondo y plano medio decorativos detrás del contenido', () => {
    const el = dibujarPantalla(pantalla('contenido'), ctx());
    expect(el.classList.contains('ap-con-capas')).toBe(true);
    const capas = el.firstElementChild as HTMLElement;
    expect(capas.className).toBe('ap-capas');
    expect(capas.getAttribute('aria-hidden')).toBe('true');
    expect([...capas.children].map((c) => c.className)).toEqual(['ap-capa ap-capa-fondo', 'ap-capa ap-capa-medio']);
    expect(capas.querySelectorAll('.ap-forma')).toHaveLength(3);
    // Delante: el contenido con el objeto (imagen) y el personaje.
    expect(el.querySelector('.ap-medios > .ap-imagen')).not.toBeNull();
    expect(el.querySelector('.ap-medios > .ap-personaje.ap-lado-derecha')).not.toBeNull();
    // Las capas no tienen texto que lea el lector de pantalla ni elementos enfocables.
    expect(capas.textContent).toBe('');
    expect(capas.querySelector('a,button,input,[tabindex]')).toBeNull();
  });

  it('portada y cierre también; las pantallas interactivas, de evaluación y de video no', () => {
    expect([...TIPOS_CON_CAPAS].sort()).toEqual(['cierre', 'contenido', 'portada']);
    for (const tipo of ['portada', 'cierre'] as const) expect(dibujarPantalla(pantalla(tipo), ctx()).querySelector('.ap-capas')).not.toBeNull();
    for (const tipo of ['interactiva', 'evaluacion', 'video'] as const) {
      const el = dibujarPantalla(pantalla(tipo), ctx());
      expect(el.querySelector('.ap-capas')).toBeNull();
      expect(el.classList.contains('ap-con-capas')).toBe(false);
    }
  });

  it('cada capa tiene su animación y su paralaje, a ritmos distintos y por debajo de 2 s', () => {
    expect(reglaDe('.ap-capa-fondo{animation')).toContain('ap-capa-fondo 1.6s');
    expect(reglaDe('.ap-capa-medio{animation')).toContain('ap-capa-medio 1.2s');
    expect(reglaDe('.ap-medios>.ap-imagen')).toContain('ap-capa-objeto');
    expect(reglaDe('.ap-medios>.ap-personaje:not')).toContain('ap-capa-personaje');
    for (const m of ESTILOS.matchAll(/animation:ap-capa-[a-z-]+ ([\d.]+)s(?: ([\d.]+)s)?/g)) expect(Number(m[1]) + Number(m[2] ?? 0)).toBeLessThan(2);
    // Una sola vez: ninguna animación de capa se repite.
    expect(ESTILOS).not.toMatch(/ap-capa-[a-z-]+ [^;}]*infinite/);
    // El medio se desplaza más que el fondo con el ratón.
    const el = dibujarPantalla(pantalla('contenido'), ctx());
    const px = (v: string) => Number(el.style.getPropertyValue(v).replace('px', ''));
    expect(px('--ap-paralaje-medio')).toBeGreaterThan(px('--ap-paralaje-fondo'));
  });

  it('el objeto y el personaje entran con su capa sin pisar la animación elegida en el editor', () => {
    for (const s of ['.ap-medios>.ap-imagen', '.ap-medios>.ap-personaje:not']) expect(reglaDe(s)).toContain(':not([class*=ap-anim-])');
    // La entrada de la línea de tiempo (.ap-entra) se reemplaza por la de la capa: más específica, y la espera va en línea.
    expect(reglaDe('.ap-medios>.ap-imagen')).not.toContain('ap-entra');
  });

  it('«reducir movimiento» las quita: la regla del sistema va después y el panel de accesibilidad también aplica', () => {
    const ultima = ESTILOS.lastIndexOf('@keyframes ap-capa-');
    const quieto = ESTILOS.indexOf('@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}');
    expect(quieto).toBeGreaterThan(ultima);
    expect(ESTILOS).toContain('.ap-r.ap-sin-movimiento *');
  });

  it('el ratón mueve las capas; el dedo y «reducir movimiento» no', () => {
    const el = dibujarPantalla(pantalla('contenido'), ctx());
    document.body.append(el);
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200, right: 400, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });
    const mover = (pointerType: string) => el.dispatchEvent(new PointerEvent('pointermove', { pointerType, clientX: 400, clientY: 0, bubbles: true }));
    mover('touch');
    expect(el.style.getPropertyValue('--ap-px')).toBe('');
    mover('mouse');
    expect(el.style.getPropertyValue('--ap-px')).toBe('1.000');
    expect(el.style.getPropertyValue('--ap-py')).toBe('-1.000');
    el.dispatchEvent(new PointerEvent('pointerleave'));
    expect(el.style.getPropertyValue('--ap-px')).toBe('');
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q }));
    mover('mouse');
    expect(el.style.getPropertyValue('--ap-px')).toBe('');
  });

  it('en el editor las capas se ven pero quietas, sin paralaje', () => {
    const el = dibujarPantalla(pantalla('contenido'), ctx({ capasQuietas: true }));
    expect(el.classList.contains('ap-capas-quietas')).toBe(true);
    expect(el.querySelector('.ap-capas')).not.toBeNull();
    expect(reglaDe('.ap-capa-fondo{animation')).toContain(':not(.ap-capas-quietas)');
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200, right: 400, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });
    el.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: 400, clientY: 0 }));
    expect(el.style.getPropertyValue('--ap-px')).toBe('');
  });
});
