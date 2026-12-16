// SUP-439 · El kit de marca por secciones (CP-285, CP-286): índice lateral, secciones que se contraen y se recuerdan.
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';

const TITULOS = [
  'Identidad: colores, letras y logo',
  'Narrador animado',
  'Personaje propio del cliente',
  'Estilo de las ilustraciones',
  'Escenas de las pantallas',
  'Calidad y costo',
  'Voces de la narración',
  'Pantallas de ejemplo',
];

test('CP-285 · el índice lleva a cada sección, que se abre y se cierra, y la página lo recuerda', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  const kit = page.getByRole('region', { name: 'Kit de marca' });
  const indice = kit.getByRole('navigation', { name: 'Secciones del kit' });
  await expect(indice.getByRole('link')).toHaveCount(8);
  for (const [i, t] of TITULOS.entries()) await expect(indice.getByRole('link').nth(i)).toContainText(t);

  // Solo «Identidad» empieza abierta: la voz no se ve hasta abrir su sección.
  await expect(kit.getByLabel('Color primario')).toBeVisible();
  await expect(kit.getByLabel('Proveedor ES')).toBeHidden();
  await expect(kit.getByRole('button', { name: 'Voces de la narración' })).toHaveAttribute('aria-expanded', 'false');

  await indice.getByRole('link', { name: 'Voces de la narración' }).click();
  const voces = kit.getByRole('button', { name: 'Voces de la narración' });
  await expect(voces).toHaveAttribute('aria-expanded', 'true');
  await expect(voces).toBeFocused();
  await expect(kit.getByLabel('Proveedor ES')).toBeVisible();
  // «Guardar kit» queda a mano con cualquier sección abierta.
  await expect(kit.getByRole('button', { name: 'Guardar kit' })).toBeInViewport();

  // Con el teclado se cierra «Identidad» desde su título.
  const identidad = kit.getByRole('button', { name: 'Identidad: colores, letras y logo' });
  await identidad.focus();
  await page.keyboard.press('Enter');
  await expect(identidad).toHaveAttribute('aria-expanded', 'false');
  await expect(kit.getByLabel('Color primario')).toBeHidden();

  // Al volver, la página recuerda qué quedó abierto.
  await page.reload();
  await expect(kit.getByLabel('Proveedor ES')).toBeVisible();
  await expect(kit.getByLabel('Color primario')).toBeHidden();

  await indice.getByRole('button', { name: 'Abrir todo' }).click();
  for (const t of TITULOS) await expect(kit.getByRole('button', { name: t })).toHaveAttribute('aria-expanded', 'true');
  await indice.getByRole('button', { name: 'Contraer todo' }).click();
  for (const t of TITULOS) await expect(kit.getByRole('button', { name: t })).toHaveAttribute('aria-expanded', 'false');
});

test('CP-286 · quien solo ve el kit abre las secciones, pero sus campos siguen sin poder editarse', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'PRODUCTOR' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  const kit = page.getByRole('region', { name: 'Kit de marca' });
  await kit.getByRole('button', { name: 'Voces de la narración' }).click();
  await expect(kit.getByLabel('Proveedor ES')).toBeVisible();
  await expect(kit.getByLabel('Proveedor ES')).toBeDisabled();
});

test.describe('en celular', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('el índice queda arriba, sin tapar las secciones, y lleva a la que se toca', async ({ page }) => {
    await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
    await page.goto(`/clientes/${CLIENTE_ID}`);
    const kit = page.getByRole('region', { name: 'Kit de marca' });
    const indice = kit.getByRole('navigation', { name: 'Secciones del kit' });
    await expect(indice).toBeVisible();
    await indice.getByRole('link', { name: 'Calidad y costo' }).click();
    await expect(kit.getByRole('button', { name: 'Calidad y costo' })).toHaveAttribute('aria-expanded', 'true');
    // Sin desborde horizontal de la página.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
