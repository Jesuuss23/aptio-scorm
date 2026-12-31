// HU-1103 · Patrones de navegación (PNT-17, M11, CP-087). Diseño instruccional elige Historias con regla secuencial, la
// marca como preferida del cliente y la prueba: zonas laterales ‹ ›, teclado y botones avanzan; la actividad de p07 y el
// orden no se saltan (RN-11-1, RN-11-4). Clásico, Historias y Mapa se ven bien en escritorio y celular, y PNT-17 y la
// vista previa con cada patrón pasan axe WCAG 2.2 A/AA sin violaciones. Diseño gráfico solo ve la configuración.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { cursoLoto, simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const CURSO = '00000000-0000-4000-8000-000000000990';
const URL_NAVEGACION = `/proyectos/${PROYECTO}/navegacion`;
const URL_VISTA = `/proyectos/${PROYECTO}/vista-previa`;
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const PATRONES = ['clasico', 'historias', 'vertical', 'mapa', 'hub', 'ramificado', 'inmersivo'] as const;

/** GET y PUT de /navegacion sobre la `navegacion` de LOTO, con versión, 409 y el preferido del kit. */
async function simularNavegacion(page: Page) {
  let nav = { ...(cursoLoto().navegacion as Record<string, unknown>) };
  let version = 1;
  let preferido: string | null = null;
  const pedidos: Record<string, unknown>[] = [];
  const respuesta = () => ({ glosario: [], descargables: [], ...nav, version, patronPreferido: preferido, patronPreferidoDelCliente: preferido === nav.patron, hayKit: true });
  await page.route(`**/api/v1/cursos/${CURSO}/navegacion`, (r) => {
    if (r.request().method() === 'PUT') {
      const { version: leida, patronPreferidoDelCliente, ...campos } = r.request().postDataJSON() as Record<string, unknown>;
      pedidos.push({ version: leida, patronPreferidoDelCliente, ...campos });
      if (leida !== version) return r.fulfill({ status: 409, json: { codigo: 'VERSION_CAMBIO', mensaje: 'Otra persona guardó cambios en el curso. Recarga para ver la última versión.' } });
      nav = { ...nav, ...campos };
      version += 1;
      if (patronPreferidoDelCliente) preferido = nav.patron as string;
    }
    return r.fulfill({ json: respuesta() });
  });
  return { pedidos };
}

/**
 * Espera que terminen las animaciones de entrada (también las del Shadow DOM del reproductor): a mitad del fundido de
 * `.ap-entra` el texto tiene menos contraste del real y axe lo marca como color-contrast.
 */
async function auditar(page: Page, zona = 'main') {
  await page.evaluate(async () => {
    for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
    const raices = [document, ...[...document.querySelectorAll('*')].map((el) => el.shadowRoot).filter((s): s is ShadowRoot => Boolean(s))];
    const todas = raices.flatMap((r) => r.getAnimations());
    await Promise.all(todas.filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime))).map((a) => a.finished.catch(() => undefined)));
  });
  const { violations } = await new AxeBuilder({ page }).include(zona).withTags(REGLAS).analyze();
  return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

const reproductor = (page: Page) => page.locator('.vista-previa-reproductor');
const enPantalla = (page: Page, n: number) => expect(page.getByLabel('Seguimiento simulado').getByText(`${n} de 30`, { exact: true })).toBeVisible();
const tarjeta = (page: Page, nombre: string) => page.getByRole('group', { name: 'Patrón de navegación' }).getByRole('button', { name: new RegExp(`^${nombre}`) });

test('CP-087 · Historias + Secuencial: se guarda como preferido y en la prueba avanza con zonas, teclado y botones sin saltar la actividad ni el orden', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const { pedidos } = await simularNavegacion(page);
  await page.goto(`/proyectos/${PROYECTO}`);
  await page.getByRole('link', { name: 'Navegación' }).click();
  await expect(page).toHaveURL(URL_NAVEGACION);
  await expect(page.getByRole('heading', { level: 1, name: 'Navegación' })).toBeVisible();
  // Las 7 tarjetas con su miniatura; LOTO ya pide Historias con actividades obligatorias.
  await expect(page.getByRole('group', { name: 'Patrón de navegación' }).getByRole('button')).toHaveCount(7);
  await expect(page.locator('.patron-tarjeta .patron-miniatura')).toHaveCount(7);
  await expect(tarjeta(page, 'Historias')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('radio', { name: /Libre con actividades obligatorias/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Al volver: preguntar/ })).toBeChecked();
  // SUP-104 · Glosario, ayuda y accesibilidad se encienden como los demás; «✦ Recomendar» y «✦ Crear con IA» (HU-1104) son de quien edita.
  for (const x of ['Temario', 'Glosario', 'Ayuda', 'Accesibilidad']) await expect(page.getByRole('checkbox', { name: x })).toBeEnabled();
  await expect(page.getByText('llega después')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Recomendar|Crear con IA/ })).toHaveCount(2);
  expect(await auditar(page)).toEqual([]);

  // Secuencial y preferido del cliente: se guarda con la versión leída y la tarjeta queda marcada.
  await page.getByRole('radio', { name: /^Secuencial/ }).check();
  await page.getByRole('checkbox', { name: 'Pantalla X de Y' }).check();
  await page.getByRole('checkbox', { name: 'Usar como preferido del cliente' }).check();
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Navegación guardada · versión 2 del curso' })).toBeVisible();
  expect(pedidos).toEqual([{ version: 1, patron: 'historias', modo: 'secuencial', reanudar: 'preguntar', mostrar: ['progreso', 'temario', 'puntos', 'idioma', 'accesibilidad', 'contador'], patronPreferidoDelCliente: true }]);
  await expect(tarjeta(page, 'Historias').getByText('Preferido del cliente')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar navegación' })).toBeDisabled();
  expect(await auditar(page)).toEqual([]);

  // «▶ Probar este patrón» abre la vista previa con Historias y Secuencial.
  await page.getByRole('link', { name: '▶ Probar este patrón' }).click();
  await expect(page).toHaveURL(`${URL_VISTA}?patron=historias&modo=secuencial`);
  await expect(page.getByText('Así se verá en el LMS con el patrón «Historias» y la regla «secuencial».')).toBeVisible();
  const r = reproductor(page);
  await expect(r.locator('.ap-segmentos i')).toHaveCount(30);
  await expect(r.locator('.ap-pie')).toHaveCount(0);
  const siguiente = r.getByRole('button', { name: 'Siguiente' });
  const anterior = r.getByRole('button', { name: 'Anterior' });
  await expect(siguiente).toHaveClass(/ap-zona-der/);
  // Zona derecha, flecha derecha y zona izquierda.
  await siguiente.click();
  await enPantalla(page, 2);
  await r.getByRole('heading', { level: 2 }).press('ArrowRight');
  await enPantalla(page, 3);
  await anterior.click();
  await enPantalla(page, 2);
  await expect(r.locator('.ap-segmentos i.ap-visto')).toHaveCount(3);
  // En orden: desde el temario no se salta más allá de la siguiente de la más lejana.
  await r.getByRole('button', { name: 'Temario' }).click();
  const temario = r.getByRole('navigation', { name: 'Temario' });
  await expect(temario.getByRole('button', { name: /^4\. / })).toBeEnabled();
  await expect(temario.getByRole('button', { name: /^5\. .*bloqueada$/ })).toBeDisabled();
  await temario.getByRole('button', { name: 'Cerrar' }).click();
  for (let n = 3; n <= 7; n++) {
    await siguiente.click();
    await enPantalla(page, n);
  }
  // La actividad de p07 no se salta por ningún camino y se dice por qué (RN-11-4).
  await expect(siguiente).toBeDisabled();
  await expect(siguiente).toHaveAccessibleDescription('Completa la actividad para continuar');
  await expect(r.getByRole('status').filter({ hasText: 'Completa la actividad para continuar' })).toBeVisible();
  await r.getByRole('heading', { level: 2 }).press('ArrowRight');
  await enPantalla(page, 7);
  expect(await auditar(page)).toEqual([]);
  await expect(page.getByText('Probando sin guardar.')).toBeVisible();
});

for (const [dispositivo, ancho] of [['Escritorio', 1024], ['Celular', 360]] as const) {
  test(`Clásico, Historias y Mapa se ven y se recorren en ${dispositivo.toLowerCase()} sin desbordar`, async ({ page }) => {
    await simularApi(page, { conSesion: true, conProyectos: true });
    for (const patron of ['clasico', 'historias', 'mapa'] as const) {
      await page.goto(`${URL_VISTA}?patron=${patron}`);
      await page.getByRole('button', { name: dispositivo, exact: true }).click();
      const r = reproductor(page);
      await expect(r.locator(`[data-patron="${patron}"]`)).toBeVisible();
      expect((await r.boundingBox())!.width).toBeLessThanOrEqual(ancho);
      if (patron === 'mapa') {
        // Tres estaciones (una por sección de LOTO); la segunda espera las actividades de la primera.
        await expect(r.getByRole('heading', { level: 2, name: 'Tu ruta de misiones' })).toBeVisible();
        await expect(r.getByRole('button', { name: /^Misión \d:/ })).toHaveCount(3);
        await expect(r.getByRole('button', { name: /^Misión 2:.*bloqueada$/ })).toBeDisabled();
        await r.getByRole('button', { name: /^Misión 1:/ }).click();
        await enPantalla(page, 1);
        await r.getByRole('button', { name: 'Siguiente' }).click();
        await enPantalla(page, 2);
        await r.getByRole('button', { name: 'Mapa', exact: true }).click();
        await expect(r.getByRole('button', { name: /^Misión 1: Bloqueo y etiquetado ?, 2 de 11 pantallas/ })).toBeVisible();
      } else {
        await enPantalla(page, 1);
        await r.getByRole('button', { name: 'Siguiente' }).click();
        await enPantalla(page, 2);
      }
      const sinDesborde = await r.evaluate((el) => {
        const raiz = el.shadowRoot!.querySelector('.ap-r')!;
        return raiz.scrollWidth <= raiz.clientWidth;
      });
      expect(sinDesborde, patron).toBe(true);
    }
  });
}

test('la vista previa con cada uno de los 7 patrones pasa axe WCAG 2.2 A/AA', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const resultados: Record<string, string[]> = {};
  for (const patron of PATRONES) {
    await page.goto(`${URL_VISTA}?patron=${patron}`);
    await expect(reproductor(page).locator(`[data-patron="${patron}"]`)).toBeVisible();
    resultados[patron] = await auditar(page);
  }
  expect(resultados).toEqual(Object.fromEntries(PATRONES.map((p) => [p, []])));
});

test('ADR-038 · CP-434 · la narración empieza sola salvo que se apague en Navegación', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const { pedidos } = await simularNavegacion(page);
  await page.goto(URL_NAVEGACION);
  const sola = page.getByRole('group', { name: 'Narración' }).getByRole('checkbox', { name: /Empezar sola en cada pantalla/ });
  await expect(sola).toBeChecked();
  await sola.uncheck();
  expect(await auditar(page)).toEqual([]);
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect.poll(() => pedidos.at(-1)).toMatchObject({ narracionAutomatica: false });
});

test('ADR-029 · CP-329 · «Saludar con el nombre» se enciende y se guarda con la navegación', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const { pedidos } = await simularNavegacion(page);
  await page.goto(URL_NAVEGACION);
  const saludo = page.getByRole('group', { name: 'Saludo' }).getByRole('checkbox', { name: /Saludar con el nombre/ });
  await expect(saludo).not.toBeChecked();
  await saludo.check();
  expect(await auditar(page)).toEqual([]);
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Navegación guardada' })).toBeVisible();
  expect(pedidos.at(-1)).toMatchObject({ saludarConNombre: true });
  // SUP-469 · CP-384 · «Pedir el nombre al participante» se guarda aparte.
  const pedir = page.getByRole('group', { name: 'Saludo' }).getByRole('checkbox', { name: /Pedir el nombre al participante/ });
  await expect(pedir).not.toBeChecked();
  await pedir.check();
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect.poll(() => pedidos.at(-1)).toMatchObject({ pedirNombre: true });
  await page.reload();
  await expect(page.getByRole('group', { name: 'Saludo' }).getByRole('checkbox', { name: /Saludar con el nombre/ })).toBeChecked();
});

test('SUP-104 · con Glosario encendido se escriben los términos en los dos idiomas y se guardan con la navegación', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const { pedidos } = await simularNavegacion(page);
  await page.goto(URL_NAVEGACION);
  await expect(page.getByRole('group', { name: 'Términos del glosario' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Glosario' }).check();
  await page.getByRole('checkbox', { name: 'Ayuda' }).check();
  const editor = page.getByRole('group', { name: 'Términos del glosario' });
  await expect(editor).toBeVisible();
  await editor.getByRole('button', { name: '+ Agregar término' }).click();
  await editor.getByRole('button', { name: '+ Agregar término' }).click();
  // El proyecto es bilingüe: cada término lleva su texto y su definición en español e inglés.
  const campo = (nombre: string, i: number) => editor.locator('.termino-glosario').nth(i).getByLabel(nombre, { exact: true });
  // Un término a medio escribir no se guarda: se avisa cuál falta.
  await campo('Término en español', 0).fill('Bloqueo');
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect(page.getByRole('alert')).toContainText('Completa el término 1 del glosario: texto y definición en español e inglés');
  expect(pedidos).toHaveLength(0);
  await campo('Definición en español', 0).fill('Dispositivo que impide liberar la energía.');
  await campo('Término en inglés', 0).fill('Lockout');
  await campo('Definición en inglés', 0).fill('Device that prevents energy release.');
  await campo('Término en español', 1).fill('Energía cero');
  await campo('Definición en español', 1).fill('Estado verificado sin energía peligrosa.');
  await campo('Término en inglés', 1).fill('Zero energy');
  await campo('Definición en inglés', 1).fill('Verified state with no hazardous energy.');
  expect(await auditar(page)).toEqual([]);
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Navegación guardada' })).toBeVisible();
  expect(pedidos.at(-1)).toMatchObject({
    mostrar: expect.arrayContaining(['glosario', 'ayuda']),
    glosario: [
      { id: 'bloqueo', termino: { es: 'Bloqueo', en: 'Lockout' }, definicion: { es: 'Dispositivo que impide liberar la energía.', en: 'Device that prevents energy release.' } },
      { id: 'energia-cero', termino: { es: 'Energía cero', en: 'Zero energy' }, definicion: { es: 'Estado verificado sin energía peligrosa.', en: 'Verified state with no hazardous energy.' } },
    ],
  });
  // Quitar un término y guardar manda el glosario sin él.
  await editor.getByRole('button', { name: 'Quitar el término 1 «Bloqueo»' }).click();
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect.poll(() => (pedidos.at(-1)?.glosario as unknown[] | undefined)?.length).toBe(1);
});

test('CP-309 · con Recursos descargables encendido se sube un PDF con su título y se guarda con la navegación', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const { pedidos } = await simularNavegacion(page);
  await page.goto(URL_NAVEGACION);
  await expect(page.getByRole('group', { name: 'Recursos descargables' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Recursos descargables' }).check();
  const editor = page.getByRole('group', { name: 'Recursos descargables' });
  await expect(editor).toContainText('Sin recursos: el botón «Recursos» no aparece en el curso.');
  // Solo PDF.
  await editor.getByLabel('Archivo PDF del recurso').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(editor.getByRole('alert')).toHaveText('Sube un archivo PDF');
  await editor.getByLabel('Archivo PDF del recurso').setInputFiles({ name: 'Guía LOTO.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(editor.getByLabel('Título del recurso 1 en español')).toHaveValue('Guía LOTO');
  await editor.getByLabel('Título del recurso 1 en español').fill('Guía de bloqueo y etiquetado');
  await editor.getByLabel('Título del recurso 1 en inglés').fill('Lockout and tagout guide');
  expect(await auditar(page)).toEqual([]);
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Navegación guardada' })).toBeVisible();
  expect(pedidos.at(-1)).toMatchObject({
    mostrar: expect.arrayContaining(['recursos']),
    descargables: [{ id: 'guia-loto', recursoId: expect.any(String), titulo: { es: 'Guía de bloqueo y etiquetado', en: 'Lockout and tagout guide' } }],
  });
  // Quitarlo y guardar manda la lista vacía.
  await editor.getByRole('button', { name: 'Quitar el recurso 1' }).click();
  await page.getByRole('button', { name: 'Guardar navegación' }).click();
  await expect.poll(() => (pedidos.at(-1)?.descargables as unknown[] | undefined)?.length).toBe(0);
});

test('diseño gráfico ve la navegación sin poder cambiarla', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_GRAFICO' });
  await simularNavegacion(page);
  await page.goto(URL_NAVEGACION);
  await expect(page.getByText('Solo lectura: administración y diseño instruccional cambian la navegación.')).toBeVisible();
  await expect(tarjeta(page, 'Mapa de misiones')).toBeDisabled();
  await expect(page.getByRole('radio', { name: /^Secuencial/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Guardar navegación' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Recomendar|Crear con IA/ })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Describe un patrón' })).toHaveCount(0);
  // Probar sí se puede.
  await expect(page.getByRole('link', { name: '▶ Probar este patrón' })).toBeVisible();
  expect(await auditar(page)).toEqual([]);
});
