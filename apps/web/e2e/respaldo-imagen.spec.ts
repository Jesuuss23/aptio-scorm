// HU-2005 (ADR-025) · CP-231 · Respaldo de ilustraciones en la web: GPT Image se puede elegir como principal en la
// dirección de arte (con fondo, suelo y el aviso de su respaldo), y una ilustración que salió del respaldo se marca en
// la revisión de la etapa. axe WCAG 2.2 A/AA sin violaciones en el bloque.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';
const etapa = (gen: Locator, nombre: string) => gen.getByRole('listitem', { name: nombre });
const panel = (gen: Locator, nombre: string) => gen.getByRole('region', { name: `Revisión de ${nombre}` });

test('CP-231 · GPT Image se elige como principal y la ilustración que salió del respaldo se marca', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, generacion: 'revision', conIlustraciones: true });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Estilo de las ilustraciones');
  const direccion = page.getByRole('group', { name: 'Dirección de arte' });
  await direccion.getByLabel('Proveedor').selectOption('gpt-image');
  await expect(direccion.getByLabel('Fondo libre para el texto')).toBeVisible();
  await expect(direccion).toContainText('Si GPT Image (OpenAI) no responde, la imagen sale de Gemini 3 Pro Image (Google) con las mismas referencias.');
  // HU-2019 · CP-401 · Gemini directo en Google también tiene fondo y suelo, y su respaldo es GPT Image.
  await direccion.getByLabel('Proveedor').selectOption('gemini-image');
  await expect(direccion.getByLabel('Suelo de la serie (opcional)')).toBeVisible();
  await expect(direccion).toContainText('Si Gemini 3 Pro Image (Google) no responde, la imagen sale de GPT Image (OpenAI) con las mismas referencias.');
  await direccion.getByLabel('Proveedor').selectOption('nano-banana');
  await expect(direccion).toContainText('Si Nano Banana Pro (fal) no responde, la imagen sale de GPT Image (OpenAI) con las mismas referencias.');
  await direccion.getByRole('button', { name: 'Guardar dirección de arte' }).click();
  await expect(direccion.getByRole('status')).toHaveText('Dirección de arte guardada: la usan los cursos que se generen desde ahora');
  expect((await new AxeBuilder({ page }).include('[aria-label="Dirección de arte"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

  // En la generación, el ícono del candado salió de GPT Image porque fal no respondió.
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
  const candado = muestra.getByRole('listitem').filter({ hasText: 'p11' });
  await expect(candado.getByText('Del respaldo: GPT Image (OpenAI)')).toBeVisible();
  await expect(muestra.getByText(/^Del respaldo/)).toHaveCount(1);
  // CP-360 · Cada imagen dice con qué modelo y con cuántas referencias del kit se dibujó; la que salió solo con texto, avisa.
  await expect(muestra.getByRole('listitem').filter({ hasText: 'p05' })).toContainText('Modelo: fal-ai/nano-banana-pro/edit, con 2 referencias del kit');
  const operario = muestra.getByRole('listitem').filter({ hasText: 'p16' });
  await expect(operario.getByText('Solo con texto, sin referencias')).toBeVisible();
  await expect(operario).toContainText('Modelo: fal-ai/nano-banana-pro, sin referencias del kit');
  await expect(muestra.getByText('Solo con texto, sin referencias')).toHaveCount(1);
});
