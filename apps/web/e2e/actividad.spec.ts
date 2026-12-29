// HU-1814 (ADR-020, SUP-384) · Editar la actividad de una pantalla: en el editor (la evaluación con nota de LOTO, p28),
// en Revisión (verdadero o falso, p26) y por el revisor del cliente solo cuando su cliente lo permite.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const axe = async (page: import('@playwright/test').Page, selector: string) => {
  const { violations } = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};

test('en el editor se corrige la evaluación: enunciado, respuesta correcta y retroalimentación; la pantalla vuelve a borrador', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p28`);
  await page.getByRole('button', { name: 'Editar la actividad' }).click();
  const form = page.getByRole('form', { name: 'Actividad' });
  await expect(form.getByRole('heading', { name: 'Actividad · Quiz (evaluación con nota)' })).toBeVisible();
  const p1 = form.getByRole('group', { name: 'Pregunta 1', exact: true });
  await p1.getByLabel('Enunciado').fill('¿Quién retira el candado personal?');
  await p1.getByRole('radio', { name: 'Opción 2 es correcta' }).check();
  await expect(p1.getByRole('radio', { name: 'Opción 1 es correcta' })).not.toBeChecked();
  // Sin retroalimentación no se guarda.
  await p1.getByLabel('Retroalimentación al fallar').fill('');
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(form.getByRole('alert')).toHaveText('Falta la retroalimentación al fallar la pregunta 1');
  await p1.getByLabel('Retroalimentación al fallar').fill('Solo quien lo puso lo retira.');
  expect(await axe(page, '[aria-label="Actividad"]')).toEqual([]);
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Actividad guardada' })).toContainText('la pantalla vuelve a borrador');
  await expect(page.locator('.editor-barra').getByText('Borrador')).toBeVisible();
  // El formulario sigue abierto con la versión guardada.
  await expect(page.getByRole('button', { name: 'Cerrar la actividad' })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Actividad' }).getByRole('group', { name: 'Pregunta 1', exact: true }).getByLabel('Enunciado')).toHaveValue('¿Quién retira el candado personal?');
});

test('en Revisión, verdadero o falso: se cambia la respuesta y se agrega una afirmación', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/proyectos/${PROYECTO}/revision?pantalla=p26`);
  const form = page.getByRole('form', { name: 'Actividad' });
  await expect(form.getByRole('heading', { name: 'Actividad · Verdadero o falso' })).toBeVisible();
  const a1 = form.getByRole('group', { name: 'Afirmación 1', exact: true });
  const verdadera = await a1.getByRole('radio', { name: 'Verdadera' }).isChecked();
  await a1.getByRole('radio', { name: verdadera ? 'Falsa' : 'Verdadera' }).check();
  await form.getByRole('button', { name: 'Agregar afirmación' }).click();
  const nueva = form.getByRole('group', { name: /^Afirmación \d+$/ }).last();
  await nueva.getByLabel('Afirmación', { exact: true }).fill('El candado lo pone cada trabajador');
  await nueva.getByLabel('Retroalimentación').fill('Cada persona protege su vida con su candado.');
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(page.getByText('Actividad guardada: la pantalla vuelve a borrador para revisarla.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Pantalla p26' }).getByText('Borrador', { exact: true })).toBeVisible();
});

test('ADR-029 · CP-328 · en Revisión, el verdadero o falso se cambia por una sopa de letras; la evaluación con nota no ofrece el cambio', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  const guardados: Record<string, unknown>[] = [];
  page.on('request', (r) => { if (r.method() === 'PUT' && r.url().endsWith('/pantallas/p26/actividad')) guardados.push(r.postDataJSON() as Record<string, unknown>); });
  await page.goto(`/proyectos/${PROYECTO}/revision?pantalla=p26`);
  const form = page.getByRole('form', { name: 'Actividad' });
  await form.getByRole('button', { name: 'Cambiar por una sopa de letras' }).click();
  await expect(form.getByRole('heading', { name: 'Actividad · Sopa de letras' })).toBeVisible();
  await expect(form.getByRole('status')).toContainText('Cambiada por una sopa de letras');
  await expect(form.getByLabel('Instrucción')).toHaveValue('Encuentra las palabras en la sopa de letras.');
  const palabra = (n: number) => form.getByRole('group', { name: `Palabra ${n}`, exact: true });
  await palabra(1).getByLabel('Palabra', { exact: true }).fill('Candado');
  await palabra(1).getByLabel('Pista (opcional)').fill('Asegura el bloqueo en la fuente de energía');
  await palabra(2).getByLabel('Palabra', { exact: true }).fill('Energía');
  await palabra(3).getByLabel('Palabra', { exact: true }).fill('Cero energía');
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(form.getByRole('alert')).toHaveText('La palabra 3 debe ser una sola palabra, solo con letras (sin espacios, guiones ni cifras)');
  await palabra(3).getByLabel('Palabra', { exact: true }).fill('Etiqueta');
  await form.getByRole('button', { name: 'Agregar palabra' }).click();
  await palabra(4).getByLabel('Palabra', { exact: true }).fill('Verificar');
  expect(await axe(page, '[aria-label="Actividad"]')).toEqual([]);
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(page.getByText('Actividad guardada: la pantalla vuelve a borrador para revisarla.')).toBeVisible();
  expect(guardados.at(-1)).toMatchObject({
    tipo: 'INT-10', instruccion: { es: 'Encuentra las palabras en la sopa de letras.' },
    datos: { palabras: [
      { id: 'p26-w1', texto: { es: 'Candado' }, pista: { es: 'Asegura el bloqueo en la fuente de energía' } },
      { id: 'p26-w2', texto: { es: 'Energía' } }, { id: 'p26-w3', texto: { es: 'Etiqueta' } }, { id: 'p26-w4', texto: { es: 'Verificar' } },
    ] },
  });
  // La evaluación con nota (p28) no se cambia por una sopa.
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p28`);
  await page.getByRole('button', { name: 'Editar la actividad' }).click();
  await expect(page.getByRole('form', { name: 'Actividad' }).getByRole('heading', { name: 'Actividad · Quiz (evaluación con nota)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cambiar por una sopa de letras' })).toHaveCount(0);
});

test('SUP-475 · CP-393 · unas tarjetas se cambian por ordenar pasos, con sus mismos textos en el orden que dicen los reversos', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL', tarjetasEnP15: true });
  const guardados: { tipo?: string; datos: { pasos: { contenido: { texto: { es: string } } }[] } }[] = [];
  page.on('request', (r) => { if (r.method() === 'PUT' && r.url().endsWith('/pantallas/p15/actividad')) guardados.push(r.postDataJSON()); });
  await page.goto(`/proyectos/${PROYECTO}/editor?pantalla=p15`);
  await page.getByRole('button', { name: 'Editar la actividad' }).click();
  const form = page.getByRole('form', { name: 'Actividad' });
  await expect(form.getByRole('heading', { name: 'Actividad · Tarjetas' })).toBeVisible();
  expect(await axe(page, '[aria-label="Actividad"]')).toEqual([]);
  await form.getByRole('button', { name: 'Cambiar por ordenar pasos' }).click();
  await expect(form.getByRole('heading', { name: 'Actividad · Ordenar pasos' })).toBeVisible();
  await expect(form.getByRole('status')).toContainText('Cambiada por ordenar pasos');
  await expect(form.getByLabel('Texto del paso 1')).toHaveValue('Registro');
  await expect(form.getByLabel('Texto del paso 3')).toHaveValue('Cierre');
  // Se acomodan con las flechas, se agregan y no se guarda uno vacío.
  await form.getByRole('button', { name: 'Bajar el paso 1' }).click();
  await expect(form.getByLabel('Texto del paso 2')).toHaveValue('Registro');
  await form.getByRole('button', { name: 'Subir el paso 2' }).click();
  await form.getByRole('button', { name: 'Agregar paso' }).click();
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(form.getByRole('alert')).toHaveText('Falta el paso 4');
  await form.getByLabel('Texto del paso 4').fill('Encuesta');
  expect(await axe(page, '[aria-label="Actividad"]')).toEqual([]);
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Actividad guardada' })).toBeVisible();
  expect(guardados.at(-1)!.tipo).toBe('INT-03');
  expect(guardados.at(-1)!.datos.pasos.map((p) => p.contenido.texto.es)).toEqual(['Registro', 'Compra', 'Cierre', 'Encuesta']);
});

test('ADR-020 · el revisor del cliente edita la evaluación solo si su cliente lo permite', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'REVISOR_CLIENTE' });
  await page.goto(`/proyectos/${PROYECTO}/revision?pantalla=p28`);
  await expect(page.getByRole('region', { name: 'Pantalla p28' })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Actividad' })).toHaveCount(0);

  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'REVISOR_CLIENTE', revisorEditaActividad: true });
  await page.goto(`/proyectos/${PROYECTO}/revision?pantalla=p28`);
  const form = page.getByRole('form', { name: 'Actividad' });
  await form.getByRole('group', { name: 'Pregunta 2', exact: true }).getByLabel('Enunciado').fill('¿Cuándo se verifica la energía cero?');
  await form.getByRole('button', { name: 'Guardar la actividad' }).click();
  await expect(page.getByText('Actividad guardada: la pantalla vuelve a borrador para revisarla.')).toBeVisible();
});

test('la organización habilita en el cliente que su revisor edite la evaluación', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_INSTRUCCIONAL' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  const datos = page.getByRole('form', { name: 'Datos del cliente' });
  const casilla = datos.getByLabel('Su revisor puede editar la evaluación y las actividades');
  await expect(casilla).not.toBeChecked();
  await casilla.check();
  await datos.getByRole('button', { name: 'Guardar' }).click();
  await expect(datos.getByRole('status')).toHaveText('Cambios guardados');
  await page.reload();
  await expect(page.getByRole('form', { name: 'Datos del cliente' }).getByLabel('Su revisor puede editar la evaluación y las actividades')).toBeChecked();
});
