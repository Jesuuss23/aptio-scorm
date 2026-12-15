// HU-2006 (ADR-025, anexo B de HU-1805) · Estilo vectorial opcional con Recraft: la paleta del SVG se lleva a los colores
// exactos del kit por rol y se mide el reparto de color para marcar la imagen que se aleja de la serie. Código del zip
// (`docs/ia-multimedia/codigo/`) con sus 19 pruebas, más el puente con la paleta del kit de Aptio.
import type { Paleta } from '@aptio/schema/marca';
import type { RepartoColor } from '@aptio/schema/ilustraciones';
import type { ColorKit } from './paleta-svg.js';
import { evaluarConsistencia, type Proporciones } from './proporciones.js';

export { normalizarPaletaSvg } from './paleta-svg.js';
export type { CambioColor, Clase, ColorKit, ModoTonos, OpcionesNormalizacion, ResultadoNormalizacion, RolColor } from './paleta-svg.js';
export { distanciaProporciones, evaluarConsistencia, medirProporciones } from './proporciones.js';
export type { EvaluacionImagen, LimiteRol, OpcionesConsistencia, Proporciones } from './proporciones.js';
export { rasterizarSvg } from './rasterizar.js';
export type { Raster } from './rasterizar.js';

/**
 * Los colores con rol del kit de Aptio: el fondo es fondo, el primario y el secundario son estructura y entorno, el
 * acento es el acento (en SST, solo el elemento de riesgo) y el color de texto es el del detalle y los contornos.
 */
export function coloresConRol(p: Paleta): ColorKit[] {
  return [
    { rol: 'fondo', hex: p.fondo }, { rol: 'estructura', hex: p.primario }, { rol: 'estructura', hex: p.secundario },
    { rol: 'acento', hex: p.acento }, { rol: 'detalle', hex: p.texto },
  ];
}

/** Umbral de distancia contra la muestra (anexo B: 0.15; la mayor distancia legítima de la serie de prueba fue 0.13). */
export const UMBRAL_SERIE = 0.15;

/** El reparto medio de varias imágenes (la referencia de la serie: la muestra aprobada). */
export function repartoMedio(repartos: RepartoColor[]): RepartoColor | undefined {
  if (!repartos.length) return undefined;
  const r = (k: keyof RepartoColor) => Math.round((repartos.reduce((s, x) => s + x[k], 0) / repartos.length) * 10_000) / 10_000;
  return { fondo: r('fondo'), estructura: r('estructura'), acento: r('acento'), detalle: r('detalle') };
}

/** Motivos para revisar cada imagen con reparto (por id); las que siguen la serie no aparecen. No bloquea (ADR-017). */
export function revisarSerie(referencia: RepartoColor | undefined, imagenes: { id: string; proporciones?: RepartoColor }[]): Map<string, string[]> {
  const conReparto = imagenes.filter((x): x is { id: string; proporciones: RepartoColor } => Boolean(x.proporciones));
  if (!referencia || conReparto.length === 0) return new Map();
  const ev = evaluarConsistencia(referencia as Proporciones, conReparto, { umbral: UMBRAL_SERIE });
  return new Map(ev.filter((e) => e.estado === 'revisar').map((e) => [e.id, e.motivos]));
}
