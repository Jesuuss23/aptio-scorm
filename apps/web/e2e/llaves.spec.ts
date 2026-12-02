// HU-1801 · Configuración › Llaves contra la API simulada: una pestaña por sección; cada llave muestra si está guardada,
// si viene del .env o si falta; se guarda una vez (campo de contraseña que se vacía), queda «Guardada ✓» sin mostrarse,
// se prueba y solo se elimina, con confirmación (vuelve la del .env). Todo con el teclado; axe WCAG 2.2 A/AA a 390 y
// 1280 px, sin desborde horizontal.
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
const LLAVE = 'sk-ant-api03-llave-de-prueba-que-no-es-real';

for (const ancho of [1280, 390]) {
  test(`Configuración › Llaves: guardar una vez, nunca ver, probar y solo eliminar (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await simularApi(page, { conSesion: true, rol: 'SUPERADMIN', llavesSitio: { entorno: ['GOOGLE_TTS_API_KEY', 'SMTP_URL'] } });
    await page.goto('/configuracion/llaves');
    await expect(page.getByRole('heading', { level: 1, name: 'Llaves' })).toBeVisible();
    const pestanas = page.getByRole('tablist', { name: 'Secciones de llaves' });
    await expect(pestanas.getByRole('tab')).toHaveText(['IA', 'Pasarelas', 'Facturación', 'CRM', 'Correo', 'Ingreso con Google']);
    await expect(pestanas.getByRole('tab', { name: 'IA' })).toHaveAttribute('aria-selected', 'true');

    const claude = page.getByRole('region', { name: 'Claude (Anthropic)' });
    await expect(claude).toContainText('Sin configurar');
    await expect(claude.getByRole('link', { name: /Conseguir la llave de Claude/ })).toHaveAttribute('href', 'https://console.anthropic.com/settings/keys');
    await expect(page.getByRole('region', { name: 'Google Text-to-Speech' })).toContainText('Desde el servidor (.env)');
    // ADR-014 · ChatGPT (OpenAI) también se configura aquí.
    const chatgpt = page.getByRole('region', { name: 'ChatGPT (OpenAI)' });
    await expect(chatgpt).toContainText('Sin configurar');
    await expect(chatgpt.getByRole('link', { name: /Conseguir la llave de ChatGPT/ })).toHaveAttribute('href', 'https://platform.openai.com/api-keys');
    // ADR-015 · Gemini (Google) también.
    const gemini = page.getByRole('region', { name: 'Gemini (Google)' });
    await expect(gemini).toContainText('Sin configurar');
    await expect(gemini.getByRole('link', { name: /Conseguir la llave de Gemini/ })).toHaveAttribute('href', 'https://aistudio.google.com/app/apikey');
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);

    // Vacía, la alerta; con la llave, «Guardada ✓», sin campo y sin el valor en la página.
    const campo = claude.getByLabel('API key de Claude (Anthropic)', { exact: true });
    await expect(campo).toHaveAttribute('type', 'password');
    await pulsar(page, claude.getByRole('button', { name: 'Guardar la API key de Claude (Anthropic)' }));
    await expect(claude.getByRole('alert')).toContainText('Pega la llave');
    await campo.focus();
    await page.keyboard.type(LLAVE);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Se guardó la API key de Claude (Anthropic)' })).toBeVisible();
    await expect(claude).toContainText('Guardada ✓');
    await expect(claude).toContainText('No se puede ver: solo probar o eliminar.');
    await expect(claude.getByRole('textbox')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(LLAVE);
    expect(await page.locator('input').evaluateAll((l) => l.map((i) => (i as HTMLInputElement).value))).not.toContain(LLAVE);

    // Probar: en modo simulado no sale a la red y queda la última prueba.
    await pulsar(page, claude.getByRole('button', { name: 'Probar Claude (Anthropic)' }));
    await expect(claude.getByRole('status')).toContainText('Modo simulado: no se llamó al proveedor');

    // Eliminar pide confirmación; al cancelar sigue guardada; al confirmar vuelve a «Sin configurar».
    await pulsar(page, claude.getByRole('button', { name: 'Eliminar la API key de Claude (Anthropic)' }));
    await expect(claude.getByRole('button', { name: 'Sí, eliminar la API key de Claude (Anthropic)' })).toBeFocused();
    await pulsar(page, claude.getByRole('button', { name: 'Cancelar' }));
    await expect(claude).toContainText('Guardada ✓');
    await pulsar(page, claude.getByRole('button', { name: 'Eliminar la API key de Claude (Anthropic)' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Se eliminó la API key de Claude (Anthropic)' })).toBeVisible();
    await expect(claude).toContainText('Sin configurar');
    await expect(claude.getByLabel('API key de Claude (Anthropic)', { exact: true })).toBeVisible();

    // Las flechas cambian de sección; en Correo, la URL del SMTP se valida antes de enviar.
    await pestanas.getByRole('tab', { name: 'IA' }).focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await expect(pestanas.getByRole('tab', { name: 'Correo' })).toBeFocused();
    const smtp = page.getByRole('region', { name: 'Servidor SMTP' });
    await expect(smtp).toContainText('Desde el servidor (.env)');
    await smtp.getByLabel('URL del SMTP de Servidor SMTP', { exact: true }).fill('mailpit:1025');
    await pulsar(page, smtp.getByRole('button', { name: /^Guardar/ }));
    await expect(smtp.getByRole('alert')).toContainText('smtp:// o smtps://');
    await page.keyboard.press('End');
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);
  });
}

test('HU-1801 · sin bóveda disponible avisa y no ofrece guardar', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'SUPERADMIN', llavesSitio: { disponible: false } });
  await page.goto('/configuracion/llaves');
  await expect(page.getByRole('status').filter({ hasText: 'todavía no puede guardar llaves' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Guardar/ })).toHaveCount(0);
});

test('HU-1801 · quien no es superadmin no ve Configuración › Llaves', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'ADMINISTRADOR' });
  await page.goto('/configuracion/llaves');
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Llaves' })).toHaveCount(0);
});
