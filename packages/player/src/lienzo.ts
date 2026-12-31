// ADR-030 · Escenario por defecto. Cada pantalla se arma en un lienzo de 1280 × 720 que se escala entero, sin scroll.
// ADR-036 · El lienzo es elástico: crece a lo ancho o a lo alto para llenar toda la ventana, sin franjas; solo la
// pantalla con elementos puestos a mano (`fijo`) conserva 16:9 exacto, para que nada se mueva de su sitio. En vertical angosto (menos de 560 px o más
// alto que ancho) se apila como siempre. Si el contenido no cabe, se reduce la letra de su zona hasta un 80 %; si aun
// así no cabe, la zona se desplaza como último recurso (y lleva `ap-desborda` para que se note en la revisión).
import type { EscenaReproductor, Pantalla } from './tipos.ts';

export const LIENZO = { ancho: 1280, alto: 720 } as const;
/** Por debajo de este ancho, o en vertical, la pantalla se apila (un lienzo 16:9 sería ilegible). */
export const ANCHO_MINIMO_ESCENARIO = 560;
/** La letra de una zona baja hasta este factor antes de permitir el desplazamiento. */
export const AJUSTE_MINIMO = 0.8;
/** La letra empieza un 20 % más grande: el lienzo se ve escalado (≈ 0,8 en una laptop) y así se sigue leyendo bien. */
export const AJUSTE_MAXIMO = 1.2;
const PASO_AJUSTE = 0.05;

/** Si el espacio admite el escenario: horizontal (o cuadrado) y de al menos 560 px de ancho. */
export const usaEscenario = (ancho: number, alto: number) => ancho >= ANCHO_MINIMO_ESCENARIO && ancho >= alto;

/** ADR-036 · Lo más ancho que se estira el lienzo (un monitor ultra ancho): más allá quedan franjas. */
export const PROPORCION_MAXIMA = 2.8;

/** Medidas del lienzo, su escala y dónde va, para llenar el espacio (ancho × alto). `fijo`: 16:9 exacto y centrado. */
export function colocarLienzo(ancho: number, alto: number, fijo = false): { ancho: number; alto: number; escala: number; x: number; y: number } {
  const natural = LIENZO.ancho / LIENZO.alto;
  const proporcion = fijo ? natural : Math.min(Math.max(ancho / Math.max(alto, 1), 1), PROPORCION_MAXIMA);
  const w = proporcion >= natural ? Math.round(LIENZO.alto * proporcion) : LIENZO.ancho;
  const a = proporcion >= natural ? LIENZO.alto : Math.round(LIENZO.ancho / proporcion);
  const escala = Math.max(0.1, Math.min(ancho / w, alto / a));
  return { ancho: w, alto: a, escala, x: Math.round((ancho - w * escala) / 2), y: Math.round((alto - a * escala) / 2) };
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

/** SUP-486 · Fondo del video corto para un kit sin escenas: el color principal y dos formas suaves de la paleta. */
export function escenaDeColor(paleta: { primario: string; secundario: string; acento: string }): EscenaReproductor {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><rect width="1600" height="900" fill="${paleta.primario}"/><circle cx="1180" cy="120" r="420" fill="${paleta.secundario}" opacity=".35"/><circle cx="420" cy="900" r="380" fill="${paleta.acento}" opacity=".18"/></svg>`;
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, zona: { x: 44, y: 10, ancho: 50, alto: 74 }, personaje: 'izquierda' };
}

/** SUP-456 · Lo mínimo que ocupa el contenido en la escena, en % del lienzo: una zona chica en la imagen deja letra ilegible. */
export const ZONA_MINIMA = { contenido: { ancho: 60, alto: 74 }, actividad: { ancho: 66, alto: 84 } } as const;

/**
 * SUP-456 · La zona donde va el contenido de verdad: la de la escena, crecida desde su centro hasta el mínimo útil (más
 * para una actividad), sin salirse del lienzo ni pisar el 30 % del presentador.
 */
export function zonaUtil(zona: EscenaReproductor['zona'], opciones: { presentador?: 'izquierda' | 'derecha' | null; actividad?: boolean } = {}): EscenaReproductor['zona'] {
  const min = opciones.actividad ? ZONA_MINIMA.actividad : ZONA_MINIMA.contenido;
  const izq = opciones.presentador === 'izquierda' ? 31 : 3;
  const der = opciones.presentador === 'derecha' ? 69 : 97;
  const ancho = Math.min(Math.max(zona.ancho, min.ancho), der - izq);
  const alto = Math.min(Math.max(zona.alto, min.alto), 92);
  const entre = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
  const r = (v: number) => Math.round(v * 100) / 100;
  return { x: r(entre(zona.x + zona.ancho / 2 - ancho / 2, izq, der - ancho)), y: r(entre(zona.y + zona.alto / 2 - alto / 2, 4, 96 - alto)), ancho: r(ancho), alto: r(alto) };
}

/** Lo que se mide y se reduce: la zona de la escena o, sin escena, la pantalla. */
export const zonaAjustable = (pantalla: HTMLElement): HTMLElement => pantalla.querySelector<HTMLElement>(':scope > .ap-escenario-zona') ?? pantalla;

/**
 * SUP-486 · El cuadro de un video: «completo» (el video narrado, 16:9 sin nada encima) o el del video corto, con el
 * rótulo arriba y, abajo, el narrador con sus subtítulos al lado. El lienzo tiene la medida del formato: se llena entero.
 */
export type CuadroVideo = 'completo' | '16:9' | '1:1' | '9:16';
export const LIENZO_CUADRO: Record<CuadroVideo, { ancho: number; alto: number; clase: string }> = {
  completo: { ancho: 1280, alto: 720, clase: 'ap-cuadro-completo' },
  '16:9': { ancho: 1280, alto: 720, clase: 'ap-cuadro-corto ap-cuadro-horizontal' },
  '1:1': { ancho: 900, alto: 900, clase: 'ap-cuadro-corto ap-cuadro-cuadrado' },
  '9:16': { ancho: 720, alto: 1280, clase: 'ap-cuadro-corto ap-cuadro-vertical' },
};
/** En un video nadie puede desplazar la zona: la letra crece más si sobra lugar y baja más antes de cortarse. */
export const AJUSTE_CUADRO = { corto: { maximo: 1.7, minimo: 0.5 }, completo: { maximo: AJUSTE_MAXIMO, minimo: 0.5 } } as const;

const desborda = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;

/**
 * Reduce la letra de la zona (variable `--ap-ajuste`, de 1,2 a 0,8) hasta que el contenido cabe; si no cabe ni al 80 %,
 * la marca con `ap-desborda` para que se pueda desplazar. Devuelve el factor que quedó.
 */
export function ajustarAlLienzo(pantalla: HTMLElement, { maximo, minimo }: { maximo: number; minimo: number } = { maximo: AJUSTE_MAXIMO, minimo: AJUSTE_MINIMO }): number {
  const zona = zonaAjustable(pantalla);
  zona.classList.remove('ap-desborda');
  // SUP-492 · Lo corrido a mano no cuenta: al mover una imagen hacia un borde se achicaba la letra de toda la pantalla.
  zona.classList.add('ap-midiendo');
  let ajuste = maximo;
  zona.style.setProperty('--ap-ajuste', String(maximo));
  while (desborda(zona) && ajuste - PASO_AJUSTE >= minimo - 1e-9) {
    ajuste = Math.round((ajuste - PASO_AJUSTE) * 100) / 100;
    zona.style.setProperty('--ap-ajuste', String(ajuste));
  }
  const sobra = desborda(zona);
  zona.classList.remove('ap-midiendo');
  if (sobra) zona.classList.add('ap-desborda');
  return ajuste;
}
