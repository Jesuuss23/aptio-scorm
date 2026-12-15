// HU-1827 · CP-210 · Generar el personaje con IA en el kit: «✦ Generar con IA» con una descripción y el estilo plano
// pide IA-25; llegan 3 personajes con los colores del kit, su papel y el motivo de la IA. El diseñador gráfico elige
// uno, cambia piezas (cabello, piel, accesorio, nombre) con la vista previa al instante y lo usa: queda como el
// personaje del kit, articulado y con todas sus bocas, marcado «generado con IA». axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

test('CP-210 · el diseñador gráfico genera 3 personajes con IA, ajusta uno y lo usa en el kit', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  const pedidos: Record<string, unknown>[] = [];
  const guardados: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/personaje/generar`)) pedidos.push(r.postDataJSON() as Record<string, unknown>);
    if (r.method() === 'PUT' && r.url().endsWith(`/clientes/${CLIENTE_ID}/kit/personaje`)) guardados.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Narrador animado');
  const kit = page.getByRole('region', { name: 'Kit de marca' });
  await expect(kit.getByText('Versión 3')).toBeVisible();
  const ia = page.getByRole('region', { name: '✦ Generar con IA' });
  await ia.getByLabel('Cómo debe ser (opcional)').fill('Personal de planta de una minera, cercano y con equipo de seguridad');
  await ia.getByRole('group', { name: 'Estilo de los personajes' }).getByRole('button', { name: 'Plano' }).click();
  await ia.getByRole('button', { name: '✦ Generar con IA' }).click();
  await expect(ia.getByRole('status').filter({ hasText: 'La IA propuso 3 personajes' })).toBeVisible({ timeout: 10_000 });
  expect(pedidos).toEqual([{ descripcion: 'Personal de planta de una minera, cercano y con equipo de seguridad', estilo: 'plano' }]);

  const propuestos = ia.getByRole('list', { name: 'Personajes propuestos por la IA' });
  await expect(propuestos.getByRole('button')).toHaveCount(3);
  for (const nombre of ['Carmen', 'Julio', 'Lucía']) await expect(propuestos.getByRole('button', { name: new RegExp(`^${nombre}`) })).toBeVisible();
  // Todos en el estilo pedido, con el motivo de la IA y los colores del kit.
  await expect(propuestos.getByText('Plano')).toHaveCount(3);
  await expect(propuestos.getByText(/✦ Pediste a alguien de planta/)).toBeVisible();
  const carmen = propuestos.getByRole('button', { name: /^Carmen/ });
  await kit.getByLabel('Color primario').fill('#8a1538');
  await expect.poll(async () => decodeURIComponent((await carmen.locator('img').getAttribute('src')) ?? '')).toContain('#8A1538');

  // Elegir a Julio y ajustar sus piezas: la vista previa cambia al instante.
  await propuestos.getByRole('button', { name: /^Julio/ }).click();
  const ajuste = ia.getByRole('group', { name: 'Ajustar el personaje' });
  const vista = ajuste.getByRole('img', { name: 'Vista previa de Julio' });
  await expect(vista).toBeVisible();
  const src = async () => decodeURIComponent((await ajuste.locator('img').getAttribute('src')) ?? '');
  expect(await src()).toContain('id="gorra"');
  await ajuste.getByRole('combobox', { name: 'Cabeza', exact: true }).selectOption('casco');
  await expect.poll(src).toContain('id="casco"');
  await ajuste.getByRole('combobox', { name: 'Accesorio' }).selectOption('chaleco');
  await expect.poll(src).toContain('class="chaleco"');
  await ajuste.getByRole('textbox', { name: 'Nombre' }).fill('Julio César');
  // Dos colores iguales en la ropa no se pueden usar.
  await ajuste.getByRole('combobox', { name: 'Cuello' }).selectOption('secundario');
  await expect(ajuste.getByRole('alert')).toHaveText('El personaje: la ropa lleva dos colores distintos del kit (principal y detalle)');
  await expect(ajuste.getByRole('button', { name: 'Usar este personaje' })).toBeDisabled();
  await ajuste.getByRole('combobox', { name: 'Cuello' }).selectOption('acento');

  expect((await new AxeBuilder({ page }).include('section.personaje-ia').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  await ajuste.getByRole('button', { name: 'Usar este personaje' }).click();
  await expect(ia.getByRole('status').filter({ hasText: 'Julio César es ahora el personaje del kit.' })).toBeVisible();
  const personaje = page.getByRole('group', { name: 'Personaje' });
  await expect(personaje.getByText('Julio César · generado con IA')).toBeVisible();
  // SUP-432 (CP-277) · La imagen guardada se ve con los colores del kit, como en la vista previa, no con los marcadores.
  const imagenGuardada = decodeURIComponent((await personaje.getByRole('img', { name: 'Personaje Julio César' }).getAttribute('src')) ?? '');
  expect(imagenGuardada.startsWith('data:image/svg+xml,')).toBe(true);
  expect(imagenGuardada).not.toMatch(/#(0000FE|00FE00|FE0000)/i);
  const bocas = personaje.getByRole('list', { name: 'Bocas' });
  for (const b of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X']) await expect(bocas.getByText(`${b} ✓`)).toBeVisible();
  await expect(kit.getByText('Versión 4')).toBeVisible();
  expect(guardados).toHaveLength(1);
  expect(guardados[0]).toMatchObject({
    nombre: 'Julio César', version: 3, trabajoId: expect.any(String),
    diseno: { nombre: 'Julio César', estilo: 'plano', piel: 'oscura', cabeza: { pieza: 'casco', color: 'primario' }, ropa: { principal: 'secundario', detalle: 'acento' }, accesorio: 'chaleco' },
  });
});
