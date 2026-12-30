// @vitest-environment happy-dom
// CP-416 · CP-417 · ADR-036 y SUP-485 · Lo que se rompió en el paquete V5: clasificar con 8 elementos y 4 grupos muestra
// un elemento a la vez, y una exploración sin su escena usa la ilustración de la pantalla en lugar de un marco vacío.
import { describe, expect, it } from 'vitest';
import { clasificar } from '../src/interacciones/clasificar.ts';
import type { ContextoActividad } from '../src/interacciones/comun.ts';
import { dibujarPantalla } from '../src/pantalla.ts';
import { textos } from '../src/textos.ts';
import type { Bloque, BloqueInteraccion, Pantalla, ResultadoActividad } from '../src/tipos.ts';

const PALETA = { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033', blanco: '#FFFFFF', alerta: '#B42318' };

describe('clasificar de a uno (CP-416)', () => {
  const grupos = ['Eléctrica', 'Mecánica', 'Hidráulica', 'Neumática'].map((g, i) => ({ id: `g${i}`, etiqueta: { es: g } }));
  const elementos = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, contenido: { texto: { es: `Fuente ${i}` } }, grupoCorrecto: `g${i % 4}`, retroalimentacion: { es: `Porque ${i}` } }));
  const abrir = () => {
    const resultados: ResultadoActividad[] = [];
    const ctx: ContextoActividad = { id: 'p05', idioma: 'es', tx: textos('es'), modo: 'formativa', intentosMaximos: null, urlRecurso: () => undefined, anunciar: () => undefined, terminar: (r) => resultados.push(r), activo: () => true };
    const el = clasificar({ grupos, elementos }, ctx);
    document.body.replaceChildren(el);
    return { el, resultados };
  };
  const carta = (el: Element) => el.querySelector<HTMLElement>('.ap-elemento');
  const grupo = (el: Element, id: string) => el.querySelector<HTMLButtonElement>(`[data-grupo="${id}"]`)!;
  const comprobar = (el: Element) => el.querySelector<HTMLButtonElement>('.ap-acciones button')!;

  it('se ve un solo elemento y cada grupo tiene un único botón, sin importar cuántos elementos haya', () => {
    const { el } = abrir();
    expect(el.querySelectorAll('.ap-elemento')).toHaveLength(1);
    expect(el.querySelectorAll('[data-grupo]')).toHaveLength(4);
    expect(comprobar(el).disabled).toBe(true);
  });

  it('una ficha ya puesta se devuelve al mazo; al comprobar se explica cada error', () => {
    const { el, resultados } = abrir();
    const primera = carta(el)!.dataset.elemento!;
    grupo(el, 'g0').click();
    el.querySelector<HTMLButtonElement>(`[data-ficha="${primera}"]`)!.click();
    expect(carta(el)!.dataset.elemento).toBe(primera);
    // Todo bien, menos el primero.
    for (let i = 0; carta(el); i++) {
      const e = elementos.find((x) => x.id === carta(el)!.dataset.elemento)!;
      grupo(el, i === 0 ? `g${(Number(e.grupoCorrecto[1]) + 1) % 4}` : e.grupoCorrecto).click();
    }
    comprobar(el).click();
    expect(resultados).toEqual([{ completada: true, puntaje: 88 }]);
    expect(el.querySelectorAll('.ap-ficha.ap-error')).toHaveLength(1);
    const error = elementos.find((x) => x.id === primera)!;
    expect(el.querySelector('.ap-retro')!.textContent).toContain(`Va en «${grupos[Number(error.grupoCorrecto[1])]!.etiqueta.es}». ${error.retroalimentacion.es}`);
    // Tocar otra ficha cambia la explicación.
    const otra = elementos.find((x) => x.id !== primera)!;
    el.querySelector<HTMLButtonElement>(`[data-ficha="${otra.id}"]`)!.click();
    expect(el.querySelector('.ap-retro')!.textContent).toContain(otra.retroalimentacion.es);
  });
});

describe('exploración sin su escena (CP-417)', () => {
  const imagen: Bloque = { id: 'p04-faja', tipo: 'imagen', recursoId: 'img', decorativa: false, alt: { es: 'Faja 3 de costado' }, comoFondo: true } as Bloque;
  const actividad: Bloque = { id: 'p04-act', tipo: 'interaccion', interaccion: { tipo: 'INT-06', modo: 'formativa', datos: { imagenId: 'p04-escena', alt: { es: 'Otra' }, puntos: [] } } } as unknown as Bloque;
  const dibujar = (urls: Record<string, string>) => {
    const recibidos: BloqueInteraccion[] = [];
    const el = dibujarPantalla({ id: 'p04', tipo: 'contenido', titulo: { es: 'Toca' }, obligatoria: true, bloques: [actividad, imagen] } as unknown as Pantalla, {
      idioma: 'es', tx: textos('es'), paleta: PALETA, urlRecurso: (id) => urls[id], revision: false, actividad: (b) => { recibidos.push(b); return document.createElement('div'); },
    });
    return { el, datos: recibidos[0]!.interaccion.datos };
  };

  it('usa la ilustración de la pantalla, con su descripción, y no la repite', () => {
    const { el, datos } = dibujar({ img: 'faja.webp' });
    expect(datos.imagenId).toBe('img');
    expect(datos.alt).toEqual({ es: 'Faja 3 de costado' });
    expect(el.querySelector('.ap-imagen')).toBeNull();
  });

  it('con su escena dibujada no cambia nada', () => {
    const { el, datos } = dibujar({ img: 'faja.webp', 'p04-escena': 'escena.webp' });
    expect(datos.imagenId).toBe('p04-escena');
    expect(el.querySelector('.ap-imagen img')).not.toBeNull();
  });
});
