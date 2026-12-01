// SUP-367 · Configuración › Superadmins contra la API simulada: el superadmin invita a otro (validación antes de enviar,
// correo repetido), reenvía la invitación, desactiva con confirmación (al cancelar sigue activo) y reactiva. Para sí mismo
// no ofrece desactivar. Todo con el teclado; axe WCAG 2.2 A/AA a 390 y 1280 px, sin desborde horizontal.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const sinViolaciones = async (page: Page) => {
  const axe = await new AxeBuilder({ page }).include('main').withTags(REGLAS).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
};
const sinDesbordeHorizontal = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const pulsar = async (page: Page, control: Locator) => { await expect(control).toBeEnabled(); await control.focus(); await page.keyboard.press('Enter'); };

for (const ancho of [1280, 390]) {
  test(`Configuración › Superadmins: invitar, reenviar, desactivar y reactivar (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await simularApi(page, { conSesion: true, rol: 'SUPERADMIN' });
    await page.goto('/configuracion/superadmins');
    await expect(page.getByRole('heading', { level: 1, name: 'Superadmins' })).toBeVisible();
    const lista = page.getByRole('list').filter({ has: page.getByRole('listitem', { name: /Operaciones Plataforma/ }) });
    const yo = lista.getByRole('listitem', { name: /\(tú\)/ });
    await expect(yo).toContainText('Activo');
    await expect(yo.getByRole('button')).toHaveCount(0);
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);

    // Vacío, la alerta; con el correo de otro usuario, 409; con datos nuevos, queda invitado.
    const form = page.getByRole('form', { name: 'Invitar a un superadmin' });
    await pulsar(page, form.getByRole('button', { name: 'Enviar invitación' }));
    await expect(form.getByRole('alert')).toContainText('Escribe su nombre');
    await expect(form.getByRole('alert')).toContainText('Escribe un correo válido');
    await form.getByLabel('Nombre').focus();
    await page.keyboard.type('Ana Comercial');
    await page.keyboard.press('Tab');
    await page.keyboard.type('admin@aulaseducativas.test');
    await page.keyboard.press('Enter');
    await expect(form.getByRole('alert')).toContainText('Ya existe un usuario con ese correo');
    await form.getByLabel('Correo').fill('ana@aulaseducativas.test');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Se invitó a Ana Comercial. Le enviamos el enlace a ana@aulaseducativas.test.' })).toBeVisible();
    await expect(form.getByLabel('Nombre')).toHaveValue('');
    const ana = lista.getByRole('listitem', { name: /Ana Comercial/ });
    await expect(ana).toContainText('Invitado: falta crear la clave');
    await expect(ana).toContainText('Todavía no ingresa.');

    await pulsar(page, ana.getByRole('button', { name: 'Reenviar invitación a Ana Comercial' }));
    await expect(page.getByRole('status').filter({ hasText: 'Se reenvió la invitación a ana@aulaseducativas.test.' })).toBeVisible();

    // Desactivar pide confirmación; al cancelar sigue activo; al confirmar queda desactivado y se puede reactivar.
    const otro = lista.getByRole('listitem', { name: /Operaciones Plataforma/ });
    await expect(otro).toContainText('Autenticador ✓');
    await pulsar(page, otro.getByRole('button', { name: 'Desactivar a Operaciones Plataforma' }));
    await expect(otro.getByRole('button', { name: 'Sí, desactivar a Operaciones Plataforma' })).toBeFocused();
    await pulsar(page, otro.getByRole('button', { name: 'Cancelar' }));
    await expect(otro).toContainText('Activo');
    await pulsar(page, otro.getByRole('button', { name: 'Desactivar a Operaciones Plataforma' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Se desactivó a Operaciones Plataforma.' })).toBeVisible();
    await expect(otro).toContainText('Desactivado');
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);
    await pulsar(page, otro.getByRole('button', { name: 'Reactivar a Operaciones Plataforma' }));
    await expect(page.getByRole('status').filter({ hasText: 'Se reactivó a Operaciones Plataforma.' })).toBeVisible();
    await expect(otro).toContainText('Activo');
  });
}

test('SUP-367 · quien no es superadmin no ve Configuración › Superadmins', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'ADMINISTRADOR' });
  await page.goto('/configuracion/superadmins');
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Superadmins' })).toHaveCount(0);
});
