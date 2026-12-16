// El kit del cliente como lo recibe el reproductor (vista previa, editor y revisión), igual que en el paquete.
// ADR-027 · Con el modo del personaje: con «cliente», sin SVG y el clip a pantalla completa.
import type { KitReproductor } from '@aptio/player';
import type { Kit } from '../api';

export function kitReproductor(kit: Pick<Kit, 'paleta' | 'tipografias' | 'personaje' | 'modoPersonaje'> | null | undefined): KitReproductor {
  if (!kit) return {};
  return { paleta: kit.paleta, tipografias: kit.tipografias, personaje: kit.personaje?.nombre ?? null, modoPersonaje: kit.modoPersonaje ?? null };
}
