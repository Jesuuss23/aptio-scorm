// ADR-030 · Escenario 16:9 por defecto. Cada pantalla se arma en un lienzo fijo de 1280 × 720 que se escala entero al
// espacio disponible (con franjas si la ventana no es 16:9), sin scroll. En vertical angosto (menos de 560 px o más
// alto que ancho) se apila como siempre. Si el contenido no cabe, se reduce la letra de su zona hasta un 70 %; si aun
// así no cabe, la zona se desplaza como último recurso (y lleva `ap-desborda` para que se note en la revisión).
import type { EscenaReproductor, Pantalla } from './tipos.ts';

export const LIENZO = { ancho: 1280, alto: 720 } as const;
/** Por debajo de este ancho, o en vertical, la pantalla se apila (un lienzo 16:9 sería ilegible). */
export const ANCHO_MINIMO_ESCENARIO = 560;
/** La letra de una zona baja hasta este factor antes de permitir el desplazamiento. */
export const AJUSTE_MINIMO = 0.7;
/** La letra empieza un 20 % más grande: el lienzo se ve escalado (≈ 0,8 en una laptop) y así se sigue leyendo bien. */
export const AJUSTE_MAXIMO = 1.2;
const PASO_AJUSTE = 0.05;

/** Si el espacio admite el escenario: horizontal (o cuadrado) y de al menos 560 px de ancho. */
export const usaEscenario = (ancho: number, alto: number) => ancho >= ANCHO_MINIMO_ESCENARIO && ancho >= alto;

/** Dónde va el lienzo y a qué escala, centrado en el espacio (ancho × alto). */
export function colocarLienzo(ancho: number, alto: number): { escala: number; x: number; y: number } {
  const escala = Math.max(0.1, Math.min(ancho / LIENZO.ancho, alto / LIENZO.alto));
  return { escala, x: Math.round((ancho - LIENZO.ancho * escala) / 2), y: Math.round((alto - LIENZO.alto * escala) / 2) };
}

/**
 * ADR-030 · La escena de cada pantalla según su tipo: la portada y el cierre usan la primera; las actividades, la de zona
 * más ancha (necesitan espacio); las demás se alternan en orden.
 */
export function escenaPara(p: Pick<Pantalla, 'tipo' | 'bloques'>, indice: number, escenas: readonly EscenaReproductor[]): EscenaReproductor | null {
  if (!escenas.length) return null;
  if (p.tipo === 'portada' || p.tipo === 'cierre') return escenas[0]!;
  if (p.bloques.some((b) => b.tipo === 'interaccion')) return [...escenas].sort((a, b) => b.zona.ancho * b.zona.alto - a.zona.ancho * a.zona.alto)[0]!;
  return escenas[indice % escenas.length]!;
}

/** Lo que se mide y se reduce: la zona de la escena o, sin escena, la pantalla. */
export const zonaAjustable = (pantalla: HTMLElement): HTMLElement => pantalla.querySelector<HTMLElement>(':scope > .ap-escenario-zona') ?? pantalla;

const desborda = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;

/**
 * Reduce la letra de la zona (variable `--ap-ajuste`, de 1,2 a 0,7) hasta que el contenido cabe; si no cabe ni al 70 %,
 * la marca con `ap-desborda` para que se pueda desplazar. Devuelve el factor que quedó.
 */
export function ajustarAlLienzo(pantalla: HTMLElement): number {
  const zona = zonaAjustable(pantalla);
  zona.classList.remove('ap-desborda');
  let ajuste = AJUSTE_MAXIMO;
  zona.style.setProperty('--ap-ajuste', String(AJUSTE_MAXIMO));
  while (desborda(zona) && ajuste - PASO_AJUSTE >= AJUSTE_MINIMO - 1e-9) {
    ajuste = Math.round((ajuste - PASO_AJUSTE) * 100) / 100;
    zona.style.setProperty('--ap-ajuste', String(ajuste));
  }
  if (desborda(zona)) zona.classList.add('ap-desborda');
  return ajuste;
}
