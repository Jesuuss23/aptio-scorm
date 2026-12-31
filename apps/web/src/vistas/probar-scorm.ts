// HU-2023 · Lee el ZIP de un paquete en el navegador (no se sube a ninguna parte) y lo deja listo para el visor.
import { LIMITES_PRUEBA, type PaqueteRevisado, revisarPaquete } from '@aptio/schema/probar-scorm';

export interface PaqueteAbierto { nombre: string; bytes: number; revision: PaqueteRevisado; archivos: [string, Blob][] }

/** La página del visor: la sirve la API con su propia política de contenido. */
export const URL_VISOR = '/api/v1/visor-scorm';

const MIME: Record<string, string> = {
  html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', mp4: 'video/mp4', webm: 'video/webm', vtt: 'text/vtt', woff2: 'font/woff2', woff: 'font/woff', pdf: 'application/pdf', xml: 'application/xml', txt: 'text/plain',
};
const mimeDe = (ruta: string) => MIME[/\.([a-z0-9]+)$/i.exec(ruta)?.[1]?.toLowerCase() ?? ''] ?? 'application/octet-stream';

export async function abrirZip(zip: Blob, nombre: string): Promise<PaqueteAbierto> {
  const { default: JSZip } = await import('jszip');
  const leido = await JSZip.loadAsync(await zip.arrayBuffer()).catch(() => { throw new Error('No se pudo leer el archivo: no es un zip o está dañado.'); });
  const entradas = Object.values(leido.files).filter((f) => !f.dir);
  const bytes = entradas.reduce((n, f) => n + ((f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0), 0);
  if (entradas.length > LIMITES_PRUEBA.archivos || bytes > LIMITES_PRUEBA.bytes) throw new Error('El zip es demasiado grande para abrirlo en el navegador. Pruébalo en tu LMS.');
  const rutas = entradas.map((f) => f.name);
  const primera = revisarPaquete(rutas, {});
  const texto = (n: string) => leido.file(`${primera.carpeta}${n}`)?.async('string');
  const revision = revisarPaquete(rutas, { datos: await texto('datos.js'), manifiesto: await texto('imsmanifest.xml') });
  const archivos: [string, Blob][] = revision.motivo ? [] : await Promise.all(entradas.filter((f) => f.name.startsWith(revision.carpeta)).map(async (f): Promise<[string, Blob]> => {
    const ruta = f.name.slice(revision.carpeta.length);
    return [ruta, new Blob([await f.async('arraybuffer')], { type: mimeDe(ruta) })];
  }));
  return { nombre, bytes: zip.size, revision, archivos };
}
