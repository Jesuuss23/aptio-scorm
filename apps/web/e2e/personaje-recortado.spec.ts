// ADR-031 · CP-348 · El clip «solo el personaje» en el reproductor empaquetado, en Chromium real: el clip sobre verde
// suena con su botón y se ve recortado (el verde de la esquina queda transparente y el personaje del centro, opaco),
// parado en la escena del kit como el narrador y no a pantalla completa. axe WCAG 2.2 A/AA en la pantalla.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { cursoLoto } from './api-simulada';

const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
// 540 × 720 sobre verde #00b140 con un «personaje» beige al centro (VP8: Chromium de Playwright no trae H.264).
const CLIP = readFileSync(new URL('./fixtures/clip-verde.webm', import.meta.url));
const ORIGEN = 'https://medios.prueba';

test('CP-348 · el clip sobre verde se ve recortado: esquina transparente y personaje opaco', async ({ page }) => {
  const script = fileURLToPath(new URL('../../../packages/player/scripts/construir.mjs', import.meta.url));
  execFileSync(process.execPath, [script]);
  const paquete = readFileSync(fileURLToPath(new URL('../../../packages/player/dist/aptio-reproductor.js', import.meta.url)), 'utf8');
  await page.route(`${ORIGEN}/**`, async (ruta) => {
    const url = ruta.request().url();
    if (url.endsWith('/clip.webm')) return ruta.fulfill({ status: 200, contentType: 'video/webm', body: CLIP, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (url.endsWith('/aptio-reproductor.js')) return ruta.fulfill({ status: 200, contentType: 'text/javascript', body: paquete });
    return ruta.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><html lang="es"><head><title>Clip</title><script src="${ORIGEN}/aptio-reproductor.js"></script></head><body><main><div id="curso" style="height:640px"></div></main></body></html>` });
  });
  await page.goto(`${ORIGEN}/index.html`);
  const curso = cursoLoto() as { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[] }[] }[] }[] };
  // El clip va en una pantalla de contenido (p02), como lo deja el worker: primero entre sus bloques.
  const p02 = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === 'p02')!;
  p02.bloques.unshift({ id: 'p02-avatar', tipo: 'video', recursoId: 'clip', narracionIncluida: true, croma: '#00b140', marcadores: [], reglas: { impedirAdelantar: false, porcentajeMinimo: 0 } });
  await page.evaluate(({ curso, origen }) => {
    (window as unknown as { AptioReproductor: { montar: (e: HTMLElement, c: unknown, o: unknown) => unknown } }).AptioReproductor.montar(document.getElementById('curso')!, curso, {
      revision: true, inicio: 'p02', urlRecurso: (id: string) => (id === 'clip' ? `${origen}/clip.webm` : undefined),
      kit: { paleta: { primario: '#0B5D3B', secundario: '#F2B705', acento: '#D9480F', texto: '#1B1B1B', fondo: '#FFFFFF' }, modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' },
        escenas: [{ id: 'oficina', nombre: 'Oficina', url: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#DCE8F5"/><rect y="70" width="160" height="20" fill="#B8C6D6"/></svg>')}`, zona: { x: 40, y: 8, ancho: 56, alto: 80 }, personaje: 'izquierda', licencia: 'Del cliente' }] },
    });
  }, { curso, origen: ORIGEN });

  const pantalla = page.locator('[data-pantalla="p02"]');
  await expect(pantalla).toBeVisible();
  await expect(pantalla).not.toHaveClass(/ap-pantalla-completa/);
  // Parado en la escena del kit, en el lugar del narrador, con el contenido a su lado.
  await expect(pantalla).toHaveClass(/ap-con-presentador/);
  const presentador = pantalla.locator('.ap-escenario-personaje .ap-personaje-clip');
  await expect(presentador).toHaveClass(/ap-croma-activo/);
  const boton = presentador.getByRole('button', { name: 'Escuchar narración' });
  await boton.click();
  await expect(presentador.getByRole('button', { name: 'Pausar narración' })).toBeVisible();
  await expect(presentador).toHaveAttribute('data-recortado', '');

  await page.screenshot({ path: test.info().outputPath('recortado.png') });
  const alfas = await presentador.locator('canvas').evaluate((c: HTMLCanvasElement) => {
    const copia = document.createElement('canvas');
    copia.width = c.width;
    copia.height = c.height;
    const ctx = copia.getContext('2d')!;
    ctx.drawImage(c, 0, 0);
    const a = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3];
    return { ancho: c.width, alto: c.height, esquina: a(10, 10), centro: a(270, 440) };
  });
  expect(alfas).toEqual({ ancho: 540, alto: 720, esquina: 0, centro: 255 });
  expect((await new AxeBuilder({ page }).include('#curso').withTags(REGLAS).analyze()).violations).toEqual([]);
});

// ADR-033 · CP-371 · El personaje hablado sigue a la narración: al llegar a la pantalla la narración arranca sola, el
// clip se mueve con ella (mudo, recortado, sin botón propio) y «Pausar narración» detiene a los dos.
const NARRACION = readFileSync(new URL('./fixtures/narracion-3s.wav', import.meta.url));

test('CP-371 · el personaje hablado arranca con la narración al llegar a la pantalla y se pausa con ella', async ({ page }) => {
  const script = fileURLToPath(new URL('../../../packages/player/scripts/construir.mjs', import.meta.url));
  execFileSync(process.execPath, [script]);
  const paquete = readFileSync(fileURLToPath(new URL('../../../packages/player/dist/aptio-reproductor.js', import.meta.url)), 'utf8');
  await page.route(`${ORIGEN}/**`, async (ruta) => {
    const url = ruta.request().url();
    if (url.endsWith('/clip.webm')) return ruta.fulfill({ status: 200, contentType: 'video/webm', body: CLIP, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (url.endsWith('/narracion.wav')) return ruta.fulfill({ status: 200, contentType: 'audio/wav', body: NARRACION, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (url.endsWith('/aptio-reproductor.js')) return ruta.fulfill({ status: 200, contentType: 'text/javascript', body: paquete });
    return ruta.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><html lang="es"><head><title>Clip</title><script src="${ORIGEN}/aptio-reproductor.js"></script></head><body><main><div id="curso" style="height:640px"></div></main></body></html>` });
  });
  await page.goto(`${ORIGEN}/index.html`);
  const curso = cursoLoto() as { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[] }[] }[] }[] };
  const p02 = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === 'p02')!;
  p02.bloques.unshift({ id: 'p02-avatar', tipo: 'video', recursoId: 'clip', narracionIncluida: true, croma: '#00b140', marcadores: [], reglas: { impedirAdelantar: false, porcentajeMinimo: 0 } });
  await page.evaluate(({ curso, origen }) => {
    (window as unknown as { AptioReproductor: { montar: (e: HTMLElement, c: unknown, o: unknown) => unknown } }).AptioReproductor.montar(document.getElementById('curso')!, curso, {
      inicio: 'p01', urlRecurso: (id: string) => (id === 'clip' ? `${origen}/clip.webm` : id === 'aud-p02-es' ? `${origen}/narracion.wav` : undefined),
      kit: { paleta: { primario: '#0B5D3B', secundario: '#F2B705', acento: '#D9480F', texto: '#1B1B1B', fondo: '#FFFFFF' }, modoPersonaje: { modo: 'cliente', zona: 'izquierda', fondo: 'recortado' } },
    });
  }, { curso, origen: ORIGEN });

  await page.getByRole('button', { name: /Siguiente/ }).click();
  const pantalla = page.locator('[data-pantalla="p02"]');
  await expect(pantalla).toBeVisible();
  const presentador = pantalla.locator('.ap-personaje-clip');
  await expect(presentador).toHaveClass(/ap-clip-esclavo/);
  // Sin botón propio: manda el de la narración, que ya está sonando.
  await expect(presentador.getByRole('button')).toHaveCount(0);
  const pausar = page.getByRole('button', { name: 'Pausar narración' });
  await expect(pausar).toBeVisible();
  const video = presentador.locator('video');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => ({ mudo: v.muted, controles: v.controls, anda: !v.paused && v.currentTime > 0 }))).toEqual({ mudo: true, controles: false, anda: true });
  await expect(presentador).toHaveAttribute('data-recortado', '');

  await pausar.click();
  await expect(page.getByRole('button', { name: 'Escuchar narración' })).toBeVisible();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  expect((await new AxeBuilder({ page }).include('#curso').withTags(REGLAS).analyze()).violations).toEqual([]);
});
