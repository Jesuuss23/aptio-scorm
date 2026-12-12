// HU-1829 · CP-189 a CP-191 · Diálogo con el personaje (INT-09).
// - CP-189: en la vista previa, con el dedo y el ratón. Ana dice, el participante responde, Ana reacciona con su gesto
//   (asiente si la respuesta es buena, niega si no) y al final celebra o se encoge de hombros. El foco sigue al diálogo.
// - CP-190: dentro del LMS de prueba, solo con teclado, el diálogo sumativo reporta la nota y el estado por SCORM 1.2.
// - CP-191: en el editor, la decisión de una pantalla con personaje se convierte en diálogo y se edita; sin personaje no
//   se ofrece.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { dialogoLoto } from '../../../packages/player/test/catalogo.ts';
import { abrirEnLms, type Curso, pantallaVisible, valores } from './lms-prueba';
import { ANA_SVG, cursoLoto, simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
type Pantalla = Parameters<typeof dialogoLoto>[0];
type Modulos = { capsulas: { pantallas: Pantalla[] }[] }[];

/** LOTO con el diálogo de Ana como primera pantalla (a partir de p09, que tiene a Ana). */
function conDialogo(curso: ReturnType<typeof cursoLoto>, modo: 'formativa' | 'sumativa' = 'formativa', solo = false) {
  const capsula = (curso.modulos as unknown as Modulos)[0]!.capsulas[0]!;
  const pantallas = (curso.modulos as unknown as Modulos).flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
  const dialogo = dialogoLoto(pantallas.find((p) => p.id === 'p09')!);
  (dialogo.bloques.find((b) => b.tipo === 'interaccion') as unknown as { interaccion: { modo: string } }).interaccion.modo = modo;
  capsula.pantallas = solo ? [dialogo] : [dialogo, ...capsula.pantallas];
  if (solo) (curso.modulos as unknown as Modulos).splice(1);
  return curso;
}

async function vistaPrevia(page: Page) {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.route(`**/api/v1/proyectos/${PROYECTO}/curso`, (route) => route.fulfill({
    json: { id: 'c', proyectoId: PROYECTO, versionEsquema: '0.2.0', version: 1, documento: conDialogo(cursoLoto()), actualizadoEn: '2026-11-10T10:00:00.000Z', urlsRecursos: {}, svgPersonajes: { 'svg-ana': ANA_SVG } },
  }));
  await page.goto(`/proyectos/${PROYECTO}/vista-previa`);
  await expect(page.locator('[data-pantalla="p-dialogo"] [data-interaccion="INT-09"]')).toBeVisible();
}

test.describe('CP-189 · con el dedo y el ratón', () => {
  test.use({ hasTouch: true });

  test('Ana dice, el participante responde y Ana reacciona con su gesto; al final, el resultado', async ({ page }) => {
    await vistaPrevia(page);
    const dialogo = page.locator('[data-pantalla="p-dialogo"] .ap-dialogo');
    const ana = page.locator('[data-pantalla="p-dialogo"] .ap-personaje svg:not(.ap-silueta)');
    await expect(dialogo.getByRole('log', { name: 'Conversación' })).toBeVisible();
    await expect(dialogo.locator('.ap-de-personaje').first()).toContainText('Vi a Luis a punto de cambiar la faja');
    await expect(ana).toHaveAttribute('data-gesto', 'advertir');
    const opciones = dialogo.getByRole('group', { name: '¿Qué le respondes?' });
    await expect(opciones.getByRole('button')).toHaveCount(2);

    // Con el dedo: la respuesta floja. Ana niega y su reacción se marca como floja.
    await opciones.getByRole('button', { name: 'Que si es rápido, no pasa nada.' }).tap();
    await expect(dialogo.locator('.ap-de-alumno')).toHaveText(/Tú\s*Que si es rápido, no pasa nada\./);
    await expect(dialogo.locator('.ap-reaccion.ap-floja')).toContainText('El tiempo no cambia el riesgo');
    await expect(ana).toHaveAttribute('data-gesto', 'negar');
    const continuar = dialogo.getByRole('button', { name: 'Continuar' });
    await expect(continuar).toBeFocused();
    await continuar.tap();
    // El foco pasa a lo que dice Ana ahora; ella piensa.
    await expect(dialogo.locator('.ap-de-personaje[data-nodo="dl-2"]')).toBeFocused();
    await expect(ana).toHaveAttribute('data-gesto', 'pensar');

    // Con el ratón: la buena. Ana celebra.
    await dialogo.getByRole('button', { name: 'Verificar la energía cero.' }).click();
    await expect(dialogo.locator('.ap-reaccion.ap-buena')).toContainText('comprueba que no se mueve');
    await expect(ana).toHaveAttribute('data-gesto', 'celebrar');
    await dialogo.getByRole('button', { name: 'Ver resultado' }).click();
    await expect(dialogo.locator('.ap-resultado-texto')).toBeFocused();
    await expect(dialogo.locator('.ap-resultado-texto')).toContainText('50');
    // Con 50 de 100, Ana se encoge de hombros; el participante puede intentarlo de nuevo.
    await expect(ana).toHaveAttribute('data-gesto', 'encogerse');
    await dialogo.getByRole('button', { name: 'Intentar de nuevo' }).click();
    await expect(dialogo.locator('.ap-de-personaje[data-nodo="dl-1"]')).toBeFocused();
    await expect(ana).toHaveAttribute('data-gesto', 'advertir');
  });
});

test('CP-190 · en el LMS, solo con teclado, el diálogo sumativo reporta la nota y «passed»', async ({ page }) => {
  const curso = conDialogo(cursoLoto(), 'sumativa', true) as unknown as Curso;
  const sco = await abrirEnLms(page, curso);
  await pantallaVisible(sco, 'p-dialogo');
  const responder = async (texto: string, siguiente: string) => {
    const opcion = sco.getByRole('button', { name: texto });
    await opcion.focus();
    await page.keyboard.press('Enter');
    const boton = sco.getByRole('button', { name: siguiente });
    await expect(boton).toBeFocused();
    await page.keyboard.press('Space');
  };
  await responder('Que pare y bloquee primero.', 'Continuar');
  await responder('Verificar la energía cero.', 'Ver resultado');
  await expect(sco.locator('.ap-dialogo .ap-resultado-texto')).toBeFocused();
  await expect.poll(async () => (await valores(page))['cmi.core.lesson_status']).toBe('passed');
  expect(await valores(page)).toMatchObject({ 'cmi.core.score.raw': '100', 'cmi.core.score.min': '0', 'cmi.core.score.max': '100' });
});

test('CP-191 · en el editor, la decisión de una pantalla con Ana se convierte en diálogo; sin personaje no se ofrece', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p17`);
  await page.getByRole('button', { name: 'Editar la actividad' }).click();
  await expect(page.getByRole('form', { name: 'Actividad' }).getByRole('heading', { name: 'Actividad · Decisión con consecuencias' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Convertir en diálogo' })).toHaveCount(0);

  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL', anaEnDecision: true });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p17`);
  await page.getByRole('button', { name: 'Editar la actividad' }).click();
  const form = page.getByRole('form', { name: 'Actividad' });
  const situacion = await form.getByRole('group', { name: 'Situación 1', exact: true }).getByLabel('Situación').inputValue();
  await form.getByRole('button', { name: 'Convertir en diálogo' }).click();
  await expect(form.getByRole('heading', { name: 'Actividad · Diálogo con el personaje' })).toBeVisible();
  const turno = form.getByRole('group', { name: 'Turno 1', exact: true });
  await expect(turno.getByLabel('Lo que dice el personaje')).toHaveValue(situacion);
  await turno.getByLabel('Gesto al decirlo').selectOption({ label: 'Advertir' });
  const respuesta = turno.getByRole('group', { name: 'Respuesta 1 del turno 1' });
  await respuesta.getByLabel('Cómo reacciona el personaje').fill('');
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(form.getByRole('alert')).toHaveText('Falta la reacción a la respuesta 1 del turno 1');
  await respuesta.getByLabel('Cómo reacciona el personaje').fill('Bien pensado: así nadie arranca la faja.');
  await respuesta.getByLabel('Gesto de la reacción').selectOption({ label: 'Asentir' });
  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Actividad"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  const pedido = page.waitForRequest((r) => r.url().endsWith('/pantallas/p17/actividad') && r.method() === 'PUT');
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  const cuerpo = (await pedido).postDataJSON() as { tipo: string; datos: { personajeId: string; nodos: { gesto?: string; respuestas: { gesto?: string }[] }[] } };
  expect(cuerpo).toMatchObject({ tipo: 'INT-09', datos: { personajeId: 'p17-ana' } });
  expect(cuerpo.datos.nodos[0]!.gesto).toBe('advertir');
  expect(cuerpo.datos.nodos[0]!.respuestas[0]!.gesto).toBe('asentir');
  await expect(page.getByText('Actividad guardada: la pantalla vuelve a borrador para revisarla.')).toBeVisible();
  // El formulario queda en el diálogo guardado.
  await expect(page.getByRole('form', { name: 'Actividad' }).getByRole('heading', { name: 'Actividad · Diálogo con el personaje' })).toBeVisible();
});
