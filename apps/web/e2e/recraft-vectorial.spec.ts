// HU-2006 (ADR-025) · CP-234 · Estilo vectorial opcional: con Recraft la dirección de arte elige cómo se ajustan los
// colores del SVG (solo los del kit o con sus sombras), y en la muestra la imagen cuyo reparto de color se aleja de la
// serie se marca «Revisar color» con el motivo. axe WCAG 2.2 A/AA sin violaciones en el bloque.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';
const etapa = (gen: Locator, nombre: string) => gen.getByRole('listitem', { name: nombre });
const panel = (gen: Locator, nombre: string) => gen.getByRole('region', { name: `Revisión de ${nombre}` });

test('CP-234 · Recraft ajusta los colores del SVG al kit y marca la imagen que se aleja de la serie', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, generacion: 'revision', conIlustraciones: true });
  const guardados: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/direccion-arte`)) guardados.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Estilo de las ilustraciones');
  const direccion = page.getByRole('group', { name: 'Dirección de arte' });
  // SUP-431 · Aun sin referencias de estilo, la propuesta es Nano Banana Pro por fal.ai; Recraft en SVG se elige a mano.
  await expect(direccion.getByLabel('Proveedor')).toHaveValue('nano-banana');
  await direccion.getByLabel('Proveedor').selectOption('recraft');
  await expect(direccion.getByLabel('Colores del SVG')).toHaveValue('aplanar');
  await expect(direccion).toContainText('se marca para revisar si su reparto de color se aleja del de la muestra');
  await direccion.getByLabel('Colores del SVG').selectOption('derivar');
  await direccion.getByRole('button', { name: 'Guardar dirección de arte' }).click();
  await expect(direccion.getByRole('status')).toHaveText('Dirección de arte guardada: la usan los cursos que se generen desde ahora');
  expect(guardados[0]!.direccion).toMatchObject({ proveedor: 'recraft', tonos: 'derivar' });
  // Con Nano Banana Pro no hay opción de colores del SVG.
  await direccion.getByLabel('Proveedor').selectOption('nano-banana');
  await expect(direccion.getByLabel('Colores del SVG')).toHaveCount(0);
  await direccion.getByLabel('Proveedor').selectOption('recraft');
  expect((await new AxeBuilder({ page }).include('[aria-label="Dirección de arte"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('O escribe solo el tema', { exact: false }).fill('Bloqueo y etiquetado');
  await material.getByRole('button', { name: 'Agregar tema' }).click();
  const gen = page.getByRole('region', { name: 'Generación del SCORM' });
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  for (const nombre of ['Leer y resumir el material', 'Objetivos y estructura', 'Storyboard y guion', 'Pantallas con el kit']) {
    await expect(panel(gen, nombre)).toBeVisible({ timeout: 20_000 });
    await panel(gen, nombre).getByRole('button', { name: 'Aprobar y continuar' }).click();
    await expect(etapa(gen, nombre)).toContainText('Lista');
  }
  const muestra = etapa(gen, 'Ilustraciones').getByRole('region', { name: 'Muestra de ilustraciones' });
  await expect(muestra).toContainText('Muestra de 4 de 6 imágenes', { timeout: 20_000 });
  const trofeo = muestra.getByRole('listitem').filter({ hasText: 'p30' });
  await expect(trofeo.getByText('Revisar color')).toBeVisible();
  await expect(trofeo).toContainText('el mayor cambio es acento 20.0 % → 50.0 %');
  await expect(muestra.getByText('Revisar color', { exact: true })).toHaveCount(1);
});
