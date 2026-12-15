// HU-1816 · El plan del video narrado (sin navegador ni ffmpeg): una pantalla tras otra con su duración en cuadros, los
// subtítulos de todo el video corridos al segundo de cada pantalla, lo que se ve distinto y los argumentos de ffmpeg.
import type { CursoReproductor } from '@aptio/player';
import { describe, expect, it } from 'vitest';
import { aCuadros, argsTramo, argsUnir, CAPTURA_JS, cuadroDe, cuadrosDe, cuadrosEn, estimarVideo, listaConcat, paginaCaptura, planVideo, tiempoVtt } from '../src/video.ts';
import { cursoLoto } from './loto.ts';

const rutasDe = (curso: CursoReproductor) => Object.fromEntries(curso.recursos.map((r) => [r.id, `recursos/${r.id}.x`]));
const vtt = (texto: string, hastaMs: number) => `WEBVTT\n\n${tiempoVtt(0).slice(3)} --> ${tiempoVtt(hastaMs / 1000).slice(3)}\n${texto}\n`;

describe('video narrado (HU-1816)', () => {
  it('LOTO: 30 pantallas en orden, cada una su voz + 1 s en cuadros de 25 fps, y avisa las que se ven quietas', () => {
    const curso = cursoLoto();
    const plan = planVideo({ curso, idioma: 'es', rutas: rutasDe(curso), subtitulos: {} });
    expect(plan.segmentos).toHaveLength(30);
    expect(plan.segmentos.slice(0, 3)).toEqual([
      { pantallaId: 'p01', numero: 1, titulo: expect.any(String), duracionS: 5.48, inicioS: 0, audio: 'recursos/aud-p01-es.x', vozS: 4.485, fundido: true },
      { pantallaId: 'p02', numero: 2, titulo: expect.any(String), duracionS: 5.88, inicioS: 5.48, audio: 'recursos/aud-p02-es.x', vozS: 4.875, fundido: true },
      expect.objectContaining({ pantallaId: 'p03', inicioS: 11.36 }),
    ]);
    // La duración total es la suma de los tramos y cada tramo empieza donde termina el anterior.
    const suma = plan.segmentos.reduce((s, x) => s + x.duracionS, 0);
    expect(plan.duracionS).toBeCloseTo(suma, 6);
    for (let i = 1; i < plan.segmentos.length; i++) expect(plan.segmentos[i]!.inicioS).toBeCloseTo(plan.segmentos[i - 1]!.inicioS + plan.segmentos[i - 1]!.duracionS, 6);
    expect(plan.advertencias).toEqual(['Las pantallas 7, 10, 15, 17, 18, 20, 22, 25, 26, 28 tienen una actividad o un video: en el video se ven quietas, sin responder.']);
    expect(estimarVideo(curso, 'es')).toEqual({ duracionS: Math.round(plan.duracionS * 100) / 100, bytes: Math.round((plan.duracionS * 1_000_000) / 8), pantallas: 30 });
  });

  it('los subtítulos de cada pantalla se corren a su segundo de inicio, se cortan al final del tramo y se escapan', () => {
    const curso = cursoLoto();
    const plan = planVideo({ curso, idioma: 'es', rutas: rutasDe(curso), subtitulos: { 'vtt-p01-es': vtt('Hola, soy Ana.', 2300), 'vtt-p02-es': vtt('Usa &lt;tu&gt; candado &amp; etiqueta', 9000) } });
    expect(plan.subtitulos).toBe('WEBVTT\n\n00:00:00.000 --> 00:00:02.300\nHola, soy Ana.\n\n00:00:05.480 --> 00:00:11.360\nUsa &lt;tu&gt; candado &amp; etiqueta\n');
  });

  it('sin voz o sin el archivo de audio, la pantalla queda en silencio y se avisa; «ninguna» quita el fundido', () => {
    const curso = cursoLoto();
    const [p1, p2] = curso.modulos[0]!.capsulas[0]!.pantallas;
    delete p1!.narracion!.porIdioma!.es;
    p2!.transicion = 'ninguna';
    const rutas = rutasDe(curso);
    delete rutas['aud-p02-es'];
    const plan = planVideo({ curso, idioma: 'es', rutas, subtitulos: {} });
    expect(plan.segmentos[0]).toMatchObject({ audio: null, duracionS: 3 });
    expect(plan.segmentos[1]).toMatchObject({ audio: null, fundido: false });
    expect(plan.advertencias.slice(0, 2)).toEqual([
      'La pantalla 1 no tiene narración en este idioma: en el video queda en silencio.',
      'Falta el audio de la narración de la pantalla 2: en el video queda en silencio.',
    ]);
  });

  it('ffmpeg: cada tramo con los cuadros grabados, fundido y el mismo formato; la unión copia y agrega la pista de subtítulos', () => {
    expect(aCuadros(5.485)).toBe(5.48);
    expect(tiempoVtt(3725.5)).toBe('01:02:05.500');
    expect(cuadrosEn(4)).toBe(100);
    expect(cuadrosDe({ numero: 7 })).toBe('cuadros-007');
    expect(cuadroDe(12)).toBe('c-00012.jpg');
    const con = argsTramo({ duracionS: 4, audio: 'a.mp3', fundido: true }, 'cuadros-001', 'a.mp3', 't.mp4');
    expect(con).toEqual(expect.arrayContaining(['-framerate', '25', '-start_number', '0', '-i', 'cuadros-001/c-%05d.jpg']));
    const filtro = con[con.indexOf('-filter_complex') + 1]!;
    expect(filtro).not.toContain('zoompan');
    expect(filtro).toContain('scale=1920:1080:flags=lanczos');
    expect(filtro).toContain('fade=t=out:st=3.7:d=0.3');
    expect(filtro).toContain('apad,atrim=0:4');
    expect(con).toEqual(expect.arrayContaining(['-frames:v', '100', '-c:v', 'libx264', '-c:a', 'aac', '-ar', '44100']));
    const silencio = argsTramo({ duracionS: 3, audio: null, fundido: false }, 'cuadros-002', null, 't.mp4', { ancho: 640, alto: 360, fps: 25 });
    expect(silencio).toEqual(expect.arrayContaining(['-f', 'lavfi', 'anullsrc=r=44100:cl=stereo']));
    expect(silencio[silencio.indexOf('-filter_complex') + 1]).not.toContain('fade');
    expect(listaConcat([{ numero: 1 }, { numero: 12 }])).toBe("file 'tramo-001.mp4'\nfile 'tramo-012.mp4'\n");
    const unir = argsUnir('l.txt', 's.vtt', 'v.mp4', 'en', 'LOTO');
    expect(unir).toEqual(expect.arrayContaining(['-c:v', 'copy', '-c:s', 'mov_text', 'language=eng', '+faststart']));
    expect(argsUnir('l.txt', null, 'v.mp4', 'es', 'LOTO')).not.toContain('mov_text');
  });

  it('la página de captura carga el reproductor, los datos y el guion fijo, que monta sin botones y corre la pantalla sin audio', () => {
    expect(paginaCaptura('es')).toMatch(/<script src="aptio-reproductor.js"><\/script>\n<script src="datos.js"><\/script>\n<script src="captura.js"><\/script>/);
    expect(CAPTURA_JS).toContain('sinAcciones: true');
    expect(CAPTURA_JS).toContain('marco: false');
    // HU-1828 · Corre la pantalla con el reloj de la página y pone cada animación en su instante.
    expect(CAPTURA_JS).toContain('actual.reproducir(0)');
    expect(CAPTURA_JS).toContain('a.currentTime = ahora - inicios.get(a)');
    // La voz la pone ffmpeg: en la página no hay audio, así el reloj falso manda.
    const AUDIO = new RegExp(/var AUDIO = \/(.+)\/i;/.exec(CAPTURA_JS)![1]!, 'i');
    expect(AUDIO.test('recursos/aud-p01-es.mp3')).toBe(true);
    expect(AUDIO.test('recursos/ana.svg')).toBe(false);
  });
});
