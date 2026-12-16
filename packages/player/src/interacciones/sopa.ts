// ADR-029 · INT-10 Sopa de letras (solo práctica formativa). Las palabras van en horizontal (→) o vertical (↓), nunca al
// revés ni en diagonal, para que se lean sin esfuerzo. La cuadrícula sale siempre igual para la misma pantalla, idioma
// e intento (semilla repetible): la vista previa y el paquete muestran la misma.
// Se juega con dedo, ratón o teclado: se toca (o se elige con Enter o Espacio) la primera letra y luego la última. Las
// flechas recorren la cuadrícula (una sola letra está en el orden de tabulación), Inicio y Fin van al borde de la fila y
// Escape anula la primera letra elegida. Cada palabra hallada se anuncia y se marca con ✓ en la lista (no solo con
// color). Si la palabra tiene pista, la lista muestra la pista y la palabra aparece al encontrarla.
// Puntaje = % de palabras encontradas. «Terminar» muestra las que faltaban.
import { h, semilla, vaciar } from '../dom.ts';
import { t } from '../textos.ts';
import type { Idioma, TextoI18n } from '../tipos.ts';
import { type Actividad, intentos, lista, pieResultado, porcentaje } from './comun.ts';

type Palabra = { id: string; texto: TextoI18n; pista?: TextoI18n };

/** Lado máximo y mínimo de la cuadrícula (12 letras caben en un celular con celdas de al menos 24 px, WCAG 2.5.8). */
export const LADO_MAXIMO = 12;
const LADO_MINIMO = 6;
const LETRAS = /^[A-ZÑ]+$/;

/** La palabra como va en la cuadrícula: mayúsculas, sin tildes, con Ñ (la misma regla de `@aptio/schema/sopa`). */
export function normalizarPalabra(texto: string): string {
  return [...texto.trim().toUpperCase()].map((letra) => (letra === 'Ñ' ? letra : letra.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).join('');
}

export interface Ubicacion { fila: number; columna: number; direccion: 'h' | 'v' }
export interface Sopa { lado: number; letras: string[][]; ubicaciones: Ubicacion[] }

/** Las celdas que ocupa una palabra de `largo` letras desde su ubicación. */
export const celdasDe = (u: Ubicacion, largo: number): [number, number][] =>
  Array.from({ length: largo }, (_, i) => (u.direccion === 'h' ? [u.fila, u.columna + i] : [u.fila + i, u.columna]));

function intentar(palabras: string[], lado: number, azar: () => number): Ubicacion[] | null {
  const letras: (string | null)[][] = Array.from({ length: lado }, () => Array<string | null>(lado).fill(null));
  const cabe = (p: string, u: Ubicacion) => celdasDe(u, p.length).every(([f, c], i) => f < lado && c < lado && (letras[f]![c] === null || letras[f]![c] === p[i]));
  const ubicaciones: Ubicacion[] = Array(palabras.length);
  // Las largas primero: son las que menos lugares tienen.
  const orden = palabras.map((_, i) => i).sort((a, b) => palabras[b]!.length - palabras[a]!.length);
  for (const i of orden) {
    const p = palabras[i]!;
    let elegida: Ubicacion | null = null;
    for (let n = 0; n < 150 && !elegida; n++) {
      const u: Ubicacion = { direccion: azar() < 0.5 ? 'h' : 'v', fila: Math.floor(azar() * lado), columna: Math.floor(azar() * lado) };
      if (cabe(p, u)) elegida = u;
    }
    // Sin suerte al azar, el primer lugar libre recorriendo la cuadrícula.
    for (let f = 0; f < lado && !elegida; f++) {
      for (let c = 0; c < lado && !elegida; c++) {
        for (const direccion of ['h', 'v'] as const) if (!elegida && cabe(p, { fila: f, columna: c, direccion })) elegida = { fila: f, columna: c, direccion };
      }
    }
    if (!elegida) return null;
    celdasDe(elegida, p.length).forEach(([f, c], k) => { letras[f]![c] = p[k]!; });
    ubicaciones[i] = elegida;
  }
  return ubicaciones;
}

/**
 * Arma la cuadrícula: el lado crece hasta que caben todas las palabras (sin pasar de 12) y el resto se llena con letras
 * al azar. Las palabras ya vienen normalizadas y validadas (de 3 a 12 letras).
 */
export function armarSopa(palabras: string[], clave: string, idioma: Idioma = 'es'): Sopa {
  const azar = semilla(clave);
  const total = palabras.reduce((s, p) => s + p.length, 0);
  const largo = Math.max(0, ...palabras.map((p) => p.length));
  let lado = Math.min(LADO_MAXIMO, Math.max(LADO_MINIMO, largo, Math.ceil(Math.sqrt(total * 2))));
  let ubicaciones = intentar(palabras, lado, azar);
  while (!ubicaciones && lado < LADO_MAXIMO) ubicaciones = intentar(palabras, ++lado, azar);
  if (!ubicaciones) throw new Error('Las palabras no caben en la sopa de letras');
  const letras: string[][] = Array.from({ length: lado }, () => Array<string>(lado).fill(''));
  ubicaciones.forEach((u, i) => celdasDe(u, palabras[i]!.length).forEach(([f, c], k) => { letras[f]![c] = palabras[i]![k]!; }));
  const abecedario = idioma === 'es' ? 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const fila of letras) for (let c = 0; c < lado; c++) if (!fila[c]) fila[c] = abecedario[Math.floor(azar() * abecedario.length)]!;
  return { lado, letras, ubicaciones };
}

/** El índice de la palabra que va de una celda a otra (en cualquiera de los dos sentidos), o -1. */
export function palabraEntre(sopa: Sopa, palabras: string[], a: [number, number], b: [number, number]): number {
  return palabras.findIndex((p, i) => {
    const celdas = celdasDe(sopa.ubicaciones[i]!, p.length);
    const [ini, fin] = [celdas[0]!, celdas[celdas.length - 1]!];
    const igual = (x: [number, number], y: [number, number]) => x[0] === y[0] && x[1] === y[1];
    return (igual(ini, a) && igual(fin, b)) || (igual(ini, b) && igual(fin, a));
  });
}

export const sopa: Actividad = (datos, ctx) => {
  const entradas = lista<Palabra>(datos.palabras)
    .map((p) => ({ p, palabra: normalizarPalabra(t(p.texto, ctx.idioma)) }))
    .filter((x) => LETRAS.test(x.palabra) && x.palabra.length >= 3 && x.palabra.length <= LADO_MAXIMO);
  const palabras = entradas.map((x) => x.palabra);
  const raiz = h('div', { class: 'ap-sopa' });
  const control = intentos(ctx);

  const empezar = (vuelta: number) => {
    const s = armarSopa(palabras, `${ctx.id}-sopa-${ctx.idioma}-${vuelta}`, ctx.idioma);
    const halladas = new Set<number>();
    let inicio: [number, number] | null = null;
    let foco: [number, number] = [0, 0];
    let terminada = false;

    const contador = h('p', { class: 'ap-marcador', 'aria-live': 'off' });
    const items = entradas.map(() => h('li', { class: 'ap-sopa-item' }));
    const dibujarItem = (i: number, revelar = false) => {
      const x = entradas[i]!;
      const pista = x.p.pista ? t(x.p.pista, ctx.idioma) : '';
      const hallada = halladas.has(i);
      items[i]!.classList.toggle('ap-sopa-hallada', hallada);
      items[i]!.classList.toggle('ap-sopa-faltante', revelar && !hallada);
      vaciar(items[i]!,
        h('span', { class: 'ap-sopa-check', 'aria-hidden': 'true' }, hallada ? '✓ ' : revelar ? '✗ ' : '○ '),
        pista && !hallada && !revelar ? pista : x.palabra,
        pista && (hallada || revelar) ? h('span', { class: 'ap-sopa-pista' }, ` · ${pista}`) : null,
        h('span', { class: 'ap-oculto' }, hallada ? ` (${ctx.tx.sopaEncontrada})` : revelar ? ` (${ctx.tx.sopaFaltaba})` : ` (${ctx.tx.sopaPorEncontrar})`));
    };
    const celdas: HTMLButtonElement[][] = [];
    const nombreCelda = (f: number, c: number) => ctx.tx.sopaCelda(f + 1, c + 1, s.letras[f]![c]!);
    const moverFoco = (f: number, c: number) => {
      const [nf, nc] = [Math.max(0, Math.min(s.lado - 1, f)), Math.max(0, Math.min(s.lado - 1, c))];
      celdas[foco[0]]![foco[1]]!.tabIndex = -1;
      foco = [nf, nc];
      const el = celdas[nf]![nc]!;
      el.tabIndex = 0;
      el.focus();
    };
    const marcarHallada = (i: number) => {
      celdasDe(s.ubicaciones[i]!, palabras[i]!.length).forEach(([f, c]) => celdas[f]![c]!.classList.add('ap-sopa-en-palabra'));
    };
    const soltarInicio = () => {
      if (!inicio) return;
      const el = celdas[inicio[0]]![inicio[1]]!;
      el.setAttribute('aria-pressed', 'false');
      el.classList.remove('ap-sopa-inicio');
      inicio = null;
    };
    const actualizar = () => { contador.textContent = ctx.tx.sopaHalladas(halladas.size, palabras.length); };

    const terminar = () => {
      if (terminada) return;
      terminada = true;
      soltarInicio();
      control.sumar();
      // Al terminar se ven también las que faltaban (con ✗ en la lista y su lugar en la cuadrícula).
      entradas.forEach((_, i) => {
        dibujarItem(i, true);
        if (!halladas.has(i)) celdasDe(s.ubicaciones[i]!, palabras[i]!.length).forEach(([f, c]) => celdas[f]![c]!.classList.add('ap-sopa-solucion'));
      });
      for (const fila of celdas) for (const el of fila) el.setAttribute('aria-disabled', 'true');
      const puntaje = porcentaje(halladas.size, palabras.length);
      ctx.terminar({ completada: true, puntaje });
      vaciar(acciones, pieResultado(ctx, puntaje, control.quedan(), () => empezar(vuelta + 1)));
    };

    const elegir = (f: number, c: number) => {
      if (terminada) return;
      if (!inicio) {
        inicio = [f, c];
        const el = celdas[f]![c]!;
        el.setAttribute('aria-pressed', 'true');
        el.classList.add('ap-sopa-inicio');
        ctx.anunciar(ctx.tx.sopaPrimera(s.letras[f]![c]!));
        return;
      }
      const desde = inicio;
      soltarInicio();
      if (desde[0] === f && desde[1] === c) { ctx.anunciar(ctx.tx.sopaAnulada); return; }
      const i = palabraEntre(s, palabras, desde, [f, c]);
      if (i < 0 || halladas.has(i)) {
        ctx.anunciar(i < 0 ? ctx.tx.sopaNoEs : ctx.tx.sopaYaEstaba(palabras[i]!));
        return;
      }
      halladas.add(i);
      marcarHallada(i);
      dibujarItem(i);
      actualizar();
      ctx.anunciar(ctx.tx.sopaHallada(palabras[i]!, halladas.size, palabras.length));
      if (halladas.size === palabras.length) terminar();
    };

    const grilla = h('div', { class: 'ap-sopa-grilla', role: 'grid', 'aria-label': ctx.tx.sopaGrilla(s.lado), style: `--ap-sopa-lado:${s.lado}` },
      s.letras.map((fila, f) => h('div', { role: 'row', class: 'ap-sopa-fila' }, fila.map((letra, c) => {
        const el = h('button', {
          type: 'button', class: 'ap-sopa-celda', tabindex: f === 0 && c === 0 ? 0 : -1, 'aria-pressed': 'false', 'aria-label': nombreCelda(f, c),
          'data-fila': f, 'data-columna': c,
          onclick: () => { foco = [f, c]; celdas.forEach((x) => x.forEach((b) => { b.tabIndex = -1; })); el.tabIndex = 0; elegir(f, c); },
        }, letra);
        (celdas[f] ??= [])[c] = el;
        return h('div', { role: 'gridcell' }, el);
      }))));
    grilla.addEventListener('keydown', (e) => {
      const [f, c] = foco;
      const mover: Record<string, [number, number]> = {
        ArrowRight: [f, c + 1], ArrowLeft: [f, c - 1], ArrowDown: [f + 1, c], ArrowUp: [f - 1, c], Home: [f, 0], End: [f, s.lado - 1],
      };
      if (mover[e.key]) {
        e.preventDefault();
        e.stopPropagation();
        moverFoco(...mover[e.key]!);
      } else if (e.key === 'Escape' && inicio) {
        e.preventDefault();
        soltarInicio();
        ctx.anunciar(ctx.tx.sopaAnulada);
      }
    });

    const acciones = h('div', { class: 'ap-acciones' },
      h('button', { type: 'button', class: 'ap-boton', onclick: terminar }, ctx.tx.sopaTerminar));
    entradas.forEach((_, i) => dibujarItem(i));
    actualizar();
    vaciar(raiz,
      h('p', { class: 'ap-nota', 'data-enfocar': '', tabindex: -1 }, ctx.tx.sopaComo),
      contador,
      h('div', { class: 'ap-sopa-tablero' },
        grilla,
        h('ul', { class: 'ap-sopa-palabras', 'aria-label': ctx.tx.sopaPalabras }, items)),
      acciones);
  };
  if (palabras.length) empezar(0);
  return raiz;
};
