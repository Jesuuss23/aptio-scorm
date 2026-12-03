// El worker necesita Node 22 o superior (`engines` del repositorio): pdfjs-dist 6, con el que se lee el material en PDF,
// usa `Promise.withResolvers`, que no existe antes. Con un Node anterior el PDF fallaba recién al subirlo («No se pudo
// leer el archivo: Promise.withResolvers is not a function»); este archivo se importa primero y detiene el arranque con
// un mensaje que dice qué hacer.
export const NODE_MINIMO = 22;

/** Mensaje de error si la versión no alcanza; `null` si sirve. */
export function revisarVersionNode(version: string = process.versions.node): string | null {
  const mayor = Number.parseInt(version.split('.')[0] ?? '', 10);
  if (Number.isFinite(mayor) && mayor >= NODE_MINIMO) return null;
  return `El worker necesita Node ${NODE_MINIMO} o superior y está corriendo con Node ${version}. `
    + 'Actualiza Node (por ejemplo, Node 24 LTS) y vuelve a crear los procesos de PM2 (pm2 delete y pm2 start ecosystem.config.cjs), '
    + 'porque PM2 guarda la ruta del Node con el que se iniciaron.';
}
