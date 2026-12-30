// HU-1820 · CP-171 y CP-172 · Microinteracciones en el navegador, con el reproductor real de la vista previa: al comprobar la clasificación
// (INT-02, p10) cada ficha responde con su animación de acierto o de error, el resultado cuenta hasta su cifra y la
// actividad pasa axe con la respuesta ya mostrada. Con «reducir movimiento» del sistema no corre ninguna animación y la
// cifra aparece de una vez.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const URL_VISTA = `/proyectos/${PROYECTO}/vista-previa`;

/** Abre p10 (clasificar) en revisión, deja cada elemento en el primer grupo y comprueba. */
async function comprobarClasificacion(page: Page) {
  await page.goto(URL_VISTA);
  await page.getByRole('button', { name: 'Revisión' }).click();
  await page.getByLabel('Ir a la pantalla').selectOption('p10');
  const r = page.locator('.vista-previa-reproductor');
  const primerGrupo = r.locator('.ap-grupo').first();
  await expect(primerGrupo).toBeVisible();
  while (await r.locator('.ap-elemento').count()) await primerGrupo.click();
  await r.getByRole('button', { name: 'Comprobar' }).click();
  return r;
}

/** Nombres de las animaciones CSS que corren (o acaban de correr) en los elementos de un selector. */
const animaciones = (page: Page, selector: string) => page.locator('.vista-previa-reproductor').evaluate((raiz, sel) => {
  const hosts = [raiz, ...raiz.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean) as ShadowRoot[];
  const els = [...raiz.querySelectorAll(sel), ...hosts.flatMap((s) => [...s.querySelectorAll(sel)])];
  return [...new Set(els.flatMap((e) => getComputedStyle(e).animationName.split(',').map((x) => x.trim())))].filter((x) => x && x !== 'none');
}, selector);

test('al comprobar, aciertos y errores se animan, la cifra cuenta hasta el resultado y pasa axe', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const r = await comprobarClasificacion(page);
  const texto = r.locator('.ap-resultado-texto');
  await expect(texto).toContainText(/Resultado: \d+ %$/);
  const puntaje = Number((await texto.textContent())!.match(/\d+/)![0]);
  // Al dejar todo en el primer grupo hay aciertos y errores.
  expect(await animaciones(page, '.ap-acierto')).toContain('ap-pop');
  expect(await animaciones(page, '.ap-error')).toContain('ap-sacudir');
  expect(await animaciones(page, '.ap-marca.ap-bien')).toContain('ap-pop');
  expect(await animaciones(page, '.ap-marca.ap-mal')).toContain('ap-sacudir');
  // La cifra decorativa termina en el mismo puntaje que dice el texto.
  const cifra = r.locator('.ap-cifra');
  await expect(cifra).toHaveAttribute('aria-hidden', 'true');
  await expect(cifra).toHaveText(`${puntaje} %`);
  // Con las animaciones terminadas, la actividad respondida pasa axe.
  await page.waitForTimeout(800);
  const axe = await new AxeBuilder({ page }).include('.vista-previa-reproductor').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

test('con «reducir movimiento» no corre ninguna animación y la cifra aparece de una vez', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await simularApi(page, { conSesion: true, conProyectos: true });
  const r = await comprobarClasificacion(page);
  const texto = r.locator('.ap-resultado-texto');
  await expect(texto).toContainText(/Resultado: \d+ %$/);
  const puntaje = Number((await texto.textContent())!.match(/\d+/)![0]);
  expect(await animaciones(page, '.ap-acierto, .ap-error, .ap-marca, .ap-resultado, .ap-estrella')).toEqual([]);
  await expect(r.locator('.ap-cifra')).toHaveText(`${puntaje} %`, { timeout: 100 });
});
