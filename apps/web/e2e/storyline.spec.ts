// HU-2018 · CP-276: un curso anterior de Storyline (.zip) entra como material y se ve por diapositiva, con sus medios.
import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000701';
const zip = (name: string, mimeType = 'application/zip') => ({ name, mimeType, buffer: Buffer.from('PK\u0003\u0004 prueba') });

test('CP-276 · el curso de Storyline se lee por diapositiva y muestra los medios que usa', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await expect(material.getByText('un curso anterior de Storyline (.zip)', { exact: false })).toBeVisible();
  // Windows informa el ZIP como application/x-zip-compressed: igual entra como ZIP.
  await material.getByLabel('Archivos del material').setInputFiles(zip('Curso LOTO 2019.zip', 'application/x-zip-compressed'));
  const fila = material.getByRole('listitem').filter({ hasText: 'Curso LOTO 2019.zip' });
  await expect(fila.getByText('Storyline', { exact: true })).toBeVisible();
  await expect(fila.getByText('3 diapositivas · 3 medios')).toBeVisible({ timeout: 10_000 });
  await fila.getByRole('button', { name: 'Ver texto' }).click();
  const texto = material.getByRole('region', { name: 'Texto de Curso LOTO 2019.zip' });
  await expect(texto.getByRole('article')).toHaveCount(3);
  const primera = texto.getByRole('article', { name: 'Diapositiva 1' });
  await expect(primera).toContainText('Introducción · Bienvenida');
  await expect(primera.getByRole('list', { name: 'Medios de la diapositiva 1' }).getByRole('listitem')).toHaveText(['bienvenida.mp4', 'fondo.png']);
  await expect(texto.getByRole('article', { name: 'Diapositiva 3' }).getByRole('list')).toHaveCount(0);
});

test('CP-276 · un ZIP que no es de Storyline queda en error con el motivo', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('Archivos del material').setInputFiles(zip('sitio-web.zip'));
  const fila = material.getByRole('listitem').filter({ hasText: 'sitio-web.zip' });
  await expect(fila.getByText('El ZIP no es una publicación de Storyline: falta html5/data/js/data.js', { exact: false })).toBeVisible({ timeout: 10_000 });
  await expect(fila.getByRole('button', { name: 'Ver texto' })).toHaveCount(0);
});
