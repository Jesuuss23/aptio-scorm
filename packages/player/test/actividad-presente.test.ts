// @vitest-environment happy-dom
// SUP-456 · CP-350 · La actividad no espera a la narración. La animación (IA-22) puede atar cada elemento a una palabra
// de la voz, también la actividad; si la narración se pausaba o no sonaba, la actividad no aparecía nunca y el pie
// igual pedía completarla (piloto «Minería 2», pantalla 4). Ahora está desde que se abre la pantalla y no sale; los
// textos sí siguen el reloj.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { montar } from '../src/reproductor.ts';
import type { CursoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

beforeEach(() => { vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout', 'Date'] }); });
afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });

describe('la actividad está desde el primer instante (CP-350)', () => {
  it('con la actividad atada al segundo 25 de la voz, se ve y se puede usar al abrir la pantalla', () => {
    const c = cursoLotoBase() as CursoReproductor;
    const p07 = c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((x) => x.id === 'p07')!;
    const actividad = p07.bloques.find((b) => b.tipo === 'interaccion')!;
    const texto = p07.bloques.find((b) => b.tipo === 'texto')!;
    p07.ajustes = { [actividad.id]: { retardoS: 25, anclaPalabra: 40, finS: 60, animacion: 'aparecer' }, [texto.id]: { retardoS: 8 } };
    const contenedor = document.createElement('div');
    document.body.replaceChildren(contenedor);
    const r = montar(contenedor, c, { urlRecurso: () => undefined, revision: true });
    r.ir('p07');
    const el = (id: string) => contenedor.shadowRoot!.querySelector<HTMLElement>(`[data-pantalla="p07"] [data-bloque="${id}"]`)!;
    vi.advanceTimersByTime(300);
    // El texto espera su segundo; la actividad no.
    expect(el(texto.id).classList.contains('ap-fuera')).toBe(true);
    expect(el(actividad.id).classList.contains('ap-fuera')).toBe(false);
    expect(Number.parseFloat(el(actividad.id).style.animationDelay)).toBeLessThanOrEqual(1.2);
    const carta = el(actividad.id).querySelector<HTMLButtonElement>('.ap-carta')!;
    expect(carta.getAttribute('aria-label')).toContain('oculta');
    carta.click();
    expect(carta.getAttribute('aria-label')).not.toContain('oculta');
    vi.advanceTimersByTime(9000);
    expect(el(texto.id).classList.contains('ap-fuera')).toBe(false);
    // Ni sale en su `finS`: una actividad a medio hacer no desaparece.
    vi.advanceTimersByTime(60_000);
    expect(el(actividad.id).classList.contains('ap-fuera')).toBe(false);
  });
});
