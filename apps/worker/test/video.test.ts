// HU-1816 · CP-178 · El video narrado de LOTO con Chromium y ffmpeg reales: cada pantalla grabada con el reproductor
// único, la voz de cada pantalla, los subtítulos corridos a su segundo y la duración que dice el plan. Sin IA.
// CP-179 · Un audio que ffmpeg no puede leer no detiene el video: esa pantalla queda en silencio y se avisa.
// HU-1828 · CP-194 · El reproductor se graba en marcha: un elemento entra en su segundo y el personaje cambia de gesto.
// El video es chico (640 × 360) para que la prueba tarde segundos; el tamaño real (1920 × 1080) solo cambia la escala.
import { execFile, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { armarContenido, codigoReproductor, type RecursoPaquete } from '@aptio/exporters';
import type { CursoReproductor } from '@aptio/player';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AI } from './apoyo-generacion.js';
import { construirVideo } from '../src/video.js';

const ejecutar = promisify(execFile);
const hayFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version']); return true; } catch { return false; } })();
const TAMANO = { ancho: 640, alto: 360, fps: 25 };
const ANA = await readFile(new URL('../../../docs/diseno/personaje/plantilla-ana.svg', import.meta.url));

const loto = async (ids: string[]): Promise<CursoReproductor> => {
  const c = JSON.parse(await readFile(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')) as CursoReproductor;
  for (const m of c.modulos) for (const k of m.capsulas) k.pantallas = k.pantallas.filter((p) => ids.includes(p.id));
  for (const m of c.modulos) m.capsulas = m.capsulas.filter((k) => k.pantallas.length);
  c.modulos = c.modulos.filter((m) => m.capsulas.length);
  return c;
};

const tiempo = (ms: number) => `00:${String(Math.floor(ms / 1000)).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;

describe.skipIf(!hayFfmpeg && !process.env.CI)('video narrado del curso (HU-1816)', () => {
  let carpeta = '';
  let reproductor = '';
  const audios = new Map<number, Uint8Array>();
  /** Voz de prueba: un tono de la duración de la narración (un MP3 de verdad, que ffmpeg decodifica). */
  const voz = async (ms: number) => {
    const ya = audios.get(ms);
    if (ya) return ya;
    const ruta = join(carpeta, `voz-${ms}.mp3`);
    await ejecutar('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=330:duration=${ms / 1000}`, '-ac', '1', '-b:a', '64k', ruta]);
    const datos = new Uint8Array(await readFile(ruta));
    audios.set(ms, datos);
    return datos;
  };
  /** Los recursos de las pantallas elegidas: Ana, una voz por pantalla y un WebVTT con dos frases por pantalla. */
  const recursos = async (curso: CursoReproductor, ilegible?: string): Promise<RecursoPaquete[]> => {
    const lista: RecursoPaquete[] = [{ id: 'svg-ana', nombre: 'ana.svg', datos: new Uint8Array(ANA) }];
    for (const m of curso.modulos) for (const k of m.capsulas) for (const p of k.pantallas) {
      const v = p.narracion?.porIdioma?.es;
      if (!v?.recursoAudioId || !v.duracionMs) continue;
      const mitad = Math.round(v.duracionMs / 2);
      lista.push({ id: v.recursoAudioId, nombre: `${p.id}-es.mp3`, datos: v.recursoAudioId === ilegible ? new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]) : await voz(v.duracionMs) });
      if (v.subtitulosId) lista.push({ id: v.subtitulosId, nombre: `${p.id}-es.vtt`, datos: `WEBVTT\n\n${tiempo(0)} --> ${tiempo(mitad)}\nPrimera frase de ${p.id}\n\n${tiempo(mitad)} --> ${tiempo(v.duracionMs)}\nSegunda frase de ${p.id}\n` });
    }
    return lista;
  };
  const contenido = async (curso: CursoReproductor, ilegible?: string) =>
    armarContenido({ curso, recursos: await recursos(curso, ilegible), reproductor, modoIdioma: 'unico', incluirDiagnostico: false, kit: { paleta: { primario: '#0B3D91', acento: '#F28C28' }, tipografias: {}, personaje: 'Ana' } });

  const sonda = async (archivo: string) => {
    const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height:stream_tags=language', '-of', 'json', archivo]);
    return JSON.parse(stdout) as { format: { duration: string }; streams: { codec_type: string; codec_name: string; width?: number; height?: number; tags?: { language?: string } }[] };
  };
  /** Un cuadro del video en gris de 64 × 36: si todos los puntos valen lo mismo, la captura salió vacía. */
  const cuadro = async (archivo: string, s: number) => {
    const { stdout } = await ejecutar('ffmpeg', ['-v', 'error', '-ss', String(s), '-i', archivo, '-frames:v', '1', '-vf', 'scale=64:36', '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1'], { encoding: 'buffer' });
    return [...stdout];
  };
  /** El volumen máximo de un tramo de audio en dB (−91 es silencio). */
  const volumen = async (archivo: string, desde: number, largo: number) => {
    const { stderr } = await ejecutar('ffmpeg', ['-v', 'info', '-ss', String(desde), '-t', String(largo), '-i', archivo, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-']);
    return Number(/max_volume: (-?[\d.]+|-inf) dB/.exec(stderr)?.[1] ?? -91);
  };

  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'aptio-video-prueba-'));
    reproductor = await codigoReproductor();
  }, 120_000);
  afterAll(async () => { if (carpeta) await rm(carpeta, { recursive: true, force: true }); });

  it('CP-178 · LOTO sale en MP4 con cada pantalla grabada, su voz y los subtítulos en su segundo', async () => {
    const curso = await loto(['p01', 'p03', 'p07']);
    const { mp4, plan, advertencias } = await construirVideo(await contenido(curso), { video: TAMANO });
    const archivo = join(carpeta, 'loto.mp4');
    await writeFile(archivo, mp4);

    expect(plan.segmentos.map((s) => s.pantallaId)).toEqual(['p01', 'p03', 'p07']);
    // Cada pantalla dura su voz + 1 s, en cuadros completos.
    expect(plan.segmentos.map((s) => s.duracionS)).toEqual([5.48, 7.32, 4.32]);
    expect(plan.duracionS).toBeCloseTo(17.12, 5);
    expect(advertencias).toEqual(['La pantalla 3 tiene una actividad o un video: en el video se ve quieta, sin responder.']);

    const info = await sonda(archivo);
    const pista = (tipo: string) => info.streams.find((s) => s.codec_type === tipo);
    expect(pista('video')).toMatchObject({ codec_name: 'h264', width: 640, height: 360 });
    expect(pista('audio')).toMatchObject({ codec_name: 'aac', tags: { language: 'spa' } });
    expect(pista('subtitle')).toMatchObject({ codec_name: 'mov_text', tags: { language: 'spa' } });
    expect(Math.abs(Number(info.format.duration) - plan.duracionS)).toBeLessThan(0.15);

    // Los subtítulos de la segunda pantalla empiezan cuando empieza su tramo (5,48 s), no en el segundo 0.
    const { stdout: vtt } = await ejecutar('ffmpeg', ['-v', 'error', '-i', archivo, '-map', '0:s:0', '-f', 'webvtt', 'pipe:1']);
    expect(vtt).toContain('00:00.000 --> 00:02.243\nPrimera frase de p01');
    expect(vtt).toContain('00:05.480 --> 00:08.633\nPrimera frase de p03');
    expect(vtt).toContain('00:14.458 --> 00:16.115\nSegunda frase de p07');

    // La voz suena dentro de cada pantalla y el segundo final de la pantalla (el +1 s) queda en silencio.
    expect(await volumen(archivo, 1, 1)).toBeGreaterThan(-30);
    expect(await volumen(archivo, 7, 1)).toBeGreaterThan(-30);
    expect(await volumen(archivo, 4.7, 0.4)).toBeLessThan(-60);
    // Cada captura tiene contenido (no es un cuadro de un solo color).
    for (const s of [2, 9, 15]) expect(new Set(await cuadro(archivo, s)).size).toBeGreaterThan(8);
  }, 180_000);

  it('CP-194 · HU-1828 · el video graba el reproductor en marcha: el dato entra en su segundo y Ana cambia de gesto', async () => {
    const curso = await loto(['p04']);
    const p04 = curso.modulos[0]!.capsulas[0]!.pantallas[0]! as unknown as { ajustes?: Record<string, Record<string, unknown>> };
    p04.ajustes = { ...p04.ajustes, 'p04-dato-grande': { ...p04.ajustes?.['p04-dato-grande'], retardoS: 2 }, 'p04-ana': { ...p04.ajustes?.['p04-ana'], gestos: [{ gesto: 'explicar', s: 0 }, { gesto: 'celebrar', s: 3.5 }] } };
    const inicio = Date.now();
    const { mp4, plan } = await construirVideo(await contenido(curso), { video: TAMANO });
    const archivo = join(carpeta, 'animado.mp4');
    await writeFile(archivo, mp4);
    const tarda = Date.now() - inicio;
    expect(plan.segmentos).toHaveLength(1);
    expect(Math.abs(Number((await sonda(archivo)).format.duration) - plan.duracionS)).toBeLessThan(0.15);
    /** Cuántos puntos de 64 × 36 cambian (más de 24 niveles de gris) entre dos segundos del video. */
    const cambian = async (a: number, b: number) => {
      const [x, y] = [await cuadro(archivo, a), await cuadro(archivo, b)];
      return x.filter((v, i) => Math.abs(v - y[i]!) > 24).length;
    };
    // Hasta el cuadro anterior a su segundo (1,96 s) el dato no está: casi nada cambia (la boca o la respiración de
    // Ana, que desde SUP-486 llena el alto del cuadro: su boca ocupa hasta 10 de esos puntos).
    const antes = await cambian(1.0, 1.96);
    const entrada = await cambian(1.96, 2.6);
    const antesDelGesto = await cambian(2.8, 3.46);
    const gesto = await cambian(3.46, 4.4);
    const detalle = `antes ${antes} · entrada ${entrada} · antes del gesto ${antesDelGesto} · gesto ${gesto} · ${tarda} ms`;
    // A los 2 s entra el dato y a los 3,5 s Ana pasa de explicar a celebrar: la imagen cambia de verdad en ese segundo.
    expect({ quietoAntes: antes < 12 && antesDelGesto < 12, entra: entrada > 60, cambiaElGesto: gesto > 8, detalle })
      .toEqual({ quietoAntes: true, entra: true, cambiaElGesto: true, detalle });
  }, 180_000);

  it('CP-179 · un audio que no se puede leer deja esa pantalla en silencio y avisa', async () => {
    const curso = await loto(['p01', 'p02']);
    const { mp4, plan, advertencias } = await construirVideo(await contenido(curso, 'aud-p02-es'), { video: TAMANO });
    const archivo = join(carpeta, 'silencio.mp4');
    await writeFile(archivo, mp4);
    expect(advertencias).toEqual(['No se pudo leer el audio de la pantalla 2: en el video queda en silencio.']);
    expect(Math.abs(Number((await sonda(archivo)).format.duration) - plan.duracionS)).toBeLessThan(0.15);
    expect(await volumen(archivo, 1, 1)).toBeGreaterThan(-30);
    expect(await volumen(archivo, plan.segmentos[1]!.inicioS + 0.5, 2)).toBeLessThan(-60);
  }, 180_000);
});
