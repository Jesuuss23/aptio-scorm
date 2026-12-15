// SUP-432 · La imagen del personaje del kit en «Kit de marca › Personaje». El SVG guardado de un personaje base
// (HU-1826) o armado con piezas (HU-1827) lleva los marcadores del kit (#0000FE, #00FE00, #FE0000) que el reproductor
// cambia por los colores del cliente; mostrarlo tal cual lo pintaba verde y rojo puros. Aquí se arma con la paleta del
// kit, igual que la vista previa del editor. Un SVG subido por el cliente se muestra desde su archivo.
import type { Paleta } from '@aptio/schema/marca';
import { type DisenoPersonaje, svgPersonajeDiseno } from '@aptio/schema/personaje-ia';
import { svgConColores, svgPersonajeBase } from '@aptio/schema/personajes-base';

const dataSvg = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export function imagenPersonajeKit(p: { url?: string; baseId?: string; diseno?: DisenoPersonaje }, paleta: Paleta): string | undefined {
  if (p.diseno) return dataSvg(svgConColores(svgPersonajeDiseno(p.diseno), paleta));
  const base = p.baseId ? svgPersonajeBase(p.baseId) : undefined;
  if (base) return dataSvg(svgConColores(base, paleta));
  return p.url;
}
