// SUP-493 · CP-437 · Ningún gesto del personaje queda cortado: ni parado en la escena ni dentro del círculo de las pantallas
// con ilustración de fondo. Se prueba con la narradora del kit listo y cada gesto del catálogo.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { cursoLoto } from './api-simulada';
import { paqueteReproductor } from './paquete-reproductor';

const NARRADORA = readFileSync(new URL('../../../packages/db/recursos/kit-listo/narradora.svg', import.meta.url), 'utf8');
const FONDO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#DCE8F5"/></svg>')}`;
const GESTOS = ['reposo', 'explicar', 'celebrar', 'pensar', 'advertir', 'saludar', 'senalar_izquierda', 'senalar_derecha', 'enumerar', 'encogerse'];
const ORIGEN = 'https://gestos.prueba';

for (const lugar of ['escena', 'círculo'] as const) {
  test(`CP-437 · los gestos se ven enteros en ${lugar === 'escena' ? 'la escena' : 'el círculo'}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 827 });
    const paquete = paqueteReproductor();
    await page.route(`${ORIGEN}/**`, (ruta) => ruta.request().url().endsWith('.js')
      ? ruta.fulfill({ status: 200, contentType: 'text/javascript', body: paquete })
      : ruta.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><html lang="es"><head><title>Gestos</title><script src="${ORIGEN}/r.js"></script></head><body style="margin:0"><div id="curso" style="height:827px"></div></body></html>` }));
    await page.goto(`${ORIGEN}/index.html`);
    for (const gesto of GESTOS) {
      const curso = cursoLoto() as { modulos: { capsulas: { pantallas: Record<string, unknown>[] }[] }[] };
      curso.modulos = [{ ...curso.modulos[0]!, capsulas: [{ ...curso.modulos[0]!.capsulas[0]!, pantallas: [{
        id: 'p01', tipo: 'contenido', titulo: { es: 'Gestos' }, obligatoria: false, disposicion: 'idea',
        ajustes: { 'p01-ana': { gesto } },
        bloques: [
          { id: 'p01-titulo', tipo: 'texto', rol: 'titulo', contenido: { es: 'Lo que lograrás' } },
          { id: 'p01-parrafo', tipo: 'texto', rol: 'parrafo', contenido: { es: 'Reconoce cada tipo de energía y cómo se aísla antes de intervenir el equipo.' } },
          { id: 'p01-ana', tipo: 'personaje', recursoId: 'ana', pose: 'neutral', lado: 'derecha' },
          ...(lugar === 'círculo' ? [{ id: 'p01-img', tipo: 'imagen', recursoId: 'fondo', comoFondo: true, decorativa: true }] : []),
        ],
      }] }] }];
      const cortes = await page.evaluate(async ({ curso, svg, fondo }) => {
        const caja = document.getElementById('curso')!;
        caja.replaceChildren(document.createElement('div'));
        const raiz = caja.firstElementChild as HTMLElement;
        raiz.style.height = '100%';
        (window as unknown as { AptioReproductor: { montar: (e: HTMLElement, c: unknown, o: unknown) => unknown } }).AptioReproductor.montar(raiz, curso, {
          urlRecurso: (id: string) => (id === 'fondo' ? fondo : undefined), cargarSvg: async () => svg,
          kit: { paleta: { primario: '#1F4E79', secundario: '#1F7468', acento: '#F4A261', texto: '#1B1B1B', fondo: '#FFFFFF' }, escenas: [{ id: 'e', url: fondo, zona: { x: 4, y: 8, ancho: 56, alto: 80 }, personaje: 'derecha' }] },
        });
        await new Promise((r) => { setTimeout(r, 900); });
        const sombra = raiz.shadowRoot!;
        const figura = sombra.querySelector('.ap-escenario-personaje')!;
        const circulo = getComputedStyle(figura).borderRadius === '50%';
        const marco = figura.getBoundingClientRect();
        const panel = sombra.querySelector('.ap-escenario-zona > .ap-contenido')!.getBoundingClientRect();
        const lienzo = sombra.querySelector('.ap-lienzo')!.getBoundingClientRect();
        const fuera: string[] = [];
        for (const id of ['art_mano_izq', 'art_mano_der']) {
          const m = figura.querySelector(`[id="${id}"]`)!.getBoundingClientRect();
          const [x, y] = [m.left + m.width / 2, m.top + m.height / 2];
          if (circulo) {
            const radio = marco.width / 2;
            const d = Math.hypot(x - marco.left - radio, y - marco.top - radio) + m.width / 2;
            // Las manos caídas quedan bajo el borde del busto; las levantadas (de la mitad del torso hacia arriba) van enteras.
            if (y < marco.top + marco.height * 0.7 && d > radio - 3) fuera.push(`${id} pasa el círculo por ${Math.round(d - radio)}`);
          } else {
            if (m.left < panel.right) fuera.push(`${id} detrás del panel`);
            if (m.right > lienzo.right || m.left < lienzo.left) fuera.push(`${id} fuera de la pantalla`);
          }
        }
        return fuera;
      }, { curso, svg: NARRADORA, fondo: FONDO });
      await page.screenshot({ path: test.info().outputPath(`${gesto}.png`) });
      expect.soft(cortes, gesto).toEqual([]);
    }
  });
}
