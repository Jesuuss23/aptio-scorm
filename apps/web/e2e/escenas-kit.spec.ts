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
  // Escritorio: la zona del contenido está a la derecha de la escena (empieza en el 44 % del ancho).
  const [escena, zona] = await Promise.all([p01.locator('.ap-escenario').boundingBox(), p01.locator('.ap-escenario-zona').boundingBox()]);
  expect((zona!.x - escena!.x) / escena!.width).toBeGreaterThan(0.4);
  const axe = await new AxeBuilder({ page }).include('.vista-previa-reproductor').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});
