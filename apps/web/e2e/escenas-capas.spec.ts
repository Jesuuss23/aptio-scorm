// HU-1817 · CP-173 y CP-174 · Escenas por capas en el navegador, con el reproductor real de la vista previa: una pantalla
// de contenido con personaje (p03) muestra fondo y plano medio detrás del contenido, al menos dos capas con su animación,
// el personaje delante entrando desde su lado, y pasa axe. Con «reducir movimiento» del sistema las capas se ven quietas.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const URL_VISTA = `/proyectos/${PROYECTO}/vista-previa`;

async function abrir(page: Page, pantalla: string) {
  await page.goto(URL_VISTA);
  await page.getByRole('button', { name: 'Revisión' }).click();
  await page.getByLabel('Ir a la pantalla').selectOption(pantalla);
  const r = page.locator('.vista-previa-reproductor');
  await expect(r.locator(`[data-pantalla="${pantalla}"]`)).toBeVisible();
  return r;
}

/** Nombres de las animaciones CSS de las capas y de lo que va delante en la pantalla visible. */
const animacionesCapas = (page: Page) => page.locator('.vista-previa-reproductor').evaluate((raiz) => {
  const hosts = [raiz, ...raiz.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean) as ShadowRoot[];
  const sel = '.ap-con-capas .ap-capa, .ap-con-capas .ap-medios > *';
  const els = [...raiz.querySelectorAll(sel), ...hosts.flatMap((s) => [...s.querySelectorAll(sel)])];
  return els.flatMap((e) => getComputedStyle(e).animationName.split(',').map((x) => x.trim())).filter((x) => x && x !== 'none');
});

test('una pantalla de contenido se arma por capas animadas, el personaje va delante y pasa axe', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const r = await abrir(page, 'p03');
  const seccion = r.locator('[data-pantalla="p03"]');
  await expect(seccion).toHaveClass(/ap-con-capas/);
  const capas = seccion.locator('.ap-capas');
  await expect(capas).toHaveAttribute('aria-hidden', 'true');
  await expect(capas.locator('.ap-capa')).toHaveCount(2);
  const nombres = await animacionesCapas(page);
  expect(nombres).toEqual(expect.arrayContaining(['ap-capa-fondo', 'ap-capa-medio']));
  expect(nombres.some((n) => n.startsWith('ap-capa-personaje'))).toBe(true);
  // Las capas quedan detrás: no tapan el título ni reciben clics.
  await expect(seccion.getByRole('heading', { level: 2 })).toBeVisible();
  expect(await capas.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  // Con las capas ya quietas, la pantalla pasa axe.
  await page.waitForTimeout(1800);
  const axe = await new AxeBuilder({ page }).include('.vista-previa-reproductor').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

test('con «reducir movimiento» las capas se ven pero quietas, también con el ratón encima', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await simularApi(page, { conSesion: true, conProyectos: true });
  const r = await abrir(page, 'p03');
  const seccion = r.locator('[data-pantalla="p03"]');
  await expect(seccion.locator('.ap-capas .ap-capa')).toHaveCount(2);
  expect(await animacionesCapas(page)).toEqual([]);
  await seccion.hover({ position: { x: 5, y: 5 } });
  await page.mouse.move(400, 300);
  expect(await seccion.evaluate((e) => (e as HTMLElement).style.getPropertyValue('--ap-px'))).toBe('');
});
