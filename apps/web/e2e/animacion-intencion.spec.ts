// HU-1819 · CP-176 y CP-177 · Animación con intención (IA-22) en el editor y en la vista previa: «✦ Animar con
// intención» pide la propuesta a la IA, que se ve en la franja de la línea de tiempo con las barras donde quedarían y ★
// donde se resalta cada elemento; Aplicar la guarda, Ctrl+Z la deshace, y en la vista previa el dato clave se resalta
// cuando la voz dice su palabra, con la pantalla que pasa axe.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const linea = (page: Page) => page.getByRole('region', { name: 'Línea de tiempo' });
const barra = (page: Page, id: string) => linea(page).locator(`[data-elemento="${id}"]`);
const resalte = (page: Page, id: string) => linea(page).locator(`[data-resalte="${id}"]`);

test.beforeEach(async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'PRODUCTOR' });
});

test('CP-176 · la IA propone la animación de p05; se ve en la línea de tiempo, se aplica y Ctrl+Z la deshace', async ({ page }) => {
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p05`);
  await page.waitForLoadState('networkidle');
  await linea(page).scrollIntoViewIfNeeded();
  const animar = linea(page).getByRole('button', { name: /Animar con intención|Animando/ });
  const franja = linea(page).getByRole('region', { name: 'Propuesta: animación con intención' });
  await expect(resalte(page, 'p05-dato')).toHaveCount(0);

  await animar.click();
  await expect(franja).toBeVisible({ timeout: 10_000 });
  await expect(franja).toContainText('Transición: deslizar');
  await expect(franja.getByRole('listitem')).toHaveCount(4);
  await expect(franja.getByRole('listitem').nth(3)).toContainText('entra con «puede», ★ se resalta con «mover» · rebota');
  // Antes de aplicar: las barras donde quedarían y ★ en el segundo de «mover».
  await expect(barra(page, 'p05-texto')).toHaveAttribute('aria-valuenow', '0.2');
  await expect(barra(page, 'p05-dato')).toHaveAttribute('aria-valuenow', '1.63');
  await expect(barra(page, 'p05-dato')).toHaveClass(/propuesta/);
  await expect(resalte(page, 'p05-dato')).toContainText('se resalta a los');
  await expect(animar).toBeDisabled();

  await franja.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Animación aplicada' })).toBeVisible();
  await expect(franja).toBeHidden();
  await expect(barra(page, 'p05-dato')).not.toHaveClass(/propuesta/);
  await expect(barra(page, 'p05-dato')).toHaveAttribute('aria-valuenow', '1.63');
  await expect(resalte(page, 'p05-dato')).toHaveCount(1);

  // Un Ctrl+Z vuelve los tiempos de antes y quita el resalte.
  await expect(page.locator('.editor-guardado')).not.toHaveText('Guardando…');
  await page.keyboard.press('Control+z');
  await expect(resalte(page, 'p05-dato')).toHaveCount(0);
  await expect(barra(page, 'p05-dato')).toHaveAttribute('aria-valuenow', '0.6');
});

test('CP-177 · en la vista previa el dato clave se resalta cuando la voz dice «mover» y la pantalla pasa axe', async ({ page }) => {
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p05`);
  await page.waitForLoadState('networkidle');
  await linea(page).scrollIntoViewIfNeeded();
  await linea(page).getByRole('button', { name: /Animar con intención/ }).click();
  const franja = linea(page).getByRole('region', { name: 'Propuesta: animación con intención' });
  await franja.getByRole('button', { name: 'Aplicar' }).click({ timeout: 10_000 });
  await expect(page.getByRole('status').filter({ hasText: 'Animación aplicada' })).toBeVisible();

  await page.goto(`/proyectos/${PROYECTO}/vista-previa`);
  await page.getByRole('group', { name: 'Modo' }).getByRole('button', { name: 'Revisión' }).click();
  const desde = Date.now();
  await page.getByLabel('Ir a la pantalla').selectOption('p05');
  const r = page.locator('.vista-previa-reproductor');
  await expect(r.locator('[data-pantalla="p05"]')).toHaveClass(/ap-trans-deslizar/);
  const dato = r.locator('[data-bloque="p05-dato"]');
  await expect(dato).toHaveClass(/ap-resaltado/, { timeout: 5000 });
  // «mover» suena a los 1,73 s: el resalte no llega antes (el margen de la prueba cubre el arranque del reloj).
  expect(Date.now() - desde).toBeGreaterThan(1300);
  const aro = await dato.evaluate((el) => getComputedStyle(el, '::after').borderTopStyle);
  expect(aro).toBe('solid');
  await expect(dato).not.toHaveClass(/ap-resaltado/, { timeout: 3000 });
  const axe = await new AxeBuilder({ page }).include('.vista-previa-reproductor').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});
