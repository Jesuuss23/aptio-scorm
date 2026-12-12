// HU-1826 (ADR-024, SUP-407) · Catálogo de personajes base: 4 personajes propios en dos estilos (plano e ilustrado),
// con las mismas capas, bocas y esqueleto que la plantilla de Ana, y los colores marcadores del kit, que el sistema
// cambia por los del cliente. Un cliente sin personaje propio elige uno de estos en su kit. Arte provisional hasta que
// el equipo gráfico entregue el definitivo (se regenera con `node packages/schema/scripts/generar-personajes.mjs`).
import { SVG_PERSONAJE_BASE } from './personajes-base.generado.js';

export const ESTILOS_PERSONAJE = ['plano', 'ilustrado'] as const;
export type EstiloPersonaje = (typeof ESTILOS_PERSONAJE)[number];
export const NOMBRE_ESTILO_PERSONAJE: Record<EstiloPersonaje, string> = { plano: 'Plano', ilustrado: 'Ilustrado' };

export interface PersonajeBase {
  id: string;
  nombre: string;
  estilo: EstiloPersonaje;
  /** Cómo es, para elegirlo. */
  papel: string;
}

export const PERSONAJES_BASE: readonly PersonajeBase[] = [
  { id: 'ana', nombre: 'Ana', estilo: 'plano', papel: 'Supervisora de seguridad, con casco' },
  { id: 'luis', nombre: 'Luis', estilo: 'plano', papel: 'Compañero de trabajo, con cabello corto' },
  { id: 'rosa', nombre: 'Rosa', estilo: 'ilustrado', papel: 'Facilitadora, con cabello largo' },
  { id: 'mateo', nombre: 'Mateo', estilo: 'ilustrado', papel: 'Técnico de campo, con gorra del color de acento' },
];

export const personajeBase = (id: string): PersonajeBase | undefined => PERSONAJES_BASE.find((p) => p.id === id);

/** El SVG de un personaje base, con los colores marcadores del kit (#0000FE, #00FE00 y #FE0000). */
export const svgPersonajeBase = (id: string): string | undefined => (personajeBase(id) ? SVG_PERSONAJE_BASE[id] : undefined);

/** El SVG con los colores del kit del cliente, para mostrarlo en la elección. */
export function svgConColores(svg: string, paleta: { primario: string; secundario: string; acento: string }): string {
  return svg.replaceAll('#0000FE', paleta.primario).replaceAll('#00FE00', paleta.secundario).replaceAll('#FE0000', paleta.acento);
}
