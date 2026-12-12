// HU-1815 (ADR-021) · CP-168 a CP-170 · El SCORM dinámico dentro de un LMS de prueba (`lms-prueba.ts`): el envoltorio real de
// @aptio/exporters trae el reproductor y el curso publicado desde otro dominio (el servidor de Aptio), reporta al LMS
// igual que el paquete autocontenido y, al publicar una corrección, el siguiente lanzamiento la muestra sin cambiar el
// envoltorio. Si el servidor no responde, lo dice con «Reintentar».
// HU-1815 · En Entrega: la línea que explica la diferencia, exportar el dinámico y desactivar lo publicado.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { cursoLoto } from '../../../packages/exporters/test/loto.ts';
import { simularApi } from './api-simulada';
import { abrirDinamicoEnLms, pantallaVisible, registro, reingresar, valores } from './lms-prueba';

test('el envoltorio carga el curso del servidor, reporta al LMS y muestra una corrección publicada sin volver a subirlo', async ({ page }) => {
  const curso = cursoLoto();
  const { sco, servidor } = await abrirDinamicoEnLms(page, curso);
  await pantallaVisible(sco, 'p01');
  await expect(sco.getByText('Bloqueo y etiquetado', { exact: true }).first()).toBeVisible();
  await expect(sco.getByRole('status').filter({ hasText: 'Cargando el curso' })).toHaveCount(0);
  // El seguimiento es el del paquete autocontenido: la API del LMS se encuentra desde la ventana del envoltorio.
  expect((await registro(page))[0]).toEqual(['LMSInitialize']);
  await expect.poll(async () => (await valores(page))['cmi.core.lesson_location']).toBe('p01');
  await sco.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await pantallaVisible(sco, 'p02');
  await expect.poll(async () => (await valores(page))['cmi.core.lesson_location']).toBe('p02');
  expect(servidor.pedidos.slice(0, 2)).toEqual(['reproductor.js', expect.stringMatching(/^datos\.js\?t=\d+$/)]);

  // Una corrección publicada en Aptio (nueva exportación dinámica): el mismo envoltorio la muestra al volver a entrar.
  const corregido = cursoLoto();
  const p01 = corregido.modulos[0]!.capsulas[0]!.pantallas[0]!;
  (p01.bloques[0] as { contenido: { es: string } }).contenido.es = 'Bloqueo y etiquetado · versión corregida';
  servidor.publicar(corregido);
  await reingresar(page, { 'cmi.core.lesson_location': 'p01' }, 'correccion');
  await pantallaVisible(sco, 'p01');
  await expect(sco.getByText('Bloqueo y etiquetado · versión corregida')).toBeVisible();
});

test('si el servidor no responde, el envoltorio lo dice y «Reintentar» carga el curso cuando vuelve (axe sin violaciones)', async ({ page }) => {
  const curso = cursoLoto();
  // El servidor cae antes del primer lanzamiento: se abre el LMS de nuevo con el envoltorio.
  const { sco, servidor } = await abrirDinamicoEnLms(page, curso);
  await pantallaVisible(sco, 'p01');
  servidor.disponible(false);
  await reingresar(page, {}, 'sin-servidor');
  const estado = sco.getByRole('status');
  await expect(estado).toContainText('No se pudo cargar el curso desde el servidor. Revisa tu conexión a internet e inténtalo de nuevo.');
  const reintentar = sco.getByRole('button', { name: 'Reintentar' });
  await expect(reintentar).toBeFocused();
  const axe = await new AxeBuilder({ page }).include('#sco').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  servidor.disponible(true);
  await reintentar.click();
  await pantallaVisible(sco, 'p01');
  await expect(estado.filter({ hasText: 'No se pudo cargar' })).toHaveCount(0);
});

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const CURSO = '00000000-0000-4000-8000-000000000990';

test('Entrega: el formato dinámico se explica, se exporta y lo publicado se desactiva y se vuelve a activar', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const pedidos: Record<string, unknown>[] = [];
  const validaciones: Record<string, unknown>[] = [];
  let exportaciones: Record<string, unknown>[] = [];
  let publicacion = { id: '00000000-0000-4000-8000-00000000d001', modoIdioma: 'unico', versionCurso: 3, activa: true, servidor: 'https://app.aptio.pe/api/v1/scorm-dinamico/x/', actualizadoEn: '2026-12-11T15:00:00.000Z' };
  let publicada = false;
  await page.route('**/api/v1/eventos', (r) => r.fulfill({ status: 204, body: '' }));
  await page.route(`**/api/v1/cursos/${CURSO}/validar`, (r) => {
    const pedido = r.request().postDataJSON() as Record<string, unknown>;
    validaciones.push(pedido);
    const dinamico = pedido.formato === 'SCORM12_DINAMICO';
    return r.fulfill({ json: {
      formato: pedido.formato, errores: [], advertencias: dinamico ? ['El curso se carga desde el servidor de Aptio en cada lanzamiento: si el servidor no está disponible, los participantes no pueden abrirlo.'] : [],
      pesoEstimadoMb: dinamico ? 0 : 14.8, pesoEstimadoBytes: dinamico ? 5000 : 15_518_924, limiteMb: 100, origenLimite: 'referencia', superaLimite: false, alternativas: [], recursosPesados: [],
      suspendDataCaracteres: 162, pantallasTotal: 30, pantallasSinAprobar: 0, recursosFaltantes: [], modoIdioma: 'unico', textosIngles: null,
    } });
  });
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => {
    if (r.request().method() === 'POST') {
      pedidos.push(r.request().postDataJSON() as Record<string, unknown>);
      const nueva = { id: '00000000-0000-4000-8000-00000000e201', cursoId: CURSO, formato: 'SCORM12_DINAMICO', perfilLms: 'moodle', modoIdioma: 'unico', versionCurso: 3, estado: 'COMPLETADO', bytes: 2100, informe: { errores: [], advertencias: [] }, motivo: null, nombreArchivo: 'bloqueo-y-etiquetado-scorm12-dinamico-v3.zip', descargaUrl: null, creadoEn: new Date().toISOString() };
      exportaciones = [nueva];
      publicada = true;
      return r.fulfill({ status: 202, json: nueva });
    }
    return r.fulfill({ json: exportaciones });
  });
  await page.route(`**/api/v1/cursos/${CURSO}/publicaciones`, (r) => r.fulfill({ json: publicada ? [publicacion] : [] }));
  const cambios: unknown[] = [];
  await page.route('**/api/v1/publicaciones/*', (r) => {
    const { activa } = r.request().postDataJSON() as { activa: boolean };
    cambios.push(activa);
    publicacion = { ...publicacion, activa };
    return r.fulfill({ json: publicacion });
  });

  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  const formato = page.getByRole('group', { name: 'Formato' });
  await expect(page.getByText(/Todo el curso va dentro del paquete/)).toBeVisible();
  await formato.getByRole('button', { name: 'SCORM 1.2 dinámico · se sube una vez' }).click();
  await expect(page.getByText(/Se sube una vez al LMS y trae el curso del servidor de Aptio/)).toBeVisible();
  await expect.poll(() => validaciones.at(-1)?.formato).toBe('SCORM12_DINAMICO');
  const verificacion = page.getByRole('region', { name: 'Verificación automática' });
  await expect(verificacion.getByText(/Envoltorio SCORM 1.2 de un solo SCO/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'SCORM dinámico publicado' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Exportar SCORM dinámico' }).click();
  expect(pedidos).toEqual([{ formato: 'SCORM12_DINAMICO', perfilLms: 'moodle', modoIdioma: 'unico' }]);
  await expect(page.getByRole('status').filter({ hasText: 'se publica la versión 3 del curso' })).toContainText('no hace falta volver a subirlo');
  await expect(page.getByRole('region', { name: 'Historial de exportaciones' }).getByRole('cell', { name: 'SCORM 1.2 dinámico', exact: true })).toBeVisible();

  const publicado = page.getByRole('region', { name: 'SCORM dinámico publicado' });
  await expect(publicado.getByRole('row').nth(1)).toContainText('Español');
  await expect(publicado.getByRole('row').nth(1)).toContainText('v3');
  await expect(publicado.getByRole('row').nth(1)).toContainText('Activa');
  const axe = await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);

  await publicado.getByRole('button', { name: 'Desactivar el SCORM dinámico en Español' }).click();
  await expect(publicado.getByRole('row').nth(1)).toContainText('Desactivada');
  await expect(page.getByRole('status').filter({ hasText: 'SCORM dinámico desactivado' })).toBeVisible();
  await publicado.getByRole('button', { name: 'Activar el SCORM dinámico en Español' }).click();
  await expect(publicado.getByRole('row').nth(1)).toContainText('Activa');
  expect(cambios).toEqual([false, true]);
});
