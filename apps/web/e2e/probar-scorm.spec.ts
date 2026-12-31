// HU-2023 · CP-423 · «Probar SCORM»: el zip exportado se abre aislado en el navegador, reporta al LMS simulado, retoma al
// volver a entrar y dice con palabras claras lo que no se puede abrir. La página del visor lleva las cabeceras de la API.
import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { codigoReproductor, construirEnvoltorio, construirHtml, construirScorm12, paginaVisor } from '@aptio/exporters';
import JSZip from 'jszip';
import { cursoLoto, recursosLoto } from '../../../packages/exporters/test/loto.ts';
import { simularApi } from './api-simulada';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
let zip: Buffer;
let html: Buffer;
let imagenId = '';
test.beforeAll(async () => {
  const reproductor = await codigoReproductor();
  const curso = cursoLoto();
  // La ilustración de una pantalla viene de verdad en el zip: se comprueba que se dibuja.
  const imagen = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).flatMap((p) => p.bloques).find((b) => b.tipo === 'imagen') as { recursoId: string };
  imagenId = imagen.recursoId;
  const recursos = [...recursosLoto({ sinAudio: true }).filter((r) => r.id !== imagen.recursoId), { id: imagen.recursoId, nombre: 'foto.png', datos: new Uint8Array(PNG) }];
  const kit = { paleta: { primario: '#0B3D91' }, tipografias: { titulos: 'Poppins', textos: 'Lato' } } as never;
  zip = Buffer.from((await construirScorm12({ curso, recursos, reproductor, kit })).zip);
  html = Buffer.from((await construirHtml({ curso, recursos, reproductor })).zip);
});

const visor = async (page: Page) => {
  const { html: cuerpo, cabeceras } = paginaVisor();
  await page.route('**/api/v1/visor-scorm', (r) => r.fulfill({ body: cuerpo, headers: cabeceras }));
};
const soltarZip = (page: Page, nombre: string, buffer: Buffer) => page.getByLabel('Elegir el zip').setInputFiles({ name: nombre, mimeType: 'application/zip', buffer });
const sco = (page: Page) => page.frameLocator('iframe.probar-visor');
const lms = (page: Page) => page.getByRole('region', { name: 'Lo que recibe el LMS' });

test('CP-423 · el zip se abre desde el menú, reporta al LMS y retoma al volver a entrar', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await visor(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Probar SCORM' }).click();
  await expect(page.getByRole('heading', { name: 'Arrastra aquí el zip' })).toBeVisible();
  const errores: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  page.on('pageerror', (e) => errores.push(e.message));
  await soltarZip(page, 'loto-scorm12-v3.zip', zip);

  const pantalla = (id: string) => sco(page).locator(`[data-pantalla="${id}"]`);
  await expect(pantalla('p01')).toBeVisible();
  await expect(lms(page).getByText('Incompleto')).toBeVisible();
  await expect(lms(page).getByText('p01', { exact: true })).toBeVisible();
  await sco(page).getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(pantalla('p02')).toBeVisible();
  await sco(page).getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(pantalla('p03')).toBeVisible();
  await expect(lms(page).getByText('p03', { exact: true })).toBeVisible();

  // Las tipografías del kit salen del zip.
  await expect.poll(() => sco(page).locator('body').evaluate(() => [...document.fonts].some((f) => f.family.includes('Poppins')))).toBe(true);

  await page.getByRole('button', { name: 'Salir y volver a entrar' }).click();
  await sco(page).getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(pantalla('p03')).toBeVisible();
  await expect(lms(page).getByText('2', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Empezar de cero' }).click();
  await expect(pantalla('p01')).toBeVisible();
  await expect(lms(page).getByText('p01', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Celular' }).click();
  await expect(page.locator('iframe.probar-visor')).toHaveAttribute('data-dispositivo', 'celular');
  await expect(pantalla('p01')).toBeVisible();
  expect(errores).toEqual([]);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).include('main').exclude('iframe').analyze();
  expect(axe.violations).toEqual([]);
});

test('CP-423 · las imágenes del zip se dibujan y el paquete no ve la sesión ni puede salir a la red', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await visor(page);
  await page.goto('/probar-scorm');
  await soltarZip(page, 'loto.zip', zip);
  await expect(sco(page).locator('[data-pantalla="p01"]')).toBeVisible();
  const r = await sco(page).locator('body').evaluate(async (_, id) => {
    const w = window as unknown as { APTIO_DATOS: { rutas: Record<string, string> } };
    const url = Object.values(w.APTIO_DATOS.rutas).find((x) => x.startsWith('blob:'));
    const img = new Image();
    const dibujada = await new Promise((ok) => { img.addEventListener('load', () => ok(img.naturalWidth)); img.addEventListener('error', () => ok(0)); img.src = w.APTIO_DATOS.rutas[id]!; });
    const intenta = (f: () => unknown) => { try { f(); return 'sí'; } catch { return 'no'; } };
    return {
      origen: self.origin, blob: Boolean(url), dibujada, padre: intenta(() => window.parent.document.title), galletas: intenta(() => document.cookie),
      red: await fetch('/api/v1/auth/yo').then(() => 'sí', () => 'no'),
    };
  }, imagenId);
  expect(r).toEqual({ origen: 'null', blob: true, dibujada: 1, padre: 'no', galletas: 'no', red: 'no' });
});

test('CP-423 · el aviso inofensivo del navegador al cambiar de tamaño no se muestra como error; uno de verdad, sí', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await visor(page);
  await page.goto('/probar-scorm');
  await soltarZip(page, 'loto.zip', zip);
  await expect(sco(page).locator('[data-pantalla="p01"]')).toBeVisible();
  await sco(page).locator('body').evaluate(() => {
    for (const message of ['ResizeObserver loop completed with undelivered notifications.', 'ResizeObserver loop limit exceeded', 'x is not defined']) window.dispatchEvent(new ErrorEvent('error', { message }));
  });
  await expect(page.getByText('El curso mostró un error: x is not defined')).toBeVisible();
  await expect(page.getByText(/ResizeObserver/)).toHaveCount(0);
});

test('CP-423 · desde Entrega, «Probar» abre el paquete sin descargarlo', async ({ page }) => {
  const PROYECTO = '00000000-0000-4000-8000-0000000000a1';
  await simularApi(page, { conSesion: true, conProyectos: true });
  await visor(page);
  await page.route('**/api/v1/exportaciones/e1', (r) => r.fulfill({ json: { id: 'e1', formato: 'SCORM12', estado: 'COMPLETADO', nombreArchivo: 'loto-scorm12-v3.zip', descargaUrl: 'https://s3-descarga.prueba/paquete.zip' } }));
  await page.route('https://s3-descarga.prueba/**', (r) => r.fulfill({ body: zip, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto(`/probar-scorm?exportacion=e1&proyecto=${PROYECTO}`);
  await expect(sco(page).locator('[data-pantalla="p01"]')).toBeVisible();
  await expect(page.getByText('loto-scorm12-v3.zip', { exact: false })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver a Entrega' })).toHaveAttribute('href', `/proyectos/${PROYECTO}/entrega`);
});

test('CP-423 · el HTML funciona sin LMS; lo que no se puede abrir dice por qué y deja probar con otro', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await visor(page);
  await page.goto('/probar-scorm');
  await soltarZip(page, 'roto.zip', Buffer.from('no soy un zip'));
  await expect(page.getByRole('alert')).toContainText('no es un zip o está dañado');
  const otro = new JSZip();
  otro.file('imsmanifest.xml', '<x/>').file('index.html', '<p>').file('story.html', '<p>');
  await soltarZip(page, 'storyline.zip', await otro.generateAsync({ type: 'nodebuffer' }));
  await expect(page.getByRole('alert')).toContainText('no se generó en Aptio');
  const { zip: dinamico } = await construirEnvoltorio({ cursoId: 'c', titulo: 'LOTO', idioma: 'es', servidor: 'https://aptio.prueba/x/', masteryscore: null } as never);
  await soltarZip(page, 'dinamico.zip', Buffer.from(dinamico));
  await expect(page.getByRole('alert')).toContainText('SCORM dinámico');

  await soltarZip(page, 'loto-html.zip', html);
  await expect(sco(page).locator('[data-pantalla="p01"]')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(lms(page).getByText('no reporta nota ni avance', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salir y volver a entrar' })).toHaveCount(0);
});

test('CP-423 · si el servidor no deja abrir el visor, lo dice', async ({ page }) => {
  await page.clock.install();
  await simularApi(page, { conSesion: true, conProyectos: true });
  await page.route('**/api/v1/visor-scorm', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/probar-scorm');
  await soltarZip(page, 'loto.zip', zip);
  await expect(page.locator('iframe.probar-visor')).toBeVisible();
  await page.clock.runFor(13_000);
  await expect(page.getByRole('alert')).toContainText('El visor no respondió');
});

// HU-2024 · CP-426 · El enlace público: se crea desde «Probar SCORM» con el zip abierto a mano, y quien lo recibe usa el
// material sin sesión, en computadora y en celular.
const TOKEN = 'a'.repeat(43);
test('CP-426 · «Compartir» busca el zip por su huella, crea el enlace, lo copia y lo desactiva', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await simularApi(page, { conSesion: true, conProyectos: true });
  await visor(page);
  let huella = '';
  let enlace: { token: string; aperturas: number; creadoEn: string } | null = null;
  await page.route('**/api/v1/exportaciones?huella=*', (r) => {
    huella = new URL(r.request().url()).searchParams.get('huella')!;
    return r.fulfill({ json: { id: 'e1', formato: 'SCORM12', estado: 'COMPLETADO', nombreArchivo: 'loto-scorm12-v3.zip', enlace } });
  });
  await page.route('**/api/v1/exportaciones/e1/enlace', (r) => {
    enlace = r.request().method() === 'POST' ? { token: TOKEN, aperturas: 0, creadoEn: '2026-12-31T00:00:00.000Z' } : null;
    return enlace ? r.fulfill({ json: enlace }) : r.fulfill({ status: 204 });
  });
  await page.goto('/probar-scorm');
  await soltarZip(page, 'loto.zip', zip);
  await expect(sco(page).locator('[data-pantalla="p01"]')).toBeVisible();
  await page.getByRole('button', { name: 'Compartir', exact: true }).click();
  const cuadro = page.getByRole('dialog', { name: 'Compartir el material' });
  await cuadro.getByRole('button', { name: 'Crear enlace público' }).click();
  await expect(cuadro.getByLabel('Enlace público')).toHaveValue(new RegExp(`/ver/${TOKEN}$`));
  expect(huella).toBe(createHash('sha256').update(zip).digest('hex'));
  await cuadro.getByRole('button', { name: 'Copiar enlace' }).click();
  await expect(cuadro.getByText('Enlace copiado.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`/ver/${TOKEN}`);
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).include('dialog').analyze()).violations).toEqual([]);
  await cuadro.getByRole('button', { name: 'Desactivar enlace' }).click();
  await expect(cuadro.getByRole('button', { name: 'Crear enlace público' })).toBeVisible();
  await cuadro.getByRole('button', { name: 'Cerrar' }).click();
  await expect(cuadro).toBeHidden();
});

for (const [nombre, medida] of [['computadora', { width: 1280, height: 720 }], ['celular', { width: 390, height: 844 }]] as const) {
  test(`CP-426 · quien recibe el enlace usa el material sin sesión (${nombre})`, async ({ page }) => {
    await page.setViewportSize(medida);
    await simularApi(page, { conSesion: false });
    await visor(page);
    await page.route(`**/api/v1/material-publico/${TOKEN}`, (r) => r.fulfill({ json: { titulo: 'Control de energías peligrosas', bytes: zip.byteLength, paqueteUrl: 'https://s3-descarga.prueba/paquete.zip' } }));
    await page.route('https://s3-descarga.prueba/**', (r) => r.fulfill({ body: zip, headers: { 'access-control-allow-origin': '*' } }));
    await page.goto(`/ver/${TOKEN}`);
    await expect(sco(page).locator('[data-pantalla="p01"]')).toBeVisible();
    await expect(page).toHaveTitle('Control de energías peligrosas');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    // A ventana completa, sin el menú de Aptio.
    expect(await page.locator('iframe.probar-visor').boundingBox()).toEqual({ x: 0, y: 0, ...medida });
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await sco(page).getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(sco(page).locator('[data-pantalla="p02"]')).toBeVisible();
  });
}

test('CP-426 · un enlace desactivado dice qué hacer', async ({ page }) => {
  await simularApi(page, { conSesion: false });
  await page.route('**/api/v1/material-publico/*', (r) => r.fulfill({ status: 404, json: { codigo: 'NO_ENCONTRADO', mensaje: 'x' } }));
  await page.goto(`/ver/${TOKEN}`);
  await expect(page.getByRole('alert')).toContainText('ya no está disponible');
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
});
