// HU-2017 (ADR-025) · CP-271 · La lista de control del paquete en Entrega: con LOTO los 9 puntos están en orden; cuando
// algo falla, la verificación dice cuántos puntos hay por arreglar y, en cada uno, cómo arreglarlo, sin impedir
// exportar. axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { listaControl, type PesoRecurso } from '@aptio/exporters';
import { expect, type Page, test } from '@playwright/test';
import { cursoLoto, recursosLoto } from '../../../packages/exporters/test/loto.ts';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const CURSO = '00000000-0000-4000-8000-000000000990';
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
const pesos: PesoRecurso[] = recursosLoto().map((r) => ({ id: r.id, nombre: r.nombre, bytes: typeof r.datos === 'string' ? r.datos.length : r.datos.byteLength }));
const BASE = {
  formato: 'SCORM12', errores: [], advertencias: [], pesoEstimadoMb: 4.2, pesoEstimadoBytes: 4_400_000, limiteMb: 100, origenLimite: 'referencia', superaLimite: false, alternativas: [],
  recursosPesados: [], suspendDataCaracteres: 162, pantallasTotal: 30, pantallasSinAprobar: 0, recursosFaltantes: [], modoIdioma: 'unico', textosIngles: null, objetivosSinAlinear: 0, creditos: null,
};

async function simular(page: Page, lista: ReturnType<typeof listaControl>) {
  await simularApi(page, { conSesion: true, conProyectos: true });
  await page.route(`**/api/v1/cursos/${CURSO}/validar`, (r) => r.fulfill({ json: { ...BASE, listaControl: lista } }));
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => r.fulfill({ json: [] }));
}
const seccion = (page: Page) => page.getByRole('region', { name: 'Verificación automática' });
const lista = (page: Page) => seccion(page).getByRole('list', { name: 'Lista de control del paquete' });

test('CP-271 · con LOTO, los 9 puntos de la lista de control están en orden', async ({ page }) => {
  await simular(page, listaControl(cursoLoto(), { formato: 'SCORM12', idioma: 'es', pesos, suspendDataCaracteres: 162 }));
  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  await expect(seccion(page).getByText('Los 9 puntos están en orden.')).toBeVisible();
  await expect(lista(page).getByRole('listitem')).toHaveCount(9);
  await expect(lista(page).locator('li.aviso')).toHaveCount(0);
  await expect(lista(page).getByRole('listitem').filter({ hasText: 'Respuestas de la evaluación reportadas.' })).toContainText('cmi.interactions (p28)');
  const axe = await new AxeBuilder({ page }).include('.lista-control').withTags(REGLAS).analyze();
  expect(axe.violations).toEqual([]);
});

test('CP-271 · lo que falla dice cómo arreglarlo y no impide exportar', async ({ page }) => {
  const curso = cursoLoto();
  const p18 = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === 'p18')!;
  delete (p18.bloques.find((b) => b.tipo === 'video') as { subtitulos?: unknown }).subtitulos;
  await simular(page, listaControl(curso, { formato: 'SCORM12', idioma: 'es', pesos, suspendDataCaracteres: 162, kit: { tipografias: { titulos: 'Comic Sans MS' } } }));
  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  await expect(seccion(page).getByText('2 de 9 puntos por arreglar. Puedes exportar igual; conviene arreglarlos antes de entregar.')).toBeVisible();
  const fallas = lista(page).locator('li.aviso');
  await expect(fallas).toHaveCount(2);
  await expect(fallas.nth(0)).toContainText('Tipografías del kit. «Comic Sans MS» no está en el catálogo con licencia web');
  await expect(fallas.nth(0)).toContainText('Cómo arreglarlo: Elige en el kit una tipografía del catálogo');
  await expect(fallas.nth(1)).toContainText('Subtítulos en todo audio y video. Sin subtítulos: el video de p18.');
  await expect(page.getByRole('button', { name: 'Exportar SCORM 1.2' })).toBeEnabled();
});
