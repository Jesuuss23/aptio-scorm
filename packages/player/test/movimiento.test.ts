// @vitest-environment happy-dom
// HU-2025 (ADR-037) · CP-431 · La ilustración en movimiento: el video va mudo y en bucle sobre la imagen, que conserva su
// texto alternativo; se pausa con un botón; queda la imagen sola en el editor, con otra imagen o si el video no carga.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { alternarMovimientos } from '../src/movimiento.ts';
import { dibujarPantalla } from '../src/pantalla.ts';
import { textos } from '../src/textos.ts';
import type { Bloque, Pantalla } from '../src/tipos.ts';

const PALETA = { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033', blanco: '#FFFFFF', alerta: '#B42318' };
const URLS: Record<string, string> = { img: 'ilustracion.webp', mov: 'mov.mp4' };
const dibujar = (extra: object = {}, ctx: object = {}) => {
  const bloques = [
    { id: 'p03-titulo', tipo: 'texto', rol: 'titulo', contenido: { es: 'Las seis energías' } },
    { id: 'p03-img', tipo: 'imagen', recursoId: 'img', decorativa: false, alt: { es: 'Un tablero' }, movimiento: { recursoId: 'mov', de: 'img' }, ...extra },
  ] as unknown as Bloque[];
  const el = dibujarPantalla({ id: 'p03', tipo: 'contenido', titulo: { es: 'x' }, obligatoria: false, bloques } as unknown as Pantalla, {
    idioma: 'es', tx: textos('es'), paleta: PALETA, urlRecurso: (id: string) => URLS[id], revision: false, actividad: () => document.createElement('div'), ...ctx,
  });
  document.body.replaceChildren(el);
  return el;
};
/** happy-dom no reproduce: se simula el estado del video. */
function simular(v: HTMLVideoElement) {
  let pausado = true;
  Object.defineProperty(v, 'paused', { configurable: true, get: () => pausado });
  v.play = vi.fn<() => Promise<void>>(async () => { pausado = false; v.dispatchEvent(new Event('playing')); });
  v.pause = vi.fn<() => void>(() => { pausado = true; v.dispatchEvent(new Event('pause')); });
  return v;
}
afterEach(() => { document.body.className = ''; });

describe('ilustración en movimiento (CP-431)', () => {
  it('el video va mudo, en bucle y oculto al lector; la imagen conserva su texto y el botón lo pausa', async () => {
    const el = dibujar();
    const v = simular(el.querySelector<HTMLVideoElement>('.ap-mov-caja > video.ap-mov')!);
    expect([v.muted, v.hasAttribute('loop'), v.hasAttribute('playsinline'), v.getAttribute('aria-hidden')]).toEqual([true, true, true, 'true']);
    expect(el.querySelector('.ap-mov-caja > img')!.getAttribute('alt')).toBe('Un tablero');
    const boton = el.querySelector<HTMLButtonElement>('.ap-mov-boton')!;
    expect(boton.hidden).toBe(true);
    await v.play();
    expect(el.querySelector('.ap-mov-activo')).not.toBeNull();
    expect([boton.hidden, boton.getAttribute('aria-label')]).toEqual([false, 'Pausar el movimiento de la imagen']);
    boton.click();
    expect([v.paused, boton.getAttribute('aria-label')]).toEqual([true, 'Reanudar el movimiento de la imagen']);
    // Lo que la persona pausó no vuelve solo al quitar «reducir movimiento».
    alternarMovimientos(document, false);
    expect(v.paused).toBe(true);
    boton.click();
    expect(v.paused).toBe(false);
    alternarMovimientos(document, true);
    expect(v.paused).toBe(true);
    alternarMovimientos(document, false);
    expect(v.paused).toBe(false);
    // Si el video falla, vuelve la imagen y no queda un botón suelto.
    v.dispatchEvent(new Event('error'));
    expect([el.querySelector('.ap-mov-activo'), boton.hidden]).toEqual([null, true]);
  });

  it('como fondo de la pantalla usa las reglas de la imagen y el botón queda fuera de la escena', async () => {
    const el = dibujar({ comoFondo: true });
    const v = simular(el.querySelector<HTMLVideoElement>('.ap-escenario > video.ap-escenario-img')!);
    await v.play();
    expect(el.querySelector('.ap-escenario')!.classList.contains('ap-mov-activo')).toBe(true);
    expect(el.querySelector('.ap-escenario .ap-mov-boton')).toBeNull();
    expect(el.querySelector<HTMLElement>(':scope > .ap-mov-boton')!.hidden).toBe(false);
  });

  it('con «reducir movimiento» no arranca', async () => {
    document.body.className = 'ap-sin-movimiento';
    const el = dibujar();
    const v = simular(el.querySelector<HTMLVideoElement>('video.ap-mov')!);
    await v.play();
    expect([v.paused, el.querySelector('.ap-mov-activo')]).toEqual([true, null]);
  });

  it('CP-435 · si no arranca solo, queda la imagen con ▶ y la persona decide verlo', async () => {
    document.body.className = 'ap-sin-movimiento';
    const el = dibujar();
    const v = simular(el.querySelector<HTMLVideoElement>('video.ap-mov')!);
    const boton = el.querySelector<HTMLButtonElement>('.ap-mov-boton')!;
    v.dispatchEvent(new Event('loadeddata'));
    expect([v.paused, boton.hidden, boton.textContent]).toEqual([true, false, '▶']);
    boton.click();
    expect([v.paused, el.querySelector('.ap-mov-activo') !== null]).toEqual([false, true]);
    // Volver a pedir menos movimiento lo detiene.
    alternarMovimientos(document, true);
    expect(v.paused).toBe(true);
  });

  it('CP-435 · si el navegador bloquea el arranque, vuelve a intentarlo con el primer toque', async () => {
    const el = dibujar();
    const v = simular(el.querySelector<HTMLVideoElement>('video.ap-mov')!);
    const permitido = v.play;
    v.play = vi.fn<() => Promise<void>>(() => Promise.reject(new Error('NotAllowedError')));
    v.dispatchEvent(new Event('loadeddata'));
    await Promise.resolve();
    await Promise.resolve();
    expect([v.paused, el.querySelector<HTMLButtonElement>('.ap-mov-boton')!.hidden]).toEqual([true, false]);
    v.play = permitido;
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(v.paused).toBe(false);
  });

  it('CP-435 · en el lienzo del editor también se mueve', () => {
    const ctx = { capasQuietas: true, conMovimientos: true };
    expect(dibujar({}, ctx).querySelector('.ap-mov-caja > video')).not.toBeNull();
    expect(dibujar({ comoFondo: true }, ctx).querySelector('.ap-escenario > video')).not.toBeNull();
  });

  it('solo la imagen: en la captura y las miniaturas, si la imagen ya es otra o si falta el video', () => {
    for (const el of [dibujar({}, { capasQuietas: true }), dibujar({ comoFondo: true }, { capasQuietas: true }), dibujar({ movimiento: { recursoId: 'mov', de: 'otra' } }), dibujar({ movimiento: { recursoId: 'no-vino', de: 'img' } })]) {
      expect(el.querySelector('video,.ap-mov-boton')).toBeNull();
      expect(el.querySelector('img')!.getAttribute('src')).toBe('ilustracion.webp');
    }
  });
});
