// @vitest-environment happy-dom
// HU-1819 · Animación con intención en el reproductor: con el reloj de la línea de tiempo, el elemento se resalta en el
// segundo en que la voz lo nombra (`resaltarS`) durante 1,2 s, y la pantalla entra con su transición cada vez que se
// llega a ella. En el editor (sinTiempos) no hay transición; «reducir movimiento» deja el aro quieto y quita el movimiento.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESTILOS } from '../src/estilos.ts';
import { montar, type OpcionesReproductor } from '../src/reproductor.ts';
import { DURACION_RESALTE_S, duracionDe, resaltadoEn, resaltesDe } from '../src/tiempos.ts';
import type { CursoReproductor, Pantalla } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

function curso(ajustes: Pantalla['ajustes'], transicion?: Pantalla['transicion']): CursoReproductor {
  const c = cursoLotoBase();
  const p = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p05')!;
  if (ajustes) p.ajustes = ajustes;
  if (transicion) p.transicion = transicion;
  return c;
}
function abrir(c: CursoReproductor, opciones: OpcionesReproductor = { urlRecurso: () => undefined }) {
  const contenedor = document.createElement('div');
  document.body.replaceChildren(contenedor);
  const r = montar(contenedor, c, opciones);
  r.ir('p05');
  const el = (id: string) => contenedor.shadowRoot!.querySelector<HTMLElement>(`[data-bloque="${id}"]`)!;
  const seccion = () => contenedor.shadowRoot!.querySelector<HTMLElement>('[data-pantalla="p05"]')!;
  return { r, el, seccion };
}
const regla = (selector: string) => ESTILOS.split('\n').find((l) => l.startsWith(selector));

beforeEach(() => { vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout', 'Date'] }); });
afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });

describe('animación con intención en el reproductor (HU-1819)', () => {
  it('los resaltes salen de los ajustes en el orden de la pantalla y duran 1,2 s', () => {
    const p = { bloques: [{ id: 'a' }, { id: 'b' }], extras: [{ id: 'x' }], ajustes: { b: { resaltarS: 2.5 }, x: { resaltarS: 1 }, a: { resaltarS: -1 } } } as unknown as Pantalla;
    expect(resaltesDe(p)).toEqual([{ id: 'b', s: 2.5 }, { id: 'x', s: 1 }]);
    expect(DURACION_RESALTE_S).toBe(1.2);
    expect([resaltadoEn({ s: 2.5 }, 2.49), resaltadoEn({ s: 2.5 }, 2.5), resaltadoEn({ s: 2.5 }, 3.69), resaltadoEn({ s: 2.5 }, 3.7)]).toEqual([false, true, true, false]);
    // El resalte no alarga la pantalla más allá de la voz.
    expect(duracionDe({ ...curso({}).modulos[0]!.capsulas[0]!.pantallas.find((x) => x.id === 'p05')!, ajustes: { 'p05-dato': { resaltarS: 1.63 } } }, 'es')).toBe(6.33);
  });

  it('CP-177 · el dato clave se resalta cuando la voz dice su palabra y deja de estarlo 1,2 s después', () => {
    const { el } = abrir(curso({ 'p05-dato': { retardoS: 1.3, anclaPalabra: 4, resaltarS: 1.63, resaltarPalabra: 5, animacion: 'rebotar' } }));
    const resaltado = () => el('p05-dato').classList.contains('ap-resaltado');
    vi.advanceTimersByTime(1500);
    expect(resaltado()).toBe(false);
    vi.advanceTimersByTime(250);
    expect(resaltado()).toBe(true);
    // La entrada elegida sigue en el elemento: el aro es un pseudo-elemento y no la reinicia.
    expect(el('p05-dato').classList.contains('ap-anim-rebotar')).toBe(true);
    vi.advanceTimersByTime(1200);
    expect(resaltado()).toBe(false);
  });

  it('la pantalla entra con su transición cada vez que se llega; en el editor, no', () => {
    const { r, seccion } = abrir(curso({}, 'deslizar'));
    expect(seccion().classList.contains('ap-trans-deslizar')).toBe(true);
    r.ir('p06');
    r.ir('p05');
    expect(seccion().classList.contains('ap-trans-deslizar')).toBe(true);
    const editor = abrir(curso({}, 'zoom'), { urlRecurso: () => undefined, sinTiempos: true });
    expect([...editor.seccion().classList].some((c) => c.startsWith('ap-trans-'))).toBe(false);
    const sin = abrir(curso({}, 'ninguna'));
    expect([...sin.seccion().classList].some((c) => c.startsWith('ap-trans-'))).toBe(false);
  });

  it('el aro es del color de acento, no recibe clics y con «reducir movimiento» queda quieto; la regla del sistema va al final', () => {
    expect(regla('.ap-resaltado::after')).toContain('border:3px solid var(--ap-acento)');
    expect(regla('.ap-resaltado::after')).toContain('pointer-events:none');
    expect(ESTILOS).toContain('.ap-r.ap-sin-movimiento .ap-resaltado::after{animation:none!important}');
    for (const t of ['fundido', 'deslizar', 'zoom']) expect(regla(`.ap-trans-${t}`)).toMatch(/animation:ap-[a-z-]+ \.4\d?s/);
    const quieto = ESTILOS.indexOf('@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}');
    expect(quieto).toBeGreaterThan(ESTILOS.lastIndexOf('@keyframes ap-trans-zoom'));
  });
});
