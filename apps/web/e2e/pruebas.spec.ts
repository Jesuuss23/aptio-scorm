// SUP-365 · Usuarios de prueba contra la API simulada:
// - Ventas › Pruebas del superadmin: la lista con lo usado, los días que quedan y si el invitado entró; invitar con días,
//   cápsulas y descarga (los errores en una alerta, el correo repetido rechazado) y «Extender» una prueba vencida;
// - el medidor de la organización en todas las vistas: días y cápsulas que quedan, el aviso al usar las cápsulas y, al
//   vencer, la solo lectura (sin «Nuevo SCORM» ni «Generar», la API responde 403 PRUEBA_VENCIDA) con «Ver los planes».
// Todo con el teclado; axe WCAG 2.2 A/AA a 390 y 1280 px, sin desborde horizontal.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const PROYECTO = '/proyectos/00000000-0000-4000-8000-000000000701';
// En Proyectos («/») se revisa solo el medidor: la lista arrastra hallazgos previos anotados en ESTADO desde la HU-1705.
const sinViolaciones = async (page: Page, ...zonas: string[]) => {
  const axe = await (zonas.length ? zonas : ['main']).reduce((b, z) => b.include(z), new AxeBuilder({ page }).withTags(REGLAS)).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
};
const sinDesbordeHorizontal = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const pulsar = async (page: Page, control: Locator, tecla: 'Enter' | 'Space' = 'Enter') => { await expect(control).toBeEnabled(); await control.focus(); await page.keyboard.press(tecla); };
const escribir = async (page: Page, campo: Locator, texto: string) => { await campo.focus(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(texto); };
const medidor = (page: Page, nombre: string) => page.getByRole('region', { name: nombre });

for (const ancho of [1280, 390]) {
  test(`Ventas › Pruebas: el superadmin ve lo usado, invita eligiendo días, cápsulas y descarga, y extiende una vencida (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await simularApi(page, { conSesion: true, rol: 'SUPERADMIN' });
    await page.goto('/ventas/pruebas');
    await expect(page.getByRole('heading', { level: 1, name: 'Pruebas' })).toBeVisible();
    const tabla = page.getByRole('table', { name: 'Usuarios de prueba' });
    await expect(tabla.getByRole('row')).toHaveCount(4);
    const lucia = tabla.getByRole('row', { name: /^Lucía Rojas / });
    await expect(lucia).toContainText('Diseño instruccional');
    await expect(lucia).toContainText('1 / 1');
    await expect(lucia).toContainText('Quedan 10 días');
    await expect(lucia).toContainText('Ya entró');
    const carlos = tabla.getByRole('row', { name: /^Carlos Vega / });
    await expect(carlos).toContainText('Vencida');
    await expect(carlos).toContainText('Aún no entra');
    const rosa = tabla.getByRole('row', { name: /^Rosa Díaz / });
    await expect(rosa).toContainText('Suscrita');
    await expect(rosa.getByRole('button')).toHaveCount(0);
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);

    // Invitar: sin datos, la alerta con cada error; con datos, la invitación y la fila nueva arriba.
    await pulsar(page, page.getByRole('button', { name: 'Invitar a probar' }));
    await expect(page.getByRole('heading', { level: 3, name: 'Invitar a probar' })).toBeFocused();
    const form = page.getByRole('form', { name: 'Invitar a probar' });
    await expect(form.getByLabel('Días de prueba')).toHaveValue('14');
    await expect(form.getByLabel('Cápsulas propias')).toHaveValue('1');
    await expect(form.getByLabel(/Puede descargar/)).not.toBeChecked();
    await pulsar(page, form.getByRole('button', { name: 'Enviar la invitación' }));
    const alerta = form.getByRole('alert');
    await expect(alerta).toBeFocused();
    await expect(alerta).toContainText('Escribe el correo');
    await expect(alerta).toContainText('Elige el rol');
    await escribir(page, form.getByLabel('Correo'), 'mario@colegio-andino.edu.pe');
    await escribir(page, form.getByLabel('Nombre'), 'Mario Paredes');
    await escribir(page, form.getByLabel('Empresa'), 'Colegio Andino');
    await form.getByLabel('Rol').selectOption('REVISOR_CLIENTE');
    await escribir(page, form.getByLabel('Días de prueba'), '30');
    await escribir(page, form.getByLabel('Cápsulas propias'), '2');
    await pulsar(page, form.getByLabel(/Puede descargar/), 'Space');
    await pulsar(page, form.getByRole('button', { name: 'Enviar la invitación' }));
    await expect(page.getByRole('status')).toContainText('Se envió la invitación a mario@colegio-andino.edu.pe: 30 días y 2 cápsulas, con descarga.');
    await expect(page.getByRole('button', { name: 'Invitar a probar' })).toBeFocused();
    await expect(tabla.getByRole('row')).toHaveCount(5);
    const mario = tabla.getByRole('row').nth(1);
    await expect(mario).toContainText('Mario Paredes');
    await expect(mario).toContainText('Prueba · Colegio Andino');
    await expect(mario).toContainText('Revisión del cliente');
    await expect(mario).toContainText('Con descarga');
    await expect(mario).toContainText('0 / 2');
    await expect(mario).toContainText('Quedan 30 días');

    // El mismo correo otra vez: rechazado con el motivo.
    await pulsar(page, page.getByRole('button', { name: 'Invitar a probar' }));
    await escribir(page, form.getByLabel('Correo'), 'mario@colegio-andino.edu.pe');
    await escribir(page, form.getByLabel('Nombre'), 'Mario');
    await escribir(page, form.getByLabel('Empresa'), 'Otra');
    await form.getByLabel('Rol').selectOption('PRODUCTOR');
    await pulsar(page, form.getByRole('button', { name: 'Enviar la invitación' }));
    await expect(form.getByRole('alert')).toContainText('Ese correo ya tiene una cuenta en Aptio SCORM');
    await pulsar(page, form.getByRole('button', { name: 'Cancelar' }));

    // Extender la vencida: vuelve a estar activa con los días desde hoy.
    await pulsar(page, carlos.getByRole('button', { name: 'Extender la prueba de carlos@banco-sur.pe' }));
    const ext = page.getByRole('form', { name: 'Extender la prueba de carlos@banco-sur.pe' });
    await expect(page.getByText('Ya venció: los días se cuentan desde hoy y la cuenta sale de solo lectura.')).toBeVisible();
    await escribir(page, ext.getByLabel('Días que se suman'), '40');
    await pulsar(page, ext.getByRole('button', { name: 'Extender' }));
    await expect(ext.getByRole('alert')).toContainText('Extiende de 1 a 30 días');
    await escribir(page, ext.getByLabel('Días que se suman'), '5');
    await pulsar(page, ext.getByRole('button', { name: 'Extender' }));
    await expect(page.getByRole('status')).toContainText('La prueba de carlos@banco-sur.pe ahora vence el');
    await expect(carlos).toContainText('Activa');
    await expect(carlos).toContainText('Quedan 5 días');
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);
  });

  test(`el medidor de la prueba se ve desde el primer día con los días y las cápsulas que quedan (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await simularApi(page, { conSesion: true, conProyectos: true, rol: 'PRODUCTOR', pruebaOrg: { diasRestantes: 9, capsulas: 1, usadas: 0 } });
    await page.goto('/');
    const m = medidor(page, 'Prueba gratuita');
    await expect(m).toContainText('Te quedan 9 días y 1 cápsula de prueba.');
    await expect(m).toContainText('0 de 1 cápsula usada · en la prueba ves la cápsula en la vista previa');
    await expect(m.getByRole('link', { name: 'Ver los planes' })).toHaveAttribute('href', '/s/precios');
    await expect(page.locator('#contenido').getByRole('link', { name: 'Nuevo SCORM' })).toBeVisible();
    await sinViolaciones(page, '.aviso-prueba');
    await sinDesbordeHorizontal(page);
  });
}

test('SUP-365 · con las cápsulas usadas, el medidor invita a suscribirse sin perder nada', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true, rol: 'DISENADOR_INSTRUCCIONAL', pruebaOrg: { diasRestantes: 1, capsulas: 1, usadas: 1 } });
  await page.goto('/');
  const m = medidor(page, 'Prueba gratuita');
  await expect(m).toContainText('Usaste tu 1 cápsula de prueba. Te queda 1 día para revisarla y suscribirte sin perder nada.');
  await expect(m).toHaveClass(/aviso/);
  await expect(m.getByRole('link', { name: 'Ver los planes' })).toHaveClass(/primario/);
});

for (const ancho of [1280, 390]) {
  test(`SUP-365 · vencida: solo lectura con el trabajo guardado, sin crear ni generar, y la API responde 403 (${ancho} px)`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await simularApi(page, { conSesion: true, conProyectos: true, rol: 'PRODUCTOR', pruebaOrg: { diasRestantes: -1, capsulas: 1, usadas: 1 } });
    await page.goto(PROYECTO);
    const m = medidor(page, 'Tu prueba terminó');
    await expect(m).toContainText('Tu trabajo sigue guardado: suscríbete para continuar donde lo dejaste.');
    await expect(m).toHaveClass(/error/);
    await expect(page.getByRole('link', { name: 'Nuevo SCORM' })).toHaveCount(0);
    const gen = page.getByRole('region', { name: 'Generación del SCORM' });
    await expect(gen).toBeVisible();
    await expect(gen.getByRole('button', { name: /Generar/ })).toHaveCount(0);
    await sinViolaciones(page);
    await sinDesbordeHorizontal(page);

    await page.goto('/clientes');
    await pulsar(page, page.getByRole('button', { name: 'Nuevo cliente' }));
    await page.getByLabel('Nombre').fill('Colegio San Juan');
    await pulsar(page, page.getByRole('button', { name: 'Crear cliente' }));
    await expect(page.getByRole('alert')).toContainText('Tu prueba terminó y la cuenta quedó en solo lectura.');
  });
}

test('SUP-365 · quien no es superadmin no ve Ventas › Pruebas', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'ADMINISTRADOR' });
  await page.goto('/ventas/pruebas');
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pruebas' })).toHaveCount(0);
});
