// ADR-032 · El personaje del cliente animado dentro del curso, sin video. CP-356 · En el kit: con la ficha aprobada se
// genera su animación (8 cuadros) y recién entonces se puede elegir «Personaje del cliente animado». CP-357 · En el
// reproductor empaquetado, en Chromium real: el personaje va parado en la escena, entero y sin que el contenido lo tape,
// con un solo cuadro a la vista; y (SUP-456, CP-350) la actividad se ve completa en una escena de zona chica y se
// puede hacer. axe WCAG 2.2 A/AA.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, cursoLoto, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const ORIGEN = 'https://medios.prueba';

test('CP-356 · con la ficha aprobada se genera la animación y el kit usa el personaje del cliente animado', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Personaje propio del cliente');
  const bloque = page.getByRole('group', { name: 'Personaje del cliente' });
  await bloque.getByRole('button', { name: 'Agregar personaje del cliente' }).click();
  await bloque.getByLabel('Nombre del personaje').fill('Gato minero');
  await bloque.getByLabel('Rasgos fijos (en inglés)').fill('Same orange cat mascot with a blue vest and a long tail.');
  await bloque.getByLabel('Archivo de la imagen del personaje').setInputFiles({ name: 'frente.png', mimeType: 'image/png', buffer: PNG });
  await bloque.getByLabel('Titular (quién es dueño del personaje)').fill('Minera Andina');
  await bloque.getByRole('button', { name: 'Guardar personaje' }).click();

  const modo = page.getByRole('group', { name: 'Personaje en el curso' });
  const animado = modo.getByRole('radio', { name: /^Personaje del cliente animado/ });
  await expect(animado).toBeDisabled();
  await expect(modo.getByText('Primero genera la animación del personaje, en su ficha aprobada.')).toBeVisible();

  const ficha = bloque.getByRole('region', { name: 'Ficha del personaje' });
  await ficha.getByRole('button', { name: 'Generar ficha (US$ 0.60)' }).click();
  await expect(ficha.getByText('Por revisar')).toBeVisible({ timeout: 8000 });
  // Sin aprobar la ficha no hay animación.
  await expect(ficha.getByRole('group', { name: 'Animación del personaje' })).toHaveCount(0);
  await ficha.getByRole('button', { name: 'Aprobar ficha' }).click();
  // Aprobada la ficha, todavía falta la animación.
  await expect(animado).toBeDisabled();

  const animacion = ficha.getByRole('group', { name: 'Animación del personaje' });
  await expect(animacion.getByText('no es un video y se genera una sola vez')).toBeVisible();
  const pedido = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/animacion'));
  await animacion.getByRole('button', { name: 'Generar la animación del personaje (US$ 1.20)' }).click();
  await pedido;
  await expect(animacion.getByText('Lista', { exact: true })).toBeVisible({ timeout: 8000 });
  await expect(animacion.getByRole('img')).toHaveCount(8);
  await expect(animacion.getByRole('img', { name: 'Boca abierta del personaje' })).toBeVisible();
  await expect(animacion.getByRole('img', { name: 'Saluda del personaje' })).toBeVisible();
  await expect(animacion.getByRole('button', { name: 'Rehacer la animación del personaje (US$ 1.20)' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[aria-label="Ficha del personaje"]').withTags(REGLAS).analyze()).violations).toEqual([]);

  await expect(animado).toBeEnabled({ timeout: 8000 });
  await animado.check();
  // Sin video: no hay fondo del clip ni zona que elegir.
  await expect(modo.getByRole('group', { name: 'Fondo del clip' })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).include('[aria-label="Personaje en el curso"]').withTags(REGLAS).analyze()).violations).toEqual([]);
  const guardado = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/kit/modo-personaje'));
  await modo.getByRole('button', { name: 'Guardar modo' }).click();
  expect((await guardado).postDataJSON()).toMatchObject({ modo: 'animado' });
  await expect(modo.getByRole('status')).toHaveText('Guardado: los cursos del cliente usan su personaje animado. Aparece en las pantallas narradas, habla con la narración y no necesita clips.');
  await expect(animado).toBeChecked();
});

test('CP-357 · el personaje animado va entero en la escena y la actividad se ve y se puede hacer (CP-350)', async ({ page }) => {
  const script = fileURLToPath(new URL('../../../packages/player/scripts/construir.mjs', import.meta.url));
  execFileSync(process.execPath, [script]);
  const paquete = readFileSync(fileURLToPath(new URL('../../../packages/player/dist/aptio-reproductor.js', import.meta.url)), 'utf8');
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route(`${ORIGEN}/**`, async (ruta) => {
    if (ruta.request().url().endsWith('/aptio-reproductor.js')) return ruta.fulfill({ status: 200, contentType: 'text/javascript', body: paquete });
    return ruta.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><html lang="es"><head><title>Personaje animado</title><script src="${ORIGEN}/aptio-reproductor.js"></script></head><body style="margin:0"><main><div id="curso" style="height:800px"></div></main></body></html>` });
  });
  await page.goto(`${ORIGEN}/index.html`);
  const curso = cursoLoto() as { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[] }[] }[] }[] };
  // Como en el piloto: una pantalla de actividad que además trae texto y una imagen antes de las tarjetas.
  const p07 = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === 'p07')!;
  const i = p07.bloques.findIndex((b) => b.tipo === 'interaccion');
  p07.bloques.splice(i, 0,
    { id: 'p07-extra', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Antes de girar cada tarjeta, piensa cómo aislarías esa energía. Luego compruébalo.' } },
    { id: 'p07-img', tipo: 'imagen', recursoId: 'img-prueba', decorativa: true });
  await page.evaluate(({ curso }) => {
    // Un personaje ancho, con cola: 3:4, con transparencia; cada cuadro de otro color para reconocerlo.
    const cuadro = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="810" height="1080" viewBox="0 0 300 400"><path d="M210 300q70-10 60-90" fill="none" stroke="${color}" stroke-width="18"/><ellipse cx="150" cy="290" rx="62" ry="85" fill="${color}"/><circle cx="150" cy="140" r="70" fill="${color}"/></svg>`)}`;
    const colores: Record<string, string> = { neutral: '#f2a341', boca_media: '#e08a2c', boca_abierta: '#c97318', boca_o: '#b9680f', parpadeo: '#a95d06', saluda: '#7a4e9c', senala: '#2f5da8', piensa: '#3c8d5a' };
    const imagen = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="#c44"/></svg>')}`;
    (window as unknown as { AptioReproductor: { montar: (e: HTMLElement, c: unknown, o: unknown) => unknown } }).AptioReproductor.montar(document.getElementById('curso')!, curso, {
      inicio: 'p07', revision: true, urlRecurso: (id: string) => (id === 'img-prueba' ? imagen : undefined),
      kit: {
        paleta: { primario: '#0B5D3B', secundario: '#F2B705', acento: '#D9480F', texto: '#1B1B1B', fondo: '#FFFFFF' }, modoPersonaje: { modo: 'animado', zona: 'izquierda' },
        personajeAnimado: { cuadros: Object.fromEntries(Object.entries(colores).map(([c, color]) => [c, { url: cuadro(color) }])) },
        // La zona que marcó el equipo sobre la imagen es chica: 42 % × 50 %.
        escenas: [{ id: 'oficina', nombre: 'Oficina', url: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#DCE8F5"/><rect y="70" width="160" height="20" fill="#B8C6D6"/></svg>')}`, zona: { x: 23, y: 12, ancho: 42, alto: 50 }, personaje: 'izquierda', licencia: 'Del cliente' }],
      },
    });
  }, { curso });

  const pantalla = page.locator('[data-pantalla="p07"]');
  await expect(pantalla).toBeVisible();
  await expect(pantalla).toHaveClass(/ap-con-presentador/);
  const figura = pantalla.locator('.ap-escenario-personaje .ap-personaje-animado');
  await expect(figura).toBeVisible();
  // Sin video ni narrador dibujado: solo sus cuadros, y uno a la vista (señala la actividad).
  await expect(pantalla.locator('video')).toHaveCount(0);
  await expect(pantalla.locator('.ap-personaje svg')).toHaveCount(0);
  await expect(figura).toHaveAttribute('data-cuadro', 'senala');
  const opacidades = await figura.locator('img').evaluateAll((imgs) => imgs.map((i) => getComputedStyle(i).opacity));
  expect(opacidades.filter((o) => o === '1')).toHaveLength(1);

  const marco = (await figura.locator('.ap-pa-marco').boundingBox())!;
  const zona = (await pantalla.locator('.ap-escenario-zona').boundingBox())!;
  const lienzo = (await pantalla.boundingBox())!;
  // El personaje ocupa buena parte del alto, queda entero dentro del lienzo y el panel del contenido no lo tapa.
  expect(marco.height).toBeGreaterThan(lienzo.height * 0.6);
  expect(marco.x).toBeGreaterThanOrEqual(lienzo.x - 1);
  expect(marco.y + marco.height).toBeLessThanOrEqual(lienzo.y + lienzo.height + 1);
  expect(marco.x + marco.width).toBeLessThanOrEqual(zona.x + 1);
  // SUP-456 · La zona creció: el contenido usa al menos el 60 % del ancho y el 80 % del alto del lienzo.
  expect(zona.width).toBeGreaterThan(lienzo.width * 0.6);
  expect(zona.height).toBeGreaterThan(lienzo.height * 0.8);
  await expect(pantalla.locator('.ap-escenario-zona')).not.toHaveClass(/ap-desborda/);

  // La actividad se ve completa dentro de la zona y se puede hacer: se voltea una tarjeta.
  const cartas = pantalla.locator('.ap-actividad .ap-carta');
  expect(await cartas.count()).toBeGreaterThan(3);
  for (const c of await cartas.all()) {
    const b = (await c.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(zona.y - 1);
    expect(b.y + b.height).toBeLessThanOrEqual(zona.y + zona.height + 1);
    expect(b.height).toBeGreaterThanOrEqual(24);
  }
  await expect(cartas.first()).toHaveAccessibleName(/oculta/);
  await cartas.first().click();
  await expect(cartas.first()).not.toHaveAccessibleName(/oculta/);
  // ADR-036 · La imagen va en su columna, al lado de la actividad, sin empujarla.
  const img = (await pantalla.locator('.ap-escenario-zona .ap-imagen img').boundingBox())!;
  const actividad = (await pantalla.locator('.ap-actividad').boundingBox())!;
  expect(img.x).toBeGreaterThanOrEqual(actividad.x + actividad.width - 2);

  // Terminada la entrada escalonada, las tarjetas quedan a la vista.
  await expect(pantalla.locator('.ap-actividad')).toHaveCSS('opacity', '1', { timeout: 8000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: test.info().outputPath('animado.png') });
  expect((await new AxeBuilder({ page }).withTags(REGLAS).analyze()).violations).toEqual([]);
});
