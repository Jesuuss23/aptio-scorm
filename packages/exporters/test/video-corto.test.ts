// HU-1901 · El plan del video corto (sin navegador ni ffmpeg): la tarjeta del gancho, las pantallas del guion en su
// orden con su voz, su rótulo y sus subtítulos para dibujar, y la tarjeta del cierre; los tamaños de cada formato.
import type { CursoReproductor } from '@aptio/player';
import { describe, expect, it } from 'vitest';
import { FORMATOS_CORTO, pesoEstimadoCorto, planVideoCorto } from '../src/video-corto.ts';
import { CAPTURA_JS, paginaCaptura } from '../src/video.ts';
import { cursoLoto } from './loto.ts';

const rutasDe = (curso: CursoReproductor) => Object.fromEntries(curso.recursos.map((r) => [r.id, `recursos/${r.id}.x`]));
const GUION = { titulo: 'Apagado no es seguro', gancho: '¿Apagaste la máquina?', cierre: 'Bloquea y verifica.', escenas: [{ pantallaId: 'p05', rotulo: 'Energía peligrosa' }, { pantallaId: 'p04', rotulo: null }] };

describe('video corto para redes (HU-1901)', () => {
  it('gancho, pantallas del guion en su orden con su voz, rótulo y subtítulos, y cierre', () => {
    const curso = cursoLoto();
    const vtt = curso.modulos.flatMap((m) => m.capsulas.flatMap((k) => k.pantallas)).find((p) => p.id === 'p05')!.narracion!.porIdioma!.es!.subtitulosId!;
    const plan = planVideoCorto({ curso, idioma: 'es', rutas: rutasDe(curso), subtitulos: { [vtt]: 'WEBVTT\n\n00:00.000 --> 00:02.500\nHola\n\n00:02.500 --> 00:30.000\nLarga\n' } }, GUION);
    expect(plan.segmentos.map((s) => [s.numero, s.tarjeta?.tipo ?? s.pantallaId, s.duracionS, s.inicioS])).toEqual([[1, 'gancho', 2.52, 0], [2, 'p05', 6.32, 2.52], [3, 'p04', 7, 8.84], [4, 'cierre', 3, 15.84]]);
    expect(plan.duracionS).toBeCloseTo(18.84, 6);
    expect(plan.segmentos[0]!.tarjeta).toEqual({ tipo: 'gancho', texto: '¿Apagaste la máquina?', pie: 'Bloqueo y etiquetado' });
    expect(plan.segmentos[1]).toMatchObject({ audio: 'recursos/aud-p05-es.x', rotulo: 'Energía peligrosa', frases: [{ desdeS: 0, hastaS: 2.5, texto: 'Hola' }, { desdeS: 2.5, hastaS: 6.32, texto: 'Larga' }] });
    expect(plan.segmentos[2]).toMatchObject({ rotulo: null, frases: [] });
    // Sin pista de subtítulos: van dibujados en el video.
    expect(plan.subtitulos).toBe('WEBVTT\n\n');
    expect(plan.advertencias).toEqual([]);
    expect(pesoEstimadoCorto(40)).toBe(5_000_000);
  });

  it('avisa un audio que falta y no arma un guion con una pantalla que el curso ya no tiene', () => {
    const curso = cursoLoto();
    const rutas = rutasDe(curso);
    delete rutas['aud-p04-es'];
    expect(planVideoCorto({ curso, idioma: 'es', rutas, subtitulos: {} }, GUION).advertencias).toEqual(['Falta el audio de la narración de «Apagado no es lo mismo que seguro»: en el video queda en silencio.']);
    expect(() => planVideoCorto({ curso, idioma: 'es', rutas, subtitulos: {} }, { ...GUION, escenas: [{ pantallaId: 'p99', rotulo: null }] })).toThrow('El curso ya no tiene la pantalla «p99»');
  });

  it('cada formato tiene la ventana de su misma proporción, y la página trae las capas sin contenido del curso', () => {
    for (const f of Object.values(FORMATOS_CORTO)) expect(f.video.ancho / f.video.alto).toBeCloseTo(f.ventana.ancho / f.ventana.alto, 6);
    expect(FORMATOS_CORTO['9:16'].video).toMatchObject({ ancho: 1080, alto: 1920 });
    const pagina = paginaCaptura('es');
    for (const id of ['tarjeta', 'rotulo', 'frase']) expect(pagina).toContain(`id="${id}"`);
    // Los textos llegan como argumentos y se ponen con textContent: la página y el guion de captura no llevan contenido.
    expect(CAPTURA_JS).toContain('window.tarjeta = function (texto, pie)');
    expect(CAPTURA_JS).not.toContain('innerHTML');
  });
});
