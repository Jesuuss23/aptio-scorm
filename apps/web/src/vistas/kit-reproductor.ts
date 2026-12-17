// El kit del cliente como lo recibe el reproductor (vista previa, editor y revisión), igual que en el paquete.
// ADR-027 · Con el modo del personaje: con «cliente», sin SVG y el clip a pantalla completa.
// ADR-028 · Con las escenas del kit: en la vista previa van con la URL firmada de su imagen.
// ADR-032 · Con los cuadros del personaje del cliente animado, también por su URL firmada.
import type { KitReproductor } from '@aptio/player';
import type { Kit } from '../api';

export function kitReproductor(kit: Pick<Kit, 'paleta' | 'tipografias' | 'personaje' | 'modoPersonaje' | 'personajeAnimado' | 'escenas'> | null | undefined): KitReproductor {
  if (!kit) return {};
  const escenas = (kit.escenas ?? []).filter((e) => e.url).map((e) => ({ recursoId: e.recursoId, url: e.url!, zona: e.zona, personaje: e.personaje }));
  const cuadros = Object.fromEntries((kit.personajeAnimado?.cuadros ?? []).filter((c) => c.url).map((c) => [c.cuadro, { recursoId: c.recursoId, url: c.url! }]));
  return {
    paleta: kit.paleta, tipografias: kit.tipografias, personaje: kit.personaje?.nombre ?? null, modoPersonaje: kit.modoPersonaje ?? null,
    ...(kit.personajeAnimado?.lista ? { personajeAnimado: { cuadros } } : {}), ...(escenas.length ? { escenas } : {}),
  };
}
