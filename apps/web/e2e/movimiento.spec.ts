// HU-2025 (ADR-037) · CP-432 · «Dar movimiento» en el editor: el costo se ve antes y se confirma; mientras se genera se
// puede seguir; al terminar se mira ahí mismo, y en la vista previa la ilustración se mueve, se puede pausar y queda
// quieta con «reducir movimiento». Si falla, lo dice y la imagen sigue fija. axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const panel = (page: Page) => page.getByRole('region', { name: 'Movimiento de la ilustración' });
const abrir = async (page: Page, movimiento: 'listo' | 'falla' | 'sin-llave') => {
  await simularApi(page, { conSesion: true, conProyectos: true, movimiento });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p05`);
  await expect(panel(page)).toBeVisible();
};
const revisarAxe = async (page: Page) => {
  const axe = await new AxeBuilder({ page }).include('.movimiento-ilustracion').withTags(REGLAS).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
};

test('CP-432 · con el costo confirmado, la ilustración queda en movimiento, se pausa y se puede quitar', async ({ page }) => {
  const pedidos: unknown[] = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/movimientos')) pedidos.push(r.postDataJSON()); });
  await abrir(page, 'listo');
  await panel(page).getByRole('button', { name: 'Dar movimiento (US$ 0,56)' }).click();
  await expect(panel(page)).toContainText('se cobra en tu cuenta de Google');
  expect(pedidos).toEqual([]);
  await panel(page).getByLabel('Qué debe moverse (opcional)').fill('las luces del tablero');
  await revisarAxe(page);
  await panel(page).getByRole('button', { name: 'Generar por US$ 0,56' }).click();
  await expect(panel(page).getByRole('status')).toContainText('Google está animando la ilustración');
  expect(pedidos).toEqual([{ pantallaId: 'p05', bloqueId: 'p05-imagen', indicacion: 'las luces del tablero', confirmarCosto: true }]);
  await expect(page.getByText('La ilustración ya tiene movimiento')).toBeVisible({ timeout: 15_000 });
  await expect(panel(page).getByLabel('Movimiento de la ilustración', { exact: true }).last()).toBeVisible();
  await revisarAxe(page);
  // SUP-491 · También se mueve en el lienzo; su botón la pausa sin elegir la imagen.
  const lienzo = page.locator('.revision-reproductor');
  await lienzo.getByRole('button', { name: 'Pausar el movimiento de la imagen' }).click({ timeout: 15_000 });
  await expect(lienzo.getByRole('button', { name: 'Reanudar el movimiento de la imagen' })).toBeVisible();
  await expect(page.getByText('Elige un elemento en el lienzo')).toBeVisible();

  await page.goto(`/proyectos/${PROYECTO}/vista-previa`);
  await page.getByRole('button', { name: 'Revisión' }).click();
  await page.getByLabel('Ir a la pantalla').selectOption('p05');
  const pausar = page.getByRole('button', { name: 'Pausar el movimiento de la imagen' });
  await expect(pausar).toBeVisible({ timeout: 15_000 });
  const video = page.locator('video.ap-mov');
  expect(await video.evaluate((v: HTMLVideoElement) => [v.muted, v.loop, v.paused])).toEqual([true, true, false]);
  await pausar.press('Enter');
  await expect(page.getByRole('button', { name: 'Reanudar el movimiento de la imagen' })).toBeVisible();
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(video).toBeHidden();
  await expect(page.locator('.ap-mov-caja > img')).toHaveCSS('opacity', '1');
  // CP-435 · Con las animaciones apagadas se dice la causa y ▶ la muestra igual.
  await expect(page.getByRole('note')).toContainText('Este equipo tiene apagadas las animaciones');
  await page.getByRole('button', { name: 'Reanudar el movimiento de la imagen' }).click();
  await expect(video).toBeVisible();
  await expect(video).toHaveCSS('opacity', '1');
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  await page.emulateMedia({ reducedMotion: null });

  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p05`);
  await panel(page).getByRole('button', { name: 'Quitar movimiento' }).click();
  await expect(page.getByText('La ilustración volvió a quedar fija.')).toBeVisible();
  await expect(panel(page).getByRole('button', { name: /^✦ Dar movimiento/ })).toBeVisible();
});

test('CP-432 · si Google falla se ve el motivo y se puede volver a pedir; sin la llave, no se ofrece', async ({ page }) => {
  await abrir(page, 'falla');
  await panel(page).getByRole('button', { name: /Dar movimiento/ }).click();
  await panel(page).getByRole('button', { name: /^Generar por/ }).click();
  await expect(panel(page).getByRole('alert')).toContainText('No salió: Google rechazó la imagen', { timeout: 15_000 });
  await expect(panel(page).getByRole('button', { name: /Dar movimiento/ })).toBeEnabled();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await abrir(page, 'sin-llave');
  await expect(panel(page)).toContainText('Falta la llave de Google');
  await expect(panel(page).getByRole('button')).toHaveCount(0);
});
