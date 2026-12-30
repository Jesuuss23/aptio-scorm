// SUP-486 · CP-419 · El cuadro del video corto con Chromium real: en 1:1, 9:16 y 16:9 la pantalla llega a los cuatro
// bordes, el contenido entra entero (con todo lo que aparece después), el rótulo no lo tapa y los subtítulos no pisan ni
// el contenido ni al narrador. Antes, en 1:1 la pantalla era una franja 16:9 que cortaba la lista.
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { armarContenido, CAPTURA_JS, codigoReproductor, FORMATOS_CORTO, paginaCaptura } from '@aptio/exporters';
import type { CursoReproductor } from '@aptio/player';
import type { Relacion } from '@aptio/schema/video-corto';
import type { Browser } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { abrirChromium } from '../src/video.js';
import { AI } from './apoyo-generacion.js';

type Caja = { x: number; y: number; r: number; b: number };
type Medida = { zona: Caja; panel: Caja; rotulo: Caja; frase: Caja; narrador: Caja | null; lienzo: Caja; sobra: number; ventana: [number, number] };
const FRASE = 'Después aíslas cada fuente y pones tu candado y tu tarjeta.';

describe('cuadro del video corto (SUP-486)', () => {
  let carpeta = '';
  let navegador: Browser;

  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'aptio-cuadro-'));
    const curso = JSON.parse(await readFile(`${AI}/casos/loto/curso-esperado-es.json`, 'utf8')) as CursoReproductor;
    const pantallas = curso.modulos.flatMap((m) => m.capsulas.flatMap((k) => k.pantallas));
    // La lista más larga que se pide a la IA, con el narrador, y su última ficha entra tarde.
    const p04 = pantallas.find((p) => p.id === 'p04')! as unknown as { bloques: object[]; ajustes?: Record<string, object> };
    const narrador = pantallas.flatMap((p) => p.bloques).find((b) => b.tipo === 'personaje')!;
    p04.bloques = [
      { id: 'b-p04-titulo', tipo: 'texto', rol: 'titulo', contenido: { es: 'Seis pasos, siempre en este orden' } },
      ...['Ningún trabajo empieza antes de completar los seis pasos.', 'Preparar y avisar: Prepara con la ficha y avisa.', 'Apagar: Apaga con el control normal.', 'Aislar: Aísla cada fuente de energía.', 'Bloquear y etiquetar: Pon tu candado y tu tarjeta.', 'Liberar energía residual: Libera la energía que queda acumulada.', 'Verificar energía cero: Haz la prueba de arranque.']
        .map((t, i) => ({ id: `b-p04-item-${i + 1}`, tipo: 'texto', rol: 'cuerpo', contenido: { es: t } })),
      { ...narrador, id: 'b-p04-narrador' },
    ];
    p04.ajustes = { 'b-p04-item-7': { inicioS: 3 } };
    // Una pantalla con algo puesto a mano en el editor: conserva 16:9, entera, entre el rótulo y los subtítulos.
    (pantallas.find((p) => p.id === 'p05')! as unknown as { extras: object[] }).extras = [{ id: 'x1', tipo: 'texto', texto: { es: 'Nota' }, x: 70, y: 80, ancho: 20 }];
    const c = armarContenido({
      curso, recursos: [{ id: 'svg-ana', nombre: 'ana.svg', datos: new Uint8Array(await readFile(new URL('../../../docs/diseno/personaje/plantilla-ana.svg', import.meta.url))) }],
      reproductor: await codigoReproductor(), modoIdioma: 'unico', incluirDiagnostico: false, kit: { paleta: { primario: '#0B3D91', acento: '#F28C28' }, tipografias: {}, personaje: 'Ana', lienzo: 'adaptable' } as never,
    });
    for (const [ruta, cuerpo] of c.contenido) { await mkdir(dirname(join(carpeta, ruta)), { recursive: true }); await writeFile(join(carpeta, ruta), cuerpo); }
    await writeFile(join(carpeta, 'captura.html'), paginaCaptura('es'));
    await writeFile(join(carpeta, 'captura.js'), CAPTURA_JS);
    navegador = await abrirChromium();
  }, 60_000);
  afterAll(async () => { await navegador?.close(); if (carpeta) await rm(carpeta, { recursive: true, force: true }); });

  const medir = async (relacion: Relacion, id: string, s: number): Promise<Medida> => {
    const { ventana } = FORMATOS_CORTO[relacion];
    const pagina = await navegador.newPage({ viewport: { width: ventana.ancho, height: ventana.alto } });
    try {
      await pagina.clock.install({ time: 0 });
      await pagina.clock.pauseAt(1000);
      await pagina.goto(pathToFileURL(join(carpeta, 'captura.html')).href);
      type V = { preparar: (id: string, r: string) => Promise<string>; rotular: (t: string, f: object[]) => void; empezar: () => void; sincronizar: () => boolean };
      await pagina.evaluate(async (x) => {
        const v = window as unknown as V;
        await v.preparar(x.id, x.relacion);
        v.rotular('La prueba de arranque no es opcional', [{ desdeS: 0, hastaS: 60, texto: x.frase }]);
        v.empezar();
      }, { id, relacion, frase: FRASE });
      // Primero el inicio (la última ficha todavía no entró) y después, el segundo pedido.
      await pagina.clock.runFor(100);
      await pagina.evaluate(() => (window as unknown as V).sincronizar());
      await pagina.clock.runFor(s * 1000);
      await pagina.evaluate(() => (window as unknown as V).sincronizar());
      return await pagina.evaluate(() => {
        const sombra = document.getElementById('curso')!.shadowRoot!;
        const caja = (el: Element) => { const c = el.getBoundingClientRect(); return { x: c.left, y: c.top, r: c.right, b: c.bottom }; };
        const zona = sombra.querySelector('.ap-escenario-zona')!;
        const narrador = sombra.querySelector('.ap-escenario-personaje');
        // Las cajas de la entrada animada se miden ya en su sitio.
        for (const a of document.getAnimations()) a.finish();
        return {
          zona: caja(zona), panel: caja(zona.querySelector('.ap-contenido')!), rotulo: caja(document.getElementById('rotulo')!), frase: caja(document.querySelector('#frase span')!),
          narrador: narrador ? caja(narrador) : null, lienzo: caja(sombra.querySelector('.ap-lienzo')!), sobra: Math.max(zona.scrollHeight - zona.clientHeight, zona.scrollWidth - zona.clientWidth), ventana: [innerWidth, innerHeight] as [number, number],
        };
      });
    } finally { await pagina.close(); }
  };
  const seTocan = (a: Caja, b: Caja) => a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;

  it.each(['1:1', '9:16', '16:9'] as Relacion[])('CP-419 · %s · la lista entra entera, sin franjas, y nada se tapa', async (relacion) => {
    const m = await medir(relacion, 'p04', 4);
    const [ancho, alto] = m.ventana;
    expect(m.lienzo).toEqual({ x: 0, y: 0, r: ancho, b: alto });
    expect(m.sobra).toBeLessThanOrEqual(1);
    expect(m.panel.b).toBeLessThanOrEqual(m.zona.b + 1);
    expect(m.panel.y).toBeGreaterThanOrEqual(m.rotulo.b);
    expect(m.narrador).not.toBeNull();
    for (const otra of [m.panel, m.narrador!, m.rotulo]) expect(seTocan(m.frase, otra)).toBe(false);
    expect(m.frase.b).toBeLessThanOrEqual(alto);
    // En el cuadrado y el vertical el contenido usa todo el ancho.
    expect((m.panel.r - m.panel.x) / ancho).toBeGreaterThan(relacion === '16:9' ? 0.6 : 0.89);
  }, 30_000);

  it.each(['1:1', '9:16', '16:9'] as Relacion[])('CP-419 · %s · lo puesto a mano conserva 16:9 entre el rótulo y los subtítulos', async (relacion) => {
    const m = await medir(relacion, 'p05', 2);
    expect((m.lienzo.r - m.lienzo.x) / (m.lienzo.b - m.lienzo.y)).toBeCloseTo(16 / 9, 2);
    expect(m.sobra).toBeLessThanOrEqual(1);
    expect(seTocan(m.lienzo, m.rotulo)).toBe(false);
    expect(seTocan(m.lienzo, m.frase)).toBe(false);
  }, 30_000);
});
