// HU-2001 (ADR-026) · CP-215 · Nivel de calidad elegido por el cliente con el costo a la vista: en el kit se elige el
// nivel que heredan sus cursos (estándar, alto o máximo, cada uno con su costo de texto por SCORM) y en el proyecto el
// curso sigue «el del cliente» o pide uno propio. axe WCAG 2.2 A/AA sin violaciones en los dos lugares.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const axe = (page: import('@playwright/test').Page, selector: string) =>
  new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();

test('CP-215 · el cliente elige el nivel en su kit y el curso lo hereda o pide otro', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL', conProyectos: true });
  const guardados: Record<string, unknown>[] = [];
  const cambios: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/nivel-calidad`)) guardados.push(r.postDataJSON() as Record<string, unknown>);
    if (r.method() === 'PATCH' && r.url().endsWith(`/proyectos/${PROYECTO}`)) cambios.push(r.postDataJSON() as Record<string, unknown>);
  });

  // En el kit: los tres niveles con su costo; hoy, el estándar.
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Calidad y costo');
  const bloque = page.getByRole('group', { name: 'Nivel de calidad del cliente' });
  const opciones = bloque.getByRole('group', { name: 'Nivel de calidad' });
  await expect(opciones.getByRole('radio')).toHaveCount(3);
  await expect(opciones.getByRole('radio', { name: /^Estándar/ })).toBeChecked();
  await expect(opciones.getByText('Texto con IA: unos US$ 3.20 por SCORM')).toBeVisible();
  await expect(opciones.getByText('Texto con IA: unos US$ 5.12 por SCORM')).toBeVisible();
  await expect(opciones.getByText('Texto con IA: unos US$ 11.20 por SCORM')).toBeVisible();
  const guardar = bloque.getByRole('button', { name: 'Guardar nivel' });
  await expect(guardar).toBeDisabled();
  // Con teclado: el foco en el grupo y la flecha elige el siguiente nivel.
  await opciones.getByRole('radio', { name: /^Estándar/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(opciones.getByRole('radio', { name: /^Alto/ })).toBeChecked();
  await guardar.click();
  await expect(bloque.getByRole('status')).toHaveText('Nivel Alto guardado: lo usan los cursos del cliente desde la próxima generación');
  expect(guardados).toEqual([{ nivel: 'alto', version: 3 }]);
  expect((await axe(page, '[aria-label="Nivel de calidad del cliente"]')).violations).toEqual([]);

  // En el proyecto: sigue «el del cliente» (hoy Alto) y puede pedir el máximo.
  await page.goto(`/proyectos/${PROYECTO}`);
  const curso = page.getByRole('region', { name: 'Nivel de calidad del curso' });
  await expect(curso.getByText('Se usa: Alto')).toBeVisible();
  await expect(curso.getByRole('radio', { name: /^El del cliente/ })).toBeChecked();
  await expect(curso.getByText('Hoy es Alto. Si el cliente lo cambia, este curso lo sigue.')).toBeVisible();
  await curso.getByRole('radio', { name: /^Máximo/ }).check();
  await curso.getByRole('button', { name: 'Guardar nivel del curso' }).click();
  await expect(curso.getByRole('status')).toHaveText('Este curso se genera con el nivel Máximo desde la próxima tarea');
  await expect(curso.getByText('Se usa: Máximo')).toBeVisible();
  // Volver al del cliente.
  await curso.getByRole('radio', { name: /^El del cliente/ }).check();
  await curso.getByRole('button', { name: 'Guardar nivel del curso' }).click();
  await expect(curso.getByText('Se usa: Alto')).toBeVisible();
  expect(cambios).toEqual([{ nivelCalidad: 'maximo' }, { nivelCalidad: null }]);
  expect((await axe(page, '[aria-label="Nivel de calidad del curso"]')).violations).toEqual([]);
});
