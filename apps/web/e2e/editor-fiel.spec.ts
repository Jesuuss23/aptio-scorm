// SUP-492 · CP-436 · El editor y Revisión muestran la pantalla como el paquete: el mismo lienzo escalado, con cada elemento en
// el mismo lugar que en la vista previa, sin barras de desplazamiento, con ilustración de fondo, escena del kit y actividad.
import { expect, type Locator, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const lienzoEditor = (page: Page) => page.locator('.revision-reproductor');

/** Dónde está cada elemento y con qué letra, en % del lienzo dibujado. */
const medidas = (raiz: Locator) => raiz.locator('.ap-lienzo').evaluate((lienzo) => {
  const l = lienzo.getBoundingClientRect();
  return Object.fromEntries([...lienzo.querySelectorAll<HTMLElement>('[data-bloque]')].map((el) => {
    const r = el.getBoundingClientRect();
    return [el.dataset.bloque!, [(r.left - l.left) / l.width, (r.top - l.top) / l.height, r.width / l.width, r.height / l.height].map((v) => Math.round(v * 1000) / 10)];
  }));
});

test('CP-436 · la pantalla se ve igual en el editor, en Revisión y en la vista previa', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1920, height: 1000 });
  await simularApi(page, {
    conSesion: true, conProyectos: true, rol: 'PRODUCTOR', escenasKit: true, movimiento: 'listo', fondoP05: true,
    navegacionCurso: () => ({ patron: 'clasico', modo: 'libre', mostrar: ['progreso', 'temario'] }),
  });
  const previa = page.locator('.vista-previa-reproductor');
  for (const id of ['p01', 'p05', 'p07', 'p09', 'p24']) {
    await page.goto(`/proyectos/${PROYECTO}/vista-previa`);
    await page.getByRole('button', { name: 'Revisión' }).click();
    await page.getByLabel('Ir a la pantalla').selectOption(id);
    await expect(previa.locator(`[data-pantalla="${id}"]`)).toBeVisible();
    // Las entradas de los elementos terminan antes de medir.
    await page.waitForTimeout(2500);
    const real = await medidas(previa);
    await page.screenshot({ path: test.info().outputPath(`previa-${id}.png`) });
    expect(Object.keys(real).length).toBeGreaterThan(0);

    for (const ruta of [`editor?pantalla=${id}`, `revision?pantalla=${id}`]) {
      await page.goto(`/proyectos/${PROYECTO}/${ruta}`);
      const lienzo = lienzoEditor(page);
      await expect(lienzo.locator(`[data-escenario] [data-pantalla="${id}"]`)).toBeVisible();
      await expect.poll(async () => {
        const visto = await medidas(lienzo);
        return Object.entries(real).filter(([b, m]) => m.some((v, i) => Math.abs(v - (visto[b]?.[i] ?? 999)) > 3)).map(([b, m]) => `${ruta} ${b}: ${m.join()} / ${visto[b]?.join()}`);
      }, { timeout: 8000 }).toEqual([]);
      await page.screenshot({ path: test.info().outputPath(`${ruta.split('?')[0]}-${id}.png`) });
      expect(await lienzo.locator('.ap-escena').evaluate((el) => [el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth])).toEqual([0, 0]);
    }
  }
});
