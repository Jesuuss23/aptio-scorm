// SUP-458 · CP-358 · El ritmo de la narración con ffmpeg real: a 0,9 el audio dura un 11 % más y sigue siendo un MP3
// de 44,1 kHz; a 1,25, un 20 % menos. El tono no cambia (filtro `atempo`).
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { argsRitmo, ritmoFfmpeg } from '../src/extraer/audio-ritmo.js';

const ejecutar = promisify(execFile);
const hayFfmpeg = await ejecutar('ffmpeg', ['-version']).then(() => true, () => false);

async function enCarpeta<T>(f: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'aptio-prueba-ritmo-'));
  try {
    return await f(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const tono = (segundos: number) => enCarpeta(async (dir) => {
  const ruta = join(dir, 'a.mp3');
  await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=f=220:r=44100:d=${segundos}`, '-c:a', 'libmp3lame', '-b:a', '128k', ruta]);
  return new Uint8Array(await readFile(ruta));
});
const medir = (datos: Uint8Array) => enCarpeta(async (dir) => {
  const ruta = join(dir, 'x.mp3');
  await writeFile(ruta, datos);
  const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate:format=duration', '-of', 'json', ruta]);
  const j = JSON.parse(stdout) as { streams: { codec_name: string; sample_rate: string }[]; format: { duration: string } };
  return { codec: j.streams[0]!.codec_name, hz: Number(j.streams[0]!.sample_rate), segundos: Number(j.format.duration) };
});

describe('CP-358 · ritmo de la narración', () => {
  it('pide a ffmpeg el filtro atempo y un MP3 como el de Eleven v4', () => {
    const args = argsRitmo('/tmp/a', '/tmp/b.mp3', 0.9);
    expect(args.slice(args.indexOf('-af'), args.indexOf('-af') + 2)).toEqual(['-af', 'atempo=0.900']);
    expect(args.join(' ')).toContain('-ar 44100 -c:a libmp3lame -b:a 128k');
    expect(args.at(-1)).toBe('/tmp/b.mp3');
  });

  it.skipIf(!hayFfmpeg && !process.env.CI)('a 0,9 dura un 11 % más y a 1,25 un 20 % menos, en MP3 de 44,1 kHz', async () => {
    const original = await tono(4);
    const lento = await medir(await ritmoFfmpeg(original, 0.9));
    expect(lento).toMatchObject({ codec: 'mp3', hz: 44100 });
    expect(lento.segundos).toBeGreaterThan(4.3);
    expect(lento.segundos).toBeLessThan(4.6);
    const rapido = await medir(await ritmoFfmpeg(original, 1.25));
    expect(rapido.segundos).toBeGreaterThan(3.1);
    expect(rapido.segundos).toBeLessThan(3.35);
  });

  it.skipIf(!hayFfmpeg && !process.env.CI)('un archivo que no es audio falla con un mensaje claro', async () => {
    await expect(ritmoFfmpeg(new TextEncoder().encode('no soy audio'), 0.9)).rejects.toThrow('No se pudo ajustar el ritmo de la narración');
  });
});
