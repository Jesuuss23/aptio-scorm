// HU-2007 · Voz con Eleven v4 en el kit (CP-237) contra la API simulada.
import { expect, test } from '@playwright/test';
import { CLIENTE_ID, simularApi } from './api-simulada';
import { abrirSeccionKit } from './kit-secciones';

test('CP-237 · elegir Eleven v4 con las voces de Aptio guarda la principal, el respaldo y el último recurso', async ({ page }) => {
  await simularApi(page, { conSesion: true, rol: 'DISENADOR_GRAFICO' });
  await page.goto(`/clientes/${CLIENTE_ID}`);
  await abrirSeccionKit(page, 'Voces de la narración');
  const kit = page.getByRole('region', { name: 'Kit de marca' });
  await expect(kit.getByText('Versión 3')).toBeVisible();

  await expect(kit.getByLabel('Voz de respaldo ES')).toHaveCount(0);
  await kit.getByLabel('Proveedor ES').selectOption('eleven-v4');
  await expect(kit.getByLabel('Voz de respaldo ES')).toBeVisible();
  await kit.getByRole('button', { name: 'Usar las voces de Aptio' }).click();
  await expect(kit.getByLabel('Voz ES', { exact: true })).toHaveValue('s5zKfpvYZTWsQohmzZSj');
  await expect(kit.getByLabel('Voz de respaldo ES')).toHaveValue('ztwZnGFc2Casuvd49Dzj');
  await expect(kit.getByLabel('Voz de último recurso ES')).toHaveValue('Aria');
  await expect(kit.getByLabel('Velocidad', { exact: true }).first()).toHaveValue('0.9');
  await expect(kit.getByLabel('Velocidad en videos')).toHaveValue('1');

  const pedido = page.waitForRequest((r) => r.method() === 'PUT' && /\/clientes\/[0-9a-f-]+\/kit$/.test(r.url()));
  await kit.getByRole('button', { name: 'Guardar kit' }).click();
  const cuerpo = (await pedido).postDataJSON() as { voces: { es: Record<string, unknown> } };
  expect(cuerpo.voces.es).toMatchObject({
    proveedor: 'eleven-v4',
    voz: 's5zKfpvYZTWsQohmzZSj',
    nombre: 'Roxas - Latino Narrator',
    respaldo: 'ztwZnGFc2Casuvd49Dzj',
    ultimoRecurso: 'Aria',
    velocidad: 0.9,
    velocidadVideos: 1,
  });
  await expect(kit.getByRole('status')).toHaveText('Kit guardado');

  await page.reload();
  await expect(kit.getByLabel('Proveedor ES')).toHaveValue('eleven-v4');
  await expect(kit.getByLabel('Voz de respaldo ES')).toHaveValue('ztwZnGFc2Casuvd49Dzj');
});
