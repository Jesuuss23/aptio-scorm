// HU-1901 · CP-200 · Entrega › «Video corto para redes»: «✦ Proponer guion» pide IA-24 con la duración elegida, el guion
// llega con el gancho, las pantallas en su orden con su rótulo y los motivos de la IA, y el cierre. Se ajusta (bajar una
// pantalla, quitar otra, agregar una, cambiar el gancho) con la duración recalculada; un guion de menos de 30 s no se
// exporta. «Exportar video corto» pide una exportación por formato con el guion revisado, y el historial la muestra con
// su formato. axe WCAG 2.2 A/AA sin violaciones. La API se simula.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

const PROYECTO = '00000000-0000-4000-8000-000000000701';
const CURSO = '00000000-0000-4000-8000-000000000990';

test('CP-200 · el guion del video corto se propone, se ajusta y se exporta en los formatos elegidos (axe sin violaciones)', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const pedidosIA: Record<string, unknown>[] = [];
  const pedidos: Record<string, unknown>[] = [];
  type Exp = Record<string, unknown> & { id: string; estado: string };
  const lista: Exp[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(`/cursos/${CURSO}/propuestas`)) pedidosIA.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.route('**/api/v1/eventos', (r) => r.fulfill({ status: 204, body: '' }));
  await page.route(`**/api/v1/cursos/${CURSO}/publicaciones`, (r) => r.fulfill({ json: [] }));
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => {
    if (r.request().method() === 'POST') {
      const pedido = r.request().postDataJSON() as Record<string, unknown> & { videoCorto?: { relacion: string } };
      pedidos.push(pedido);
      const nueva: Exp = {
        id: `00000000-0000-4000-8000-00000000e3${String(lista.length).padStart(2, '0')}`, cursoId: CURSO, formato: pedido.formato, perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 1, estado: 'EN_COLA',
        bytes: null, informe: null, motivo: null, nombreArchivo: null, descargaUrl: null, creadoEn: new Date().toISOString(), relacion: pedido.videoCorto?.relacion,
      };
      lista.unshift(nueva);
      return r.fulfill({ status: 202, json: nueva });
    }
    return r.fulfill({ json: lista });
  });

  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  const seccion = page.getByRole('region', { name: 'Video corto para redes' });
  await expect(seccion).toBeVisible();
  await seccion.getByRole('group', { name: 'Duración del video corto' }).getByRole('button', { name: '60 s' }).click();
  await seccion.getByRole('button', { name: '✦ Proponer guion' }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'La IA propuso el guion' })).toBeVisible({ timeout: 10_000 });
  expect(pedidosIA).toEqual([{ tipo: 'video-corto', duracionObjetivoS: 60, plantilla: 'libre' }]);

  const guion = seccion.getByRole('group', { name: 'Guion del video corto' });
  await expect(guion.getByLabel('Gancho (el inicio, 2,5 s)')).toHaveValue('¿Apagaste la máquina? Todavía puede lastimarte.');
  const escenas = guion.locator('[data-escena]');
  await expect(escenas).toHaveCount(6);
  await expect(escenas.first()).toContainText('4. Apagado no es lo mismo que seguro');
  await expect(escenas.first()).toContainText('✦ Abre con el error más común');
  await expect(guion.getByLabel('Rótulo de 5. ¿Qué es la energía peligrosa?')).toHaveValue('Energía peligrosa');
  const duracion = guion.locator('[data-duracion]');
  await expect(duracion).toContainText('Dura 43 s (pediste 60 s). Listo para exportar.');

  // Ajustes del equipo: cambiar el gancho, bajar la primera pantalla, quitar una y agregar otra.
  await guion.getByLabel('Gancho (el inicio, 2,5 s)').fill('¿Apagado es seguro?');
  await guion.getByRole('button', { name: 'Bajar 4. Apagado no es lo mismo que seguro' }).click();
  await expect(escenas.nth(1)).toHaveAttribute('data-escena', 'p04');
  await guion.getByRole('button', { name: 'Quitar 13. Pasos 1 a 3' }).click();
  await expect(escenas).toHaveCount(5);
  await guion.getByLabel('Agregar pantalla').selectOption('p16');
  await guion.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(escenas.last()).toHaveAttribute('data-escena', 'p16');
  await expect(duracion).toContainText('Dura 43 s');

  // Con dos pantallas no llega a 30 s: no se exporta.
  for (const id of ['p08', 'p14', 'p19', 'p16']) await guion.locator(`[data-escena="${id}"]`).getByRole('button', { name: /^Quitar/ }).click();
  await expect(duracion).toContainText('debe durar de 30 a 90 s');
  await expect(guion.getByRole('button', { name: /Exportar video corto/ })).toBeDisabled();
  for (const id of ['p08', 'p14', 'p19', 'p16']) {
    await guion.getByLabel('Agregar pantalla').selectOption(id);
    await guion.getByRole('button', { name: 'Agregar', exact: true }).click();
  }
  await expect(duracion).toContainText('Listo para exportar.');

  // HU-2011 · CP-249 · La IA propuso «Tensión» para la música; sin pistas aprobadas, el video va sin música.
  const musica = guion.getByRole('group', { name: 'Música de fondo' });
  await expect(musica.getByLabel('Tono')).toHaveValue('tension');
  await expect(musica.getByLabel('Tono').locator('option:checked')).toHaveText('Tensión (propuesto por la IA)');
  await expect(musica).toContainText('No hay música aprobada con el tono «Tensión»');
  const axe = await new AxeBuilder({ page }).include('section.video-corto').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);

  // Sin el cuadrado: dos formatos, dos exportaciones con el mismo guion revisado.
  await guion.getByRole('group', { name: 'Formatos del video corto' }).getByRole('button', { name: 'Cuadrado 1:1' }).click();
  await guion.getByRole('button', { name: 'Exportar video corto (2 formatos)' }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'Video corto pedido en 9:16, 16:9 con la versión 1 del curso' })).toBeVisible();
  const escenasEsperadas = ['p05', 'p04', 'p08', 'p14', 'p19', 'p16'];
  expect(pedidos.map((p) => (p.videoCorto as { relacion: string }).relacion)).toEqual(['9:16', '16:9']);
  for (const p of pedidos) {
    expect(p).toMatchObject({ formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', musica: { piezaId: null }, videoCorto: { guion: { tonoMusica: 'tension', gancho: '¿Apagado es seguro?', cierre: 'Bloquea, etiqueta y verifica. Siempre.' } } });
    expect((p.videoCorto as { guion: { escenas: { pantallaId: string }[] } }).guion.escenas.map((e) => e.pantallaId)).toEqual(escenasEsperadas);
  }
  const historial = page.getByRole('region', { name: 'Historial de exportaciones' });
  await expect(historial.getByRole('row').nth(1)).toContainText('Video corto · 16:9');
  await expect(historial.getByRole('row').nth(2)).toContainText('Video corto · 9:16');
});

// HU-1902 · CP-204 · Elegir la plantilla antes de pedir el guion: «Mito o realidad» va en el pedido, el guion llega con
// sus rótulos de mito y realidad, la regla de la plantilla se comprueba al editar, y la exportación lleva la plantilla.
test('CP-204 · el guion se pide con la plantilla elegida y sus reglas se comprueban antes de exportar (axe sin violaciones)', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const pedidosIA: Record<string, unknown>[] = [];
  const pedidos: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(`/cursos/${CURSO}/propuestas`)) pedidosIA.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.route('**/api/v1/eventos', (r) => r.fulfill({ status: 204, body: '' }));
  await page.route(`**/api/v1/cursos/${CURSO}/publicaciones`, (r) => r.fulfill({ json: [] }));
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => {
    if (r.request().method() !== 'POST') return r.fulfill({ json: [] });
    const pedido = r.request().postDataJSON() as Record<string, unknown> & { videoCorto?: { relacion: string } };
    pedidos.push(pedido);
    return r.fulfill({ status: 202, json: { id: '00000000-0000-4000-8000-00000000e401', cursoId: CURSO, formato: pedido.formato, perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 1, estado: 'EN_COLA', bytes: null, informe: null, motivo: null, nombreArchivo: null, descargaUrl: null, creadoEn: new Date().toISOString(), relacion: pedido.videoCorto?.relacion } });
  });

  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  const seccion = page.getByRole('region', { name: 'Video corto para redes' });
  const plantillas = seccion.getByRole('group', { name: 'Plantilla del video corto' });
  await expect(plantillas.getByRole('button')).toHaveText(['Libre', 'Dato impactante', 'Mito o realidad', 'Paso a paso', 'Pregunta al espectador', 'Caso', 'Historia']);
  await expect(plantillas.getByRole('button', { name: 'Libre' })).toHaveAttribute('aria-pressed', 'true');
  await plantillas.getByRole('button', { name: 'Mito o realidad' }).click();
  await expect(seccion.locator('[data-plantilla]')).toHaveText('Desmiente una creencia común: cada pantalla es un mito o la realidad.');
  await seccion.getByRole('button', { name: '✦ Proponer guion' }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'La IA propuso el guion' })).toBeVisible({ timeout: 10_000 });
  expect(pedidosIA).toEqual([{ tipo: 'video-corto', duracionObjetivoS: 45, plantilla: 'mito-realidad' }]);

  const guion = seccion.getByRole('group', { name: 'Guion del video corto' });
  await expect(guion.locator('[data-guion-plantilla]')).toContainText('Plantilla Mito o realidad');
  await expect(guion.getByLabel('Rótulo de 4. Apagado no es lo mismo que seguro')).toHaveValue('Mito: apagado es seguro');
  await expect(guion.getByLabel('Rótulo de 8. La energía residual')).toHaveValue('Realidad: queda energía guardada');
  const duracion = guion.locator('[data-duracion]');
  await expect(duracion).toContainText('Dura 37 s (pediste 45 s). Listo para exportar.');

  // Un rótulo que no sigue la plantilla: el aviso nombra la regla y no se exporta.
  await guion.getByLabel('Rótulo de 4. Apagado no es lo mismo que seguro').fill('Apagar no basta');
  await expect(duracion).toContainText('Mito o realidad: el rótulo de la primera pantalla empieza con «Mito»');
  await expect(guion.getByRole('button', { name: /Exportar video corto/ })).toBeDisabled();
  await guion.getByLabel('Rótulo de 4. Apagado no es lo mismo que seguro').fill('Mito: apagar basta');
  await expect(duracion).toContainText('Listo para exportar.');

  const axe = await new AxeBuilder({ page }).include('section.video-corto').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);

  const formatos = guion.getByRole('group', { name: 'Formatos del video corto' });
  for (const f of ['Cuadrado 1:1', 'Horizontal 16:9']) await formatos.getByRole('button', { name: f }).click();
  await guion.getByRole('button', { name: 'Exportar video corto' }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'Video corto pedido en 9:16' })).toBeVisible();
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0]).toMatchObject({ formato: 'VIDEO_CORTO', videoCorto: { relacion: '9:16', guion: { plantilla: 'mito-realidad' } } });
  expect((pedidos[0]!.videoCorto as { guion: { escenas: unknown[] } }).guion.escenas[0]).toEqual({ pantallaId: 'p04', rotulo: 'Mito: apagar basta' });
});

// ADR-027 fase 4 · CP-313 · El video contado como historia: la plantilla «Historia» va en el pedido, el guion llega con
// el problema, lo que pasó y cómo lo resolvió; el llamado a la acción suma su tarjeta, se comprueba y va en la exportación.
test('CP-313 · la historia con su llamado a la acción se revisa y se exporta (axe sin violaciones)', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const pedidosIA: Record<string, unknown>[] = [];
  const pedidos: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(`/cursos/${CURSO}/propuestas`)) pedidosIA.push(r.postDataJSON() as Record<string, unknown>);
  });
  await page.route('**/api/v1/eventos', (r) => r.fulfill({ status: 204, body: '' }));
  await page.route(`**/api/v1/cursos/${CURSO}/publicaciones`, (r) => r.fulfill({ json: [] }));
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => {
    if (r.request().method() !== 'POST') return r.fulfill({ json: [] });
    const pedido = r.request().postDataJSON() as Record<string, unknown> & { videoCorto?: { relacion: string } };
    pedidos.push(pedido);
    return r.fulfill({ status: 202, json: { id: `00000000-0000-4000-8000-00000000e40${pedidos.length + 1}`, cursoId: CURSO, formato: pedido.formato, perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 1, estado: 'EN_COLA', bytes: null, informe: null, motivo: null, nombreArchivo: null, descargaUrl: null, creadoEn: new Date().toISOString(), relacion: pedido.videoCorto?.relacion } });
  });

  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  const seccion = page.getByRole('region', { name: 'Video corto para redes' });
  await seccion.getByRole('group', { name: 'Plantilla del video corto' }).getByRole('button', { name: 'Historia' }).click();
  await expect(seccion.locator('[data-plantilla]')).toHaveText('Cuenta el tema como una historia: una persona con un problema, lo que pasa y cómo lo resuelve.');
  await seccion.getByRole('button', { name: '✦ Proponer guion' }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'La IA propuso el guion' })).toBeVisible({ timeout: 10_000 });
  expect(pedidosIA).toEqual([{ tipo: 'video-corto', duracionObjetivoS: 45, plantilla: 'historia' }]);

  const guion = seccion.getByRole('group', { name: 'Guion del video corto' });
  await expect(guion.locator('[data-guion-plantilla]')).toContainText('Plantilla Historia');
  await expect(guion.getByLabel('Rótulo de 9. Un ejemplo de planta')).toHaveValue('El problema: apagada no es segura');
  await expect(guion.getByLabel('Rótulo de 8. La energía residual')).toHaveValue('Lo que pasó: quedaba energía');
  await expect(guion.getByLabel('Rótulo de 14. Pasos 4 a 6')).toHaveValue('Cómo lo resolvió: aisló y bloqueó');
  // ADR-027 fase 4, entrega 3 · CP-320 · Cada pantalla dice qué escena lleva en el video.
  // SUP-455 · Sin clip, la pantalla compuesta, aunque tenga ilustración.
  await expect(guion.locator('[data-escena="p08"] [data-escena-tipo]')).toHaveText('Pantalla del curso');
  await expect(guion.locator('[data-escena="p09"] [data-escena-tipo]')).toHaveText('Pantalla del curso');
  const duracion = guion.locator('[data-duracion]');
  await expect(duracion).toContainText('Listo para exportar.');
  const sinLlamado = Number(await duracion.getAttribute('data-duracion'));

  // El llamado a la acción: suma 3 s, pide su texto y va donde se elija.
  await guion.getByLabel('Agregar un llamado a la acción (una tarjeta de 3 s)').check();
  await expect(duracion).toContainText('Falta el texto del llamado a la acción');
  await expect(guion.getByRole('button', { name: /Exportar video corto/ })).toBeDisabled();
  expect(Number(await duracion.getAttribute('data-duracion'))).toBeCloseTo(sinLlamado + 3, 2);
  await guion.getByLabel('Texto del llamado').fill('Inscríbete en el curso completo');
  await guion.getByLabel('Enlace (opcional)').fill('aulas.example.com/loto');
  const posiciones = guion.getByRole('group', { name: 'Dónde va el llamado a la acción' });
  await expect(posiciones.getByRole('button', { name: 'Al final, después del cierre' })).toHaveAttribute('aria-pressed', 'true');
  await posiciones.getByRole('button', { name: 'En medio del video' }).click();
  await expect(duracion).toContainText('Listo para exportar.');

  const axe = await new AxeBuilder({ page }).include('section.video-corto').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);

  await guion.getByRole('button', { name: /Exportar video corto/ }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'Video corto pedido en' })).toBeVisible();
  expect(pedidos[0]).toMatchObject({ formato: 'VIDEO_CORTO', videoCorto: { guion: { plantilla: 'historia', llamado: { texto: 'Inscríbete en el curso completo', enlace: 'aulas.example.com/loto', posicion: 'medio' } } } });
});

// ADR-027 fase 4, entrega 2 · CP-317 · La historia narrada con voz nueva: se elige la voz, la narración de cada
// pantalla se edita, el costo se ve y se confirma (cambiar el texto pide confirmarlo otra vez) y va en la exportación.
test('CP-317 · la historia con voz nueva muestra su costo, pide confirmarlo y lo envía al exportar (axe sin violaciones)', async ({ page }) => {
  await simularApi(page, { conSesion: true, conProyectos: true });
  const pedidos: Record<string, unknown>[] = [];
  await page.route('**/api/v1/eventos', (r) => r.fulfill({ status: 204, body: '' }));
  await page.route(`**/api/v1/cursos/${CURSO}/publicaciones`, (r) => r.fulfill({ json: [] }));
  await page.route(`**/api/v1/cursos/${CURSO}/exportaciones`, (r) => {
    if (r.request().method() !== 'POST') return r.fulfill({ json: [] });
    const pedido = r.request().postDataJSON() as Record<string, unknown> & { videoCorto?: { relacion: string } };
    pedidos.push(pedido);
    return r.fulfill({ status: 202, json: { id: `00000000-0000-4000-8000-00000000e50${pedidos.length}`, cursoId: CURSO, formato: pedido.formato, perfilLms: 'generico', modoIdioma: 'unico', versionCurso: 1, estado: 'EN_COLA', bytes: null, informe: null, motivo: null, nombreArchivo: null, descargaUrl: null, creadoEn: new Date().toISOString(), relacion: pedido.videoCorto?.relacion } });
  });

  await page.goto(`/proyectos/${PROYECTO}/entrega`);
  const seccion = page.getByRole('region', { name: 'Video corto para redes' });
  await seccion.getByRole('group', { name: 'Plantilla del video corto' }).getByRole('button', { name: 'Historia' }).click();
  await seccion.getByRole('button', { name: '✦ Proponer guion' }).click();
  await expect(seccion.getByRole('status').filter({ hasText: 'La IA propuso el guion' })).toBeVisible({ timeout: 10_000 });
  const guion = seccion.getByRole('group', { name: 'Guion del video corto' });
  const voces = guion.getByRole('group', { name: 'Voz del video corto' });
  await expect(voces.getByRole('button', { name: 'La voz del curso (sin costo)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(guion.getByLabel('Narración de 9. Un ejemplo de planta')).toHaveCount(0);

  await voces.getByRole('button', { name: 'La historia narrada con voz nueva' }).click();
  const narracion = guion.getByLabel('Narración de 9. Un ejemplo de planta');
  await expect(narracion).toHaveValue(/^Una operaria iba a limpiar una faja apagada\./);
  const costo = guion.locator('[data-costo-voz]');
  await expect(costo).toContainText('La voz nueva cuesta unos US$');
  await expect(costo).toContainText('con 3 formatos');
  const exportar = guion.getByRole('button', { name: /Exportar video corto/ });
  await expect(exportar).toBeDisabled();
  const confirmar = guion.getByLabel('Confirmo el costo de la voz nueva');
  await confirmar.check();
  await expect(exportar).toBeEnabled();
  // Cambiar la narración cambia el costo: hay que confirmarlo otra vez.
  await narracion.fill('Una operaria iba a limpiar una faja apagada y la faja se movió sola al liberar la presión del cilindro, porque nadie la había bloqueado antes.');
  await expect(confirmar).not.toBeChecked();
  await expect(exportar).toBeDisabled();
  await confirmar.check();

  const axe = await new AxeBuilder({ page }).include('section.video-corto').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations).toEqual([]);

  const formatos = guion.getByRole('group', { name: 'Formatos del video corto' });
  for (const f of ['Cuadrado 1:1', 'Horizontal 16:9']) await formatos.getByRole('button', { name: f }).click();
  await exportar.click();
  await expect(seccion.getByRole('status').filter({ hasText: 'Video corto pedido en 9:16' })).toBeVisible();
  const usd = Number(await costo.getAttribute('data-costo-voz'));
  expect(usd).toBeGreaterThan(0);
  expect(pedidos[0]).toMatchObject({ videoCorto: { confirmaCostoUsd: usd, guion: { plantilla: 'historia', voz: 'historia' } } });
  expect((pedidos[0]!.videoCorto as { guion: { escenas: { narracion: string }[] } }).guion.escenas[0]!.narracion).toMatch(/^Una operaria iba a limpiar una faja apagada y la faja/);
});

