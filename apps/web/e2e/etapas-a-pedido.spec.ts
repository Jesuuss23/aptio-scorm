// SUP-461 · CP-367 · Al lanzar la generación se puede pedir que las etapas 9 (inglés) y 11 (paquete) corran dentro de
// ella. Sin marcarlas no se envía nada y siguen «Aparte»; marcadas, corren y llevan a Idiomas y a Entrega.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';
const etapa = (seccion: ReturnType<Page['getByRole']>, nombre: string) => seccion.getByRole('listitem', { name: nombre });

async function conTema(page: Page) {
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('O escribe solo el tema', { exact: false }).fill('Bloqueo y etiquetado');
  await material.getByRole('button', { name: 'Agregar tema' }).click();
  return page.getByRole('region', { name: 'Generación del SCORM' });
}

test('CP-367 · con las dos marcadas, la generación traduce y arma el paquete, y cada etapa lleva a donde se revisa', async ({ page }) => {
  test.setTimeout(60_000);
  await simularApi(page, { conSesion: true, conProyectos: true });
  const lanzadas: unknown[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/proyectos\/[^/]+\/generaciones$/.test(r.url())) lanzadas.push(r.postDataJSON());
  });
  const gen = await conTema(page);
  const pedido = gen.getByRole('group', { name: 'Hacer también dentro de la generación' });
  await expect(pedido).toContainText('Sin marcar, el inglés se hace en Idiomas y el paquete en Entrega');
  const ingles = pedido.getByLabel('Traducir al inglés', { exact: false });
  const paquete = pedido.getByLabel('Armar el paquete de prueba', { exact: false });
  await expect(ingles).not.toBeChecked();
  await expect(paquete).not.toBeChecked();
  expect((await new AxeBuilder({ page }).include('.generacion-a-pedido').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
  // Con el teclado.
  await ingles.focus();
  await page.keyboard.press('Space');
  await paquete.focus();
  await page.keyboard.press('Space');
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  // Mientras corre, la elección ya no se muestra.
  await expect(pedido).toHaveCount(0);
  expect(lanzadas).toEqual([{ automatico: { ingles: true, paquete: true } }]);

  const en = etapa(gen, 'Versión en inglés');
  await expect(en).toContainText('184 textos traducidos al inglés por la IA', { timeout: 30_000 });
  await expect(en).toContainText('Lista');
  await expect(en.getByRole('link', { name: 'Ir a Idiomas' })).toBeVisible();
  const zip = etapa(gen, 'Paquete de prueba');
  await expect(zip).toContainText('Paquete de prueba listo: bloqueo-y-etiquetado-scorm12-v4.zip (3.8 MB)', { timeout: 30_000 });
  await expect(zip).not.toContainText('Aparte');
  await zip.getByRole('link', { name: 'Ir a Entrega' }).click();
  await expect(page).toHaveURL(/\/entrega$/);
});

test('CP-367 · sin marcar nada se lanza como siempre y las dos etapas quedan aparte', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const lanzadas: unknown[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/proyectos\/[^/]+\/generaciones$/.test(r.url())) lanzadas.push(r.postDataJSON());
  });
  const gen = await conTema(page);
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  await expect(etapa(gen, 'Paquete de prueba')).toContainText('Se hace en Entrega', { timeout: 30_000 });
  await expect(etapa(gen, 'Versión en inglés')).toContainText('Se hace en Idiomas');
  expect(lanzadas).toEqual([{}]);
});
