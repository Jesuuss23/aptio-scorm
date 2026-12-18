// SUP-458 · Ritmo de la narración. Eleven v4 no tiene velocidad de lectura, así que el ritmo de los cursos (0,9 por
// defecto) se aplica al audio ya sintetizado con el filtro `atempo` de ffmpeg, que alarga o acorta sin cambiar el tono.
// Sale en MP3 a 44,1 kHz y 128 kbps, como lo entrega Eleven v4. Supuesto SUP-28: ffmpeg está en la imagen del worker.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const ejecutar = promisify(execFile);

/** Los argumentos de ffmpeg para llevar `entrada` al ritmo `velocidad` (1 = igual; 0,9 = un 10 % más lento). */
export const argsRitmo = (entrada: string, salida: string, velocidad: number): string[] =>
  ['-hide_banner', '-v', 'error', '-y', '-i', entrada, '-vn', '-af', `atempo=${velocidad.toFixed(3)}`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', salida];

export async function ritmoFfmpeg(original: Uint8Array, velocidad: number): Promise<Uint8Array> {
  const dir = await mkdtemp(join(tmpdir(), 'aptio-ritmo-'));
  try {
    const entrada = join(dir, 'original');
    const salida = join(dir, 'ritmo.mp3');
    await writeFile(entrada, original);
    await ejecutar('ffmpeg', argsRitmo(entrada, salida, velocidad), { maxBuffer: 64 * 1024 * 1024 }).catch(() => { throw new Error('No se pudo ajustar el ritmo de la narración'); });
    return new Uint8Array(await readFile(salida));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
