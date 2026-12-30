// Lo común a las 8 interacciones del catálogo cerrado (docs/05-interacciones.md): se usan con dedo, ratón y teclado
// (todo son botones), anuncian el resultado con aria-live y no dependen solo del color (✓ y ✗ además del tono).
// HU-1820 · Microinteracciones: el acierto y el error responden con una animación corta (CSS en estilos.ts, sobre las
// mismas clases que ya marcan el resultado), los contadores laten al cambiar y el resultado cuenta hasta su cifra. Con
// «reducir movimiento» (del sistema o del panel de accesibilidad) todo queda quieto y la cifra aparece de una vez.
import { h } from '../dom.ts';
import { t, type Textos } from '../textos.ts';
import type { Idioma, ResultadoActividad, Visual } from '../tipos.ts';

export interface ContextoActividad {
  /** Id de la pantalla: semilla del orden y prefijo de los ids del DOM. */
  id: string;
  idioma: Idioma;
  tx: Textos;
  modo: 'formativa' | 'sumativa';
  /** Intentos de una actividad sumativa (null = sin límite). Las formativas siempre se pueden repetir. */
  intentosMaximos: number | null;
  /** HU-1105 · Intentos que ya se usaron (en una sesión anterior, si se reanudó). */
  intentosPrevios?: number;
  urlRecurso: (id: string) => string | undefined;
  anunciar: (texto: string) => void;
  terminar: (r: ResultadoActividad) => void;
  /** false cuando el reproductor se desmontó (detiene los relojes). */
  activo: () => boolean;
}

export type Actividad = (datos: Record<string, unknown>, ctx: ContextoActividad) => HTMLElement;

export const porcentaje = (aciertos: number, total: number): number => (total ? Math.round((aciertos / total) * 100) : 0);

/** INT-01: 100 × pares / (pares + errores × 0,5). */
export const puntajeMemoria = (pares: number, errores: number): number => Math.round((100 * pares) / (pares + errores * 0.5));

/** Texto alternativo o contenido de un visual, para lectores de pantalla. */
export const textoVisual = (v: Visual | undefined, idioma: Idioma): string => t(v?.texto, idioma) || t(v?.alt, idioma);

/** Texto o imagen de una opción, carta o elemento. Sin archivo aún, un marco con el texto alternativo. */
export function visual(v: Visual | undefined, ctx: Pick<ContextoActividad, 'idioma' | 'urlRecurso' | 'tx'>): Node {
  if (v?.recursoId) {
    const url = ctx.urlRecurso(v.recursoId);
    const alt = t(v.alt, ctx.idioma);
    return url ? h('img', { src: url, alt, class: 'ap-visual-img' }) : h('span', { class: 'ap-sin-imagen', role: 'img', 'aria-label': alt }, alt || ctx.tx.imagenPendiente);
  }
  return h('span', { class: 'ap-visual-texto' }, t(v?.texto, ctx.idioma));
}

/** HU-1820 · true si el participante pidió reducir el movimiento (en el sistema o en el panel de accesibilidad). */
export function sinMovimiento(el?: Element | null): boolean {
  if (el?.closest('.ap-sin-movimiento')) return true;
  const raiz = (el?.getRootNode() as ShadowRoot | Document | undefined);
  if (raiz && 'host' in raiz && raiz.host.closest('.ap-sin-movimiento')) return true;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** HU-1820 · Vuelve a lanzar la animación de una clase (un contador que late, una carta que gira) aunque ya la tenga. */
export function latir(el: HTMLElement, clase = 'ap-latido'): void {
  el.classList.remove(clase);
  void el.offsetWidth;
  el.classList.add(clase);
}

/** Milisegundos que tarda la cifra del resultado en contar hasta su valor. */
export const DURACION_CIFRA_MS = 700;

/**
 * HU-1820 · Cuenta de 0 a `final` en el texto de `el` (con salida suave). Sin movimiento, sin `requestAnimationFrame`
 * o fuera de la página, pone el valor final de una vez. Es decorativo: el texto que lee el lector ya dice la cifra.
 */
export function contarHasta(el: HTMLElement, final: number, formato: (n: number) => string = String, duracion = DURACION_CIFRA_MS): void {
  el.textContent = formato(final);
  if (final <= 0 || typeof requestAnimationFrame !== 'function') return;
  queueMicrotask(() => {
    if (!el.isConnected || sinMovimiento(el)) return;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      if (!el.isConnected) return;
      const x = Math.min(1, (ahora - inicio) / duracion);
      el.textContent = formato(Math.round(final * (1 - (1 - x) ** 3)));
      if (x < 1) requestAnimationFrame(paso);
    };
    el.textContent = formato(0);
    requestAnimationFrame(paso);
  });
}

/** Cuántos intentos van y si se puede repetir. */
export function intentos(ctx: ContextoActividad) {
  let hechos = ctx.intentosPrevios ?? 0;
  return {
    sumar: () => { hechos++; },
    quedan: () => ctx.modo === 'formativa' || ctx.intentosMaximos === null || hechos < ctx.intentosMaximos,
  };
}

/**
 * HU-1401 · Lleva el foco a un elemento en cuanto está en la página: si todavía no se insertó (se arma antes de
 * `vaciar`), espera a que termine la tarea actual. Así el foco nunca queda en un botón que se quitó o se desactivó.
 */
export function enfocar(el: HTMLElement | null | undefined): void {
  if (!el) return;
  if (el.isConnected) { el.focus(); return; }
  queueMicrotask(() => { if (el.isConnected) el.focus(); });
}

/**
 * Lo primero que conviene enfocar dentro de una actividad: el texto marcado con `data-enfocar` (la pregunta, la
 * situación o la afirmación, para que el lector la lea) o, si no hay, el primer botón disponible.
 */
export const inicioDe = (raiz: Element | null | undefined): HTMLElement | null =>
  raiz?.querySelector<HTMLElement>('[data-enfocar]') ?? raiz?.querySelector<HTMLElement>('button:not([disabled]):not([aria-disabled=true])') ?? null;

/**
 * Pie con el resultado y, si quedan intentos, el botón para repetir. HU-1401 · El resultado se anuncia y recibe el
 * foco (`tabindex=-1`): el control que se usó para terminar (Comprobar, la última carta) se quita o se desactiva.
 * Al repetir, el foco pasa al inicio de la actividad nueva. `enfocarlo: false` cuando se dibuja sin que nadie actúe
 * (una sumativa sin intentos al volver a la pantalla).
 */
export function pieResultado(ctx: ContextoActividad, puntaje: number | null, puedeRepetir: boolean, repetir: () => void, enfocarlo = true): HTMLElement {
  const texto = puntaje === null ? ctx.tx.completada : ctx.tx.resultado(puntaje);
  ctx.anunciar(texto);
  const resultado = h('p', { class: 'ap-resultado-texto', tabindex: -1 }, h('span', { class: 'ap-estrella', 'aria-hidden': 'true' }, '★ '),
    // La cifra ya se ve grande al lado: aquí se ve la frase y el lector de pantalla oye también el resultado.
    puntaje === null ? texto : [`${puntaje >= 90 ? ctx.tx.fraseAlta : puntaje >= 60 ? ctx.tx.fraseMedia : ctx.tx.fraseBaja} `, h('span', { class: 'ap-oculto' }, texto)]);
  if (enfocarlo) enfocar(resultado);
  // HU-1820 · La cifra grande cuenta hasta el puntaje; es decorativa (aria-hidden): el texto de arriba ya lo dice.
  const cifra = puntaje === null ? null : h('p', { class: puntaje >= 70 ? 'ap-cifra ap-cifra-alta' : 'ap-cifra', 'aria-hidden': 'true' });
  cifra?.style.setProperty('--ap-puntaje', String(puntaje));
  if (cifra && puntaje !== null) contarHasta(cifra, puntaje, (n) => `${n} %`);
  return h('div', { class: puntaje === null ? 'ap-resultado' : 'ap-resultado ap-con-cifra' },
    cifra,
    resultado,
    puedeRepetir
      ? h('button', {
        type: 'button', class: 'ap-boton',
        onclick: (ev: Event) => {
          const juego = (ev.currentTarget as HTMLElement).closest('.ap-juego');
          repetir();
          enfocar(inicioDe(juego));
        },
      }, ctx.tx.reintentar)
      : h('p', { class: 'ap-nota' }, ctx.modo === 'sumativa' ? ctx.tx.sinIntentos : ''),
  );
}

/** Marca de acierto o error que no depende solo del color. */
export const marca = (bien: boolean, tx: Textos): HTMLElement =>
  h('span', { class: bien ? 'ap-marca ap-bien' : 'ap-marca ap-mal' }, h('span', { 'aria-hidden': 'true' }, bien ? '✓ ' : '✗ '), bien ? tx.correcto : tx.incorrecto);

export const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
