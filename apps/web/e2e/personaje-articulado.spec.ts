// HU-1824 · CP-183 a CP-185 · Personaje articulado (ADR-024) en el navegador, con el reproductor real de la vista previa:
// Ana pasa de un gesto a otro según su línea sin saltos (cada cuadro gira poco) y la boca sigue sincronizada con la voz
// (desfase menor a 100 ms). Con «reducir movimiento» cambia de postura sin animar ni mecerse. En el editor, Propiedades
// elige el gesto y lo guarda como retoque.
import { expect, type Page, test } from '@playwright/test';
import { ANA_SVG, cursoLoto, simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const URL_VISTA = `/proyectos/${PROYECTO}/vista-previa`;

type Marca = [number, string];
type PantallaDoc = { id: string; ajustes?: Record<string, unknown>; narracion?: { porIdioma: { es: { recursoAudioId: string; duracionMs: number; bocas: Marca[] } } } };
const FORMAS = ['B', 'D', 'C', 'E', 'A', 'F', 'G', 'H'];
const LINEA = [{ gesto: 'explicar', s: 0 }, { gesto: 'saludar', s: 1 }, { gesto: 'senalar_derecha', s: 2.2 }];

/** Marcas de 4 s: una forma distinta cada 120 ms. */
const MARCAS: Marca[] = [...Array.from({ length: 33 }, (_, i): Marca => [i * 120, FORMAS[i % FORMAS.length]!]), [4000, 'X']];
const bocaEn = (ms: number) => MARCAS.reduce((r, [t, b]) => (t <= ms ? b : r), 'X');

/** LOTO con p03 de 4 s, sus marcas y la línea de gestos de Ana; cada audio es silencio WAV. */
async function conCurso(page: Page) {
  await page.route(`**/api/v1/proyectos/${PROYECTO}/curso`, async (route) => {
    const documento = cursoLoto();
    // Aquí se prueba el botón: la narración no empieza sola (ADR-038).
    Object.assign(documento.navegacion as object, { narracionAutomatica: false });
    const pantallas = (documento.modulos as { capsulas: { pantallas: PantallaDoc[] }[] }[]).flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
    const p03 = pantallas.find((p) => p.id === 'p03')!;
    Object.assign(p03.narracion!.porIdioma.es, { duracionMs: 4000, bocas: MARCAS });
    p03.ajustes = { ...p03.ajustes, 'p03-ana': { gestos: LINEA } };
    const urlsRecursos: Record<string, string> = {};
    for (const p of pantallas) {
      const a = p.narracion?.porIdioma.es;
      if (a?.recursoAudioId) urlsRecursos[a.recursoAudioId] = `${new URL(route.request().url()).origin}/s3-simulado/audio-${a.duracionMs}.wav`;
    }
    await route.fulfill({ json: { id: 'c', proyectoId: PROYECTO, versionEsquema: '0.2.0', version: 1, documento, actualizadoEn: '2026-11-10T10:00:00.000Z', urlsRecursos, svgPersonajes: { 'svg-ana': ANA_SVG } } });
  });
}

type Muestra = { ms: number; angulo: number; gesto: string; boca: string; animaciones: number };

/** En cada cuadro: el tiempo del audio, el giro del brazo derecho, el gesto, la boca y las animaciones del esqueleto. */
const muestrear = (page: Page, duranteMs: number) => page.evaluate(async (durante) => {
  const raiz = [...document.querySelectorAll('*')].map((el) => el.shadowRoot).find((s) => s?.querySelector('.ap-r'))!;
  const audio = raiz.querySelector('audio')!;
  const muestras: Muestra[] = [];
  const fin = performance.now() + durante;
  await new Promise<void>((listo) => {
    const paso = () => {
      const svg = raiz.querySelector('.ap-personaje svg:not(.ap-silueta)');
      const brazo = svg?.querySelector('[id="art_brazo_der"]');
      if (svg && brazo && !audio.paused) {
        const m = /matrix\(([^,]+), ([^,]+)/.exec(getComputedStyle(brazo).transform);
        muestras.push({
          ms: audio.currentTime * 1000, angulo: m ? (Math.atan2(Number(m[2]), Number(m[1])) * 180) / Math.PI : 0, gesto: svg.getAttribute('data-gesto') ?? '',
          boca: svg.getAttribute('data-boca') ?? '', animaciones: [...svg.querySelectorAll('[id^="art_"], [id="cabeza"]')].reduce((n, el) => n + el.getAnimations().length, 0),
        });
      }
      if (performance.now() < fin && !audio.ended) requestAnimationFrame(paso);
      else listo();
    };
    requestAnimationFrame(paso);
  });
  return muestras;
}, duranteMs);

async function abrirP03(page: Page) {
  await conCurso(page);
  await page.goto(URL_VISTA);
  const siguiente = page.getByRole('button', { name: 'Siguiente', exact: true });
  await siguiente.click();
  await siguiente.click();
  const ana = page.locator('[data-pantalla="p03"] .ap-personaje svg:not(.ap-silueta)');
  await expect(ana).toHaveAttribute('data-gesto', 'explicar');
  await expect(ana.locator('[id="esqueleto"]')).toBeVisible();
  await expect(ana.locator('[id="pose_explicando"]')).toBeHidden();
  return ana;
}

test.beforeEach(async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
});

test('CP-183 · Ana pasa de un gesto a otro sin saltos y la boca sigue sincronizada con la voz', async ({ page }) => {
  const ana = await abrirP03(page);
  await page.getByRole('button', { name: 'Escuchar narración' }).click();
  const muestras = await muestrear(page, 3600);
  expect(muestras.length).toBeGreaterThan(60);

  // Los gestos llegan en el orden de la línea, cada uno en su segundo.
  const orden = muestras.map((m) => m.gesto).filter((g, i, a) => g !== a[i - 1]);
  expect(orden).toEqual(['explicar', 'saludar', 'senalar_derecha']);
  const primero = (g: string) => muestras.find((m) => m.gesto === g)!.ms;
  expect(primero('saludar')).toBeGreaterThanOrEqual(1000);
  expect(primero('saludar')).toBeLessThan(1200);
  expect(primero('senalar_derecha')).toBeGreaterThanOrEqual(2200);

  // Sin saltos: el brazo va de −70° a −145° y vuelve a −95° pasando por los ángulos de en medio, poco en cada cuadro.
  const saltos = muestras.slice(1).map((m, i) => Math.abs(m.angulo - muestras[i]!.angulo));
  expect(Math.max(...saltos)).toBeLessThan(35);
  expect(muestras.filter((m) => m.angulo < -80 && m.angulo > -135).length).toBeGreaterThanOrEqual(4);
  expect(muestras.some((m) => Math.abs(m.angulo + 145) < 2)).toBe(true);
  expect(Math.abs(muestras.at(-1)!.angulo + 95)).toBeLessThan(2);

  // La boca sigue a la voz mientras el cuerpo cambia de gesto.
  const desfases = muestras.map(({ ms, boca }) => {
    for (let d = 0; d <= 300; d++) if (bocaEn(ms - d) === boca || bocaEn(ms + d) === boca) return d;
    return Infinity;
  });
  expect(Math.max(...desfases)).toBeLessThan(100);
  expect(new Set(muestras.map((m) => m.boca)).size).toBeGreaterThanOrEqual(6);
  await expect(ana).toHaveAttribute('data-gesto-modo', 'vivo');
});

test('CP-184 · con «reducir movimiento» cambia de postura sin animar ni mecerse, y la boca se sigue moviendo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const ana = await abrirP03(page);
  await expect(ana).toHaveAttribute('data-gesto-modo', 'quieto');
  await page.getByRole('button', { name: 'Escuchar narración' }).click();
  const muestras = await muestrear(page, 2800);
  expect(muestras.map((m) => m.gesto).filter((g, i, a) => g !== a[i - 1])).toEqual(['explicar', 'saludar', 'senalar_derecha']);
  expect(muestras.every((m) => m.animaciones === 0)).toBe(true);
  // Cada cambio de gesto llega de una vez: no hay ángulos de en medio.
  expect(muestras.every((m) => [-70, -145, -95].some((a) => Math.abs(m.angulo - a) < 1))).toBe(true);
  expect(new Set(muestras.map((m) => m.boca)).size).toBeGreaterThanOrEqual(6);
});

test('CP-185 · en el editor, Propiedades elige el gesto de Ana y lo guarda como retoque', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_GRAFICO' });
  const ediciones: unknown[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PATCH' && /\/cursos\/[^/]+\/pantallas\/p03$/.test(r.url())) ediciones.push(r.postDataJSON());
  });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p03`);
  const lienzo = page.getByRole('region', { name: /^Lienzo de la pantalla/ });
  const ana = lienzo.locator('.ap-personaje svg:not(.ap-silueta)');
  await expect(ana).toHaveAttribute('data-gesto', 'explicar');
  // En el editor Ana queda quieta en la postura del gesto.
  await expect(ana).toHaveAttribute('data-gesto-modo', 'quieto');
  await lienzo.locator('.ap-personaje').click();
  const propiedades = page.getByRole('complementary', { name: 'Propiedades' });
  const gesto = propiedades.getByLabel('Gesto');
  await expect(gesto).toHaveValue('');
  await expect(gesto.locator('option')).toHaveCount(14);
  await expect(gesto.locator('option').first()).toHaveText('Según la pose (Explicar)');
  await gesto.selectOption({ label: 'Saludar' });
  await expect(page.getByRole('status').filter({ hasText: 'Cambio guardado.' })).toBeVisible();
  expect(ediciones.at(-1)).toEqual(expect.objectContaining({ ajustes: { 'p03-ana': { gesto: 'saludar' } } }));
  await expect(lienzo.locator('.ap-personaje svg:not(.ap-silueta)')).toHaveAttribute('data-gesto', 'saludar');
  await expect(propiedades.getByLabel('Gesto')).toHaveValue('saludar');
});
