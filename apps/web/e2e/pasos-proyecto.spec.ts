// SUP-453 · Piloto LOTO, F5: la barra de pasos del proyecto dice qué está hecho y qué sigue, y lleva al lugar donde se
// hace. axe WCAG 2.2 A/AA sin violaciones en la barra.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

test('CP-340 · la barra de pasos marca lo hecho y el siguiente paso, y lleva a Revisión', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/proyectos/${PROYECTO}`);
  const barra = page.getByRole('navigation', { name: 'Pasos del proyecto' });
  await expect(barra.getByRole('link', { name: /Generar \(hecho\)/ })).toBeVisible();
  const siguiente = barra.locator('a[aria-current="step"]');
  await expect(siguiente).toHaveCount(1);
  await expect(siguiente).toContainText('Revisar');
  await expect(barra).toContainText('Sigue: Revisar. Corrige y aprueba cada pantalla.');
  const axe = await new AxeBuilder({ page }).include('[aria-label="Pasos del proyecto"]').withTags(REGLAS).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await siguiente.click();
  await expect(page).toHaveURL(new RegExp(`/proyectos/${PROYECTO}/revision$`));
});
