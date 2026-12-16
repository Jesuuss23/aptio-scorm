// @vitest-environment happy-dom
// CP-306 · Recursos descargables en el reproductor: con «recursos» en `navegacion.mostrar` y documentos con URL, la barra
// tiene el botón «Recursos», que abre un diálogo con un enlace de descarga por documento, en el idioma del curso; la
// ayuda lo menciona. Sin descargables, sin URL o sin «recursos» en la navegación, no hay botón.
import { afterEach, describe, expect, it } from 'vitest';
import { montar } from '../src/reproductor.ts';
import type { CursoReproductor } from '../src/tipos.ts';
import { cursoLotoBase } from './catalogo.ts';

const URLS: Record<string, string> = { 'guia-loto': 'recursos/guia-loto.pdf' };

function abrir(preparar: (c: CursoReproductor) => void, idioma: 'es' | 'en' = 'es') {
  const contenedor = document.createElement('div');
  document.body.replaceChildren(contenedor);
  const c = cursoLotoBase();
  c.recursos.push({ id: 'guia-loto', tipo: 'documento', origen: 'subido', nombre: 'Guía LOTO.pdf', mime: 'application/pdf' } as never);
  preparar(c);
  const r = montar(contenedor, c, { idioma, urlRecurso: (id) => URLS[id] });
  const sombra = contenedor.shadowRoot!;
  return { r, sombra, boton: sombra.querySelector<HTMLButtonElement>('.ap-boton-recursos') };
}
const conRecursos = (c: CursoReproductor) => {
  c.navegacion = { ...(c.navegacion ?? {}), mostrar: ['temario', 'progreso', 'recursos', 'ayuda'] } as never;
  c.descargables = [
    { id: 'guia', recursoId: 'guia-loto', titulo: { es: 'Guía de bloqueo y etiquetado', en: 'Lockout guide' } },
    { id: 'falta', recursoId: 'sin-archivo', titulo: { es: 'Sin archivo' } },
  ];
};

afterEach(() => { document.body.replaceChildren(); });

describe('recursos descargables (CP-306)', () => {
  it('el botón abre un diálogo con un enlace de descarga por documento con URL', () => {
    const { r, sombra, boton } = abrir(conRecursos);
    expect(boton?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(boton?.textContent).toContain('Recursos');
    boton!.click();
    const dialogo = sombra.querySelector<HTMLElement>('.ap-panel-recursos')!;
    expect(dialogo.getAttribute('role')).toBe('dialog');
    const enlaces = [...dialogo.querySelectorAll<HTMLAnchorElement>('a.ap-recurso-enlace')];
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0]!.getAttribute('href')).toBe('recursos/guia-loto.pdf');
    expect(enlaces[0]!.getAttribute('download')).toBe('Guía LOTO.pdf');
    expect(enlaces[0]!.textContent).toBe('⤓Guía de bloqueo y etiquetado (PDF)');
    r.destruir();
  });

  it('en inglés usa el título en inglés, y la ayuda menciona los recursos', () => {
    const { r, sombra, boton } = abrir((c) => { conRecursos(c); c.idiomas = ['es', 'en'] as never; }, 'en');
    boton!.click();
    expect(sombra.querySelector('.ap-recurso-enlace')!.textContent).toContain('Lockout guide');
    sombra.querySelector<HTMLButtonElement>('.ap-panel-recursos button')!.click();
    sombra.querySelector<HTMLButtonElement>('.ap-boton-ayuda')!.click();
    expect(sombra.querySelector('.ap-panel-ayuda')!.textContent).toContain('“Resources”');
    r.destruir();
  });

  it('sin «recursos» en la navegación o sin documentos con URL no hay botón', () => {
    expect(abrir((c) => { conRecursos(c); c.navegacion = { ...(c.navegacion ?? {}), mostrar: ['temario'] } as never; }).boton).toBeNull();
    expect(abrir((c) => { conRecursos(c); c.descargables = [{ id: 'falta', recursoId: 'sin-archivo', titulo: { es: 'X' } }]; }).boton).toBeNull();
    expect(abrir(() => undefined).boton).toBeNull();
  });
});
