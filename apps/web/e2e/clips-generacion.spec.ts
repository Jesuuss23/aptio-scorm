// ADR-027 · CP-293 · Con el kit en «personaje del cliente en video», la revisión de la voz en español muestra los clips
// que se piden al aprobarla y su costo; al aprobar se piden solos y la generación avisa dónde seguirlos.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';
const ANTES_DE_VOZ = ['Leer y resumir el material', 'Objetivos y estructura', 'Storyboard y guion', 'Pantallas con el kit'];

async function hastaLaVoz(page: Page, clipsAvatar?: 'modo-cliente') {
  await simularApi(page, { conSesion: true, conProyectos: true, generacion: 'revision', ...(clipsAvatar ? { clipsAvatar } : {}) });
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('O escribe solo el tema', { exact: false }).fill('Trabajo seguro en altura');
  await material.getByRole('button', { name: 'Agregar tema' }).click();
  const gen = page.getByRole('region', { name: 'Generación del SCORM' });
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  for (const nombre of ANTES_DE_VOZ) {
    const p = panel(gen, nombre);
    await expect(p).toBeVisible({ timeout: 20_000 });
    await p.getByRole('button', { name: 'Aprobar y continuar' }).click();
    await expect(gen.getByRole('listitem', { name: nombre })).toContainText('Lista');
  }
  const voz = panel(gen, 'Voz en español');
  await expect(voz).toBeVisible({ timeout: 20_000 });
  return { gen, voz };
}
const panel = (gen: Locator, nombre: string) => gen.getByRole('region', { name: `Revisión de ${nombre}` });

test('CP-293 · al aprobar la voz se piden los clips del personaje del cliente con su costo a la vista', async ({ page }) => {
  test.setTimeout(60_000);
  const { gen, voz } = await hastaLaVoz(page, 'modo-cliente');
  const nota = voz.getByRole('note', { name: 'Clips del personaje del cliente' });
  await expect(nota).toContainText('Al aprobar la voz se piden 2 clips del personaje del cliente en video, uno por pantalla narrada: unos US$ 6.03 con Kling');
  await expect(nota).toContainText('cambia el kit a «Narrador animado» antes de aprobar');

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Revisión de Voz en español"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await voz.getByRole('button', { name: 'Aprobar y hacer 2 clips' }).click();
  const aviso = gen.getByRole('status').filter({ hasText: 'clips del personaje del cliente' });
  await expect(aviso).toContainText('Se están haciendo 2 clips del personaje del cliente (unos US$ 6.03). Sigue su avance en Personaje y voz.');
  await aviso.getByRole('link', { name: 'Personaje y voz' }).click();
  await expect(page).toHaveURL(/\/proyectos\/00000000-0000-4000-8000-000000000702\/voz$/);
});

test('ADR-033 · CP-378 · «Personaje hablado» es un paso de la generación, justo después de la voz en español, con su avance y costo', async ({ page }) => {
  test.setTimeout(60_000);
  const { gen, voz } = await hastaLaVoz(page, 'modo-cliente');
  const pasos = await gen.getByRole('list', { name: 'Etapas de la generación' }).locator('> li').evaluateAll((ls) => ls.map((l) => l.getAttribute('aria-label')));
  expect(pasos.indexOf('Personaje hablado')).toBe(pasos.indexOf('Voz en español') + 1);
  const paso = gen.getByRole('listitem', { name: 'Personaje hablado' });
  await expect(paso).toContainText('Por generar');
  await expect(paso).toContainText('0 de 2 pantallas con su clip listo · faltan 2 pantallas (unos US$ 6.03).');

  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Personaje hablado"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await voz.getByRole('button', { name: 'Aprobar y hacer 2 clips' }).click();
  await expect(paso).toContainText('Trabajando…');
  await expect(paso).toContainText('0 de 2 pantallas con su clip listo · 2 clips haciéndose.');
  await paso.getByRole('link', { name: 'Ver los clips' }).click();
  await expect(page).toHaveURL(/\/proyectos\/00000000-0000-4000-8000-000000000702\/voz$/);
});

test('CP-293 · con el narrador animado la voz se aprueba como siempre, sin clips', async ({ page }) => {
  test.setTimeout(60_000);
  const { gen, voz } = await hastaLaVoz(page);
  await expect(voz.getByRole('note', { name: 'Clips del personaje del cliente' })).toHaveCount(0);
  await voz.getByRole('button', { name: 'Aprobar y continuar' }).click();
  await expect(gen.getByRole('listitem', { name: 'Voz en español' })).toContainText('Lista');
  await expect(gen.getByText('clips del personaje del cliente')).toHaveCount(0);
  await expect(gen.getByRole('listitem', { name: 'Personaje hablado' })).toHaveCount(0);
});
