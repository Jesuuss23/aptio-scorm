// SUP-434 · CP-279 y CP-281: un material subido por error se quita del proyecto, y la subida muestra su avance.
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000701';
const pdf = (name: string) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 prueba') });

test('CP-279 · quitar un material subido por error, con confirmación; la subida muestra en qué va', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  // La confirmación de la subida tarda: se ve el paso «Verificando» con su barra.
  let soltar: () => void = () => undefined;
  const espera = new Promise<void>((r) => { soltar = r; });
  await page.route(/\/api\/v1\/recursos\/subidas\/[0-9a-f-]+\/confirmar$/, async (route) => {
    await espera;
    await route.fallback();
  });
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('Archivos del material').setInputFiles([pdf('Procedimiento LOTO.pdf'), pdf('Manual no relacionado.pdf')]);
  const avance = material.getByRole('status', { name: 'Avance de la subida' });
  await expect(avance).toContainText('Verificando «Procedimiento LOTO.pdf» (1 de 2)…');
  await expect(avance.getByRole('progressbar', { name: 'Subida de Procedimiento LOTO.pdf' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('section[aria-label="Material del cliente"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([]);
  soltar();
  await expect(avance).toHaveCount(0, { timeout: 10_000 });

  const fila = material.getByRole('listitem').filter({ hasText: 'Manual no relacionado.pdf' });
  await expect(fila.getByRole('button', { name: 'Ver texto' })).toBeVisible({ timeout: 10_000 });
  // Quitar pide confirmación en la misma fila; «No» lo deja como estaba.
  await fila.getByRole('button', { name: 'Quitar Manual no relacionado.pdf' }).click();
  const confirmar = fila.getByRole('group', { name: 'Confirmar quitar Manual no relacionado.pdf' });
  await expect(confirmar).toContainText('¿Quitar del proyecto? Lo ya generado no cambia.');
  await confirmar.getByRole('button', { name: 'No' }).click();
  await expect(confirmar).toHaveCount(0);
  await fila.getByRole('button', { name: 'Quitar Manual no relacionado.pdf' }).click();
  await fila.getByRole('button', { name: 'Sí, quitar' }).click();
  await expect(material.getByRole('status').filter({ hasText: 'Se quitó «Manual no relacionado.pdf» del proyecto.' })).toBeVisible();
  await expect(material.getByRole('listitem').filter({ hasText: 'Manual no relacionado.pdf' })).toHaveCount(0);
  await expect(material.getByRole('listitem').filter({ hasText: 'Procedimiento LOTO.pdf' })).toHaveCount(1);
  // Queda quitado al volver a cargar.
  await page.reload();
  await expect(page.getByRole('region', { name: 'Material del cliente' }).getByRole('listitem').filter({ hasText: 'Procedimiento LOTO.pdf' })).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Material del cliente' }).getByText('Manual no relacionado.pdf')).toHaveCount(0);
});
