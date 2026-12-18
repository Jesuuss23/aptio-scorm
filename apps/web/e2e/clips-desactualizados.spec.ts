// ADR-033 · CP-373 · Aviso de volver a generar el personaje: cuando cambia el texto o la voz de una pantalla, su clip
// queda «Desactualizado» en Personaje y voz y una alerta dice qué pantalla es y qué hacer. La de otra voz vuelve a estar
// entre las pendientes, con su costo; al pedir su clip nuevo deja de avisar. axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const URL_VOZ = '/proyectos/00000000-0000-4000-8000-000000000701/voz';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const tarjeta = (page: Page) => page.getByRole('region', { name: 'Clips hablados del personaje' });

test('CP-373 · avisa qué personajes hay que volver a generar y deja de avisar al pedir el clip nuevo', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, clipsAvatar: 'con-viejos' });
  await page.goto(URL_VOZ);
  const alerta = tarjeta(page).getByRole('alert');
  await expect(alerta).toContainText('Hay que volver a generar el personaje de 2 pantallas.');
  await expect(alerta.getByRole('listitem')).toHaveText([
    'La voz de p01 se generó de nuevo: vuelve a generar el personaje de esa pantalla.',
    'Cambió el texto que dice el personaje en p30: genera su voz de nuevo y después vuelve a generar el personaje de esa pantalla.',
  ]);
  const hechos = tarjeta(page).getByRole('list', { name: 'Clips hechos' }).getByRole('listitem');
  await expect(hechos).toHaveCount(2);
  await expect(hechos.filter({ hasText: 'Desactualizado' })).toHaveCount(2);
  expect((await new AxeBuilder({ page }).include('main').withTags(REGLAS).analyze()).violations).toEqual([]);

  // Solo p01 tiene su voz lista: es la única pendiente, con su costo.
  await tarjeta(page).getByRole('button', { name: '✦ Hacer los clips de todas las pantallas (1, US$ 2.12)' }).click();
  await tarjeta(page).getByRole('button', { name: 'Sí, hacer 1 clip' }).click();
  await expect(tarjeta(page).getByRole('status').filter({ hasText: 'Se están haciendo 1 clips' })).toBeVisible();
  await expect(alerta).toContainText('Hay que volver a generar el personaje de una pantalla.');
  await expect(alerta.getByRole('listitem')).toHaveText(['Cambió el texto que dice el personaje en p30: genera su voz de nuevo y después vuelve a generar el personaje de esa pantalla.']);
});
