// HU-2016 (ADR-025) · Voces diseñadas en el kit (CP-268): la descripción sugerida es la narradora peruana; el costo se ve
// en el botón; la voz pasa de «Diseñándose» a «Probando en Eleven v4» y a «Lista» con su muestra y su prueba; «Usar como
// voz principal en español» la deja como voz Eleven v4 del kit. Si Eleven v4 la rechaza, queda en error y no se ofrece.
// axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const kitDe = (page: Page) => page.getByRole('region', { name: 'Kit de marca' });
const tarjeta = (page: Page) => page.getByRole('region', { name: 'Voces diseñadas' });

test.describe('voces diseñadas (HU-2016)', () => {
  test('CP-268 · la voz diseñada se prueba en Eleven v4 y queda como voz principal del kit', async ({ page }) => {
    await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO', vocesDisenadas: 'normal' });
    const pedidos: unknown[] = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/voces-disenadas')) pedidos.push({ ruta: new URL(r.url()).pathname, cuerpo: r.postDataJSON() }); });
    await page.goto(`/clientes/${CLIENTE_ID}`);
    await abrirSeccionKit(page, 'Voces de la narración');
    await expect(kitDe(page).getByText('Versión 3')).toBeVisible();
    await expect(tarjeta(page).getByLabel('Cómo debe sonar')).toHaveValue(/^Peruvian woman in her mid-thirties/);
    const boton = tarjeta(page).getByRole('button', { name: /Diseñar la voz/ });
    await expect(boton).toBeDisabled();
    await tarjeta(page).getByLabel('Nombre de la voz').fill('Lucía');
    await expect(boton).toHaveText('✦ Diseñar la voz (unos US$ 0.025)');
    await boton.click();
    expect(pedidos[0]).toMatchObject({ cuerpo: { nombre: 'Lucía', descripcion: expect.stringMatching(/^Peruvian woman/), texto: expect.stringMatching(/^Hola, te doy la bienvenida/) } });
    await expect(tarjeta(page).getByRole('status')).toHaveText('Se está diseñando «Lucía». Tarda unos segundos: luego se prueba en Eleven v4.');
    const voz = tarjeta(page).getByRole('listitem', { name: 'Voz Lucía' });
    await expect(voz.getByText('Lista')).toBeVisible({ timeout: 10_000 });
    await expect(voz.locator('audio[aria-label="Muestra de Lucía"]')).toHaveCount(1);
    await expect(voz.locator('audio[aria-label="Lucía con Eleven v4"]')).toHaveCount(1);

    await voz.getByRole('button', { name: 'Usar como voz principal en español' }).click();
    await expect(tarjeta(page).getByRole('status')).toHaveText('«Lucía» es ahora la voz principal en español.');
    await expect(voz.getByText('Lucía · en uso en el kit')).toBeVisible();
    await expect(kitDe(page).getByLabel('Proveedor ES')).toHaveValue('eleven-v4');
    await expect(kitDe(page).getByLabel('Voz ES', { exact: true })).toHaveValue('voz-luc-a');
    await expect(kitDe(page).getByLabel('Voz de respaldo ES')).toHaveValue('ztwZnGFc2Casuvd49Dzj');
    expect(pedidos.at(-1)).toEqual({ ruta: expect.stringMatching(/\/usar$/), cuerpo: { idioma: 'es', version: 3 } });

    const axe = await new AxeBuilder({ page }).include('.voces-disenadas').withTags(REGLAS).analyze();
    expect(axe.violations).toEqual([]);
  });

  test('CP-268 · si Eleven v4 rechaza la voz, queda en error con el motivo y no se puede usar', async ({ page }) => {
    await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO', vocesDisenadas: 'rechazada' });
    await page.goto(`/clientes/${CLIENTE_ID}`);
    await abrirSeccionKit(page, 'Voces de la narración');
    await tarjeta(page).getByLabel('Nombre de la voz').fill('Rosa');
    await tarjeta(page).getByRole('button', { name: /Diseñar la voz/ }).click();
    const voz = tarjeta(page).getByRole('listitem', { name: 'Voz Rosa' });
    await expect(voz.getByText('La voz no funciona en Eleven v4: voice not found')).toBeVisible({ timeout: 10_000 });
    await expect(voz.getByRole('button', { name: /Usar como voz principal/ })).toHaveCount(0);
  });
});
