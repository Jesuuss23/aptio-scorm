// @vitest-environment happy-dom
// ADR-028 · CP-296 · Las escenas del kit en el reproductor: se alternan entre las pantallas de contenido, la imagen
// llena la pantalla, el contenido va en la zona del kit y el narrador animado se para dentro de la escena, del lado
// elegido. Las pantallas con actividad o video y la del clip a pantalla completa no llevan escena.
import { afterEach, describe, expect, it } from 'vitest';
import { montar } from '../src/reproductor.ts';
import type { BloqueVideo, CursoReproductor, EscenaReproductor, KitReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const URLS: Record<string, string> = { 'escena-oficina': 'https://cdn/oficina.webp', 'vid-clip': 'https://cdn/clip.mp4' };
const OFICINA: EscenaReproductor = { recursoId: 'escena-oficina', zona: { x: 30, y: 12, ancho: 62, alto: 66 }, personaje: 'izquierda' };
const MOSTRADOR: EscenaReproductor = { url: 'https://vista-previa/mostrador.webp', zona: { x: 4, y: 10, ancho: 52, alto: 78 }, personaje: 'derecha' };

const todas = (c: CursoReproductor) => c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas));

function abrir(kit: KitReproductor, pantalla: string, preparar?: (c: CursoReproductor) => void) {
  const contenedor = document.createElement('div');
  document.body.replaceChildren(contenedor);
  const c = cursoLotoBase();
  todas(c).find((x) => x.id === 'p01')!.bloques.push({ id: 'p01-personaje', tipo: 'personaje', recursoId: 'personaje-kit' } as never);
  preparar?.(c);
  const r = montar(contenedor, c, { idioma: 'es', revision: true, urlRecurso: (id) => URLS[id], kit });
  r.ir(pantalla);
  return { raiz: contenedor.shadowRoot!, c };
}

afterEach(() => { document.body.replaceChildren(); });

describe('escenas del kit en el reproductor (CP-296)', () => {
  it('la primera pantalla lleva la primera escena, con el contenido en su zona y el narrador dentro, del lado elegido', () => {
    const { raiz } = abrir({ escenas: [OFICINA, MOSTRADOR] }, 'p01');
    const s = raiz.querySelector<HTMLElement>('[data-pantalla="p01"]')!;
    expect(s.classList.contains('ap-con-escenario')).toBe(true);
    expect(s.classList.contains('ap-escenario-izquierda')).toBe(true);
    expect(s.querySelector('.ap-escenario-img')!.getAttribute('src')).toBe('https://cdn/oficina.webp');
    expect(s.querySelector('.ap-escenario')!.getAttribute('aria-hidden')).toBe('true');
    // SUP-456 · La zona crece hasta el mínimo útil (74 % de alto) y deja libre el lugar del narrador (31 %).
    expect(s.getAttribute('style')).toContain('--ap-ez-x:31%;--ap-ez-y:8%;--ap-ez-ancho:62%;--ap-ez-alto:74%');
    expect(s.querySelector('.ap-escenario-zona .ap-titulo-pantalla')).not.toBeNull();
    expect(s.querySelector('.ap-escenario-personaje.ap-lado-izquierda .ap-personaje')).not.toBeNull();
    expect(s.querySelector('.ap-medios .ap-personaje')).toBeNull();
  });

  it('las escenas se alternan en el orden de las pantallas y la URL directa sirve en la vista previa', () => {
    const { raiz, c } = abrir({ escenas: [OFICINA, MOSTRADOR] }, 'p02');
    const indice = todas(c).findIndex((p) => p.id === 'p02');
    const s = raiz.querySelector<HTMLElement>('[data-pantalla="p02"]')!;
    const esperada = indice % 2 === 0 ? 'https://cdn/oficina.webp' : 'https://vista-previa/mostrador.webp';
    expect(s.classList.contains('ap-con-escenario')).toBe(true);
    expect(s.querySelector('.ap-escenario-img')!.getAttribute('src')).toBe(esperada);
    expect(s.classList.contains(indice % 2 === 0 ? 'ap-escenario-izquierda' : 'ap-escenario-derecha')).toBe(true);
  });

  it('QA 2026-12-31 · con escena, la pantalla entra viva (escena, presentador y contenido), y en el editor queda quieta', () => {
    const s = abrir({ escenas: [OFICINA] }, 'p01').raiz.querySelector<HTMLElement>('[data-pantalla="p01"]')!;
    expect(s.classList.contains('ap-escena-viva')).toBe(true);
    // El ratón mueve los planos (paralaje), como en las capas sin escena.
    s.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: 0, clientY: 0 }));
    s.dispatchEvent(new Event('pointerleave'));
    expect(s.style.getPropertyValue('--ap-px')).toBe('');
    const contenedor = document.createElement('div');
    document.body.replaceChildren(contenedor);
    const r = montar(contenedor, cursoLotoBase(), { idioma: 'es', urlRecurso: (id) => URLS[id], kit: { escenas: [OFICINA] }, sinTiempos: true });
    r.ir('p01');
    expect(contenedor.shadowRoot!.querySelector('[data-pantalla="p01"]')!.classList.contains('ap-escena-viva')).toBe(false);
  });

  it('la instrucción que repite un texto se oculta, pero no si ese texto entra tarde: la actividad nunca queda sin ella', () => {
    const clases = (retardoS?: number) => {
      const curso = cursoLotoBase();
      const p = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((x) => x.id === 'p07')! as unknown as { bloques: Record<string, unknown>[]; ajustes?: unknown };
      const actividad = p.bloques.find((b) => b.tipo === 'interaccion')!.interaccion as { instruccion?: unknown };
      actividad.instruccion = { es: 'Elige qué hacer en cada situación y observa la consecuencia.' };
      p.bloques.push({ id: 'p07-repetido', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Elige qué hacer y mira la consecuencia de tu decisión.' } });
      if (retardoS !== undefined) p.ajustes = { 'p07-repetido': { retardoS } };
      const caja = document.createElement('div');
      document.body.replaceChildren(caja);
      montar(caja, curso, { idioma: 'es', urlRecurso: (id) => URLS[id], kit: { escenas: [OFICINA] } }).ir('p07');
      return caja.shadowRoot!.querySelector('.ap-instruccion')!.classList.contains('ap-oculto');
    };
    expect([clases(), clases(0.6), clases(9.7)]).toEqual([true, true, false]);
  });

  it('sin escenas en el kit, la pantalla se arma como siempre', () => {
    const s = abrir({}, 'p01').raiz.querySelector<HTMLElement>('[data-pantalla="p01"]')!;
    expect(s.classList.contains('ap-con-escenario')).toBe(false);
    expect(s.querySelector('.ap-escenario')).toBeNull();
    expect(s.querySelector('.ap-medios .ap-personaje')).not.toBeNull();
  });

  it('ADR-030 · una pantalla con actividad también lleva escena, marcada para ocultarla cuando se apila', () => {
    const c0 = cursoLotoBase();
    const conActividad = todas(c0).find((p) => p.bloques.some((b) => b.tipo === 'interaccion'))!;
    const s = abrir({ escenas: [OFICINA] }, conActividad.id).raiz.querySelector<HTMLElement>(`[data-pantalla="${conActividad.id}"]`)!;
    expect(s.classList.contains('ap-con-escenario')).toBe(true);
    expect(s.classList.contains('ap-escena-actividad')).toBe(true);
    expect(s.querySelector('.ap-escenario-zona .ap-actividad')).not.toBeNull();
  });

  it('con el personaje del cliente, la pantalla con clip va a pantalla completa con el clip, sin la escena', () => {
    const { raiz } = abrir({ escenas: [OFICINA], modoPersonaje: { modo: 'cliente', zona: 'izquierda' } }, 'p18', (c) => {
      const p = todas(c).find((x) => x.id === 'p18')!;
      Object.assign(p.bloques.find((b) => b.tipo === 'video') as BloqueVideo, { recursoId: 'vid-clip', narracionIncluida: true, marcadores: [] });
    });
    const s = raiz.querySelector<HTMLElement>('[data-pantalla="p18"]')!;
    expect(s.classList.contains('ap-pantalla-completa')).toBe(true);
    expect(s.classList.contains('ap-con-escenario')).toBe(false);
  });

  it('con el personaje del cliente, una pantalla sin clip lleva la escena y ningún SVG', () => {
    const s = abrir({ escenas: [OFICINA], modoPersonaje: { modo: 'cliente', zona: 'izquierda' } }, 'p01').raiz.querySelector<HTMLElement>('[data-pantalla="p01"]')!;
    expect(s.classList.contains('ap-con-escenario')).toBe(true);
    expect(s.querySelectorAll('.ap-personaje')).toHaveLength(0);
  });
});
