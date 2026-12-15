// HU-2012 (ADR-025) · CP-253 · El personaje del cliente en el kit: se suben sus imágenes con su vista y su escenario,
// sin titular no deja guardar, basado en una persona real pide el consentimiento, la licencia de stock avisa y al
// guardar la ficha queda por aprobar. Con teclado y axe WCAG 2.2 A/AA sin violaciones. HU-2013 · CP-257 · la ficha del
// personaje se genera (4 imágenes que llegan sin recargar) y la aprueba diseño instruccional; diseño gráfico no aprueba.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const PDF = Buffer.from('%PDF-1.4\n%%EOF\n');

test('CP-253 · el personaje del cliente se guarda con sus derechos y su ficha queda por aprobar', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  const guardados: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/personaje-cliente`)) guardados.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Personaje propio del cliente');
  const bloque = page.getByRole('group', { name: 'Personaje del cliente' });
  await bloque.getByRole('button', { name: 'Agregar personaje del cliente' }).click();
  await expect(bloque.getByText('El personaje necesita un nombre')).toBeVisible();
  await expect(bloque.getByRole('button', { name: 'Guardar personaje' })).toBeDisabled();

  await bloque.getByLabel('Nombre del personaje').fill('Presentadora');
  await bloque.getByLabel('Rasgos fijos (en inglés)').fill('Same woman: dark wavy hair, beige blazer, red lanyard with a blank ID badge.');
  await expect(bloque.getByText('Sube al menos una imagen del personaje')).toBeVisible();
  await bloque.getByLabel('Archivo de la imagen del personaje').setInputFiles({ name: 'frente.png', mimeType: 'image/png', buffer: PNG });
  await bloque.getByLabel('Archivo de la imagen del personaje').setInputFiles({ name: 'perfil.png', mimeType: 'image/png', buffer: PNG });
  await expect(bloque.getByLabel('Vista de la imagen 1')).toHaveValue('frente');
  await bloque.getByLabel('Vista de la imagen 2').selectOption('perfil');
  await bloque.getByLabel('Archivo del escenario').setInputFiles({ name: 'oficina.png', mimeType: 'image/png', buffer: PNG });
  await bloque.getByLabel('Voz del personaje (de Eleven v4)').fill('Roxas');

  // Sin titular no se guarda.
  await expect(bloque.getByText('Indica el titular del personaje: quién es dueño de él')).toBeVisible();
  await bloque.getByLabel('Titular (quién es dueño del personaje)').fill('Minera Andina');
  // Basado en una persona real: pide el consentimiento (con teclado).
  await bloque.getByRole('checkbox', { name: 'Está basado en una persona real' }).focus();
  await page.keyboard.press('Space');
  await expect(bloque.getByText('Un personaje basado en una persona real necesita su consentimiento firmado')).toBeVisible();
  await expect(bloque.getByRole('button', { name: 'Guardar personaje' })).toBeDisabled();
  await bloque.getByLabel('Archivo del consentimiento').setInputFiles({ name: 'consentimiento.pdf', mimeType: 'application/pdf', buffer: PDF });
  await expect(bloque.getByText('Consentimiento firmado: consentimiento.pdf')).toBeVisible();
  // La licencia de stock avisa, sin impedir.
  await bloque.getByRole('combobox', { name: /^Licencia/ }).selectOption('stock');
  await expect(bloque.getByRole('note')).toHaveText('Verifica que la licencia del banco de imágenes permite usarlo como personaje de marca y en material derivado.');

  await bloque.getByRole('button', { name: 'Guardar personaje' }).click();
  await expect(bloque.getByRole('status')).toHaveText('Personaje guardado. Su ficha queda por aprobar: hasta entonces no se genera nada con él.');
  await expect(bloque.getByText('Ficha por aprobar')).toBeVisible();
  expect(guardados).toHaveLength(1);
  expect(guardados[0]).toMatchObject({
    personaje: {
      nombre: 'Presentadora', logosComoCapa: true, fichaAprobada: false, voz: { nombre: 'Roxas', origen: 'catalogo' },
      referencias: [{ vista: 'frente' }, { vista: 'perfil' }],
      derechos: { titular: 'Minera Andina', licencia: 'stock', basadoEnPersonaReal: true, consentimientoRecursoId: expect.any(String) },
    },
  });
  await expect(bloque.getByRole('img', { name: 'Imagen 1 del personaje' })).toBeVisible();
  await expect(bloque.getByRole('img', { name: 'Escenario del personaje' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[aria-label="Personaje del cliente"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

  // Quitarlo.
  await bloque.getByRole('button', { name: 'Quitar personaje' }).click();
  await expect(bloque.getByRole('status')).toHaveText('Se quitó el personaje del cliente.');
  expect(guardados[1]).toMatchObject({ personaje: null });
});

test('CP-253 · el productor ve el kit sin poder agregar el personaje', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'PRODUCTOR' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Personaje propio del cliente');
  const bloque = page.getByRole('group', { name: 'Personaje del cliente' });
  await expect(bloque.getByText('Este cliente no tiene personaje propio.')).toBeVisible();
  await expect(bloque.getByRole('button')).toHaveCount(0);
});

/** Guarda un personaje mínimo y devuelve el bloque. */
async function personajeGuardado(page: import('@playwright/test').Page) {
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Personaje propio del cliente');
  const bloque = page.getByRole('group', { name: 'Personaje del cliente' });
  await bloque.getByRole('button', { name: 'Agregar personaje del cliente' }).click();
  await bloque.getByLabel('Nombre del personaje').fill('Presentadora');
  await bloque.getByLabel('Rasgos fijos (en inglés)').fill('Same woman: dark wavy hair, beige blazer.');
  await bloque.getByLabel('Archivo de la imagen del personaje').setInputFiles({ name: 'frente.png', mimeType: 'image/png', buffer: PNG });
  await bloque.getByLabel('Titular (quién es dueño del personaje)').fill('Minera Andina');
  await bloque.getByRole('button', { name: 'Guardar personaje' }).click();
  await expect(bloque.getByText('Ficha por aprobar')).toBeVisible();
  return bloque;
}

test('CP-257 · la ficha del personaje se genera, llega sin recargar y diseño instruccional la aprueba', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const bloque = await personajeGuardado(page);
  const ficha = bloque.getByRole('region', { name: 'Ficha del personaje' });
  await expect(ficha.getByText('Todavía no hay ficha.')).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Aprobar ficha' })).toHaveCount(0);
  const generar = ficha.getByRole('button', { name: 'Generar ficha (US$ 0.60)' });
  await generar.focus();
  await page.keyboard.press('Enter');
  await expect(ficha.getByText('Generando…')).toHaveCount(4);
  await expect(ficha.getByRole('button', { name: 'Generando ficha…' })).toBeDisabled();
  // La siguiente consulta trae las 4 imágenes.
  for (const nombre of ['Frente', 'Plano medio', 'Perfil', 'En su escenario']) await expect(ficha.getByRole('img', { name: `${nombre} del personaje` })).toBeVisible({ timeout: 8000 });
  await expect(ficha.getByText('Por revisar')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[aria-label="Ficha del personaje"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

  await ficha.getByRole('button', { name: 'Aprobar ficha' }).click();
  await expect(bloque.getByText('Ficha aprobada', { exact: true })).toBeVisible();
  await expect(bloque.getByRole('region', { name: 'Ficha del personaje' }).getByRole('status')).toHaveText('Ficha aprobada por Lucía Prado: el personaje ya se puede usar.');
  await expect(bloque.getByRole('region', { name: 'Ficha del personaje' }).getByRole('button', { name: 'Generar otra ficha (US$ 0.60)' })).toBeEnabled();
});

test('CP-257 · diseño gráfico genera la ficha pero no la aprueba', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  const bloque = await personajeGuardado(page);
  const ficha = bloque.getByRole('region', { name: 'Ficha del personaje' });
  await ficha.getByRole('button', { name: 'Generar ficha (US$ 0.60)' }).click();
  await expect(ficha.getByRole('img', { name: 'Frente del personaje' })).toBeVisible({ timeout: 8000 });
  await expect(ficha.getByText('Por revisar')).toBeVisible();
  await expect(ficha.getByRole('button', { name: 'Aprobar ficha' })).toHaveCount(0);
});
