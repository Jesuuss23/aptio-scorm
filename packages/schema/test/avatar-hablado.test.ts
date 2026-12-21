// HU-2015 (ADR-025) · CP-260 · El clip hablado: Pro o Standard según el nivel, su costo por segundo, la entrada de
// Kling (imagen en plano medio, narración y prompt) y el posproceso de ffmpeg para el SCORM (720p, narración original
// normalizada a -16 LUFS, `+faststart`).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { argsPosprocesoClip, avisoClipViejo, cajaConMargen, cajaPersonaje, clipDesactualizado, bloqueClipId, filtroRecorte, TAMANO_RETRATO, costoClipUsd, ENDPOINT_KLING, entradaKling, MAX_SEG_SIN_CONFIRMAR, modeloKlingDe, promptKling } from '../src/avatar-hablado.js';

describe('clip hablado (CP-260)', () => {
  it('el nivel elige el modelo y el costo es por segundo', () => {
    expect(modeloKlingDe('estandar')).toBe('standard');
    expect(modeloKlingDe('alto')).toBe('pro');
    expect(modeloKlingDe('maximo')).toBe('pro');
    expect(costoClipUsd(20, 'pro')).toBe(2.3);
    expect(costoClipUsd(7.7, 'pro')).toBe(0.89);
    expect(costoClipUsd(20, 'standard')).toBe(1.12);
    expect(MAX_SEG_SIN_CONFIRMAR).toBe(30);
    expect(bloqueClipId('p01')).toBe('p01-avatar');
  });

  it('la entrada de Kling lleva la imagen, la narración y el prompt del estilo', () => {
    const e = entradaKling('pro', { imagen: 'https://a/plano.png', audio: 'https://a/p01.mp3' });
    expect(e.endpoint).toBe(ENDPOINT_KLING.pro);
    expect(e.entrada).toEqual({ image_url: 'https://a/plano.png', audio_url: 'https://a/p01.mp3', prompt: promptKling() });
    expect(promptKling()).toContain('clear lip movements matching the speech');
    expect(promptKling()).toContain('the background stays still');
    expect(entradaKling('standard', { imagen: 'x', audio: 'y' }).endpoint).toBe('fal-ai/kling-video/ai-avatar/v2/standard');
  });

  it('el posproceso descarta el audio de Kling y deja 720p liviano con +faststart', () => {
    const a = argsPosprocesoClip('k.mp4', 'n.mp3', 's.mp4').join(' ');
    expect(a).toContain('-i k.mp4 -i n.mp3 -map 0:v -map 1:a');
    expect(a).toContain('scale=1280:720:flags=lanczos,setsar=1');
    expect(a).toContain('-crf 23');
    expect(a).toContain('-maxrate 450k');
    expect(a).toContain('loudnorm=I=-16:TP=-1:LRA=11,apad');
    expect(a).toContain('-shortest');
    expect(a).toContain('-movflags +faststart s.mp4');
  });

  it('ADR-031 (CP-341): solo el personaje pide fondo verde a Kling y recorta un retrato 3:4 de 540 × 720', () => {
    expect(promptKling({ verde: true })).toContain('flat green background stays exactly the same');
    expect(entradaKling('standard', { imagen: 'i', audio: 'a' }, { verde: true }).entrada.prompt).toBe(promptKling({ verde: true }));
    const a = argsPosprocesoClip('k.mp4', 'n.mp3', 's.mp4', { recortado: true }).join(' ');
    expect(a).toContain(`-vf ${filtroRecorte()}`);
    expect(a).not.toContain('scale=1280:720');
    // Sin caja no se recorta nada: el cuadro entero cabe en el retrato, apoyado abajo sobre verde.
    expect(filtroRecorte()).toBe('scale=540:720:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad=540:720:(ow-iw)/2:oh-ih:color=0x00b140,setsar=1');
    expect(TAMANO_RETRATO).toEqual({ ancho: 540, alto: 720 });
  });

  it.runIf(existsSync('/usr/bin/ffmpeg'))('ADR-031 (CP-341): ffmpeg deja el clip de Kling (1920 × 1072) en 540 × 720', () => {
    const dir = mkdtempSync(join(tmpdir(), 'recorte-'));
    const video = join(dir, 'k.mp4');
    const voz = join(dir, 'n.wav');
    const salida = join(dir, 's.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=0x00b140:s=1920x1072:d=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=d=1', voz]);
    execFileSync('ffmpeg', ['-loglevel', 'error', ...argsPosprocesoClip(video, voz, salida, { recortado: true })]);
    const tam = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', salida]).toString().trim();
    expect(tam).toBe('540,720');
  }, 30_000);
});

// SUP-467 · CP-379 · El clip recortado no corta al personaje: se mide dónde está en la toma sobre verde y se recorta a esa caja.
describe('caja del personaje en la toma sobre verde (SUP-467)', () => {
  /** Toma de 160 × 90 sobre verde con un cuerpo al centro y una cola que sale hacia la derecha, fuera del retrato centrado. */
  const toma = (canales: 3 | 4 = 4) => {
    const ancho = 160;
    const alto = 90;
    const d = new Uint8Array(ancho * alto * canales);
    for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
      const cuerpo = x >= 60 && x < 100 && y >= 10 && y < 85;
      const cola = x >= 100 && x < 130 && y >= 60 && y < 70;
      const [r, g, b] = cuerpo || cola ? [230, 140, 60] : [0, 177, 64];
      d.set(canales === 4 ? [r, g, b, 255] : [r, g, b], (y * ancho + x) * canales);
    }
    return { d, ancho, alto };
  };

  it('encierra al personaje con su cola, aunque salga del centro', () => {
    const { d, ancho, alto } = toma();
    expect(cajaPersonaje(d, ancho, alto)).toEqual({ x: 60 / 160, y: 10 / 90, ancho: 70 / 160, alto: 75 / 90 });
    const rgb = toma(3);
    expect(cajaPersonaje(rgb.d, rgb.ancho, rgb.alto, 3)).toEqual({ x: 60 / 160, y: 10 / 90, ancho: 70 / 160, alto: 75 / 90 });
  });

  it('un punto suelto no agranda la caja; sin verde o sin personaje no hay caja', () => {
    const { d, ancho, alto } = toma();
    d.set([230, 140, 60, 255], (2 * ancho + 3) * 4);
    expect(cajaPersonaje(d, ancho, alto)!.x).toBe(60 / 160);
    expect(cajaPersonaje(new Uint8Array(40 * 40 * 4).fill(200), 40, 40)).toBeNull();
    const soloVerde = new Uint8Array(40 * 40 * 4);
    for (let i = 0; i < soloVerde.length; i += 4) soloVerde.set([0, 177, 64, 255], i);
    expect(cajaPersonaje(soloVerde, 40, 40)).toBeNull();
  });

  it('el aire no se sale de la toma y el filtro recorta a la caja antes de llevarla al retrato', () => {
    expect(cajaConMargen({ x: 0.02, y: 0, ancho: 0.5, alto: 0.995 })).toEqual({ x: 0, y: 0, ancho: 0.58, alto: 1 });
    const f = filtroRecorte({ x: 0.375, y: 0.1, ancho: 0.4, alto: 0.8 });
    expect(f).toBe(`crop=trunc(iw*0.496/2)*2:trunc(ih*0.856/2)*2:trunc(iw*0.327):trunc(ih*0.052),${filtroRecorte()}`);
  });

  it.runIf(existsSync('/usr/bin/ffmpeg'))('ffmpeg conserva la cola que el recorte centrado de antes cortaba', () => {
    const dir = mkdtempSync(join(tmpdir(), 'caja-'));
    const video = join(dir, 'k.mp4');
    const voz = join(dir, 'n.wav');
    const salida = join(dir, 's.mp4');
    // 1920 × 1072 sobre verde: cuerpo naranja al centro y una cola azul a la derecha, fuera del 3:4 centrado (x de 558 a 1362).
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=0x00b140:s=1920x1072:d=1', '-vf', 'drawbox=x=760:y=120:w=400:h=900:color=0xE68C3C:t=fill,drawbox=x=1160:y=700:w=360:h=80:color=0x2040E0:t=fill', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=d=1', voz]);
    const caja = { x: 760 / 1920, y: 120 / 1072, ancho: 760 / 1920, alto: 900 / 1072 };
    execFileSync('ffmpeg', ['-loglevel', 'error', ...argsPosprocesoClip(video, voz, salida, { recortado: true, caja })]);
    const tam = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', salida]).toString().trim();
    expect(tam).toBe('540,720');
    // La punta de la cola (azul) está en el clip, cerca del borde derecho; la esquina de arriba es verde.
    const px = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', salida, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 4 * 1024 * 1024 });
    const en = (x: number, y: number) => [...px.subarray((y * 540 + x) * 3, (y * 540 + x) * 3 + 3)];
    const azul = (c: number[]) => c[2]! > 150 && c[0]! < 110;
    let colaMasDerecha = -1;
    for (let x = 0; x < 540; x++) for (let y = 0; y < 720; y += 4) if (azul(en(x, y))) colaMasDerecha = x;
    expect(colaMasDerecha).toBeGreaterThan(430);
    expect(colaMasDerecha).toBeLessThan(520);
    const esquina = en(5, 5);
    expect(esquina[1]! > 140 && esquina[0]! < 60).toBe(true);
  }, 30_000);
});

// ADR-033 · CP-372 · Un clip corresponde a su pantalla solo si la narración está al día y suena con el audio del clip.
describe('clip desactualizado (ADR-033)', () => {
  const clip = { audioRecursoId: 'a1' };
  it('está al día con la narración actualizada y el mismo audio', () => {
    expect(clipDesactualizado(clip, { estado: 'ACTUALIZADA', audioRecursoId: 'a1' })).toBeNull();
  });
  it('motivo «texto» si la narración quedó por regenerar, no tiene audio o ya no existe', () => {
    expect(clipDesactualizado(clip, { estado: 'DESACTUALIZADA', audioRecursoId: 'a1' })).toBe('texto');
    expect(clipDesactualizado(clip, { estado: 'ACTUALIZADA', audioRecursoId: null })).toBe('texto');
    expect(clipDesactualizado(clip, undefined)).toBe('texto');
  });
  it('motivo «voz» si la voz se generó de nuevo, y el aviso dice qué hacer', () => {
    expect(clipDesactualizado(clip, { estado: 'ACTUALIZADA', audioRecursoId: 'a2' })).toBe('voz');
    expect(avisoClipViejo('p03', 'voz')).toBe('La voz de p03 se generó de nuevo: vuelve a generar el personaje de esa pantalla.');
    expect(avisoClipViejo('p03', 'texto')).toMatch(/^Cambió el texto que dice el personaje en p03: genera su voz de nuevo/);
  });
});
