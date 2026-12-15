// HU-2009 (ADR-025) · Audio de la narración para el paquete: MP3 mono de 64 kbps a -16 LUFS integrados, con picos de
// hasta -1 dBTP (`docs/ia-multimedia/04-videos-audio-voz.md`, apartado 8). El paquete SCORM debe ser liviano (un minuto
// pesa unos 480 KB) y sonar al mismo volumen en todas las pantallas, venga de Eleven v4, de Google o de una grabación.
// La normalización va en dos pasadas: la de una sola usa el modo dinámico, que hace «bombear» el volumen.
// Supuesto SUP-28: ffmpeg está instalado en la imagen del worker.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const ejecutar = promisify(execFile);
const MAX_BUFFER = 64 * 1024 * 1024;

/** Los valores del paquete. Se cambian aquí (el volumen es «ajustable» según el documento del zip). */
export const AUDIO_PAQUETE = { lufs: -16, picoDbtp: -1, lra: 11, kbps: 64, hz: 44_100, canales: 1 } as const;
/** La versión del proceso: si cambian los valores, la copia guardada del paquete se vuelve a hacer. */
export const VERSION_AUDIO_PAQUETE = 1;

export interface AudioPaquete {
  datos: Uint8Array;
  /** Volumen integrado del original, medido en la primera pasada (null si es silencio). */
  lufsOriginal: number | null;
}

/** Medición de `loudnorm` (primera pasada). */
interface Medicion {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
}

/** Lee el JSON que `loudnorm` escribe al final de stderr. */
export function leerMedicion(stderr: string): Medicion | null {
  const i = stderr.lastIndexOf('{');
  if (i < 0) return null;
  try {
    return JSON.parse(stderr.slice(i)) as Medicion;
  } catch {
    return null;
  }
}

/** Convierte una narración (MP3, WAV, OGG, M4A…) al audio del paquete. */
export async function audioPaqueteFfmpeg(original: Uint8Array): Promise<AudioPaquete> {
  const { lufs, picoDbtp, lra, kbps, hz, canales } = AUDIO_PAQUETE;
  const dir = await mkdtemp(join(tmpdir(), 'aptio-audio-'));
  try {
    const entrada = join(dir, 'original');
    const salida = join(dir, 'paquete.mp3');
    await writeFile(entrada, original);
    const objetivo = `I=${lufs}:TP=${picoDbtp}:LRA=${lra}`;
    const mono = `aformat=channel_layouts=mono`;
    // Pasada 1: medir.
    const { stderr } = await ejecutar('ffmpeg', ['-hide_banner', '-nostats', '-i', entrada, '-vn', '-af', `${mono},loudnorm=${objetivo}:print_format=json`, '-f', 'null', '-'], { maxBuffer: MAX_BUFFER })
      .catch(() => { throw new Error('No se pudo leer el audio de la narración'); });
    const m = leerMedicion(stderr);
    const medido = m ? Number.parseFloat(m.input_i) : Number.NaN;
    // Un silencio (o casi) no se puede llevar a -16 LUFS: se convierte sin normalizar.
    const normalizable = m && Number.isFinite(medido) && medido > -70;
    const filtro = normalizable
      ? `${mono},loudnorm=${objetivo}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
      : mono;
    // Pasada 2: aplicar y codificar (loudnorm sube la frecuencia a 192 kHz: se vuelve a 44,1 kHz).
    await ejecutar('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', entrada, '-vn', '-af', filtro, '-ar', String(hz), '-ac', String(canales), '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-f', 'mp3', salida], { maxBuffer: MAX_BUFFER })
      .catch(() => { throw new Error('No se pudo convertir la narración a MP3'); });
    return { datos: new Uint8Array(await readFile(salida)), lufsOriginal: normalizable ? medido : null };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
