// HU-1825 · CP-187 y CP-188 · Gestos según el contenido (IA-23) en el editor y en la vista previa. En la línea de tiempo,
// «✦ Gestos según la narración» pide la línea a la IA, que se ve en la pista «Gestos» y en la franja; Aplicar la
// guarda y el equipo la ajusta en la pista (flechas, Supr, cambiar el gesto) con Ctrl+Z para volver. En la vista
// previa, Ana advierte desde «Ojo» y señala el dato clave cuando la voz dice «energía», hacia el lado donde quedó.
import AxeBuilder from '@axe-core/playwright';
import { lineaGestos, type SalidaGestos } from '@aptio/schema/gestos';
import { marcasDePantalla, type PantallaAnimable } from '@aptio/schema/animacion';
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { ANA_SVG, cursoLoto, simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const linea = (page: Page) => page.getByRole('region', { name: 'Línea de tiempo' });
const pista = (page: Page) => linea(page).getByRole('group', { name: 'Gestos de Ana' });
const chips = (page: Page) => pista(page).locator('.lt-gesto');
const SALIDA = JSON.parse(readFileSync(new URL('../../../packages/ai/casos/loto/salidas/X-IA-23-gestos-p04.json', import.meta.url), 'utf8')) as SalidaGestos;

type PantallaDoc = PantallaAnimable & { ajustes?: Record<string, unknown>; narracion?: { porIdioma: { es: { recursoAudioId: string; duracionMs: number } } } };

test.beforeEach(async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'PRODUCTOR' });
});

test('CP-187 · la IA propone los gestos de Ana en p04; se ven en la pista, se aplican y el equipo los ajusta', async ({ page }) => {
  const ediciones: { ajustes?: Record<string, { gestos?: { gesto: string; s: number; hacia?: string; palabra?: number }[] }> }[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PATCH' && /\/cursos\/[^/]+\/pantallas\/p04$/.test(r.url())) ediciones.push(r.postDataJSON());
  });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p04`);
  await page.waitForLoadState('networkidle');
  await linea(page).scrollIntoViewIfNeeded();
  await expect(pista(page)).toContainText('Sin gestos');
  const pedir = linea(page).getByRole('button', { name: /Gestos según la narración|Pensando gestos/ });
  const franja = linea(page).getByRole('region', { name: 'Propuesta: gestos según la narración' });

  await pedir.click();
  await expect(franja).toBeVisible({ timeout: 10_000 });
  await expect(franja.getByRole('listitem')).toHaveCount(5);
  await expect(franja.getByRole('listitem').nth(0)).toContainText('Advertir: con «Ojo:»');
  await expect(franja.getByRole('listitem').nth(1)).toContainText('Señalar «Dato clave · Apagado ≠ energía cero»: con «energía»');
  await expect(pedir).toBeDisabled();
  // Antes de aplicar: la pista muestra la línea propuesta, sin editarla.
  await expect(chips(page)).toHaveCount(5);
  await expect(chips(page).nth(1)).toHaveClass(/propuesta/);
  await expect(chips(page).nth(1)).toHaveText('Señalar');
  await expect(chips(page).nth(1)).toHaveAttribute('aria-label', 'Señalar → Dato clave · Apagado ≠ energía cero: empieza a los 1,7 s');

  await franja.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gestos aplicados' })).toBeVisible();
  await expect(franja).toBeHidden();
  await expect(chips(page).nth(1)).not.toHaveClass(/propuesta/);
  await expect(page.locator('.editor-guardado')).not.toHaveText('Guardando…');

  // Flechas: el señalamiento empieza 0,1 s después y olvida su palabra.
  await chips(page).nth(1).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => ediciones.at(-1)?.ajustes?.['p04-ana']?.gestos?.[1]).toEqual({ gesto: 'senalar_derecha', s: 1.79, hacia: 'p04-dato-grande' });
  await expect(page.locator('.editor-guardado')).not.toHaveText('Guardando…');

  // Elegir un gesto abre su edición: se cambia por otro del catálogo.
  await chips(page).nth(2).click();
  const elegido = linea(page).getByRole('group', { name: 'Gesto elegido' });
  await expect(elegido.getByLabel('Gesto')).toHaveValue('explicar');
  await elegido.getByLabel('Gesto').selectOption({ label: 'Enumerar' });
  await expect.poll(() => ediciones.at(-1)?.ajustes?.['p04-ana']?.gestos?.[2]?.gesto).toBe('enumerar');
  await expect(page.locator('.editor-guardado')).not.toHaveText('Guardando…');

  // Supr quita el último gesto.
  await chips(page).nth(4).focus();
  await page.keyboard.press('Delete');
  await expect(chips(page)).toHaveCount(4);
  await expect.poll(() => ediciones.at(-1)?.ajustes?.['p04-ana']?.gestos?.map((g) => g.gesto)).toEqual(['advertir', 'senalar_derecha', 'enumerar', 'senalar_derecha']);
  await expect(page.locator('.editor-guardado')).not.toHaveText('Guardando…');

  // Ctrl+Z vuelve el último gesto.
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+z');
  await expect(chips(page)).toHaveCount(5);

  const axe = await new AxeBuilder({ page }).include('[data-pista="gestos"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});

/** LOTO con la línea de gestos de IA-23 aplicada a Ana en p04; cada audio es silencio WAV. */
async function conGestos(page: Page) {
  await page.route(`**/api/v1/proyectos/${PROYECTO}/curso`, async (route) => {
    const documento = cursoLoto();
    // Aquí se prueba el botón: la narración no empieza sola (ADR-038).
    Object.assign(documento.navegacion as object, { narracionAutomatica: false });
    const pantallas = (documento.modulos as { capsulas: { pantallas: PantallaDoc[] }[] }[]).flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
    const p04 = pantallas.find((p) => p.id === 'p04')!;
    p04.ajustes = { ...p04.ajustes, 'p04-ana': { gestos: lineaGestos(SALIDA, marcasDePantalla(p04)) } };
    const urlsRecursos: Record<string, string> = {};
    for (const p of pantallas) {
      const a = p.narracion?.porIdioma.es;
      if (a?.recursoAudioId) urlsRecursos[a.recursoAudioId] = `${new URL(route.request().url()).origin}/s3-simulado/audio-${a.duracionMs}.wav`;
    }
    await route.fulfill({ json: { id: 'c', proyectoId: PROYECTO, versionEsquema: '0.2.0', version: 1, documento, actualizadoEn: '2026-11-10T10:00:00.000Z', urlsRecursos, svgPersonajes: { 'svg-ana': ANA_SVG } } });
  });
}

test('CP-188 · en la vista previa Ana advierte desde «Ojo» y señala el dato cuando la voz dice «energía», hacia donde quedó', async ({ page }) => {
  await conGestos(page);
  await page.goto(`/proyectos/${PROYECTO}/vista-previa`);
  const siguiente = page.getByRole('button', { name: 'Siguiente', exact: true });
  for (let i = 0; i < 3; i++) await siguiente.click();
  const ana = page.locator('[data-pantalla="p04"] .ap-personaje svg:not(.ap-silueta)');
  await expect(ana).toHaveAttribute('data-gesto', 'advertir');
  await page.getByRole('button', { name: 'Escuchar narración' }).click();

  // En cada cuadro: el segundo del audio, el gesto y de qué lado quedan el dato y el texto respecto de Ana, con la misma
  // regla del reproductor (si quedan casi encima o debajo, hacia el centro: Ana está del lado derecho).
  const muestras = await page.evaluate(async () => {
    const raiz = [...document.querySelectorAll('*')].map((el) => el.shadowRoot).find((s) => s?.querySelector('.ap-r'))!;
    const audio = raiz.querySelector('audio')!;
    const caja = (id: string) => raiz.querySelector(`[data-bloque="${id}"]`)!.getBoundingClientRect();
    const lado = (id: string) => {
      const a = caja(id);
      const b = caja('p04-ana');
      const dx = a.left + a.width / 2 - (b.left + b.width / 2);
      if (Math.abs(dx) < b.width * 0.25) return 'senalar_izquierda';
      return dx < 0 ? 'senalar_izquierda' : 'senalar_derecha';
    };
    const lista: { ms: number; gesto: string; dato: string; texto: string }[] = [];
    await new Promise<void>((listo) => {
      const fin = performance.now() + 4200;
      const paso = () => {
        const svg = raiz.querySelector('[data-pantalla="p04"] .ap-personaje svg:not(.ap-silueta)');
        if (svg && !audio.paused) lista.push({ ms: audio.currentTime * 1000, gesto: svg.getAttribute('data-gesto') ?? '', dato: lado('p04-dato-grande'), texto: lado('p04-texto') });
        if (performance.now() < fin && !audio.ended) requestAnimationFrame(paso);
        else listo();
      };
      requestAnimationFrame(paso);
    });
    return lista;
  });
  const cambios = muestras.filter((m, i) => m.gesto !== muestras[i - 1]?.gesto);
  expect(cambios.map((m) => m.gesto).slice(0, 4)).toEqual(['advertir', cambios[1]!.dato, 'explicar', cambios[3]!.texto]);
  expect(cambios[1]!.gesto).toMatch(/^senalar_/);
  // Señala cuando suena «energía» (1,69 s): no antes, y a menos de un cuadro y medio del reloj.
  const senala = cambios[1]!.ms;
  expect(senala).toBeGreaterThanOrEqual(1690);
  expect(senala).toBeLessThan(1690 + 150);
});
