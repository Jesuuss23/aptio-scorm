// HU-2010 · Música y efectos (CP-245) contra la API simulada: administración genera una pista, la escucha con su ficha
// y la aprueba; el diseñador gráfico solo ve las aprobadas y no puede generar.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

test('CP-245 · administración genera una pista, la aprueba con su ficha y la descarta otra', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'ADMINISTRADOR' });
  await page.goto('/biblioteca-audio');
  const vista = page.getByRole('region', { name: 'Música y efectos' });
  await expect(vista.getByText('Todavía no hay piezas. Genera la primera arriba.').first()).toBeVisible();

  const form = vista.getByRole('form', { name: 'Generar pieza' });
  await form.getByLabel('Tono').selectOption('tension');
  await form.getByLabel('Detalle (opcional, en inglés)').fill('mining site ambience');
  await expect(form.getByText('Costo previsto: US$ 0.030 con MiniMax Music 2.0.')).toBeVisible();
  await form.getByLabel('Modelo').selectOption('stable-audio');
  await expect(form.getByText('Costo previsto: US$ 0.20 con Stable Audio 2.5.')).toBeVisible();
  await form.getByRole('button', { name: 'Generar' }).click();
  await expect(vista.getByRole('status')).toContainText('Se pidió «Tensión · Stable Audio 2.5»');

  const pista = vista.getByRole('listitem', { name: 'Tensión · Stable Audio 2.5' });
  await expect(pista.getByText('Por escuchar')).toBeVisible();
  await expect(pista.getByLabel('Escuchar Tensión · Stable Audio 2.5')).toBeAttached();
  await expect(pista.getByText('fal-ai/stable-audio-25/text-to-audio')).toBeVisible();
  await expect(pista.getByText(/no vocals\. mining site ambience/)).toBeVisible();
  await pista.getByLabel('El final empalma con el inicio').check();
  await pista.getByRole('button', { name: 'Aprobar' }).click();
  await expect(pista.getByText('Aprobada', { exact: true })).toBeVisible();
  await expect(pista.getByText('Bucle sin corte')).toBeVisible();
  await expect(pista.getByText(/^Ana Torres|Aprobada por/).first()).toBeVisible();

  // Un efecto que suena mal se descarta y desaparece.
  await form.getByLabel('Tipo').selectOption('EFECTO');
  await form.getByLabel('Uso').selectOption('pop');
  await expect(form.getByLabel('Duración (s)')).toHaveValue('1');
  await form.getByRole('button', { name: 'Generar' }).click();
  const efecto = vista.getByRole('listitem', { name: /pop · ElevenLabs Sound Effects V2/ });
  await efecto.getByRole('button', { name: 'Descartar' }).click();
  await expect(efecto).toHaveCount(0);

  const axe = await new AxeBuilder({ page }).include('[aria-label="Música y efectos"]').analyze();
  expect(axe.violations).toEqual([]);
});

test('CP-245 · el diseñador gráfico solo ve las piezas aprobadas y no puede generar', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  await page.goto('/biblioteca-audio');
  const vista = page.getByRole('region', { name: 'Música y efectos' });
  await expect(vista.getByText('Todavía no hay piezas aprobadas.').first()).toBeVisible();
  await expect(vista.getByRole('form', { name: 'Generar pieza' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Música y efectos' })).toBeVisible();
});

test('el revisor del cliente no ve Música y efectos en el menú', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'REVISOR_CLIENTE' });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Proyectos' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Música y efectos' })).toHaveCount(0);
});
