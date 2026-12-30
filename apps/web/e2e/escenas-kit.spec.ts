// ADR-028 · CP-298 y CP-299 · Las escenas del kit: se suben, se marca la zona del contenido y el lado del narrador, y la
// vista previa las pone de fondo, con el contenido en su zona.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test('CP-298 · se sube una escena, se elige la zona del contenido y el lado del narrador, y se guarda', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Escenas de las pantallas');
  const bloque = page.getByRole('group', { name: 'Escenas de las pantallas' });
  await expect(bloque).toContainText('Sin escenas: las pantallas se arman con el fondo del kit');
  await bloque.getByLabel('Archivo de la escena').setInputFiles({ name: 'oficina.png', mimeType: 'image/png', buffer: PNG });
  await expect(bloque.getByLabel('Nombre de la escena 1')).toHaveValue('oficina');
  await expect(bloque.getByLabel('Zona del contenido de la escena 1')).toHaveValue('pizarra');

  // Una zona muy chica avisa y no deja guardar.
  await bloque.getByLabel('Ancho').fill('10');
  await expect(bloque.getByLabel('Zona del contenido de la escena 1')).toHaveValue('');
  await expect(bloque).toContainText('La zona del contenido de la escena 1 es muy chica');
  await expect(bloque.getByRole('button', { name: 'Guardar escenas' })).toBeDisabled();

  await bloque.getByLabel('Zona del contenido de la escena 1').selectOption('izquierda');
  await expect(bloque.getByLabel('Lado del narrador en la escena 1')).toHaveValue('derecha');
  await expect(bloque.getByLabel('Ancho')).toHaveValue('52');
  await bloque.getByLabel('Nombre de la escena 1').fill('Oficina con pizarra');

  const axe = await new AxeBuilder({ page }).include('[aria-label="Escenas de las pantallas"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await bloque.getByRole('button', { name: 'Guardar escenas' }).click();
  await expect(bloque.getByRole('status')).toHaveText('Escenas guardadas: la vista previa y los paquetes que exportes desde ahora las usan');
  await expect(bloque).toContainText('1 de 3');
  await expect(page.getByRole('navigation', { name: 'Secciones del kit' }).getByRole('link', { name: /Escenas de las pantallas/ })).toContainText('1 escena');
});

test('CP-299 · la vista previa pone la escena de fondo y el contenido en su zona', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'PRODUCTOR', escenasKit: true });
  await page.goto('/proyectos/00000000-0000-4000-8000-000000000701/vista-previa');
  await page.getByRole('button', { name: 'Escritorio' }).click();
  const r = page.locator('.vista-previa-reproductor');
  const p01 = r.locator('[data-pantalla="p01"]');
  await expect(p01).toHaveClass(/ap-con-escenario/);
  await expect(p01.locator('.ap-escenario-img')).toHaveAttribute('src', /^data:image\/svg\+xml/);
  await expect(p01.locator('.ap-escenario-zona .ap-titulo-pantalla')).toBeVisible();
  // Escritorio (ADR-036): la zona llena la escena de lado a lado menos los márgenes o el lugar del narrador.
  const [escena, zona] = await Promise.all([p01.locator('.ap-escenario').boundingBox(), p01.locator('.ap-escenario-zona').boundingBox()]);
  expect(zona!.width / escena!.width).toBeGreaterThanOrEqual(0.59);
  const axe = await new AxeBuilder({ page }).include('.vista-previa-reproductor').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

test('CP-304 · se genera una escena con IA, con el costo a la vista, y se usa en el kit', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Escenas de las pantallas');
  const bloque = page.getByRole('group', { name: 'Escenas de las pantallas' });
  const ia = bloque.getByRole('group', { name: 'Generar escenas con IA' });
  // La descripción parte del escenario de la dirección de arte del kit.
  await expect(ia.getByLabel('Qué se ve en la escena')).toHaveValue('Oficina moderna con escritorios, pantallas y plantas');
  await ia.getByLabel('Qué se ve en la escena').fill('Mostrador de atención al ciudadano');
  await ia.getByLabel('Zona libre para el contenido').selectOption('izquierda');
  await expect(ia.getByLabel('Lado libre para el narrador')).toHaveValue('derecha');
  await ia.getByRole('button', { name: 'Generar escena (US$ 0.15)' }).click();
  await expect(ia.getByText('Generando…').first()).toBeVisible();
  // Al terminar aparece la imagen y se puede usar.
  await expect(ia.getByRole('img', { name: 'Escena generada 1: Mostrador de atención al ciudadano' })).toBeVisible({ timeout: 10_000 });

  const axe = await new AxeBuilder({ page }).include('[aria-label="Generar escenas con IA"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await ia.getByRole('button', { name: 'Usar la escena generada 1' }).click();
  await expect(bloque.getByLabel('Nombre de la escena 1')).toHaveValue('Mostrador de atención al ciudadano');
  await expect(bloque.getByLabel('Zona del contenido de la escena 1')).toHaveValue('izquierda');
  await expect(bloque.getByLabel('Licencia de la escena 1')).toHaveValue(/Nano Banana Pro/);
  await expect(ia.getByRole('button', { name: 'Escena generada 1 en uso' })).toBeDisabled();
  await bloque.getByRole('button', { name: 'Guardar escenas' }).click();
  await expect(bloque.getByRole('status')).toHaveText('Escenas guardadas: la vista previa y los paquetes que exportes desde ahora las usan');

  // Descartar la saca de las propuestas.
  await ia.getByRole('button', { name: 'Descartar la escena generada 1' }).click();
  await expect(ia.getByRole('img')).toHaveCount(0);
});

test('CP-334 · ADR-030 · en escritorio la pantalla es un lienzo escalado que llena el espacio, sin scroll y con el narrador sin tapar la zona; en celular se apila', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'PRODUCTOR', escenasKit: true });
  await page.goto('/proyectos/00000000-0000-4000-8000-000000000701/vista-previa');
  await page.getByRole('button', { name: 'Escritorio' }).click();
  const r = page.locator('.vista-previa-reproductor');
  const marco = r.locator('.ap-escena');
  await expect(marco).toHaveClass(/ap-modo-escenario/);
  const lienzo = r.locator('.ap-lienzo');
  // ADR-036 · El lienzo se ve entero y llena el marco: no quedan franjas a los lados ni arriba y abajo.
  const [caja, espacio] = await Promise.all([lienzo.boundingBox(), marco.evaluate((e) => {
    // Los patrones sin pie reservan un margen para sus zonas ‹ ›: el lienzo llena lo de adentro.
    const s = getComputedStyle(e);
    return { width: e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), height: e.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) };
  })]);
  expect(Math.abs(caja!.width - espacio.width)).toBeLessThan(3);
  expect(Math.abs(caja!.height - espacio.height)).toBeLessThan(3);
  // Ninguna parte de la pantalla se desplaza.
  const desplazables = await r.locator('[data-pantalla]').first().evaluate((p) => [p, ...p.querySelectorAll('*')].filter((e) => {
    const s = getComputedStyle(e);
    return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight + 4;
  }).length);
  expect(desplazables).toBe(0);
  // Con texto normal, la letra de la zona empieza más grande y solo baja si hace falta.
  const ajuste = Number(await r.locator('[data-pantalla] .ap-escenario-zona').first().evaluate((z) => z.style.getPropertyValue('--ap-ajuste')));
  expect(ajuste).toBeGreaterThanOrEqual(0.8);
  expect(ajuste).toBeLessThanOrEqual(1.2);
  // Si la pantalla lleva narrador, queda a un lado de la zona del contenido, sin taparla.
  const p01 = r.locator('[data-pantalla]').first();
  if (await p01.locator('.ap-escenario-personaje').count()) {
    const [pers, zona] = await Promise.all([p01.locator('.ap-escenario-personaje').boundingBox(), p01.locator('.ap-escenario-zona').boundingBox()]);
    expect(pers!.x + pers!.width <= zona!.x + 1 || pers!.x >= zona!.x + zona!.width - 1).toBe(true);
  }

  await page.getByRole('button', { name: 'Celular' }).click();
  await expect(marco).not.toHaveClass(/ap-modo-escenario/);
});
