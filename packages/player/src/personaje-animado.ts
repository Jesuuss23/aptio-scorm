// ADR-032 · El personaje del cliente animado dentro del curso, sin video. Es un juego de cuadros del mismo dibujo (base,
// bocas, parpadeo y gestos), todos del mismo tamaño y apilados: se muestra uno a la vez. Con la narración sonando, la
// boca sigue las mismas marcas que el narrador dibujado (decisión 7); en silencio, queda el gesto de la pantalla, y
// cada tanto parpadea. No hay video ni un archivo por pantalla: los cuadros van una sola vez en el paquete.
import { h } from './dom.ts';
import type { PersonajeAnimadoReproductor } from './tipos.ts';

export const CLASE_ANIMADO = 'ap-personaje-animado';
export type GestoAnimado = 'neutral' | 'saluda' | 'senala' | 'piensa';
/** Lo que el personaje espera, tras la última boca, para volver a su gesto: no salta en cada pausa entre frases. */
export const ESPERA_GESTO_MS = 700;

/** La boca del reconocedor (A–H, X) → el cuadro (el mismo criterio que `cuadroDeBoca` de @aptio/schema). */
export function cuadroDeBoca(boca: string): string {
  if (boca === 'A' || boca === 'X') return 'neutral';
  if (boca === 'B' || boca === 'G' || boca === 'H') return 'boca_media';
  if (boca === 'E' || boca === 'F') return 'boca_o';
  return 'boca_abierta';
}

/** Si falta un cuadro, el más parecido; al final, el base. */
const REEMPLAZO: Record<string, string[]> = { boca_o: ['boca_media', 'boca_abierta'], boca_media: ['boca_abierta'], boca_abierta: ['boca_media'] };

/** El gesto de la pantalla: saluda al abrir y al cerrar, señala lo que hay que hacer y sigue la pose que eligió el equipo. */
export function gestoDePantalla(tipo: string, conActividad: boolean, pose?: string): GestoAnimado {
  if (pose === 'pensando') return 'piensa';
  if (pose === 'celebrando') return 'saluda';
  if (tipo === 'portada' || tipo === 'cierre') return 'saluda';
  if (conActividad || pose === 'explicando') return 'senala';
  return 'neutral';
}

export const esAnimado = (el: Element | null | undefined): el is HTMLElement => Boolean(el?.classList.contains(CLASE_ANIMADO));
/** ¿Tiene los cuadros mínimos (base y dos bocas)? Sin ellos se usa el narrador dibujado. */
export const animadoListo = (p: PersonajeAnimadoReproductor | null | undefined, url: (c: { recursoId?: string; url?: string }) => string | undefined): boolean =>
  ['neutral', 'boca_media', 'boca_abierta'].every((c) => Boolean(p?.cuadros[c] && url(p.cuadros[c]!)));

/**
 * La figura: los cuadros apilados, con el del gesto a la vista. `lado`: de qué lado de la pantalla está; a la derecha se
 * voltea, para que mire y señale hacia el contenido (el cuadro «señala» apunta a la derecha de la imagen).
 */
export function figuraAnimada(p: PersonajeAnimadoReproductor, url: (c: { recursoId?: string; url?: string }) => string | undefined, opciones: { gesto: GestoAnimado; lado: 'izquierda' | 'derecha'; bloque?: string }): HTMLElement {
  const marco = h('div', { class: 'ap-pa-marco' });
  for (const [nombre, c] of Object.entries(p.cuadros)) {
    const src = url(c);
    if (src) marco.append(h('img', { src, alt: '', 'data-cuadro': nombre, draggable: 'false', decoding: 'async' }));
  }
  const figura = h('figure', { class: `ap-personaje ${CLASE_ANIMADO} ap-lado-${opciones.lado}`, 'aria-hidden': 'true', 'data-gesto': opciones.gesto, 'data-bloque': opciones.bloque ?? null }, marco);
  mostrarCuadro(figura, opciones.gesto);
  return figura;
}

const imagen = (figura: Element, cuadro: string) => figura.querySelector<HTMLImageElement>(`img[data-cuadro="${cuadro}"]`);

/** Deja a la vista un solo cuadro (el pedido, su reemplazo o el base) y lo anota en `data-cuadro` de la figura. */
export function mostrarCuadro(figura: Element, cuadro: string): string | null {
  const elegido = [cuadro, ...(REEMPLAZO[cuadro] ?? []), 'neutral'].find((c) => imagen(figura, c));
  if (!elegido) return null;
  if (figura.getAttribute('data-cuadro') === elegido) return elegido;
  for (const img of figura.querySelectorAll<HTMLImageElement>('img[data-cuadro]')) img.classList.toggle('ap-pa-visible', img.dataset.cuadro === elegido);
  figura.setAttribute('data-cuadro', elegido);
  return elegido;
}

const esperas = new WeakMap<Element, ReturnType<typeof setTimeout>>();
const gestoDe = (figura: Element) => figura.getAttribute('data-gesto') ?? 'neutral';

/**
 * La boca del instante. Una boca abierta va con el cuadro de esa boca (sobre la pose base). El reposo (X) deja el base
 * y, si dura, vuelve al gesto de la pantalla; `yaMismo` (al cambiar de pantalla o con la aguja quieta) vuelve en el acto.
 */
export function bocaAnimada(figura: Element, boca: string, yaMismo = false): void {
  const pendiente = esperas.get(figura);
  if (boca !== 'X') {
    if (pendiente) { clearTimeout(pendiente); esperas.delete(figura); }
    figura.setAttribute('data-habla', '1');
    mostrarCuadro(figura, cuadroDeBoca(boca));
    return;
  }
  if (!figura.hasAttribute('data-habla')) {
    if (!pendiente) mostrarCuadro(figura, gestoDe(figura));
    return;
  }
  figura.removeAttribute('data-habla');
  if (yaMismo) { mostrarCuadro(figura, gestoDe(figura)); return; }
  mostrarCuadro(figura, 'neutral');
  esperas.set(figura, setTimeout(() => {
    esperas.delete(figura);
    if (!figura.hasAttribute('data-habla')) mostrarCuadro(figura, gestoDe(figura));
  }, ESPERA_GESTO_MS));
}

/** Un parpadeo: solo con el cuadro base a la vista (los demás tienen otra cara o pose). Devuelve si parpadeó. */
export function parpadeoAnimado(figura: Element, cerrados: boolean): boolean {
  if (cerrados) {
    if (figura.getAttribute('data-cuadro') !== 'neutral' || !imagen(figura, 'parpadeo')) return false;
    mostrarCuadro(figura, 'parpadeo');
    return true;
  }
  if (figura.getAttribute('data-cuadro') === 'parpadeo') mostrarCuadro(figura, figura.hasAttribute('data-habla') ? 'neutral' : gestoDe(figura));
  return true;
}
