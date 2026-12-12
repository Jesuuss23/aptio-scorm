// HU-1816 · CP-182 · Entrega: «Video narrado · MP4» se explica, no pide LMS ni ofrece ES + EN, muestra la duración y lo
// que se ve distinto en el video, «Exportar video» lo pide en un idioma y el historial lo descarga como MP4. axe WCAG 2.2
// A/AA sin violaciones. La API se simula.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const CURSO = '00000000-0000-4000-8000-000000000990';
const DESCARGA = 'https://s3-descarga.prueba/video.mp4?X-Amz-Expires=900';
const MP4 = Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);

const BASE = {
  errores: [], pesoEstimadoMb: 14.8, pesoEstimadoBytes: 15_518_924, limiteMb: 100, origenLimite: 'referencia', superaLimite: false, alternativas: [], recursosPesados: [],
  suspendDataCaracteres: 162, pantallasTotal: 30, pantallasSinAprobar: 0, recursosFaltantes: [], modoIdioma: 'unico', textosIngles: null,
};
const AVISO = 'El video muestra cada pantalla en movimiento con su narración y sus subtítulos, en orden: las actividades y la evaluación no se responden y no hay seguimiento ni nota.';
const QUIETAS = 'Las pantallas 7, 10, 15, 17, 18, 20, 22, 25, 26, 28 tienen una actividad o un video: en el video se ven quietas, sin responder.';
const VIDEO = {
  ...BASE, formato: 'VIDEO', limiteMb: null, origenLimite: null, suspendDataCaracteres: null, duracionS: 162.4, pesoEstimadoBytes: 20_300_000, pesoEstimadoMb: 19.36,
  advertencias: [AVISO, QUIETAS],
};

test('CP-182 · el video narrado se explica, se exporta en un idioma y se descarga como MP4 (axe sin violaciones)', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const validaciones: Record<string, unknown>[] = [];
  const pedidos: Record<string, unknown>[] = [];
  type Exp = Record<string, unknown> & { id: string; estado: string };
  const lista: Exp[] = [];
  await page.route(`**/api/v1/cursos/${CURSO}/validar`, (r) => {
    const pedido = r.request().postDataJSON() as Record<string, unknown>;
    validaciones.push(pedido);
    return r.fulfill({ json: pedido.formato === 'VIDEO' ? VIDEO : { ...BASE, formato: pedido.formato, advertencias: [] } });
  });
  await page.route('**/api/v1/eventos', (r) => r.fulfill({ status: 204, body: '' }));
  await page.route(`**/api/v1/cursos/${CURSO}/publicaciones`, (r) => r.fulfill({ json: [] }));
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => {
    if (r.request().method() === 'POST') {
      const pedido = r.request().postDataJSON() as Record<string, unknown>;
      pedidos.push(pedido);
      const nueva: Exp = {
        id: '00000000-0000-4000-8000-00000000e201', cursoId: CURSO, formato: pedido.formato, perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 3, estado: 'EN_COLA',
        bytes: null, informe: null, motivo: null, nombreArchivo: null, descargaUrl: null, creadoEn: new Date().toISOString(),
      };
      lista.unshift(nueva);
      return r.fulfill({ status: 202, json: nueva });
    }
    for (const e of lista) {
      if (e.estado === 'EN_COLA') e.estado = 'EN_CURSO';
      else if (e.estado === 'EN_CURSO') Object.assign(e, { estado: 'COMPLETADO', bytes: MP4.byteLength, nombreArchivo: 'bloqueo-y-etiquetado-video-v3.mp4', informe: { errores: [], advertencias: [QUIETAS], duracionS: 162.4, pantallas: 30 } });
    }
    return r.fulfill({ json: lista });
  });
  await page.route('**/api/v1/exportaciones/*', (r) => r.fulfill({ json: { ...lista[0], descargaUrl: DESCARGA } }));
  await page.route('https://s3-descarga.prueba/video.mp4*', (r) => r.fulfill({
    body: MP4, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="bloqueo-y-etiquetado-video-v3.mp4"' },
  }));

  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  const formato = page.getByRole('group', { name: 'Formato' });
  const idioma = page.getByRole('group', { name: 'Idioma' });
  await expect(idioma.getByRole('button', { name: 'ES + EN en el mismo paquete' })).toBeVisible();
  await formato.getByRole('button', { name: 'Video narrado · MP4' }).click();
  await expect(formato.getByRole('button', { name: 'Video narrado · MP4' })).toHaveAttribute('aria-pressed', 'true');

  // Sin LMS destino ni «ES + EN»: el video se arma en el idioma del curso.
  await expect(page.getByRole('group', { name: 'LMS destino' })).toHaveCount(0);
  await expect(idioma.getByRole('button', { name: 'ES + EN en el mismo paquete' })).toHaveCount(0);
  await expect(idioma.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-formato="VIDEO"]')).toContainText('Un MP4 de 1920 × 1080 con cada pantalla en orden');
  await expect(page.getByText('El video se arma en el idioma del curso, con su voz y sus subtítulos.')).toBeVisible();

  const verificacion = page.getByRole('region', { name: 'Verificación automática' });
  await expect(verificacion.locator('[data-duracion]')).toHaveText('2:42');
  await expect(verificacion.getByText(AVISO)).toBeVisible();
  await expect(verificacion.getByText(QUIETAS)).toBeVisible();
  await expect(verificacion.getByText(/Video MP4 con cada pantalla en movimiento, su voz y sus subtítulos/)).toBeVisible();
  await expect(verificacion.getByText(/suspend_data/)).toHaveCount(0);
  expect(validaciones.at(-1)).toEqual({ formato: 'VIDEO', perfilLms: 'generico', modoIdioma: 'unico' });

  const axe = await new AxeBuilder({ page }).include('section[aria-label="Exportar"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);

  await page.getByRole('button', { name: 'Exportar video' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'se arma el video con la versión 3 del curso' })).toBeVisible();
  expect(pedidos).toEqual([{ formato: 'VIDEO', perfilLms: 'generico', modoIdioma: 'unico' }]);

  const fila = page.getByRole('region', { name: 'Historial de exportaciones' }).getByRole('row').nth(1);
  await expect(fila).toContainText('Video narrado');
  await expect(fila).toContainText('Listo', { timeout: 10_000 });
  const descarga = page.waitForEvent('download');
  await fila.getByRole('button', { name: 'Descargar bloqueo-y-etiquetado-video-v3.mp4' }).click();
  expect((await descarga).suggestedFilename()).toBe('bloqueo-y-etiquetado-video-v3.mp4');
});
