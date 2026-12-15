// HU-2011 · CP-247 · La mezcla del video con ffmpeg real: la voz y la música en bucle llegan a -14 LUFS (±1), la música
// baja al menos 8 dB mientras se habla, el video se copia sin volver a codificar y un video en silencio queda como está.
import { execFile, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { PlanVideo } from '@aptio/exporters';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mezclarVideo } from '../src/video.js';

const ejecutar = promisify(execFile);
const hayFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version']); return true; } catch { return false; } })();
const DURACION = 10;

/** Plan de 10 s: la pantalla 1 habla de 0 a 4 s (pausa hasta 5) y la 2 no tiene voz. */
const plan: PlanVideo = {
  duracionS: DURACION, subtitulos: 'WEBVTT\n\n', advertencias: [],
  segmentos: [
    { pantallaId: 'p1', numero: 1, titulo: 'p1', inicioS: 0, duracionS: 5, audio: 'recursos/p1.mp3', vozS: 4, fundido: true },
    { pantallaId: 'p2', numero: 2, titulo: 'p2', inicioS: 5, duracionS: 5, audio: null, fundido: true },
  ],
};

describe.skipIf(!hayFfmpeg && !process.env.CI)('mezcla del video (HU-2011)', () => {
  let carpeta = '';
  let musica = new Uint8Array();
  /** Un MP4 chico con video H.264 y el audio dado (filtro lavfi). */
  const video = async (nombre: string, audio: string) => {
    const ruta = join(carpeta, nombre);
    await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=blue:s=160x90:r=25:d=${DURACION}`, '-f', 'lavfi', '-i', audio,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-t', String(DURACION), ruta]);
    return ruta;
  };
  const lufs = async (ruta: string) => {
    const { stderr } = await ejecutar('ffmpeg', ['-hide_banner', '-nostats', '-i', ruta, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
    return Number.parseFloat((JSON.parse(stderr.slice(stderr.lastIndexOf('{'))) as { input_i: string }).input_i);
  };
  const volumenMedio = async (ruta: string, desde: number, hasta: number) => {
    const { stderr } = await ejecutar('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(desde), '-t', String(hasta - desde), '-i', ruta, '-af', 'volumedetect', '-f', 'null', '-']);
    return Number.parseFloat(/mean_volume: (-?[\d.]+) dB/.exec(stderr)![1]!);
  };
  const codecs = async (ruta: string) => (await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', ruta])).stdout.trim().split('\n');

  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'aptio-mezcla-'));
    // Música de 3 s (más corta que el video: se repite en bucle).
    const ruta = join(carpeta, 'musica.mp3');
    await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.3:duration=3:seed=7', '-ac', '2', ruta]);
    musica = new Uint8Array(await readFile(ruta));
  });
  afterAll(async () => { await rm(carpeta, { recursive: true, force: true }); });

  it('CP-247 · voz y música en bucle quedan a -14 LUFS (±1) con el video copiado', async () => {
    const unido = await video('voz.mp4', `sine=frequency=300:sample_rate=44100:duration=${DURACION},volume='lt(t,4)*0.5':eval=frame`);
    const { salida, audio } = await mezclarVideo(carpeta, unido, plan, 'es', { mezcla: { musica, efectos: { transicion: null, tarjeta: null } } });
    expect(audio).toEqual({ lufs: -14, picoDbtp: -1, musica: true, duckingDb: 12, efectos: 0 });
    expect(Math.abs((await lufs(salida)) - -14)).toBeLessThanOrEqual(1);
    expect(await codecs(salida)).toEqual(['h264', 'aac']);
  }, 60_000);

  it('CP-247 · la música baja al menos 8 dB mientras se habla y vuelve en la pausa', async () => {
    // Voz en silencio: lo que suena es solo la música, con la curva del plan.
    const unido = await video('silencio.mp4', 'anullsrc=r=44100:cl=stereo');
    const { salida } = await mezclarVideo(carpeta, unido, plan, 'es', { mezcla: { musica, efectos: { transicion: null, tarjeta: null } } });
    const hablando = await volumenMedio(salida, 0.5, 3.5);
    const pausa = await volumenMedio(salida, 5.5, 7.5);
    expect(pausa - hablando).toBeGreaterThanOrEqual(8);
  }, 60_000);

  it('CP-247 · un video en silencio, sin música ni efectos, queda como está', async () => {
    const unido = await video('mudo.mp4', 'anullsrc=r=44100:cl=stereo');
    const { salida, audio } = await mezclarVideo(carpeta, unido, plan, 'es', {});
    expect(salida).toBe(unido);
    expect(audio).toEqual({ lufs: null, picoDbtp: -1, musica: false, duckingDb: null, efectos: 0 });
  }, 60_000);
});
