/**
 * Rasterizado para medir proporciones. Es el único archivo con dependencia
 * nativa; el resto del módulo es puro.
 *
 * Usa @resvg/resvg-js porque el worker ya depende de resvg. VERIFICAR la
 * versión instalada en apps/worker/package.json: la API de abajo es la de
 * @resvg/resvg-js 2.x (`render()` devuelve un objeto con `pixels` RGBA).
 *
 * 256 px de ancho bastan: medido sobre la ilustración de la prueba, el reparto
 * difiere entre 1 y 2 puntos del de 2048 px (los contornos finos pesan un poco
 * más a baja resolución). Como todas las imágenes del curso se miden igual, la
 * comparación no se sesga, y el costo es de milisegundos.
 */

import { Resvg } from '@resvg/resvg-js';

export interface Raster {
  pixeles: Uint8Array;
  ancho: number;
  alto: number;
}

export function rasterizarSvg(svg: string, ancho = 256): Raster {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: ancho },
    // Las ilustraciones no deben llevar texto (dirección de arte); sin fuentes
    // del sistema el rasterizado es determinista entre máquinas.
    font: { loadSystemFonts: false },
  });
  const imagen = resvg.render();
  return { pixeles: new Uint8Array(imagen.pixels), ancho: imagen.width, alto: imagen.height };
}
