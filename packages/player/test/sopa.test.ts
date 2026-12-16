// @vitest-environment happy-dom
// ADR-029 · CP-321 y CP-322 · Sopa de letras (INT-10): la cuadrícula se arma igual cada vez, con todas las palabras en
// horizontal o vertical, y se juega con dedo, ratón o teclado (primera y última letra, flechas, Escape, Terminar).
import { afterEach, describe, expect, it } from 'vitest';
import type { ContextoActividad } from '../src/interacciones/comun.ts';
import { ACTIVIDADES } from '../src/interacciones/index.ts';
import { armarSopa, celdasDe, LADO_MAXIMO, normalizarPalabra, palabraEntre } from '../src/interacciones/sopa.ts';
import { textos } from '../src/textos.ts';
import type { Idioma, ResultadoActividad } from '../src/tipos.ts';
import { SOPA_LOTO } from './catalogo.ts';

afterEach(() => { document.body.replaceChildren(); });

describe('armarSopa (CP-321)', () => {
  const palabras = ['BLOQUEO', 'CANDADO', 'ETIQUETA', 'ENERGIA', 'VERIFICAR'];

  it('normaliza: mayúsculas, sin tildes ni diéresis y con la Ñ', () => {
    expect(normalizarPalabra(' Energía ')).toBe('ENERGIA');
    expect(normalizarPalabra('señal')).toBe('SEÑAL');
    expect(normalizarPalabra('pingüino')).toBe('PINGUINO');
  });

  it('cada palabra está en su lugar, en horizontal o vertical y de izquierda a derecha o de arriba abajo', () => {
    const s = armarSopa(palabras, 'p-sopa-sopa-es-0');
    expect(s.lado).toBeGreaterThanOrEqual(9);
    expect(s.lado).toBeLessThanOrEqual(LADO_MAXIMO);
    palabras.forEach((p, i) => {
      const u = s.ubicaciones[i]!;
      expect(['h', 'v']).toContain(u.direccion);
      expect(celdasDe(u, p.length).map(([f, c]) => s.letras[f]![c]).join('')).toBe(p);
    });
    expect(s.letras.flat().every((l) => /^[A-ZÑ]$/.test(l))).toBe(true);
  });

  it('con la misma clave sale la misma cuadrícula; con otra clave (otro intento) cambia', () => {
    expect(armarSopa(palabras, 'a')).toEqual(armarSopa(palabras, 'a'));
    expect(armarSopa(palabras, 'a').letras).not.toEqual(armarSopa(palabras, 'b').letras);
  });

  it('caben 8 palabras de 12 letras sin pasar de 12 por 12', () => {
    const largas = ['ABCDEFGHIJKL', 'MNOPQRSTUVWX', 'BBBBBBBBBBBB', 'CCCCCCCCCCCC', 'DDDDDDDDDDDD', 'EEEEEEEEEEEE', 'FFFFFFFFFFFF', 'GGGGGGGGGGGG'];
    const s = armarSopa(largas, 'larga');
    expect(s.lado).toBe(12);
    largas.forEach((p, i) => expect(celdasDe(s.ubicaciones[i]!, p.length).map(([f, c]) => s.letras[f]![c]).join('')).toBe(p));
  });

  it('una palabra se reconoce de su primera a su última letra y también al revés', () => {
    const s = armarSopa(palabras, 'x');
    const celdas = celdasDe(s.ubicaciones[1]!, 7);
    expect(palabraEntre(s, palabras, celdas[0]!, celdas[6]!)).toBe(1);
    expect(palabraEntre(s, palabras, celdas[6]!, celdas[0]!)).toBe(1);
    expect(palabraEntre(s, palabras, celdas[0]!, celdas[5]!)).toBe(-1);
  });
});

function montar(idioma: Idioma = 'es') {
  const anuncios: string[] = [];
  const resultados: ResultadoActividad[] = [];
  const ctx: ContextoActividad = {
    id: 'p-sopa', idioma, tx: textos(idioma), modo: 'formativa', intentosMaximos: null, urlRecurso: () => undefined,
    anunciar: (t) => anuncios.push(t), terminar: (r) => resultados.push(r), activo: () => true,
  };
  const juego = document.createElement('div');
  juego.className = 'ap-juego';
  juego.append(ACTIVIDADES['INT-10'](structuredClone(SOPA_LOTO) as unknown as Record<string, unknown>, ctx));
  document.body.replaceChildren(juego);
  const celda = (f: number, c: number) => juego.querySelector<HTMLButtonElement>(`.ap-sopa-celda[data-fila="${f}"][data-columna="${c}"]`)!;
  const lado = juego.querySelectorAll('.ap-sopa-fila').length;
  /** Dónde quedó cada palabra (se lee de la misma cuadrícula que ve el participante). */
  const lugar = (p: string) => celdasDe(armarSopa(['BLOQUEO', 'CANDADO', 'ETIQUETA', 'ENERGIA', 'VERIFICAR'], 'p-sopa-sopa-es-0', 'es').ubicaciones[['BLOQUEO', 'CANDADO', 'ETIQUETA', 'ENERGIA', 'VERIFICAR'].indexOf(p)]!, p.length);
  return { juego, anuncios, resultados, celda, lado, lugar };
}

const tecla = (el: Element, key: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('INT-10 en el reproductor (CP-322)', () => {
  it('se dibuja como cuadrícula accesible: una sola letra en el orden de tabulación y cada celda dice su letra, fila y columna', () => {
    const { juego, celda, lado } = montar();
    expect(juego.querySelector('[role=grid]')?.getAttribute('aria-label')).toBe(`Sopa de letras de ${lado} por ${lado}`);
    expect(juego.querySelectorAll('[role=row]')).toHaveLength(lado);
    expect(juego.querySelectorAll('.ap-sopa-celda[tabindex="0"]')).toHaveLength(1);
    expect(celda(0, 0).getAttribute('aria-label')).toMatch(/^[A-ZÑ], fila 1, columna 1$/);
    // Con pista, la lista muestra la pista (no la palabra); sin pista, la palabra.
    const items = [...juego.querySelectorAll('.ap-sopa-item')].map((li) => li.textContent);
    expect(items[0]).toContain('Lo que se hace con el candado');
    expect(items[0]).not.toContain('BLOQUEO');
    expect(items[1]).toContain('CANDADO');
    expect(juego.textContent).toContain('Encontraste 0 de 5 palabras');
  });

  it('tocar la primera y la última letra encuentra la palabra: se anuncia, se marca con ✓ y la pista muestra la palabra', () => {
    const { juego, anuncios, celda, lugar } = montar();
    const c = lugar('BLOQUEO');
    celda(...c[0]!).click();
    expect(celda(...c[0]!).getAttribute('aria-pressed')).toBe('true');
    expect(anuncios.at(-1)).toBe('Primera letra: B. Ahora elige la última.');
    celda(...c[6]!).click();
    expect(anuncios.at(-1)).toBe('¡Encontraste BLOQUEO! Llevas 1 de 5.');
    expect(c.every(([f, k]) => celda(f, k).classList.contains('ap-sopa-en-palabra'))).toBe(true);
    const item = juego.querySelector('.ap-sopa-item')!;
    expect(item.classList.contains('ap-sopa-hallada')).toBe(true);
    expect(item.textContent).toContain('✓');
    expect(item.textContent).toContain('BLOQUEO');
    expect(item.textContent).toContain('(encontrada)');
    expect(juego.textContent).toContain('Encontraste 1 de 5 palabras');
  });

  it('al revés también vale; una elección equivocada se anuncia y no cuenta', () => {
    const { anuncios, celda, lugar } = montar();
    const c = lugar('CANDADO');
    celda(...c[6]!).click();
    celda(...c[0]!).click();
    expect(anuncios.at(-1)).toBe('¡Encontraste CANDADO! Llevas 1 de 5.');
    celda(...c[0]!).click();
    celda(...c[3]!).click();
    expect(anuncios.at(-1)).toBe('Esa no es una de las palabras. Prueba otra vez.');
  });

  it('con el teclado: las flechas mueven el foco (y la letra tabulable), Inicio y Fin van al borde y Escape anula la primera letra', () => {
    const { juego, anuncios, celda, lado } = montar();
    const grilla = juego.querySelector('[role=grid]')!;
    celda(0, 0).focus();
    tecla(celda(0, 0), 'ArrowRight');
    expect(document.activeElement).toBe(celda(0, 1));
    expect(celda(0, 1).tabIndex).toBe(0);
    expect(celda(0, 0).tabIndex).toBe(-1);
    tecla(celda(0, 1), 'ArrowDown');
    expect(document.activeElement).toBe(celda(1, 1));
    tecla(celda(1, 1), 'End');
    expect(document.activeElement).toBe(celda(1, lado - 1));
    tecla(celda(1, lado - 1), 'ArrowRight');
    expect(document.activeElement).toBe(celda(1, lado - 1));
    tecla(celda(1, lado - 1), 'Home');
    expect(document.activeElement).toBe(celda(1, 0));
    celda(1, 0).click();
    tecla(grilla.querySelector('.ap-sopa-celda')!, 'Escape');
    expect(celda(1, 0).getAttribute('aria-pressed')).toBe('false');
    expect(anuncios.at(-1)).toBe('Elección anulada.');
  });

  it('«Terminar» muestra las que faltaban (✗ en la lista y su lugar en la cuadrícula) y el puntaje es el % de palabras encontradas', () => {
    const { juego, resultados, celda, lugar } = montar();
    const c = lugar('ENERGIA');
    celda(...c[0]!).click();
    celda(...c.at(-1)!).click();
    [...juego.querySelectorAll('button')].find((b) => b.textContent === 'Terminar y ver las que faltan')!.click();
    expect(resultados).toEqual([{ completada: true, puntaje: 20 }]);
    expect(juego.querySelectorAll('.ap-sopa-faltante')).toHaveLength(4);
    expect(juego.querySelector('.ap-sopa-faltante')!.textContent).toContain('BLOQUEO');
    expect(juego.querySelectorAll('.ap-sopa-solucion').length).toBeGreaterThan(0);
    expect(juego.textContent).toContain('Intentar de nuevo');
  });

  it('al encontrar todas termina sola con 100 y se puede repetir con otra cuadrícula', () => {
    const { juego, resultados, celda, lugar } = montar();
    for (const p of ['BLOQUEO', 'CANDADO', 'ETIQUETA', 'ENERGIA', 'VERIFICAR']) {
      const c = lugar(p);
      celda(...c[0]!).click();
      celda(...c.at(-1)!).click();
    }
    expect(resultados).toEqual([{ completada: true, puntaje: 100 }]);
    const antes = [...juego.querySelectorAll('.ap-sopa-celda')].map((b) => b.textContent).join('');
    [...juego.querySelectorAll('button')].find((b) => b.textContent === 'Intentar de nuevo')!.click();
    expect(juego.textContent).toContain('Encontraste 0 de 5 palabras');
    expect([...juego.querySelectorAll('.ap-sopa-celda')].map((b) => b.textContent).join('')).not.toBe(antes);
  });

  it('en inglés usa las palabras en inglés', () => {
    const { juego } = montar('en');
    expect(juego.querySelector('[role=grid]')?.getAttribute('aria-label')).toMatch(/^Word search, \d+ by \d+$/);
    expect(juego.textContent).toContain('PADLOCK');
    expect(juego.textContent).toContain('You found 0 of 5 words');
  });
});
