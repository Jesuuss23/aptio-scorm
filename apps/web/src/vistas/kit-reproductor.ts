// El kit del cliente como lo recibe el reproductor (vista previa, editor y revisión), igual que en el paquete.
// ADR-027 · Con el modo del personaje: con «cliente», sin SVG y el clip a pantalla completa.
// ADR-028 · Con las escenas del kit: en la vista previa van con la URL firmada de su imagen.
import type { KitReproductor } from '@aptio/player';
import type { Kit } from '../api';

export function kitReproductor(kit: Pick<Kit, 'paleta' | 'tipografias' | 'personaje' | 'modoPersonaje' | 'escenas'> | null | undefined): KitReproductor {
  if (!kit) return {};
  const escenas = (kit.escenas ?? []).filter((e) => e.url).map((e) => ({ recursoId: e.recursoId, url: e.url!, zona: e.zona, personaje: e.personaje }));
  return { paleta: kit.paleta, tipografias: kit.tipografias, personaje: kit.personaje?.nombre ?? null, modoPersonaje: kit.modoPersonaje ?? null, ...(escenas.length ? { escenas } : {}) };
}
