// @vitest-environment happy-dom
// ADR-038 · CP-433 · La narración empieza sola al llegar a cada pantalla; quien la pausa no la vuelve a oír sola hasta que
// la inicia; con la opción apagada, en revisión y en el editor no suena sola; un video con sonido la detiene.
import { afterEach, describe, expect, it } from 'vitest';
import { type CursoReproductor, montar, type OpcionesReproductor } from '../src/index.ts';
import { cursoLotoBase } from './catalogo.ts';

function abrir(opciones: Partial<OpcionesReproductor> = {}, narracionAutomatica?: boolean) {
  const curso = cursoLotoBase() as CursoReproductor;
  curso.navegacion = { ...curso.navegacion, patron: 'clasico', modo: 'libre', ...(narracionAutomatica === undefined ? {} : { narracionAutomatica }) } as NonNullable<CursoReproductor['navegacion']>;
  const contenedor = document.createElement('div');
  document.body.replaceChildren(contenedor);
  const play = HTMLMediaElement.prototype.play;
  const pause = HTMLMediaElement.prototype.pause;
  const sonidos: string[] = [];
  let suena = false;
  HTMLMediaElement.prototype.play = async function () { suena = true; sonidos.push(this.getAttribute('src') ?? ''); this.dispatchEvent(new Event('play')); };
  HTMLMediaElement.prototype.pause = function () { if (suena) { suena = false; this.dispatchEvent(new Event('pause')); } };
  Object.defineProperty(HTMLMediaElement.prototype, 'paused', { configurable: true, get: () => !suena });
  restaurar = () => { HTMLMediaElement.prototype.play = play; HTMLMediaElement.prototype.pause = pause; };
  const r = montar(contenedor, curso, { idioma: 'es', urlRecurso: (id) => `https://cdn/${id}`, ...opciones });
  const boton = () => contenedor.shadowRoot!.querySelector<HTMLButtonElement>('.ap-narracion button')!;
  return { r, sonidos, boton, raiz: contenedor.shadowRoot!, suena: () => suena };
}
let restaurar = () => undefined as void;
afterEach(() => { restaurar(); document.body.replaceChildren(); });

describe('narración automática (CP-433)', () => {
  it('suena sola en la primera pantalla y en cada una al llegar; el botón la pausa', () => {
    const x = abrir();
    expect(x.sonidos).toHaveLength(1);
    x.r.siguiente();
    expect(x.sonidos).toHaveLength(2);
    expect(new Set(x.sonidos).size).toBe(2);
    expect(x.boton().textContent).toContain('Pausar narración');
  });

  it('quien la pausa no la vuelve a oír sola hasta que pulsa «Escuchar narración»', () => {
    const x = abrir();
    x.boton().click();
    expect(x.suena()).toBe(false);
    x.r.siguiente();
    expect(x.sonidos).toHaveLength(1);
    x.boton().click();
    x.r.siguiente();
    expect(x.sonidos).toHaveLength(3);
  });

  it('no suena sola con la opción apagada, en revisión ni en el editor', () => {
    for (const x of [abrir({}, false), abrir({ revision: true }), abrir({ sinTiempos: true })]) {
      x.r.siguiente();
      expect(x.sonidos).toEqual([]);
    }
  });

  it('al volver al curso espera a que se elija continuar', () => {
    const x = abrir({ reanudar: { actual: 1, maxima: 1, vistas: ['p01', 'p02'], resultados: [], preguntar: true } as never });
    expect(x.sonidos).toEqual([]);
    x.raiz.querySelector<HTMLButtonElement>('.ap-reanudar button')!.click();
    expect(x.sonidos).toHaveLength(1);
  });

  it('SUP-497 · si el navegador la bloquea, arranca con el primer toque o tecla en cualquier parte, una sola vez', async () => {
    for (const evento of ['click', 'keydown']) {
      const x = abrir();
      x.boton().click();
      x.r.destruir();
      const play = HTMLMediaElement.prototype.play;
      let bloqueado = true;
      HTMLMediaElement.prototype.play = function () { return bloqueado ? Promise.reject(new DOMException('sin toque', 'NotAllowedError')) : play.call(this); };
      const contenedor = document.createElement('div');
      document.body.replaceChildren(contenedor);
      x.sonidos.length = 0;
      const r = montar(contenedor, cursoLotoBase() as CursoReproductor, { idioma: 'es', urlRecurso: (id) => `https://cdn/${id}` });
      await Promise.resolve();
      await Promise.resolve();
      expect(x.sonidos).toHaveLength(0);
      bloqueado = false;
      const tocar = () => contenedor.shadowRoot!.querySelector('.ap-lienzo')!.dispatchEvent(new Event(evento, { bubbles: true, composed: true }));
      tocar();
      expect(x.sonidos).toHaveLength(1);
      // Después de pausarla, otro toque no la vuelve a iniciar.
      contenedor.shadowRoot!.querySelector<HTMLButtonElement>('.ap-narracion button')!.click();
      tocar();
      expect(x.sonidos).toHaveLength(1);
      r.destruir();
      restaurar();
    }
  });

  it('un video con su propio sonido la detiene; el mudo de una ilustración, no', () => {
    const x = abrir();
    const v = document.createElement('video');
    x.raiz.querySelector('.ap-lienzo')!.append(v);
    v.muted = true;
    v.dispatchEvent(new Event('play'));
    expect(x.suena()).toBe(true);
    v.muted = false;
    v.dispatchEvent(new Event('play'));
    expect(x.suena()).toBe(false);
  });
});
