// ADR-033 · CP-376 · Información adicional que dice el personaje: al lanzar la generación se puede pedir que la IA la
// proponga desde el material. Sin marcarla no se envía nada y el guion no la trae; marcada, el guion muestra por
// pantalla lo que el personaje «además dice», con su conteo de palabras y la aclaración de que no va en pantalla.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function conTema(page: Page) {
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('O escribe solo el tema', { exact: false }).fill('Bloqueo y etiquetado');
  await material.getByRole('button', { name: 'Agregar tema' }).click();
  return page.getByRole('region', { name: 'Generación del SCORM' });
}
const lanzamientos = (page: Page) => {
  const lanzadas: unknown[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/proyectos\/[^/]+\/generaciones$/.test(r.url())) lanzadas.push(r.postDataJSON());
  });
  return lanzadas;
};

test('CP-376 · marcada al generar, el guion trae lo que el personaje dice además, pantalla por pantalla', async ({ page }) => {
  test.setTimeout(60_000);
  await simularApi(page, { conSesion: true, conProyectos: true });
  const lanzadas = lanzamientos(page);
  const gen = await conTema(page);
  const grupo = gen.getByRole('group', { name: 'Lo que dice el personaje' });
  await expect(grupo).toContainText('sube el costo de la voz');
  const casilla = grupo.getByLabel('Agregar información del material que no va en pantalla');
  await expect(casilla).not.toBeChecked();
  expect((await new AxeBuilder({ page }).include('.generacion-a-pedido').withTags(REGLAS).analyze()).violations).toEqual([]);
  await casilla.focus();
  await page.keyboard.press('Space');
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  await expect(grupo).toHaveCount(0);
  expect(lanzadas).toEqual([{ informacionAdicional: true }]);

  await gen.getByRole('button', { name: 'Ver guion' }).click({ timeout: 30_000 });
  const guion = gen.getByRole('region', { name: 'Guion por pantalla' });
  const p08 = guion.getByRole('listitem', { name: 'Pantalla p08' });
  await expect(p08.getByText('Además dice')).toBeVisible();
  await expect(p08).toContainText('Esa energía se libera o se bloquea antes de intervenir: se purga, se descarga, se baja o se calza.');
  await expect(p08).toContainText('19 / 40 palabras · no va en pantalla');
  await expect(guion.getByText('Además dice')).toHaveCount(3);
  // Una pantalla sin información adicional no muestra el campo.
  await expect(guion.getByRole('listitem', { name: 'Pantalla p01' }).getByText('Además dice')).toHaveCount(0);
});

test('CP-376 · sin marcarla, no se envía y el guion no trae información adicional', async ({ page }) => {
  test.setTimeout(60_000);
  await simularApi(page, { conSesion: true, conProyectos: true });
  const lanzadas = lanzamientos(page);
  const gen = await conTema(page);
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  expect(lanzadas).toEqual([{}]);
  await gen.getByRole('button', { name: 'Ver guion' }).click({ timeout: 30_000 });
  const guion = gen.getByRole('region', { name: 'Guion por pantalla' });
  await expect(guion.getByRole('listitem', { name: 'Pantalla p08' })).toBeVisible();
  await expect(guion.getByText('Además dice')).toHaveCount(0);
});
