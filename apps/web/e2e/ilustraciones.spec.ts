// HU-1805 y HU-1808 (ADR-018) · Ilustraciones con dirección de arte: primero una muestra de 4 imágenes que se aprueba o
// se rehace con indicaciones (sin cobrar el lote); aprobada, se dibuja el resto. La dirección vive en el kit.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';
const etapa = (gen: Locator, nombre: string) => gen.getByRole('listitem', { name: nombre });
const panel = (gen: Locator, nombre: string) => gen.getByRole('region', { name: `Revisión de ${nombre}` });

async function hastaIlustraciones(page: Page) {
  await simularApi(page, { conSesion: true, conProyectos: true, generacion: 'revision', conIlustraciones: true });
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
  return gen;
}

test('HU-1805 · la muestra se juzga junta, se rehace con indicaciones y, aprobada, se dibuja el lote', async ({ page }) => {
  // Recorre la generación completa y termina en el kit: ya rozaba los 30 s por defecto.
  test.setTimeout(60_000);
  const gen = await hastaIlustraciones(page);
  const ilustraciones = etapa(gen, 'Ilustraciones');
  const p = panel(gen, 'Ilustraciones');
  await expect(p).toBeVisible({ timeout: 20_000 });
  const muestra = ilustraciones.getByRole('region', { name: 'Muestra de ilustraciones' });
  await expect(muestra).toContainText('Muestra de 4 de 6 imágenes');
  // La dirección de arte se propone desde el estilo Industrial del kit y se avisa que quedará guardada.
  await expect(muestra).toContainText('propuesta desde el estilo del kit');
  await expect(muestra).toContainText('Planta industrial con tableros, tuberías y equipos de seguridad');
  await expect(muestra).toContainText('al aprobar la muestra queda guardada en el kit');
  await expect(muestra.getByRole('img')).toHaveCount(4);
  await expect(muestra.getByRole('img', { name: 'Candado de bloqueo' })).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Muestra de ilustraciones"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  // Rehacer la muestra: las indicaciones pasan como notas del director de arte.
  await p.getByRole('button', { name: 'Rehacer la muestra con indicaciones' }).click();
  const form = p.getByRole('form', { name: 'Indicaciones para rehacer' });
  await form.getByLabel('Comentario general').fill('Menos saturado, más luz');
  await form.getByRole('button', { name: 'Rehacer con estas indicaciones' }).click();
  await expect(ilustraciones.getByRole('region', { name: 'Muestra de ilustraciones' })).toContainText('Notas de las rondas anteriores: Note: Menos saturado, más luz', { timeout: 15_000 });

  // HU-1812 · Antes de aprobar se ve lo que costará dibujar el resto contra el límite del mes.
  await expect(panel(gen, 'Ilustraciones').getByRole('group', { name: 'Gasto previsto' })).toContainText('2 imágenes, unos US$ 0.16. Este mes van US$ 4.70 en imágenes de un límite de US$ 5.00');
  await panel(gen, 'Ilustraciones').getByRole('button', { name: 'Aprobar la muestra y dibujar el resto' }).click();
  const lote = ilustraciones.getByRole('region', { name: 'Ilustraciones del curso' });
  await expect(lote).toContainText('6 de 6 imágenes', { timeout: 15_000 });
  await expect(lote.getByRole('img')).toHaveCount(6);
  // Ya no es una muestra: se aprueba como cualquier etapa y la generación sigue con la voz.
  await panel(gen, 'Ilustraciones').getByRole('button', { name: 'Aprobar y continuar' }).click();
  await expect(ilustraciones).toContainText('Lista');
  await expect(panel(gen, 'Voz en español')).toBeVisible({ timeout: 20_000 });

  // HU-1808 · La dirección aprobada quedó guardada en el kit del cliente.
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Estilo de las ilustraciones');
  const direccion = page.getByRole('group', { name: 'Dirección de arte' });
  await expect(direccion).toContainText('Guardada en el kit');
  await expect(direccion.getByLabel('Escenario recurrente')).toHaveValue('Planta industrial con tableros, tuberías y equipos de seguridad');
});

test('HU-1807, HU-1806 y HU-1812 · en el lote cada imagen se rehace con sus variantes, se cambia por una de la biblioteca o se elige otra variante', async ({ page }) => {
  const gen = await hastaIlustraciones(page);
  const ilustraciones = etapa(gen, 'Ilustraciones');
  await panel(gen, 'Ilustraciones').getByRole('button', { name: 'Aprobar la muestra y dibujar el resto' }).click({ timeout: 20_000 });
  await expect(ilustraciones.getByRole('region', { name: 'Ilustraciones del curso' })).toContainText('6 de 6 imágenes', { timeout: 15_000 });

  const form = panel(gen, 'Ilustraciones').getByRole('form', { name: 'Revisión por imagen' });
  await expect(form.getByRole('group', { name: 'Gasto previsto' })).toContainText('nada, no se llama al proveedor');
  await expect(form.getByRole('button', { name: 'Aplicar cambios' })).toBeDisabled();
  const p05 = form.getByRole('group', { name: 'p05 · principal' });
  await p05.getByLabel('Rehacerla').check();
  await p05.getByLabel('Qué cambiar en p05').fill('Que el operario use casco amarillo');
  await p05.getByLabel('Variantes para elegir').selectOption('4');
  // Cuatro variantes pasan lo que queda del límite: se avisa antes de confirmar.
  const gasto = form.getByRole('group', { name: 'Gasto previsto' });
  await expect(gasto).toContainText('4 imágenes, unos US$ 0.32');
  await expect(gasto).toContainText('Supera lo que queda del límite del mes (US$ 0.30)');
  await p05.getByLabel('Variantes para elegir').selectOption('3');
  await expect(gasto).toContainText('3 imágenes, unos US$ 0.24');
  await expect(gasto).not.toContainText('Supera');
  // Cambiar por una de la biblioteca del cliente no suma al gasto.
  const p11 = form.getByRole('group', { name: 'p11 · icono' });
  await p11.getByLabel('Cambiarla por una de la biblioteca').check();
  await p11.getByLabel('Imagen de la biblioteca del cliente').selectOption({ label: 'tablero-del-cliente.svg' });
  await expect(gasto).toContainText('3 imágenes, unos US$ 0.24');

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Revisión por imagen"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await form.getByRole('button', { name: 'Aplicar 2 cambios' }).click();
  // Vuelve a revisión con la imagen rehecha (y sus variantes) y la de la biblioteca.
  const otra = panel(gen, 'Ilustraciones').getByRole('form', { name: 'Revisión por imagen' });
  const rehecha = otra.getByRole('group', { name: 'p05 · principal · rehecha 1 vez' });
  await expect(rehecha).toBeVisible({ timeout: 15_000 });
  await expect(ilustraciones.getByRole('region', { name: 'Ilustraciones del curso' }).getByText('De la biblioteca')).toBeVisible();
  // Elegir otra variante no llama al proveedor.
  await rehecha.getByLabel('Elegir otra variante').check();
  await rehecha.getByRole('radiogroup', { name: 'Variantes de p05' }).getByRole('radio').nth(1).check();
  await expect(otra.getByRole('group', { name: 'Gasto previsto' })).toContainText('nada, no se llama al proveedor');
  await otra.getByRole('button', { name: 'Aplicar 1 cambio' }).click();
  await expect(panel(gen, 'Ilustraciones').getByRole('form', { name: 'Revisión por imagen' }).getByRole('group', { name: 'p05 · principal · rehecha 1 vez' })).toBeVisible({ timeout: 15_000 });
  await panel(gen, 'Ilustraciones').getByRole('button', { name: 'Aprobar y continuar' }).click();
  await expect(ilustraciones).toContainText('Lista');
});

test('HU-1808 · el diseñador gráfico ajusta la dirección de arte del kit y puede volver a la propuesta del estilo', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Estilo de las ilustraciones');
  const kit = page.getByRole('region', { name: 'Kit de marca' });
  const direccion = kit.getByRole('group', { name: 'Dirección de arte' });
  await expect(direccion).toContainText('Propuesta desde el estilo Industrial');
  await direccion.getByLabel('Técnica').fill('Acuarela digital con bordes limpios');
  await direccion.getByLabel('Reglas para todas las imágenes (una por línea)').fill('Sin personas reconocibles\nSin texto dentro de la imagen');
  await direccion.getByRole('button', { name: 'Guardar dirección de arte' }).click();
  await expect(direccion.getByRole('status')).toHaveText('Dirección de arte guardada: la usan los cursos que se generen desde ahora');
  await expect(direccion).toContainText('Guardada en el kit');
  await expect(kit.getByText('Versión 4')).toBeVisible();

  // Un campo vacío no se guarda.
  await direccion.getByLabel('Luz').fill(' ');
  await direccion.getByRole('button', { name: 'Guardar dirección de arte' }).click();
  await expect(direccion.getByRole('alert')).toHaveText('La luz no puede quedar vacía');

  await direccion.getByRole('button', { name: 'Volver a la propuesta del estilo' }).click();
  await expect(direccion).toContainText('Propuesta desde el estilo Industrial');
  await expect(direccion.getByLabel('Técnica')).toHaveValue(/Ilustración vectorial plana/);

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Dirección de arte"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});
