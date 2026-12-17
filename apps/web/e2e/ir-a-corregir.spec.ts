// SUP-452 · Piloto LOTO, bloque B: del aviso al lugar donde se corrige. «Ir a corregir» en una observación de Control de
// calidad abre el editor en esa pantalla con el elemento elegido; «✎» en la lista de Revisión y «✎ Editar esta
// pantalla» en la Vista previa llevan al editor en un clic. axe WCAG 2.2 A/AA sin violaciones en la lista.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const CURSO = '00000000-0000-4000-8000-000000000990';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const OBS = {
  id: '00000000-0000-4000-8000-000000005451', pantallaId: 'p05', tipo: 'CALIDAD', severidad: 'aviso', categoria: 'exactitud', origen: 'ia',
  mensaje: 'La ilustración no muestra el tablero del texto.', sugerencia: 'Reemplazarla por una foto del tablero real.',
  ruta: '/modulos/0/capsulas/0/pantallas/4/bloques/3', resuelta: false, creadoEn: '2026-12-17T10:00:00.000Z',
};

test.beforeEach(async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
});

test('CP-337 · «Ir a corregir» de una observación abre el editor en su pantalla con la imagen elegida', async ({ page }) => {
  await page.route(`**/api/v1/cursos/${CURSO}/observaciones**`, (r) => r.fulfill({ json: [OBS] }));
  await page.goto(`/proyectos/${PROYECTO}/revision`);
  await page.getByRole('complementary', { name: 'Pantallas' }).getByRole('button', { name: /¿Qué es la energía peligrosa\?/ }).click();
  const item = page.getByRole('region', { name: 'Control de calidad' }).getByRole('listitem').filter({ hasText: OBS.mensaje });
  await item.getByRole('link', { name: `Ir a corregir: ${OBS.mensaje}` }).click();
  await expect(page).toHaveURL(/\/editor\?pantalla=p05&elemento=p05-imagen$/);
  await expect(page.getByRole('complementary', { name: 'Propiedades' }).getByRole('button', { name: 'Reemplazar imagen' })).toBeVisible();
});

test('CP-338 · «✎» en la lista de Revisión y «✎ Editar esta pantalla» en la Vista previa llevan al editor en un clic', async ({ page }) => {
  await page.goto(`/proyectos/${PROYECTO}/revision`);
  const lista = page.getByRole('complementary', { name: 'Pantallas' });
  const editarP02 = lista.getByRole('listitem').nth(1).getByRole('link', { name: /^Editar / });
  await expect(editarP02).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('[aria-label="Pantallas"]').withTags(REGLAS).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await editarP02.click();
  await expect(page).toHaveURL(/\/editor\?pantalla=p02$/);

  await page.goto(`/proyectos/${PROYECTO}/vista-previa`);
  await page.getByRole('link', { name: '✎ Editar esta pantalla' }).click();
  await expect(page).toHaveURL(/\/editor\?pantalla=p01$/);
});

test('CP-337 · en Entrega, el archivo que falta lleva a la pantalla que lo usa, con esa imagen elegida', async ({ page }) => {
  await page.route(`**/api/v1/cursos/${CURSO}/validar`, (r) => r.fulfill({ json: {
    formato: 'SCORM12', errores: [], advertencias: ['Falta el archivo de «tablero.png». El paquete muestra su texto alternativo.'], pesoEstimadoMb: 2.1, pesoEstimadoBytes: 2_200_000,
    limiteMb: 100, origenLimite: 'referencia', superaLimite: false, alternativas: [], recursosPesados: [], suspendDataCaracteres: 162,
    pantallasTotal: 30, pantallasSinAprobar: 0, recursosFaltantes: ['img-p05-tablero'], modoIdioma: 'unico', textosIngles: null,
  } }));
  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  await page.getByRole('link', { name: 'Ir a corregir en p05' }).click();
  await expect(page).toHaveURL(/\/editor\?pantalla=p05&elemento=p05-imagen$/);
  await expect(page.getByRole('complementary', { name: 'Propiedades' }).getByRole('button', { name: 'Reemplazar imagen' })).toBeVisible();
});
