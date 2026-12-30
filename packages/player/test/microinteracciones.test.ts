// @vitest-environment happy-dom
// HU-1820 · Microinteracciones: el acierto y el error responden con una animación (las clases que ya marcan el
// resultado tienen la suya en los estilos), los contadores laten al cambiar, las tarjetas giran y el resultado cuenta
// hasta su cifra. La cifra es decorativa (aria-hidden): el texto del resultado no cambia. Con «reducir movimiento» la
// cifra aparece de una vez y la regla del sistema quita todas las animaciones.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { contarHasta, type ContextoActividad, latir, pieResultado, sinMovimiento } from '../src/interacciones/comun.ts';
import { ACTIVIDADES } from '../src/interacciones/index.ts';
import { ESTILOS } from '../src/estilos.ts';
import { textos } from '../src/textos.ts';
import type { TipoInteraccion } from '../src/tipos.ts';
import { datosDe } from './catalogo.ts';

const ctx = (): ContextoActividad => ({
  id: 'p1', idioma: 'es', tx: textos('es'), modo: 'formativa', intentosMaximos: null, urlRecurso: () => undefined,
  anunciar: () => undefined, terminar: () => undefined, activo: () => true,
});

function montar(tipo: TipoInteraccion) {
  const { datos } = datosDe(tipo);
  const juego = document.createElement('div');
  juego.className = 'ap-juego';
  juego.append(ACTIVIDADES[tipo](structuredClone(datos), ctx()));
  document.body.replaceChildren(juego);
  return juego;
}

/** Reglas CSS (sin @media) que mencionan un selector. */
const reglaDe = (selector: string) => ESTILOS.split('\n').find((l) => l.includes(selector) && l.includes('animation:') && !l.startsWith('@media'));

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('microinteracciones (HU-1820)', () => {
  it('cada señal de acierto y de error tiene su animación, y «reducir movimiento» las quita después', () => {
    for (const s of ['.ap-opcion.ap-correcta', '.ap-marca.ap-bien', '.ap-acierto', '.ap-carta.ap-pareja', '.ap-punto.ap-visto']) expect(reglaDe(s) ?? s).toContain('ap-pop');
    for (const s of ['.ap-opcion.ap-incorrecta', '.ap-marca.ap-mal', '.ap-error', '.ap-carta.ap-sacudir']) expect(reglaDe(s) ?? s).toContain('ap-sacudir');
    expect(reglaDe('.ap-tarjeta.ap-girando')).toContain('ap-girar');
    expect(reglaDe('.ap-latido')).toContain('ap-latir');
    // Ninguna dura más de medio segundo (sin contar la espera de la estrella).
    for (const m of ESTILOS.matchAll(/animation:ap-(?:pop|sacudir|girar|latir|brillo) \.(\d+)s/g)) expect(Number(`0.${m[1]}`)).toBeLessThanOrEqual(0.6);
    const ultimaMicro = ESTILOS.lastIndexOf('@keyframes ap-brillo');
    const quieto = ESTILOS.indexOf('@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}');
    expect(quieto).toBeGreaterThan(ultimaMicro);
    expect(ESTILOS).toContain('.ap-r.ap-sin-movimiento *');
  });

  it('latir vuelve a poner la clase aunque ya estuviera', () => {
    const el = document.createElement('p');
    el.className = 'ap-latido';
    const quitadas: string[] = [];
    const original = el.classList.remove.bind(el.classList);
    el.classList.remove = (...c: string[]) => { quitadas.push(...c); original(...c); };
    latir(el);
    expect(quitadas).toEqual(['ap-latido']);
    expect(el.classList.contains('ap-latido')).toBe(true);
  });

  it('la cifra cuenta hasta el puntaje con requestAnimationFrame y termina en el valor exacto', async () => {
    const cuadros: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { cuadros.push(f); return cuadros.length; });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const el = document.createElement('p');
    document.body.append(el);
    contarHasta(el, 80, (n) => `${n} %`, 700);
    expect(el.textContent).toBe('80 %');
    await Promise.resolve();
    expect(el.textContent).toBe('0 %');
    const t0 = performance.now();
    cuadros.shift()!(t0 + 350);
    const medio = Number(el.textContent!.replace(' %', ''));
    expect(medio).toBeGreaterThan(40);
    expect(medio).toBeLessThan(80);
    cuadros.shift()!(t0 + 800);
    expect(el.textContent).toBe('80 %');
    expect(cuadros).toHaveLength(0);
  });

  it('con «reducir movimiento» (sistema o panel) la cifra aparece de una vez', async () => {
    const cuadros: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { cuadros.push(f); return 1; });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const el = document.createElement('p');
    document.body.append(el);
    contarHasta(el, 90, String);
    await Promise.resolve();
    expect(el.textContent).toBe('90');
    expect(cuadros).toHaveLength(0);

    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const panel = document.createElement('div');
    panel.className = 'ap-r ap-sin-movimiento';
    const dentro = document.createElement('p');
    panel.append(dentro);
    document.body.append(panel);
    expect(sinMovimiento(dentro)).toBe(true);
    contarHasta(dentro, 60, String);
    await Promise.resolve();
    expect(dentro.textContent).toBe('60');
    expect(cuadros).toHaveLength(0);
  });

  it('el resultado lleva la cifra decorativa (aria-hidden) sin cambiar su texto; sin puntaje no hay cifra', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const con = pieResultado(ctx(), 80, true, () => undefined, false);
    expect(con.querySelector('.ap-cifra')?.getAttribute('aria-hidden')).toBe('true');
    expect(con.querySelector('.ap-cifra')?.textContent).toBe('80 %');
    expect(con.querySelector('.ap-cifra')?.classList.contains('ap-cifra-alta')).toBe(true);
    expect(con.querySelector('.ap-resultado-texto')?.textContent).toBe('★ ¡Bien! Ya casi lo tienes. Resultado: 80 %');
    expect(pieResultado(ctx(), 40, true, () => undefined, false).querySelector('.ap-cifra-alta')).toBeNull();
    expect(pieResultado(ctx(), null, false, () => undefined, false).querySelector('.ap-cifra')).toBeNull();
  });

  it('INT-01 · al fallar una pareja las dos cartas tiemblan y el contador de errores late', () => {
    const juego = montar('INT-01');
    const cartas = [...juego.querySelectorAll<HTMLButtonElement>('.ap-carta')];
    const texto = (b: HTMLButtonElement) => (b.getAttribute('aria-label') ?? '').replace(/^Carta \d+: /, '');
    // Busca dos cartas que no sean pareja: la primera y otra cuyo texto no la complete.
    cartas[0]!.click();
    const primera = texto(cartas[0]!);
    let otra = -1;
    for (let i = 1; i < cartas.length && otra < 0; i++) {
      cartas[i]!.click();
      if (!cartas[i]!.classList.contains('ap-pareja')) otra = i;
      else { cartas[0]!.click(); }
    }
    expect(otra, `una carta que no es pareja de «${primera}»`).toBeGreaterThan(0);
    expect(cartas[0]!.classList.contains('ap-sacudir')).toBe(true);
    expect(cartas[otra]!.classList.contains('ap-sacudir')).toBe(true);
    expect(juego.querySelector('.ap-marcador')!.classList.contains('ap-latido')).toBe(true);
  });

  it('INT-04 · la tarjeta gira al voltearse; INT-06 · el contador de puntos late', () => {
    const tarjetas = montar('INT-04');
    const t = tarjetas.querySelector<HTMLButtonElement>('.ap-tarjeta')!;
    expect(t.classList.contains('ap-girando')).toBe(false);
    t.click();
    expect(t.classList.contains('ap-girando')).toBe(true);
    const exploracion = montar('INT-06');
    exploracion.querySelector<HTMLButtonElement>('.ap-punto')!.click();
    expect(exploracion.querySelector('.ap-marcador')!.classList.contains('ap-latido')).toBe(true);
  });
});
