// HU-2015 (ADR-025) · CP-260 · El clip hablado: Pro o Standard según el nivel, su costo por segundo, la entrada de
// Kling (imagen en plano medio, narración y prompt) y el posproceso de ffmpeg para el SCORM (720p, narración original
// normalizada a -16 LUFS, `+faststart`).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { argsPosprocesoClip, avisoClipViejo, clipDesactualizado, bloqueClipId, FILTRO_RECORTE, TAMANO_RETRATO, costoClipUsd, ENDPOINT_KLING, entradaKling, MAX_SEG_SIN_CONFIRMAR, modeloKlingDe, promptKling } from '../src/avatar-hablado.js';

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
    expect(a).toContain(`-vf ${FILTRO_RECORTE}`);
    expect(a).not.toContain('scale=1280:720');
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
