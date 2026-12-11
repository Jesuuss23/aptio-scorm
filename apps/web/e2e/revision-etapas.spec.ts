// ADR-017 · Revisión humana en cada etapa: la generación se detiene al terminar cada etapa y sigue solo cuando una
// persona aprueba. En las etapas 1 a 3 se puede pedir que se rehaga con indicaciones (conservar, quitar, agregar o
// ampliar, contenido adicional y comentario); las contradicciones exactas se avisan antes de enviar. Desde la fase 3
// también en Pantallas y Control de calidad.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';

async function generar(page: Page) {
  await simularApi(page, { conSesion: true, conProyectos: true, generacion: 'revision' });
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('O escribe solo el tema', { exact: false }).fill('Trabajo seguro en altura');
  await material.getByRole('button', { name: 'Agregar tema' }).click();
  const gen = page.getByRole('region', { name: 'Generación del SCORM' });
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  return gen;
}
const etapa = (gen: Locator, nombre: string) => gen.getByRole('listitem', { name: nombre });
const panel = (gen: Locator, nombre: string) => gen.getByRole('region', { name: `Revisión de ${nombre}` });

test('cada etapa espera la revisión y la generación sigue solo al aprobar', async ({ page }) => {
  const gen = await generar(page);
  const resumen = etapa(gen, 'Leer y resumir el material');
  await expect(resumen).toContainText('Para revisar', { timeout: 15_000 });
  await expect(gen.getByRole('status').filter({ hasText: 'Una etapa espera tu revisión' })).toBeVisible();
  // La propuesta se ve abierta, con el panel de revisión; la etapa 2 no arranca.
  await expect(resumen.getByRole('region', { name: 'Resumen del material' })).toBeVisible();
  await expect(etapa(gen, 'Objetivos y estructura')).toContainText('En espera');
  await expect(gen.getByRole('button', { name: 'Generar de nuevo' })).toHaveCount(0);
  await expect(gen.getByRole('button', { name: 'Cancelar' })).toBeVisible();

  await panel(gen, 'Leer y resumir el material').getByRole('button', { name: 'Aprobar y continuar' }).click();
  await expect(resumen).toContainText('Lista');
  const estructura = etapa(gen, 'Objetivos y estructura');
  await expect(estructura).toContainText('Para revisar', { timeout: 15_000 });
  await expect(estructura.getByRole('region', { name: 'Revisión de Objetivos y estructura' })).toBeVisible();
});

test('rehacer con indicaciones: avisa la contradicción, envía y la etapa vuelve a revisión con su ronda', async ({ page }) => {
  const gen = await generar(page);
  const resumen = etapa(gen, 'Leer y resumir el material');
  await expect(resumen).toContainText('Para revisar', { timeout: 15_000 });
  const p = panel(gen, 'Leer y resumir el material');
  await expect(p).toContainText('Puedes rehacerla 5 veces más.');
  await p.getByRole('button', { name: 'Rehacer con indicaciones' }).click();
  const form = p.getByRole('form', { name: 'Indicaciones para rehacer' });

  // Sin nada escrito no se envía.
  await form.getByRole('button', { name: 'Rehacer con estas indicaciones' }).click();
  await expect(p.getByRole('alert')).toHaveText('Escribe al menos una indicación o un comentario');

  await form.getByRole('button', { name: 'Añadir indicación a Quitar' }).click();
  await form.getByLabel('Quitar 1: elemento').fill('t16');
  await form.getByLabel('Quitar 1: indicación').fill('Los registros no aplican a operarios');
  await form.getByRole('button', { name: 'Añadir indicación a Conservar' }).click();
  await form.getByLabel('Conservar 1: elemento').fill('T16');
  await form.getByLabel('Conservar 1: indicación').fill('Mantener los registros');
  await expect(form.getByRole('status')).toContainText('«T16» está en Conservar y en Quitar');
  await expect(form.getByRole('button', { name: 'Rehacer con estas indicaciones' })).toBeDisabled();

  await form.getByRole('button', { name: 'Quitar Conservar 1' }).click();
  await form.getByLabel('Comentario general').fill('Más corto y con ejemplos de planta');
  await form.getByRole('button', { name: 'Rehacer con estas indicaciones' }).click();

  await expect(resumen).toContainText('Para revisar', { timeout: 15_000 });
  const rondas = panel(gen, 'Leer y resumir el material').getByRole('list', { name: 'Rondas de revisión' });
  await expect(rondas).toContainText('Ronda 1 · Rehacer · Quitar: 1 · con comentario · Ana Torres');
  await expect(panel(gen, 'Leer y resumir el material')).toContainText('Puedes rehacerla 4 veces más.');
});

test('fase 2 · tras rehacer, la IA revisora informa qué se cumplió y sus mejoras se piden en otra ronda', async ({ page }) => {
  const gen = await generar(page);
  const resumen = etapa(gen, 'Leer y resumir el material');
  await expect(resumen).toContainText('Para revisar', { timeout: 15_000 });
  let p = panel(gen, 'Leer y resumir el material');
  // Antes de rehacer no hay informe.
  await expect(p.getByRole('region', { name: 'Informe de la IA revisora' })).toHaveCount(0);
  await p.getByRole('button', { name: 'Rehacer con indicaciones' }).click();
  const form = p.getByRole('form', { name: 'Indicaciones para rehacer' });
  await form.getByRole('button', { name: 'Añadir indicación a Quitar' }).click();
  await form.getByLabel('Quitar 1: elemento').fill('t16');
  await form.getByLabel('Quitar 1: indicación').fill('Los registros no aplican a operarios');
  await form.getByLabel('Comentario general').fill('Más corto');
  await form.getByRole('button', { name: 'Rehacer con estas indicaciones' }).click();
  await expect(resumen).toContainText('Para revisar', { timeout: 15_000 });

  p = panel(gen, 'Leer y resumir el material');
  const informe = p.getByRole('region', { name: 'Informe de la IA revisora' });
  await expect(informe).toContainText('Revisa los puntos marcados antes de aprobar');
  const cumplimiento = informe.getByRole('list', { name: 'Cumplimiento de tus indicaciones' }).getByRole('listitem');
  await expect(cumplimiento).toHaveCount(2);
  await expect(cumplimiento.nth(0)).toContainText('Cumplida');
  await expect(cumplimiento.nth(0)).toContainText('Quitar [t16]: Los registros no aplican a operarios');
  await expect(cumplimiento.nth(1)).toContainText('Cumplida en parte');
  await expect(cumplimiento.nth(1)).toContainText('Comentario: Más corto');
  await expect(informe.getByRole('list', { name: 'Contradicciones' })).toContainText('Con los objetivos:');
  await expect(informe.getByRole('list', { name: 'Mejoras sugeridas' }).getByRole('listitem')).toHaveCount(2);

  await informe.getByRole('button', { name: 'Pedir estas mejoras en otra ronda' }).click();
  const otra = p.getByRole('form', { name: 'Indicaciones para rehacer' });
  await expect(otra.getByLabel('Agregar o ampliar 1: elemento')).toHaveValue('t05');
  await expect(otra.getByLabel('Agregar o ampliar 2: elemento')).toHaveValue('t16');
  await expect(otra.getByLabel('Agregar o ampliar 1: indicación')).toHaveValue(/t05 «Responsabilidades»/);

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Revisión de Leer y resumir el material"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

test('fase 3 · Pantallas admite indicaciones y explica cómo se aplican; en Voz solo se aprueba', async ({ page }) => {
  const gen = await generar(page);
  for (const nombre of ['Leer y resumir el material', 'Objetivos y estructura', 'Storyboard y guion']) {
    await expect(etapa(gen, nombre)).toContainText('Para revisar', { timeout: 15_000 });
    await panel(gen, nombre).getByRole('button', { name: 'Aprobar y continuar' }).click();
    await expect(etapa(gen, nombre)).toContainText('Lista');
  }
  const pantallas = panel(gen, 'Pantallas con el kit');
  await expect(pantallas).toBeVisible({ timeout: 20_000 });
  await expect(pantallas).toContainText('Si en Elemento citas pantallas (p04), solo se rehacen esas.');
  await expect(pantallas.getByRole('button', { name: 'Rehacer con indicaciones' })).toBeVisible();
  await pantallas.getByRole('button', { name: 'Aprobar y continuar' }).click();
  const voz = panel(gen, 'Voz en español');
  await expect(voz).toBeVisible({ timeout: 20_000 });
  await expect(voz).toContainText('En esta etapa por ahora solo se aprueba');
  await expect(voz.getByRole('button', { name: 'Rehacer con indicaciones' })).toHaveCount(0);
});

test('fase 3 · corregir textos al aprobar: la etapa siguiente recibe la versión corregida y la ronda lo cuenta', async ({ page }) => {
  const gen = await generar(page);
  await expect(etapa(gen, 'Leer y resumir el material')).toContainText('Para revisar', { timeout: 15_000 });
  await panel(gen, 'Leer y resumir el material').getByRole('button', { name: 'Aprobar y continuar' }).click();
  const estructura = etapa(gen, 'Objetivos y estructura');
  await expect(estructura).toContainText('Para revisar', { timeout: 15_000 });
  const p = panel(gen, 'Objetivos y estructura');
  await p.getByRole('button', { name: 'Corregir textos y aprobar' }).click();
  const form = p.getByRole('form', { name: 'Correcciones antes de aprobar' });
  await expect(form.getByRole('button', { name: 'Aprobar sin cambios' })).toBeVisible();
  await form.getByText('Objetivos', { exact: true }).click();
  const objetivo = form.getByLabel('obj-1 · objetivo');
  await expect(objetivo).toHaveValue('Identificar las fuentes de energía peligrosa de un equipo.');
  await objetivo.fill('Reconocer las seis fuentes de energía peligrosa de un equipo.');
  await expect(form.getByText('Objetivos · 1 cambio')).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Revisión de Objetivos y estructura"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  // Vaciar un texto obligatorio no deja aprobar.
  await form.getByLabel('obj-1 · verbo (recordar)').fill('');
  await form.getByRole('button', { name: 'Aprobar con 2 cambios' }).click();
  await expect(estructura).toContainText('Para revisar');
  await form.getByLabel('obj-1 · verbo (recordar)').fill('identificar');
  await form.getByRole('button', { name: 'Aprobar con 1 cambio' }).click();
  await expect(estructura).toContainText('Lista');
  await estructura.getByRole('button', { name: 'Ver estructura' }).click();
  await expect(estructura).toContainText('Reconocer las seis fuentes de energía peligrosa de un equipo.');
  // El guion también ofrece corregir textos al aprobar.
  await expect(etapa(gen, 'Storyboard y guion')).toContainText('Para revisar', { timeout: 15_000 });
  await expect(panel(gen, 'Storyboard y guion').getByRole('button', { name: 'Corregir textos y aprobar' })).toBeVisible();
});

test('HU-1823 · en Pantallas se corrigen los textos de cada pantalla al aprobar y la vista muestra la versión corregida', async ({ page }) => {
  const gen = await generar(page);
  for (const nombre of ['Leer y resumir el material', 'Objetivos y estructura', 'Storyboard y guion']) {
    await expect(etapa(gen, nombre)).toContainText('Para revisar', { timeout: 15_000 });
    await panel(gen, nombre).getByRole('button', { name: 'Aprobar y continuar' }).click();
    await expect(etapa(gen, nombre)).toContainText('Lista');
  }
  const p = panel(gen, 'Pantallas con el kit');
  await expect(p).toBeVisible({ timeout: 20_000 });
  await p.getByRole('button', { name: 'Corregir textos y aprobar' }).click();
  const form = p.getByRole('form', { name: 'Correcciones antes de aprobar' });
  await expect(form).toContainText('el curso guarda una versión nueva con los cambios');
  await form.locator('summary', { hasText: /^p04 · / }).click();
  await expect(form.getByLabel('p04 · Título', { exact: true })).toHaveValue('Apagado no es lo mismo que seguro');
  const texto = form.getByRole('textbox', { name: /^p04 · Texto/ });
  await expect(texto).toHaveValue('Un equipo puede guardar energía aunque esté apagado.');
  await texto.fill('Aunque esté apagado, un equipo aún guarda energía.');
  // La actividad no se corrige aquí: solo los textos visibles.
  await expect(form.getByLabel(/p04 · (Pregunta|Opciones)/)).toHaveCount(0);

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Revisión de Pantallas con el kit"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await form.getByRole('button', { name: 'Aprobar con 1 cambio' }).click();
  const pantallas = etapa(gen, 'Pantallas con el kit');
  await expect(pantallas).toContainText('Lista');
  await pantallas.getByRole('button', { name: 'Ver pantallas' }).click();
  await expect(pantallas).toContainText('Aunque esté apagado, un equipo aún guarda energía.');
  await expect(pantallas).not.toContainText('Un equipo puede guardar energía aunque esté apagado.');
});

test('el panel de revisión con el formulario abierto pasa axe (WCAG 2.2 AA) y se usa con teclado', async ({ page }) => {
  const gen = await generar(page);
  await expect(etapa(gen, 'Leer y resumir el material')).toContainText('Para revisar', { timeout: 15_000 });
  const p = panel(gen, 'Leer y resumir el material');
  await p.getByRole('button', { name: 'Rehacer con indicaciones' }).focus();
  await page.keyboard.press('Enter');
  await p.getByRole('button', { name: 'Añadir indicación a Agregar o ampliar' }).focus();
  await page.keyboard.press('Enter');
  await expect(p.getByLabel('Agregar o ampliar 1: elemento')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Revisión de Leer y resumir el material"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});
