// HU-1826 · CP-192 · Elegir un personaje base del catálogo en el kit del cliente: los 4 se ven con los colores del kit
// en edición, el elegido queda marcado con todas sus bocas y se anima con gestos. El personaje propio sin capas
// obligatorias muestra la lista de lo que falta (CP-193, en kit.spec.ts).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

test('CP-192 · el diseñador gráfico elige a Rosa entre los 4 personajes base, con los colores del kit', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Narrador animado');
  const kit = page.getByRole('region', { name: 'Kit de marca' });
  await expect(kit.getByText('Versión 3')).toBeVisible();
  const personaje = page.getByRole('group', { name: 'Personaje' });
  const catalogo = personaje.getByRole('list', { name: 'Personajes base' });
  await expect(catalogo.getByRole('button')).toHaveCount(4);
  for (const nombre of ['Ana', 'Luis', 'Rosa', 'Mateo']) await expect(catalogo.getByRole('button', { name: new RegExp(`^${nombre}`) })).toBeVisible();
  await expect(catalogo.getByText('Ilustrado')).toHaveCount(2);
  await expect(catalogo.getByText('Plano')).toHaveCount(2);

  // Se ven con los colores del kit en edición, sin guardar.
  const rosa = catalogo.getByRole('button', { name: /^Rosa/ });
  await kit.getByLabel('Color primario').fill('#8a1538');
  await expect.poll(async () => decodeURIComponent((await rosa.locator('img').getAttribute('src')) ?? '')).toContain('#8A1538');

  expect((await new AxeBuilder({ page }).include('[aria-label="Personajes base"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => v.id)).toEqual([]);

  await expect(rosa).toHaveAttribute('aria-pressed', 'false');
  await rosa.click();
  await expect(rosa).toHaveAttribute('aria-pressed', 'true');
  await expect(personaje.getByText('Rosa · personaje base')).toBeVisible();
  const bocas = personaje.getByRole('list', { name: 'Bocas' });
  for (const b of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X']) await expect(bocas.getByText(`${b} ✓`)).toBeVisible();
  await expect(kit.getByText('Versión 4')).toBeVisible();
  // Los cambios de color sin guardar se conservan.
  await expect(kit.getByLabel('Color primario')).toHaveValue('#8a1538');

  // Con el teclado se cambia a Mateo.
  const mateo = catalogo.getByRole('button', { name: /^Mateo/ });
  await mateo.focus();
  await page.keyboard.press('Enter');
  await expect(mateo).toHaveAttribute('aria-pressed', 'true');
  await expect(rosa).toHaveAttribute('aria-pressed', 'false');
  await expect(personaje.getByText('Mateo · personaje base')).toBeVisible();
});
