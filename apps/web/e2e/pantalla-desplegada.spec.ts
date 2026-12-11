// HU-1821 · Desplegar la pantalla en la revisión: al terminar la etapa Pantallas, cada miniatura se abre en grande con
// el reproductor real, se recorren las demás sin salir del panel y (HU-1822, parte 1) «Editar esta pantalla» lleva al
// editor sobre la pantalla que se ve.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000702';

async function hastaPantallas(page: Page) {
  await simularApi(page, { conSesion: true, conProyectos: true, generacion: 'revision' });
  await page.goto(PROYECTO);
  const material = page.getByRole('region', { name: 'Material del cliente' });
  await material.getByLabel('O escribe solo el tema', { exact: false }).fill('Trabajo seguro en altura');
  await material.getByRole('button', { name: 'Agregar tema' }).click();
  const gen = page.getByRole('region', { name: 'Generación del SCORM' });
  await gen.getByRole('button', { name: 'Generar SCORM' }).click();
  for (const nombre of ['Leer y resumir el material', 'Objetivos y estructura', 'Storyboard y guion']) {
    const etapa = gen.getByRole('listitem', { name: nombre });
    await expect(etapa).toContainText('Para revisar', { timeout: 15_000 });
    await gen.getByRole('region', { name: `Revisión de ${nombre}` }).getByRole('button', { name: 'Aprobar y continuar' }).click();
    await expect(etapa).toContainText('Lista');
  }
  await expect(gen.getByRole('region', { name: 'Revisión de Pantallas con el kit' })).toBeVisible({ timeout: 20_000 });
  // La propuesta (las miniaturas) va en la etapa, encima del panel de revisión.
  return gen.getByRole('listitem', { name: 'Pantallas con el kit' });
}

for (const ancho of [390, 1280]) {
  test(`a ${ancho} px la pantalla se abre en grande con el reproductor, se recorre y pasa axe`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    const panel = await hastaPantallas(page);
    await expect(panel).toContainText('Abre una pantalla para verla en grande');
    await panel.getByRole('button', { name: 'Abrir la pantalla p04 en grande' }).click();
    const dialogo = page.getByRole('dialog', { name: /^Pantalla p04/ });
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toContainText('Apagado ≠ energía cero', { timeout: 10_000 });
    await dialogo.getByLabel('Ir a la pantalla').selectOption('p05');
    await expect(page.getByRole('dialog', { name: /^Pantalla p05/ })).toContainText('¿Qué es la energía peligrosa?');

    const { violations } = await new AxeBuilder({ page }).include('.dialogo-pantalla')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'Aprobar y continuar' })).toBeVisible();
  });
}

test('con el teclado se abre la pantalla y «Editar esta pantalla» lleva al editor sobre la que se ve', async ({ page }) => {
  const panel = await hastaPantallas(page);
  const abrir = panel.getByRole('button', { name: 'Abrir la pantalla p04 en grande' });
  await abrir.focus();
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog', { name: /^Pantalla p04/ });
  await expect(dialogo).toBeVisible();
  await dialogo.getByLabel('Ir a la pantalla').selectOption('p06');
  await expect(page.getByRole('dialog', { name: /^Pantalla p06/ })).toBeVisible();
  await page.getByRole('link', { name: 'Editar esta pantalla' }).click();
  await expect(page).toHaveURL(/\/proyectos\/00000000-0000-4000-8000-000000000702\/editor\?pantalla=p06$/);

  // HU-1822 · Lo que se guarda en el editor deja la pantalla en borrador: al volver, la revisión la marca.
  const estado = await page.evaluate(async () => {
    const r = await fetch('/api/v1/cursos/00000000-0000-4000-8000-000000000990/pantallas/p06', {
      method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version: 1, titulo: { es: 'Seis energías que se bloquean' } }),
    });
    return (await r.json()).estado;
  });
  expect(estado).toBe('borrador');
  await page.goto(PROYECTO);
  const pantallas = page.getByRole('region', { name: 'Generación del SCORM' }).getByRole('listitem', { name: 'Pantallas con el kit' });
  await expect(pantallas.getByRole('listitem', { name: /^Pantalla p06/ })).toContainText('Editada a mano', { timeout: 15_000 });
  await expect(pantallas.getByRole('listitem', { name: /^Pantalla p05/ })).not.toContainText('Editada a mano');
  await expect(pantallas).toContainText('Lo que edites a mano se conserva al rehacer');
});
