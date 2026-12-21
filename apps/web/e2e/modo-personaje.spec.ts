// ADR-027 · El modo del personaje en el kit (CP-290) y los clips de todas las pantallas (CP-291). Con la ficha del
// personaje del cliente aprobada se elige «Personaje del cliente en video», con su costo por minuto y la zona del
// contenido; en Personaje y voz se piden los clips que faltan con el costo total confirmado. axe WCAG 2.2 A/AA.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

/** Guarda el personaje del cliente, genera su ficha y la aprueba. */
async function personajeAprobado(page: Page) {
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Personaje propio del cliente');
  const bloque = page.getByRole('group', { name: 'Personaje del cliente' });
  await bloque.getByRole('button', { name: 'Agregar personaje del cliente' }).click();
  await bloque.getByLabel('Nombre del personaje').fill('Presentadora');
  await bloque.getByLabel('Rasgos fijos (en inglés)').fill('Same woman: dark wavy hair, beige blazer.');
  await bloque.getByLabel('Archivo de la imagen del personaje').setInputFiles({ name: 'frente.png', mimeType: 'image/png', buffer: PNG });
  await bloque.getByLabel('Titular (quién es dueño del personaje)').fill('Minera Andina');
  await bloque.getByRole('button', { name: 'Guardar personaje' }).click();
  await expect(bloque.getByText('Ficha por aprobar')).toBeVisible();
  return bloque;
}

test('CP-290 · con la ficha aprobada, el kit usa el personaje del cliente en video con el contenido abajo', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const bloque = await personajeAprobado(page);
  const modo = page.getByRole('group', { name: 'Personaje en el curso' });
  const narrador = modo.getByRole('radio', { name: /^Narrador animado/ });
  const cliente = modo.getByRole('radio', { name: /^Personaje del cliente en video/ });
  await expect(narrador).toBeChecked();
  // Sin la ficha aprobada no se puede elegir el video.
  await expect(cliente).toBeDisabled();
  await expect(modo.getByText('Primero agrega el personaje del cliente y aprueba su ficha.')).toBeVisible();

  const ficha = bloque.getByRole('region', { name: 'Ficha del personaje' });
  await ficha.getByRole('button', { name: 'Generar ficha (US$ 0.60)' }).click();
  await expect(ficha.getByText('Por revisar')).toBeVisible({ timeout: 8000 });
  await ficha.getByRole('button', { name: 'Aprobar ficha' }).click();
  await expect(cliente).toBeEnabled();
  await expect(modo.getByText('Unos US$ 3.37 por minuto de narración y por idioma, con Kling Avatar v2 Standard (según el nivel de calidad).')).toBeVisible();

  await cliente.check();
  // ADR-031 · Por defecto, solo el personaje; la zona del contenido es para el video con su fondo.
  const fondo = modo.getByRole('group', { name: 'Fondo del clip' });
  await expect(fondo.getByRole('radio', { name: 'Solo el personaje, en la escena del kit' })).toBeChecked();
  await expect(modo.getByRole('group', { name: 'Dónde va el contenido sobre el video' })).toHaveCount(0);
  await fondo.getByRole('radio', { name: 'Con su fondo, a pantalla completa' }).check();
  const zona = modo.getByRole('group', { name: 'Dónde va el contenido sobre el video' });
  await expect(zona.getByRole('radio', { name: 'A la izquierda' })).toBeChecked();
  await zona.getByRole('radio', { name: 'Abajo' }).check();
  expect((await new AxeBuilder({ page }).include('[aria-label="Personaje en el curso"]').withTags(REGLAS).analyze()).violations).toEqual([]);

  const pedido = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/kit/modo-personaje'));
  await modo.getByRole('button', { name: 'Guardar modo' }).click();
  expect((await pedido).postDataJSON()).toMatchObject({ modo: 'cliente', zona: 'abajo', fondo: 'video' });
  await expect(modo.getByRole('status')).toHaveText('Guardado: los cursos del cliente usan su personaje en video. Pide los clips en Personaje y voz, con «Hacer los clips de todas las pantallas».');
  await expect(modo.getByRole('button', { name: 'Guardar modo' })).toBeDisabled();
  await expect(page.getByRole('navigation', { name: 'Secciones del kit' }).getByRole('link', { name: /Personaje propio del cliente/ })).toContainText('Presentadora · en video');

  // Al volver, el modo sigue elegido.
  await page.reload();
  await abrirSeccionKit(page, 'Personaje propio del cliente');
  await expect(page.getByRole('group', { name: 'Personaje en el curso' }).getByRole('radio', { name: /^Personaje del cliente en video/ })).toBeChecked();
});

// ADR-031 · CP-347 · Solo el personaje: con la ficha aprobada se pide la toma sobre verde (una imagen, con su costo) y el
// kit guarda el fondo «recortado».
test('CP-347 · el kit pide la toma sobre verde y guarda el clip con solo el personaje', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const bloque = await personajeAprobado(page);
  const ficha = bloque.getByRole('region', { name: 'Ficha del personaje' });
  await ficha.getByRole('button', { name: 'Generar ficha (US$ 0.60)' }).click();
  await expect(ficha.getByText('Por revisar')).toBeVisible({ timeout: 8000 });
  await expect(ficha.getByRole('button', { name: /toma sobre verde/ })).toHaveCount(0);
  await ficha.getByRole('button', { name: 'Aprobar ficha' }).click();
  await expect(ficha.getByText('Para que el clip muestre solo al personaje, parado en la escena del kit, genera la toma sobre verde', { exact: false })).toBeVisible();
  const pedido = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/toma-verde'));
  await ficha.getByRole('button', { name: 'Generar la toma sobre verde (US$ 0.15)' }).click();
  await pedido;
  await expect(ficha.getByRole('img', { name: 'Cuerpo entero sobre verde, para recortar del personaje' })).toBeVisible({ timeout: 8000 });
  await expect(ficha.getByRole('button', { name: 'Rehacer la toma sobre verde (US$ 0.15)' })).toBeEnabled();
  expect((await new AxeBuilder({ page }).include('[aria-label="Ficha del personaje"]').withTags(REGLAS).analyze()).violations).toEqual([]);

  const modo = page.getByRole('group', { name: 'Personaje en el curso' });
  await modo.getByRole('radio', { name: /^Personaje del cliente en video/ }).check();
  const guardar = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/kit/modo-personaje'));
  await modo.getByRole('button', { name: 'Guardar modo' }).click();
  expect((await guardar).postDataJSON()).toMatchObject({ modo: 'cliente', fondo: 'recortado' });
  await expect(modo.getByRole('status')).toContainText('solo el personaje en la escena del kit (necesita la toma sobre verde de la ficha)');
});

test('CP-291 · en Personaje y voz se piden los clips de todas las pantallas con el costo total confirmado', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, clipsAvatar: 'modo-cliente' });
  const pedidos: unknown[] = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/clips-avatar/todas')) pedidos.push(r.postDataJSON()); });
  await page.goto('/proyectos/00000000-0000-4000-8000-000000000701/voz');
  const tarjeta = page.getByRole('region', { name: 'Clips hablados del personaje' });
  await expect(tarjeta.getByRole('note')).toHaveText('El kit usa el personaje del cliente en video: cada pantalla narrada lleva su clip, como el kit lo indica (solo el personaje en la escena, o a pantalla completa con su fondo).');
  await expect(tarjeta.getByText('Las pantallas con la narración lista que todavía no tienen clip: p01, p30.')).toBeVisible();

  const todas = tarjeta.getByRole('button', { name: '✦ Hacer los clips de todas las pantallas (2, US$ 6.03)' });
  await todas.click();
  const dialogo = tarjeta.getByRole('alertdialog');
  await expect(dialogo).toContainText('¿Seguro que quieres hacer 2 clips? Costarán unos US$ 6.03 con Kling Avatar v2 Pro.');
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialogo).toHaveCount(0);
  expect(pedidos).toEqual([]);

  await todas.click();
  expect((await new AxeBuilder({ page }).include('.clips-avatar').withTags(REGLAS).analyze()).violations).toEqual([]);
  await tarjeta.getByRole('button', { name: 'Sí, hacer 2 clips' }).click();
  expect(pedidos).toEqual([{ confirmarCosto: true }]);
  await expect(tarjeta.getByText('Se están haciendo 2 clips (unos US$ 6.03). Tardan unos minutos: puedes seguir trabajando.')).toBeVisible();
  await expect(tarjeta.getByRole('button', { name: /Hacer los clips de todas las pantallas/ })).toHaveCount(0);
  await expect(tarjeta.getByRole('list', { name: 'Clips hechos' }).getByRole('listitem')).toHaveCount(2);
});
