// HU-1901 · CP-197 · El video corto de LOTO con Chromium y ffmpeg reales, en los 3 formatos: la tarjeta del gancho con
// los colores del kit, las pantallas del guion en su orden con su voz y sus subtítulos dibujados, y la tarjeta del
// cierre. El video es chico para que la prueba tarde segundos; el tamaño real solo cambia la escala.
import { execFile, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { armarContenido, codigoReproductor, FORMATOS_CORTO, type RecursoPaquete } from '@aptio/exporters';
import type { CursoReproductor } from '@aptio/player';
import type { GuionCorto, Relacion } from '@aptio/schema/video-corto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AI } from './apoyo-generacion.js';
import { construirVideo } from '../src/video.js';

const ejecutar = promisify(execFile);
const hayFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version']); return true; } catch { return false; } })();
const ANA = await readFile(new URL('../../../docs/diseno/personaje/plantilla-ana.svg', import.meta.url));
const PRIMARIO = [0x0b, 0x3d, 0x91];
const tiempo = (ms: number) => `00:${String(Math.floor(ms / 1000)).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
const GUION: GuionCorto = {
  titulo: 'Apagado no es seguro', gancho: '¿Apagaste la máquina? Todavía puede lastimarte.', cierre: 'Bloquea, etiqueta y verifica.',
  escenas: [{ pantallaId: 'p05', rotulo: 'Energía peligrosa' }, { pantallaId: 'p04', rotulo: null }],
};

describe.skipIf(!hayFfmpeg && !process.env.CI)('video corto para redes (HU-1901)', () => {
  let carpeta = '';
  let reproductor = '';
  let curso: CursoReproductor;
  let recursos: RecursoPaquete[] = [];

  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'aptio-corto-prueba-'));
    reproductor = await codigoReproductor();
    curso = JSON.parse(await readFile(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')) as CursoReproductor;
    for (const m of curso.modulos) for (const k of m.capsulas) k.pantallas = k.pantallas.filter((p) => ['p04', 'p05'].includes(p.id));
    for (const m of curso.modulos) m.capsulas = m.capsulas.filter((k) => k.pantallas.length);
    curso.modulos = curso.modulos.filter((m) => m.capsulas.length);
    recursos = [{ id: 'svg-ana', nombre: 'ana.svg', datos: new Uint8Array(ANA) }];
    for (const m of curso.modulos) for (const k of m.capsulas) for (const p of k.pantallas) {
      const v = p.narracion!.porIdioma!.es!;
      const ruta = join(carpeta, `${p.id}.mp3`);
      await ejecutar('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=330:duration=${v.duracionMs! / 1000}`, '-ac', '1', '-b:a', '64k', ruta]);
      recursos.push({ id: v.recursoAudioId!, nombre: `${p.id}-es.mp3`, datos: new Uint8Array(await readFile(ruta)) });
      recursos.push({ id: v.subtitulosId!, nombre: `${p.id}-es.vtt`, datos: `WEBVTT\n\n${tiempo(0)} --> ${tiempo(v.duracionMs!)}\nFrase de ${p.id}\n` });
    }
  }, 120_000);
  afterAll(async () => { if (carpeta) await rm(carpeta, { recursive: true, force: true }); });

  const contenido = () => armarContenido({ curso, recursos, reproductor, modoIdioma: 'unico', incluirDiagnostico: false, kit: { paleta: { primario: '#0B3D91', acento: '#F28C28' }, tipografias: {}, personaje: 'Ana' } });
  const sonda = async (archivo: string) => {
    const { stdout } = await ejecutar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height', '-of', 'json', archivo]);
    return JSON.parse(stdout) as { format: { duration: string }; streams: { codec_type: string; codec_name: string; width?: number; height?: number }[] };
  };
  /** Un cuadro del video en RGB de 16 × 16. */
  const cuadro = async (archivo: string, s: number) => {
    const { stdout } = await ejecutar('ffmpeg', ['-v', 'error', '-ss', String(s), '-i', archivo, '-frames:v', '1', '-vf', 'scale=16:16', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { encoding: 'buffer' });
    return [...stdout];
  };
  /** Cuántos de los 256 puntos son del color primario del kit. */
  const delKit = (rgb: number[]) => { let n = 0; for (let i = 0; i < rgb.length; i += 3) if (PRIMARIO.every((c, j) => Math.abs(rgb[i + j]! - c) < 30)) n++; return n; };
  const volumen = async (archivo: string, desde: number, largo: number) => {
    const { stderr } = await ejecutar('ffmpeg', ['-v', 'info', '-ss', String(desde), '-t', String(largo), '-i', archivo, '-map', '0:a', '-af', 'volumedetect', '-f', 'null', '-']);
    return Number(/max_volume: (-?[\d.]+|-inf) dB/.exec(stderr)?.[1] ?? -91);
  };

  const TAMANOS: Record<Relacion, { ancho: number; alto: number }> = { '9:16': { ancho: 180, alto: 320 }, '1:1': { ancho: 240, alto: 240 }, '16:9': { ancho: 320, alto: 180 } };

  it.each(['9:16', '1:1', '16:9'] as Relacion[])('CP-197 · %s · gancho con el kit, las pantallas del guion con su voz y el cierre', async (relacion) => {
    const { mp4, plan, advertencias } = await construirVideo(contenido(), { corto: { guion: GUION, relacion }, video: { ...TAMANOS[relacion], fps: 25 } });
    const archivo = join(carpeta, `corto-${relacion.replace(':', 'x')}.mp4`);
    await writeFile(archivo, mp4);
    expect(advertencias).toEqual([]);
    expect(plan.segmentos.map((s) => s.tarjeta?.tipo ?? s.pantallaId)).toEqual(['gancho', 'p05', 'p04', 'cierre']);
    expect(plan.segmentos.map((s) => s.duracionS)).toEqual([2.52, 6.32, 7, 3]);
    const info = await sonda(archivo);
    expect(info.streams.find((s) => s.codec_type === 'video')).toMatchObject({ codec_name: 'h264', width: TAMANOS[relacion].ancho, height: TAMANOS[relacion].alto });
    // Sin pista de subtítulos aparte: van dibujados en el video.
    expect(info.streams.some((s) => s.codec_type === 'subtitle')).toBe(false);
    expect(Math.abs(Number(info.format.duration) - plan.duracionS)).toBeLessThan(0.15);
    // El gancho y el cierre son tarjetas del color primario del kit; las pantallas no.
    expect(delKit(await cuadro(archivo, 1.5))).toBeGreaterThan(150);
    expect(delKit(await cuadro(archivo, plan.duracionS - 1))).toBeGreaterThan(150);
    expect(delKit(await cuadro(archivo, 5))).toBeLessThan(150);
    // Las tarjetas no tienen voz; las pantallas sí.
    expect(await volumen(archivo, 0.3, 1.8)).toBeLessThan(-60);
    expect(await volumen(archivo, 4, 1)).toBeGreaterThan(-30);
    expect(FORMATOS_CORTO[relacion].ventana.ancho / FORMATOS_CORTO[relacion].ventana.alto).toBeCloseTo(TAMANOS[relacion].ancho / TAMANOS[relacion].alto, 5);
  }, 180_000);

  it('CP-205 · con una plantilla («Pregunta al espectador») el video se arma igual y el gancho la nombra', async () => {
    const guion: GuionCorto = { ...GUION, plantilla: 'pregunta' };
    const { mp4, plan, advertencias } = await construirVideo(contenido(), { corto: { guion, relacion: '9:16' }, video: { ...TAMANOS['9:16'], fps: 25 } });
    const archivo = join(carpeta, 'corto-pregunta.mp4');
    await writeFile(archivo, mp4);
    expect(advertencias).toEqual([]);
    expect(plan.segmentos[0]!.tarjeta).toMatchObject({ tipo: 'gancho', pie: expect.stringMatching(/^Pregunta al espectador · /) });
    const info = await sonda(archivo);
    expect(info.streams.find((s) => s.codec_type === 'video')).toMatchObject({ codec_name: 'h264', width: 180, height: 320 });
    expect(Math.abs(Number(info.format.duration) - plan.duracionS)).toBeLessThan(0.15);
    expect(delKit(await cuadro(archivo, 1.5))).toBeGreaterThan(150);
  }, 180_000);

  // ADR-027 (fase 4, entrega 3) · CP-319 · La escena de cada pantalla: p04 con el clip hablado del personaje (verde, a
  // pantalla completa, con el rótulo encima y la voz de la pantalla). SUP-455 · p05, con su ilustración, se graba como
  // pantalla compuesta (la ilustración ya no llena el cuadro sola).
  it('CP-319 · el clip del personaje se ve a pantalla completa; la pantalla con ilustración se graba compuesta', async () => {
    const conEscenas = structuredClone(curso);
    const pantallas = conEscenas.modulos.flatMap((m) => m.capsulas.flatMap((k) => k.pantallas));
    pantallas.find((p) => p.id === 'p04')!.bloques.push({ id: 'b-clip-p04', tipo: 'video', recursoId: 'clip-p04', narracionIncluida: true });
    conEscenas.recursos.push({ id: 'clip-p04', tipo: 'video', nombre: 'clip-p04.mp4' } as CursoReproductor['recursos'][number]);
    const clip = join(carpeta, 'clip-p04.mp4');
    await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x00ff00:s=160x284:d=2:r=25', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', clip]);
    const imagen = join(carpeta, 'tablero.png');
    await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xff0000:s=320x240', '-frames:v', '1', imagen]);
    const conArchivos = [...recursos, { id: 'clip-p04', nombre: 'clip-p04.mp4', datos: new Uint8Array(await readFile(clip)) }, { id: 'img-p05-tablero', nombre: 'tablero.png', datos: new Uint8Array(await readFile(imagen)) }];
    const contenidoEscenas = armarContenido({ curso: conEscenas, recursos: conArchivos, reproductor, modoIdioma: 'unico', incluirDiagnostico: false, kit: { paleta: { primario: '#0B3D91', acento: '#F28C28' }, tipografias: {}, personaje: 'Ana' } });
    const guion: GuionCorto = { ...GUION, escenas: [{ pantallaId: 'p05', rotulo: null }, { pantallaId: 'p04', rotulo: 'Apagado no es seguro' }] };
    const { mp4, plan, advertencias } = await construirVideo(contenidoEscenas, { corto: { guion, relacion: '9:16' }, video: { ...TAMANOS['9:16'], fps: 25 } });
    expect(advertencias).toEqual([]);
    expect(plan.segmentos.map((x) => x.escena?.tipo ?? null)).toEqual([null, null, 'clip', null]);
    const archivo = join(carpeta, 'corto-escenas.mp4');
    await writeFile(archivo, mp4);
    const color = (rgb: number[], c: number[]) => { let n = 0; for (let i = 0; i < rgb.length; i += 3) if (c.every((x, j) => Math.abs(rgb[i + j]! - x) < 60)) n++; return n; };
    const [, ilustracion, conClip] = plan.segmentos;
    const rojo = color(await cuadro(archivo, ilustracion!.inicioS + ilustracion!.duracionS / 2), [255, 0, 0]);
    expect(rojo).toBeGreaterThan(0);
    expect(rojo).toBeLessThan(200);
    const enClip = await cuadro(archivo, conClip!.inicioS + conClip!.duracionS / 2);
    // El clip llena el cuadro y el rótulo (acento) queda encima: no todo es verde.
    expect(color(enClip, [0, 255, 0])).toBeGreaterThan(150);
    expect(color(enClip, [0, 255, 0])).toBeLessThan(256);
    // La voz de la pantalla suena sobre el clip.
    expect(await volumen(archivo, conClip!.inicioS + 1, 1)).toBeGreaterThan(-30);
  }, 180_000);

  // SUP-455 (ADR-031) · CP-349 · El clip sobre verde en el video corto: sin el verde, el personaje parado abajo sobre el
  // color principal del kit.
  it('CP-349 · el clip «solo el personaje» se recorta sobre el color del kit', async () => {
    const conClip = structuredClone(curso);
    const p04 = conClip.modulos.flatMap((m) => m.capsulas.flatMap((k) => k.pantallas)).find((p) => p.id === 'p04')!;
    p04.bloques.push({ id: 'b-clip-p04', tipo: 'video', recursoId: 'clip-p04', narracionIncluida: true, croma: '#00b140' } as never);
    conClip.recursos.push({ id: 'clip-p04', tipo: 'video', nombre: 'clip-p04.mp4' } as CursoReproductor['recursos'][number]);
    const clip = join(carpeta, 'clip-verde.mp4');
    await ejecutar('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x00b140:s=540x720:d=2:r=25,drawbox=x=170:y=160:w=200:h=560:color=0xD9C7A7:t=fill', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', clip]);
    const conArchivos = [...recursos, { id: 'clip-p04', nombre: 'clip-p04.mp4', datos: new Uint8Array(await readFile(clip)) }];
    const c = armarContenido({ curso: conClip, recursos: conArchivos, reproductor, modoIdioma: 'unico', incluirDiagnostico: false, kit: { paleta: { primario: '#0B3D91', acento: '#F28C28' }, tipografias: {}, personaje: 'Ana' } });
    const guion: GuionCorto = { ...GUION, escenas: [{ pantallaId: 'p04', rotulo: null }, { pantallaId: 'p05', rotulo: null }] };
    const { mp4, plan } = await construirVideo(c, { corto: { guion, relacion: '9:16' }, video: { ...TAMANOS['9:16'], fps: 25 } });
    expect(plan.segmentos[1]!.escena).toMatchObject({ tipo: 'clip', croma: '#00b140' });
    const archivo = join(carpeta, 'corto-recortado.mp4');
    await writeFile(archivo, mp4);
    const color = (rgb: number[], k: number[]) => { let n = 0; for (let i = 0; i < rgb.length; i += 3) if (k.every((x, j) => Math.abs(rgb[i + j]! - x) < 40)) n++; return n; };
    const s = plan.segmentos[1]!;
    const enClip = await cuadro(archivo, s.inicioS + s.duracionS / 2);
    expect(color(enClip, [0, 177, 64])).toBe(0);
    expect(color(enClip, [11, 61, 145])).toBeGreaterThan(100);
    expect(color(enClip, [217, 199, 167])).toBeGreaterThan(20);
  }, 180_000);
});
