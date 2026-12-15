// HU-2004 (ADR-025) · CP-228 · Referencias de estilo de Nano Banana Pro en el kit: se suben imágenes del cliente con su
// licencia, hay hasta 3 activas (la cuarta queda inactiva y no se puede activar), una sin licencia no deja guardar, y la
// dirección de arte con Nano Banana Pro pide el fondo libre y el suelo. axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('CP-228 · el kit guarda hasta 3 referencias activas con su licencia y la dirección pide fondo y suelo', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  const guardados: Record<string, unknown>[] = [];
  const direcciones: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/referencias-estilo`)) guardados.push(r.postDataJSON() as Record<string, unknown>);
    if (r.method() === 'PUT' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/direccion-arte`)) direcciones.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Estilo de las ilustraciones');
  const bloque = page.getByRole('group', { name: 'Referencias de estilo' });
  await expect(bloque.getByText('Sin referencias: Nano Banana Pro no puede generar')).toBeVisible();
  await expect(bloque.getByText('0 de 3 activas')).toBeVisible();

  for (const n of [1, 2, 3, 4]) {
    await bloque.getByLabel('Archivo de la referencia de estilo').setInputFiles({ name: `estilo-${n}.png`, mimeType: 'image/png', buffer: PNG });
    await expect(bloque.getByLabel(`Licencia de la referencia ${n}`)).toHaveValue('Del cliente');
  }
  // La cuarta llega inactiva y no se puede activar mientras haya 3.
  await expect(bloque.getByText('3 de 3 activas')).toBeVisible();
  const activas = bloque.getByRole('checkbox', { name: 'Activa' });
  await expect(activas.nth(3)).not.toBeChecked();
  await expect(activas.nth(3)).toBeDisabled();

  // Sin licencia no se guarda.
  await bloque.getByLabel('Licencia de la referencia 2').fill('');
  await expect(bloque.getByText('La referencia 2 necesita su licencia: quién tiene los derechos de la imagen')).toBeVisible();
  await expect(bloque.getByRole('button', { name: 'Guardar referencias' })).toBeDisabled();
  await bloque.getByLabel('Licencia de la referencia 2').fill('Manual de marca 2026 del cliente');
  await bloque.getByLabel('Origen de la referencia 3').selectOption('aprobada');
  // Con teclado: se desactiva la primera y se activa la cuarta.
  await activas.nth(0).focus();
  await page.keyboard.press('Space');
  await activas.nth(3).focus();
  await page.keyboard.press('Space');
  await bloque.getByRole('button', { name: 'Quitar referencia 1' }).click();
  await bloque.getByRole('button', { name: 'Guardar referencias' }).click();
  await expect(bloque.getByRole('status')).toHaveText('Referencias guardadas: las usan las ilustraciones que se generen desde ahora');
  expect(guardados).toHaveLength(1);
  const enviadas = guardados[0]!.referencias as { origen: string; licencia: string; activa: boolean }[];
  expect(enviadas.map(({ origen, licencia, activa }) => ({ origen, licencia, activa }))).toEqual([
    { origen: 'cliente', licencia: 'Manual de marca 2026 del cliente', activa: true },
    { origen: 'aprobada', licencia: 'Del cliente', activa: true },
    { origen: 'cliente', licencia: 'Del cliente', activa: true },
  ]);
  expect(guardados[0]!.version).toBe(3);
  await expect(bloque.getByRole('img', { name: /^Referencia 1/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[aria-label="Referencias de estilo"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

  // Dirección de arte con Nano Banana Pro: fondo libre y suelo.
  const direccion = page.getByRole('group', { name: 'Dirección de arte' });
  // HU-2006 · Con referencias activas la dirección propuesta ya es Nano Banana Pro, con sus campos.
  await expect(direccion.getByLabel('Proveedor')).toHaveValue('nano-banana');
  await direccion.getByLabel('Proveedor').selectOption('recraft');
  await expect(direccion.getByLabel('Fondo libre para el texto')).toHaveCount(0);
  await direccion.getByLabel('Proveedor').selectOption('nano-banana');
  await direccion.getByLabel('Fondo libre para el texto').fill('light beige');
  await direccion.getByLabel('Suelo de la serie (opcional)').fill('soil');
  await direccion.getByRole('button', { name: 'Guardar dirección de arte' }).click();
  await expect(direccion.getByRole('status')).toHaveText('Dirección de arte guardada: la usan los cursos que se generen desde ahora');
  expect(direcciones[0]!.direccion).toMatchObject({ proveedor: 'nano-banana', fondo: 'light beige', suelo: 'soil' });
});
