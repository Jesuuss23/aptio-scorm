// HU-2015 (ADR-025) · Clips hablados del personaje en Personaje y voz (CP-264): sin la ficha aprobada la tarjeta lo
// explica y no deja pedir; con ella se elige la pantalla, se ve el costo antes, un clip de más de 30 s pide confirmarlo,
// y el clip pedido pasa de «Haciéndose» a «Listo» con su video y su póster. axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const URL_VOZ = '/proyectos/00000000-0000-4000-8000-000000000701/voz';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const tarjeta = (page: Page) => page.getByRole('region', { name: 'Clips hablados del personaje' });

test.describe('clips hablados del personaje (HU-2015)', () => {
  test('CP-264 · sin la ficha del personaje aprobada no se pueden pedir clips', async ({ page }) => {
    await simularApi(page, { conSesion: true, conProyectos: true, clipsAvatar: 'sin-ficha' });
    await page.goto(URL_VOZ);
    await expect(tarjeta(page).getByRole('note')).toHaveText('El kit del cliente no tiene la ficha del personaje aprobada. Hasta entonces no se pueden hacer clips.');
    await expect(tarjeta(page).getByRole('button', { name: /Hacer el clip hablado/ })).toHaveCount(0);
  });

  test('CP-264 · con el costo a la vista, el clip largo pide confirmación y el pedido queda listo en su pantalla', async ({ page }) => {
    await simularApi(page, { conSesion: true, conProyectos: true, clipsAvatar: 'con-ficha' });
    const pedidos: unknown[] = [];
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/clips-avatar')) pedidos.push(r.postDataJSON()); });
    await page.goto(URL_VOZ);
    const boton = tarjeta(page).getByRole('button', { name: /Hacer el clip hablado/ });
    await expect(boton).toBeDisabled();

    // Más de 30 s: el costo se ve y hay que confirmarlo.
    await tarjeta(page).getByRole('combobox', { name: 'Pantalla del clip' }).selectOption('p30');
    await expect(tarjeta(page).getByText('34.0 s con Kling Avatar v2 Pro: unos US$ 3.91 (US$ 0.115 por segundo, según el nivel de calidad).')).toBeVisible();
    await expect(boton).toBeDisabled();
    await tarjeta(page).getByRole('checkbox', { name: 'Confirmo el costo: el clip pasa de 30 s' }).check();
    await expect(boton).toBeEnabled();

    // La bienvenida (18,4 s) no pide confirmación.
    await tarjeta(page).getByRole('combobox', { name: 'Pantalla del clip' }).selectOption('p01');
    await expect(tarjeta(page).getByRole('checkbox')).toHaveCount(0);
    await expect(boton).toHaveText('✦ Hacer el clip hablado (US$ 2.12)');
    await boton.click();
    expect(pedidos).toEqual([{ pantallaId: 'p01' }]);
    await expect(tarjeta(page).getByText('Se está haciendo el clip de p01. Tarda unos minutos: puedes seguir trabajando.')).toBeVisible();
    const clip = tarjeta(page).getByRole('list', { name: 'Clips hechos' }).getByRole('listitem');
    await expect(clip).toHaveCount(1);
    await expect(clip.getByText('Listo')).toBeVisible({ timeout: 10_000 });
    await expect(clip.locator('video[aria-label="Clip hablado de p01"]')).toHaveAttribute('poster', /^data:image\/svg/);
    await expect(clip.getByText('Costó US$ 2.12 · 1484 KB. Ya está en la pantalla p01.')).toBeVisible();

    const axe = await new AxeBuilder({ page }).include('.clips-avatar').withTags(REGLAS).analyze();
    expect(axe.violations).toEqual([]);
  });
});
