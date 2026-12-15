// HU-2011 · CP-246 · La mezcla del video sin ffmpeg: cuándo habla la voz, la curva de la música, los efectos de cada
// plantilla y los argumentos de las dos pasadas (-14 LUFS, -1 dBTP; video y subtítulos copiados).
import { describe, expect, it } from 'vitest';
import { argsAplicarMezcla, argsMedirMezcla, EFECTOS_VIDEO, gananciaMezcla, expresionMusica, grafoMezcla, MEZCLA, momentosEfectos, planVideo, tramosVoz, type PlanVideo } from '../src/index.ts';
import { cursoLoto } from './loto.ts';

const datosLoto = () => { const curso = cursoLoto(); return { curso, idioma: 'es' as const, rutas: Object.fromEntries(curso.recursos.map((r) => [r.id, `recursos/${r.id}.x`])), subtitulos: {} }; };

const seg = (numero: number, inicioS: number, duracionS: number, vozS?: number, tarjeta = false): PlanVideo['segmentos'][number] => ({
  pantallaId: tarjeta ? '' : `p${numero}`, numero, titulo: `P${numero}`, inicioS, duracionS, audio: vozS ? `recursos/a${numero}.mp3` : null, ...(vozS ? { vozS } : {}), fundido: true,
  ...(tarjeta ? { tarjeta: { tipo: 'gancho' as const, texto: 'x', pie: '' } } : {}),
});

/** Evalúa la expresión de volumen como lo haría ffmpeg (clip, min y la variable t). */
const volumen = (expr: string, t: number): number => {
  const js = expr.replace(/clip\(/g, 'cl(');
  return new Function('t', 'cl', 'min', `return ${js};`)(t, (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), Math.min) as number;
};
const db = (x: number) => 20 * Math.log10(x);

describe('mezcla del video (HU-2011)', () => {
  it('CP-246 · la voz habla desde que empieza cada pantalla hasta que termina su narración, sin la pausa', () => {
    const plan = planVideo(datosLoto());
    const tramos = tramosVoz(plan);
    expect(tramos[0]).toEqual({ desdeS: 0, hastaS: 4.485 });
    expect(tramos[1]).toEqual({ desdeS: 5.48, hastaS: 10.355 });
    // Dos voces casi pegadas se juntan: la música no alcanzaría a subir.
    expect(tramosVoz({ segmentos: [seg(1, 0, 3, 2.9), seg(2, 3, 3, 2)] })).toEqual([{ desdeS: 0, hastaS: 5 }]);
    // Sin audio no hay tramo.
    expect(tramosVoz({ segmentos: [seg(1, 0, 3)] })).toEqual([]);
  });

  it('CP-246 · la música suena a -18 dB en las pausas y baja 12 dB mientras se habla, con rampa', () => {
    const expr = expresionMusica([{ desdeS: 2, hastaS: 5 }]);
    expect(db(volumen(expr, 0.5))).toBeCloseTo(MEZCLA.musicaDb, 3);
    expect(db(volumen(expr, 3.5))).toBeCloseTo(MEZCLA.musicaDb - MEZCLA.duckingDb, 3);
    expect(db(volumen(expr, 8))).toBeCloseTo(MEZCLA.musicaDb, 3);
    // Ya bajó del todo cuando empieza la voz y sube recién cuando termina.
    expect(db(volumen(expr, 2))).toBeCloseTo(-30, 3);
    expect(db(volumen(expr, 5))).toBeCloseTo(-30, 3);
    const enRampa = db(volumen(expr, 1.85));
    expect(enRampa).toBeGreaterThan(-30);
    expect(enRampa).toBeLessThan(-18);
    expect(MEZCLA.duckingDb).toBeGreaterThanOrEqual(8);
    expect(expresionMusica([])).toBe('0.12589');
  });

  it('CP-246 · los efectos siguen la plantilla: el video del curso va sin efectos', () => {
    const plan = { segmentos: [seg(1, 0, 2.5, undefined, true), seg(2, 2.5, 4, 3), seg(3, 6.5, 4, 3), seg(4, 10.5, 3, undefined, true)] };
    expect(EFECTOS_VIDEO.curso).toEqual({ transicion: null, tarjeta: null });
    expect(EFECTOS_VIDEO['paso-a-paso']).toEqual({ transicion: 'clic', tarjeta: 'pop' });
    expect(momentosEfectos(plan, { transicion: true, tarjeta: true })).toEqual([
      { tipo: 'tarjeta', enS: 0 }, { tipo: 'transicion', enS: 2.5 }, { tipo: 'transicion', enS: 6.5 }, { tipo: 'tarjeta', enS: 10.5 },
    ]);
    expect(momentosEfectos(plan, { transicion: false, tarjeta: false })).toEqual([]);
  });

  it('CP-246 · dos pasadas: medir y aplicar a -14 LUFS y -1 dBTP, con la música en bucle y el video copiado', () => {
    const e = { video: 'voz.mp4', musica: 'musica.mp3', efectos: [{ archivo: 'pop.mp3', enS: 2.5 }], duracionS: 12, tramos: [{ desdeS: 2.5, hastaS: 5.5 }], idioma: 'es' as const };
    const grafo = grafoMezcla(e);
    expect(grafo).toContain('[1:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,atrim=0:12');
    expect(grafo).toContain("':eval=frame,afade=t=out:st=10:d=2[mus]");
    expect(grafo).toContain('[2:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=-6dB,adelay=2500|2500[e0]');
    expect(grafo).toContain('[voz][mus][e0]amix=inputs=3:duration=first:dropout_transition=0:normalize=0[mez]');
    const medir = argsMedirMezcla(e);
    expect(medir.slice(0, 9)).toEqual(['-hide_banner', '-nostats', '-i', 'voz.mp4', '-stream_loop', '-1', '-i', 'musica.mp3', '-i']);
    expect(medir.join(' ')).toContain('loudnorm=I=-14:TP=-1:LRA=11:print_format=json[a]');
    const m = { input_i: '-22.10', input_tp: '-6.00', input_lra: '4.00', input_thresh: '-32.50', target_offset: '0.30' };
    expect(gananciaMezcla(m)).toBe(8.1);
    const aplicar = argsAplicarMezcla(e, m, 'video.mp4').join(' ');
    // Ganancia fija (de -22,1 a -14 LUFS) y limitador a -1 dB: la bajada de la música no se aplasta.
    expect(aplicar).toContain(';[mez]volume=8.1dB,alimiter=limit=0.8913:level=false:attack=5:release=50,aresample=44100[a]');
    expect(aplicar).toContain('-map 0:v -map [a] -map 0:s? -c:v copy -c:s copy -c:a aac');
    expect(aplicar).toContain('-metadata:s:a:0 language=spa');
    // Sin música ni efectos, solo la voz; sin medición (silencio), sin normalizar.
    expect(grafoMezcla({ ...e, musica: null, efectos: [] })).toBe('[0:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[voz];[voz]anull[mez]');
    expect(argsAplicarMezcla({ ...e, musica: null, efectos: [] }, null, 'v.mp4').join(' ')).toContain(';[mez]anull[a]');
  });
});
