// ADR-029 · CP-330 · El paquete SCORM 1.2 en el LMS de prueba (`lms-prueba.ts`) con «saludar con el nombre» y una sopa de
// letras: la portada dice «¡Hola, Ana!» con el nombre que da el LMS, el nombre no vuelve al LMS en ninguna escritura, y la
// sopa se resuelve solo con el teclado (flechas y Enter), con axe WCAG 2.2 A/AA sin violaciones.
import AxeBuilder from '@axe-core/playwright';
import { expect, type FrameLocator, type Page, test } from '@playwright/test';
import { cursoLoto } from '../../../packages/exporters/test/loto.ts';
import { abrirEnLms, type Curso, pantallaVisible, registro, valores } from './lms-prueba';

const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PALABRAS = ['CANDADO', 'ENERGIA', 'ETIQUETA'];

/** LOTO con la portada (p01) y la pantalla de verdadero o falso (p26) cambiada por una sopa de letras. */
function cursoConSopa(): Curso {
  const curso = cursoLoto();
  type Modulo = Curso['modulos'][number];
  const todas = curso.modulos.flatMap((m: Modulo) => m.capsulas.flatMap((c) => c.pantallas));
  const p26 = structuredClone(todas.find((p) => p.id === 'p26')!);
  p26.bloques = p26.bloques.map((b) => (b.tipo === 'interaccion'
    ? { ...b, interaccion: { tipo: 'INT-10', modo: 'formativa', instruccion: { es: 'Encuentra las palabras del bloqueo.' }, datos: { palabras: [
      { id: 'w1', texto: { es: 'Candado' }, pista: { es: 'Asegura el bloqueo en la fuente de energía' } },
      { id: 'w2', texto: { es: 'Energía' } },
      { id: 'w3', texto: { es: 'Etiqueta' } },
    ] } } }
    : b)) as typeof p26.bloques;
  curso.modulos = [{ ...curso.modulos[0]!, capsulas: [{ ...curso.modulos[0]!.capsulas[0]!, pantallas: [todas.find((p) => p.id === 'p01')!, p26] }] }];
  curso.navegacion = { ...curso.navegacion, saludarConNombre: true } as Curso['navegacion'];
  return curso;
}

/** Dónde empieza y termina cada palabra en la cuadrícula que se ve (horizontal → o vertical ↓). */
async function lugares(sco: FrameLocator): Promise<Record<string, [[number, number], [number, number]]>> {
  const letras = await sco.locator('#curso').evaluate((el) => [...el.shadowRoot!.querySelectorAll('.ap-sopa-fila')].map((f) => [...f.querySelectorAll('.ap-sopa-celda')].map((c) => c.textContent ?? '')));
  const r: Record<string, [[number, number], [number, number]]> = {};
  const n = letras.length;
  for (const p of PALABRAS) {
    for (let f = 0; f < n && !r[p]; f++) {
      for (let c = 0; c < n && !r[p]; c++) {
        if (letras[f]!.slice(c, c + p.length).join('') === p) r[p] = [[f, c], [f, c + p.length - 1]];
        else if (letras.slice(f, f + p.length).map((x) => x[c]).join('') === p) r[p] = [[f, c], [f + p.length - 1, c]];
      }
    }
  }
  return r;
}

/** Mueve el foco con las flechas desde la celda enfocada hasta [f, c] y la elige con Enter. */
async function irYElegir(page: Page, desde: [number, number], hasta: [number, number]) {
  const [df, dc] = [hasta[0] - desde[0], hasta[1] - desde[1]];
  for (let i = 0; i < Math.abs(df); i++) await page.keyboard.press(df > 0 ? 'ArrowDown' : 'ArrowUp');
  for (let i = 0; i < Math.abs(dc); i++) await page.keyboard.press(dc > 0 ? 'ArrowRight' : 'ArrowLeft');
  await page.keyboard.press('Enter');
  return hasta;
}

test('CP-330 · en el LMS saluda con el nombre sin devolverlo y la sopa de letras se resuelve con el teclado', async ({ page }) => {
  const sco = await abrirEnLms(page, cursoConSopa(), { nombre: 'Quispe Mamani, Ana Lucía' });
  await pantallaVisible(sco, 'p01');
  const saludo = sco.locator('.ap-saludo');
  await expect(saludo).toHaveText('¡Hola, Ana!');
  await expect(saludo).toHaveAttribute('role', 'status');
  expect((await registro(page)).filter((l) => l[0] === 'LMSGetValue' && l[1] === 'cmi.core.student_name')).toHaveLength(1);

  await sco.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await pantallaVisible(sco, 'p26');
  await expect(saludo).toHaveCount(0);
  const grilla = sco.getByRole('grid', { name: /^Sopa de letras de \d+ por \d+$/ });
  await expect(grilla).toBeVisible();
  await expect(sco.getByRole('list', { name: 'Palabras para encontrar' })).toContainText('Asegura el bloqueo');

  const donde = await lugares(sco);
  expect(Object.keys(donde).sort()).toEqual([...PALABRAS].sort());
  // Solo con el teclado: la única celda tabulable es la primera; desde ahí, flechas y Enter.
  await grilla.locator('.ap-sopa-celda[tabindex="0"]').focus();
  let foco: [number, number] = [0, 0];
  for (const p of PALABRAS) {
    foco = await irYElegir(page, foco, donde[p]![0]);
    foco = await irYElegir(page, foco, donde[p]![1]);
    if (p !== PALABRAS.at(-1)) await expect(sco.locator('.ap-sopa .ap-marcador')).toContainText(`Encontraste ${PALABRAS.indexOf(p) + 1} de 3 palabras`);
  }
  await expect(sco.locator('.ap-sopa-hallada')).toHaveCount(3);
  await expect(sco.locator('.ap-sopa .ap-resultado-texto')).toBeVisible();

  // axe sobre la pantalla con la sopa resuelta (dentro del iframe y del Shadow DOM).
  // Antes, que terminen las animaciones de entrada: a mitad de un fundido el texto tiene menos contraste del real.
  await page.frame({ url: /paquete\/index\.html/ })!.evaluate(async () => {
    const sombra = document.getElementById('curso')?.shadowRoot;
    const todas = [...document.getAnimations(), ...(sombra?.getAnimations() ?? [])];
    await Promise.all(todas.filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime))).map((a) => a.finished.catch(() => undefined)));
  });
  const { violations } = await new AxeBuilder({ page }).withTags(REGLAS).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);

  // El nombre nunca vuelve al LMS: ni en student_name ni dentro de otro valor (suspend_data, ubicación…).
  const escrituras = (await registro(page)).filter((l) => l[0] === 'LMSSetValue');
  expect(escrituras.length).toBeGreaterThan(0);
  expect(escrituras.some((l) => l[1] === 'cmi.core.student_name' || /Ana|Quispe/.test(l[2] ?? ''))).toBe(false);
  expect((await valores(page))['cmi.core.student_name']).toBe('Quispe Mamani, Ana Lucía');
});

test('CP-330 · sin la opción el paquete no pide el nombre al LMS', async ({ page }) => {
  const curso = cursoConSopa();
  curso.navegacion = { ...curso.navegacion, saludarConNombre: false } as Curso['navegacion'];
  const sco = await abrirEnLms(page, curso, { nombre: 'Quispe Mamani, Ana Lucía' });
  await pantallaVisible(sco, 'p01');
  await expect(sco.locator('.ap-saludo')).toHaveCount(0);
  expect((await registro(page)).some((l) => l[1] === 'cmi.core.student_name')).toBe(false);
});
