// HU-2009 (ADR-025) · CP-240 · El audio de la narración para el paquete con ffmpeg real: MP3 mono de 64 kbps a -16 LUFS.
// Un minuto pesa menos de 720 KB y dos narraciones grabadas a volúmenes muy distintos salen al mismo volumen.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { AUDIO_PAQUETE, audioPaqueteFfmpeg, leerMedicion } from '../src/extraer/audio-paquete.js';

const ejecutar = promisify(execFile);
const hayFfmpeg = await ejecutar('ffmpeg', ['-version']).then(() => true, () => false);

/** Un audio de prueba: voz sintética (tono con modulación) estéreo en WAV, con el volumen pedido en dB. */
async function audioDePrueba(segundos: number, volumenDb: number, silencio = false): Promise<Uint8Array> {
  const dir = await mkdtemp(join(tmpdir(), 'aptio-prueba-'));
  try {
    const ruta = join(dir, 'a.wav');
    const fuente = silencio ? `anullsrc=r=44100:cl=stereo:d=${segundos}` : `sine=f=220:r=44100:d=${segundos},volume='0.6+0.4*sin(2*PI*3*t)':eval=frame,aformat=channel_layouts=stereo`;
    await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', fuente, '-af', `volume=${volumenDb}dB`, '-c:a', 'pcm_s16le', ruta]);
    return new Uint8Array(await readFile(ruta));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Canales, códec, bitrate y volumen integrado de un MP3. */
async function medir(datos: Uint8Array) {
  const dir = await mkdtemp(join(tmpdir(), 'aptio-medir-'));
  try {
    const ruta = join(dir, 'x.mp3');
    await writeFile(ruta, datos);
    const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,channels,bit_rate,sample_rate', '-of', 'json', ruta]);
    const s = (JSON.parse(stdout) as { streams: { codec_name: string; channels: number; bit_rate: string; sample_rate: string }[] }).streams[0]!;
    const { stderr } = await ejecutar('ffmpeg', ['-hide_banner', '-nostats', '-i', ruta, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
    return { codec: s.codec_name, canales: s.channels, kbps: Number(s.bit_rate) / 1000, hz: Number(s.sample_rate), lufs: Number(leerMedicion(stderr)!.input_i) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

describe.skipIf(!hayFfmpeg && !process.env.CI)('audio del paquete (HU-2009)', () => {
  it('CP-240 · un minuto de narración sale en MP3 mono de 64 kbps, pesa menos de 720 KB y suena a -16 LUFS', async () => {
    const r = await audioPaqueteFfmpeg(await audioDePrueba(60, -20));
    const m = await medir(r.datos);
    expect(m).toMatchObject({ codec: 'mp3', canales: 1, hz: AUDIO_PAQUETE.hz });
    expect(m.kbps).toBeGreaterThanOrEqual(64);
    expect(m.kbps).toBeLessThanOrEqual(96);
    expect(r.datos.byteLength).toBeLessThan(720 * 1024);
    expect(Math.abs(m.lufs - AUDIO_PAQUETE.lufs)).toBeLessThanOrEqual(1);
    expect(r.lufsOriginal).toBeLessThan(-16);
  }, 60_000);

  it('CP-240 · dos narraciones a volúmenes muy distintos quedan al mismo volumen', async () => {
    const [baja, alta] = await Promise.all([audioPaqueteFfmpeg(await audioDePrueba(8, -30)), audioPaqueteFfmpeg(await audioDePrueba(8, -2))]);
    const [mb, ma] = await Promise.all([medir(baja.datos), medir(alta.datos)]);
    expect(Math.abs(baja.lufsOriginal! - alta.lufsOriginal!)).toBeGreaterThan(20);
    expect(Math.abs(mb.lufs - ma.lufs)).toBeLessThanOrEqual(1);
    expect(Math.abs(mb.lufs - AUDIO_PAQUETE.lufs)).toBeLessThanOrEqual(1);
  }, 60_000);

  it('un silencio (la voz simulada) se convierte sin normalizar y un archivo ilegible da un error claro', async () => {
    const r = await audioPaqueteFfmpeg(await audioDePrueba(2, 0, true));
    expect(r.lufsOriginal).toBeNull();
    expect((await medir(r.datos)).canales).toBe(1);
    await expect(audioPaqueteFfmpeg(new Uint8Array([1, 2, 3]))).rejects.toThrow('No se pudo leer el audio de la narración');
  }, 60_000);
});
