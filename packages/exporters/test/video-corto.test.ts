// HU-1901 · El plan del video corto (sin navegador ni ffmpeg): la tarjeta del gancho, las pantallas del guion en su
// orden con su voz, su rótulo y sus subtítulos para dibujar, y la tarjeta del cierre; los tamaños de cada formato.
import { readFileSync } from 'node:fs';
import type { CursoReproductor } from '@aptio/player';
import { guionDe, NOMBRE_PLANTILLA, PLANTILLAS } from '@aptio/schema/video-corto';
import { describe, expect, it } from 'vitest';
import { escenaDe, FORMATOS_CORTO, pesoEstimadoCorto, piePlantilla, planVideoCorto } from '../src/video-corto.ts';
import { argsTramoClip, CAPTURA_JS, paginaCaptura } from '../src/video.ts';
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

  it('SUP-455 · la captura carga las tipografías del kit y el rótulo va arriba, lejos de los subtítulos', () => {
    expect(paginaCaptura('es')).not.toContain('fuentes.css');
    expect(paginaCaptura('es', 'fuentes/fuentes.css')).toContain('<link rel="stylesheet" href="fuentes/fuentes.css">');
    const pagina = paginaCaptura('es');
    expect(pagina).toMatch(/#rotulo\{top:max\(32px,2\.4vh\);/);
    expect(pagina).toMatch(/#frase\{[^}]*bottom:0;/);
    // SUP-486 · El reproductor recibe el formato y vuelve a encajar cuando ya se sabe lo que mide el rótulo.
    expect(CAPTURA_JS).toContain('cuadro: formato');
    expect(CAPTURA_JS).toContain('actual.encajar()');
  });

  it('HU-1902 · el gancho nombra la plantilla en su pie; el cierre y «libre», solo el título', () => {
    const curso = cursoLoto();
    const plan = planVideoCorto({ curso, idioma: 'es', rutas: rutasDe(curso), subtitulos: {} }, { ...GUION, plantilla: 'pregunta' });
    expect(plan.segmentos[0]!.tarjeta).toEqual({ tipo: 'gancho', texto: '¿Apagaste la máquina?', pie: 'Pregunta al espectador · Bloqueo y etiquetado' });
    expect(plan.segmentos.at(-1)!.tarjeta!.pie).toBe('Bloqueo y etiquetado');
    expect(piePlantilla({ ...GUION, plantilla: 'libre' }, 'Bloqueo')).toBe('Bloqueo');
    expect(piePlantilla({ ...GUION, plantilla: 'caso' }, '')).toBe('Caso');
  });

  it('CP-205 · cada plantilla arma con LOTO un video de 30 a 90 s con todas sus voces y el nombre de la plantilla en el gancho', () => {
    const curso = cursoLoto();
    for (const p of PLANTILLAS.filter((x) => x !== 'libre')) {
      const salida = JSON.parse(readFileSync(new URL(`../../ai/casos/loto/salidas/X-IA-24-video-corto-${p}.json`, import.meta.url), 'utf8'));
      const guion = guionDe(salida, p);
      const plan = planVideoCorto({ curso, idioma: 'es', rutas: rutasDe(curso), subtitulos: {} }, guion);
      expect({ p, segmentos: plan.segmentos.length, advertencias: plan.advertencias, enRango: plan.duracionS >= 30 && plan.duracionS <= 90, pie: plan.segmentos[0]!.tarjeta!.pie })
        .toEqual({ p, segmentos: guion.escenas.length + 2, advertencias: [], enRango: true, pie: `${NOMBRE_PLANTILLA[p]} · Bloqueo y etiquetado` });
    }
  });

  it('CP-312 · el llamado a la acción entra como tarjeta después del gancho, en medio o después del cierre', () => {
    const curso = cursoLoto();
    const datos = { curso, idioma: 'es' as const, rutas: rutasDe(curso), subtitulos: {} };
    const tres = { ...GUION, escenas: [...GUION.escenas, { pantallaId: 'p08', rotulo: null }] };
    const orden = (posicion: 'inicio' | 'medio' | 'final', g = tres) =>
      planVideoCorto(datos, { ...g, llamado: { texto: 'Inscríbete', enlace: 'aulas.example.com', posicion } }).segmentos.map((s) => s.tarjeta?.tipo ?? s.pantallaId);
    expect(orden('inicio')).toEqual(['gancho', 'llamado', 'p05', 'p04', 'p08', 'cierre']);
    expect(orden('medio')).toEqual(['gancho', 'p05', 'llamado', 'p04', 'p08', 'cierre']);
    expect(orden('medio', GUION)).toEqual(['gancho', 'p05', 'llamado', 'p04', 'cierre']);
    expect(orden('final')).toEqual(['gancho', 'p05', 'p04', 'p08', 'cierre', 'llamado']);
    const sin = planVideoCorto(datos, tres);
    const con = planVideoCorto(datos, { ...tres, llamado: { texto: 'Inscríbete', posicion: 'final' } });
    expect(con.segmentos.at(-1)).toMatchObject({ titulo: 'Llamado a la acción', duracionS: 3, audio: null, tarjeta: { tipo: 'llamado', texto: 'Inscríbete', pie: '' } });
    expect(con.duracionS).toBeCloseTo(sin.duracionS + 3, 6);
  });

  it('CP-318 · cada pantalla lleva su escena: el clip del personaje si su archivo está, si no la pantalla compuesta; con la voz nueva no hay clip', () => {
    const curso = cursoLoto();
    const p04 = curso.modulos.flatMap((m) => m.capsulas.flatMap((k) => k.pantallas)).find((p) => p.id === 'p04')!;
    p04.bloques.push({ id: 'b-clip', tipo: 'video', recursoId: 'clip-p04', narracionIncluida: true });
    const rutas = { ...rutasDe(curso), 'clip-p04': 'recursos/clip-p04.mp4' };
    const guion = { ...GUION, escenas: [{ pantallaId: 'p05', rotulo: null }, { pantallaId: 'p04', rotulo: 'Ojo' }] };
    const escenas = (g: typeof guion & { voz?: 'historia' }, r: Record<string, string> = rutas) => planVideoCorto({ curso, idioma: 'es', rutas: r, subtitulos: {} }, g).segmentos.map((s) => s.escena ?? null);
    // SUP-455 · p05 tiene ilustración, pero se graba la pantalla compuesta.
    expect(escenas(guion)).toEqual([null, null, { tipo: 'clip', ruta: 'recursos/clip-p04.mp4' }, null]);
    // Sin el archivo del clip, la pantalla del curso; con la voz nueva, tampoco hay clip.
    const { 'clip-p04': _c, ...sinClip } = rutas;
    expect(escenas(guion, sinClip)[2]).toBeNull();
    expect(escenas({ ...guion, voz: 'historia' })[2]).toBeNull();
    // Ninguna imagen es escena; el clip sobre verde (ADR-031) lleva su croma.
    expect(escenaDe({ bloques: [{ tipo: 'imagen', recursoId: 'svg', decorativa: false }] }, { svg: 'recursos/a.svg' })).toBeNull();
    expect(escenaDe({ bloques: [{ tipo: 'video', recursoId: 'v', narracionIncluida: true, croma: '#00b140' }] }, { v: 'recursos/v.mp4' })).toEqual({ tipo: 'clip', ruta: 'recursos/v.mp4', croma: '#00b140' });

    // ffmpeg: el clip llena el cuadro (recortado), su último cuadro se queda si dura menos, el rótulo va encima y suena la voz.
    const args = argsTramoClip({ duracionS: 6, fundido: true }, 'cuadros-003', 'recursos/clip.mp4', 'recursos/voz.mp3', 'tramo-003.mp4', { ancho: 1080, alto: 1920, fps: 25 });
    expect(args.slice(args.indexOf('-i'), args.indexOf('-i') + 2)).toEqual(['-i', 'recursos/clip.mp4']);
    expect(args).toContain('cuadros-003/c-%05d.png');
    const filtro = args[args.indexOf('-filter_complex') + 1]!;
    expect(filtro).toContain('force_original_aspect_ratio=increase,crop=1080:1920');
    expect(filtro).toContain('tpad=stop_mode=clone');
    expect(filtro).toContain('[base][capa]overlay=0:0');
    expect(filtro).toContain('[2:a]');
    expect(args).toContain('150');

    // SUP-455 (ADR-031) · El clip sobre verde: sin el verde, parado abajo al centro sobre el color del kit.
    const recortado = argsTramoClip({ duracionS: 6, fundido: true }, 'cuadros-003', 'recursos/clip.mp4', null, 'tramo-003.mp4', { ancho: 1080, alto: 1920, fps: 25 }, { croma: '#00b140', fondo: '#0B5D3B' });
    const f2 = recortado[recortado.indexOf('-filter_complex') + 1]!;
    expect(f2).toContain('color=c=0x0B5D3B:s=1080x1920');
    expect(f2).toContain('chromakey=0x00b140');
    expect(f2).toContain('scale=-2:1632');
    expect(f2).toContain('overlay=(W-w)/2:H-h');
    expect(f2).not.toContain('crop=1080:1920');
    // La página de captura trae la capa de la escena, sin contenido del curso.
    expect(paginaCaptura('es')).toContain('id="escena"');
    expect(CAPTURA_JS).toContain('window.escena = function (tipo, ruta, duracionS)');
  });
});

