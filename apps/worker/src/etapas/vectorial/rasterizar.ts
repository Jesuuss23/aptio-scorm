// HU-2006 (ADR-025) · Rasterizado del SVG normalizado para medir su reparto de color. El anexo B usaba resvg; aquí se usa
// sharp (librsvg), que el worker ya trae para el WebP de HU-2004. 256 px de ancho bastan: el reparto difiere 1 a 2
// puntos del de 2048 px y todas las imágenes del curso se miden igual.
import sharp from 'sharp';

export interface Raster {
  pixeles: Uint8Array;
  ancho: number;
  alto: number;
}

export async function rasterizarSvg(svg: string, ancho = 256): Promise<Raster> {
  const { data, info } = await sharp(Buffer.from(svg), { density: 72 }).resize({ width: ancho }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { pixeles: new Uint8Array(data), ancho: info.width, alto: info.height };
}
