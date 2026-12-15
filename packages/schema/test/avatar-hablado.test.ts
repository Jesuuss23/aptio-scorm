// HU-2015 (ADR-025) · CP-260 · El clip hablado: Pro o Standard según el nivel, su costo por segundo, la entrada de
// Kling (imagen en plano medio, narración y prompt) y el posproceso de ffmpeg para el SCORM (720p, narración original
// normalizada a -16 LUFS, `+faststart`).
import { describe, expect, it } from 'vitest';
import { argsPosprocesoClip, bloqueClipId, costoClipUsd, ENDPOINT_KLING, entradaKling, MAX_SEG_SIN_CONFIRMAR, modeloKlingDe, promptKling } from '../src/avatar-hablado.js';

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
});
