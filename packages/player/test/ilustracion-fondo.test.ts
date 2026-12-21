// @vitest-environment happy-dom
// SUP-470 · CP-386 · La ilustración como fondo de la pantalla: llega a los bordes del lienzo, el texto va en la franja
// izquierda y no se repite como imagen dentro de una tarjeta. No se aplica con actividad, con video ni sin la imagen.
import { describe, expect, it } from 'vitest';
import { dibujarPantalla, ZONA_ILUSTRACION } from '../src/pantalla.ts';
import { textos } from '../src/textos.ts';
import type { Bloque, Pantalla } from '../src/tipos.ts';

const PALETA = { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033', blanco: '#FFFFFF', alerta: '#B42318' };
const ctx = (urls: Record<string, string> = { img: 'ilustracion.webp' }) => ({
  idioma: 'es' as const, tx: textos('es'), paleta: PALETA, urlRecurso: (id: string) => urls[id], revision: false,
  actividad: () => document.createElement('div'),
});
const pantalla = (bloques: Bloque[]): Pantalla => ({ id: 'p03', tipo: 'contenido', titulo: { es: 'Las seis energías' }, obligatoria: false, bloques } as unknown as Pantalla);
const titulo: Bloque = { id: 'p03-titulo', tipo: 'texto', rol: 'titulo', contenido: { es: 'Las seis energías' } };
const imagen = (extra: object = {}): Bloque => ({ id: 'p03-img', tipo: 'imagen', recursoId: 'img', decorativa: false, alt: { es: 'Un tablero eléctrico con candado' }, ...extra } as Bloque);

describe('ilustración como fondo (CP-386)', () => {
  it('con `comoFondo` la imagen es el fondo y el texto va en la franja izquierda', () => {
    const el = dibujarPantalla(pantalla([titulo, imagen({ comoFondo: true })]), ctx());
    expect(el.classList.contains('ap-fondo-ilustracion')).toBe(true);
    expect(el.classList.contains('ap-con-escenario')).toBe(true);
    const fondo = el.querySelector<HTMLImageElement>('.ap-escenario > img.ap-escenario-img')!;
    expect(fondo.getAttribute('src')).toBe('ilustracion.webp');
    // Es el fondo: está desde el inicio, sin esperar su turno en la línea de tiempo.
    expect(fondo.hasAttribute('data-bloque')).toBe(false);
    // Informa: conserva su descripción y la escena no se oculta al lector de pantalla.
    expect(fondo.getAttribute('alt')).toBe('Un tablero eléctrico con candado');
    expect(el.querySelector('.ap-escenario')!.hasAttribute('aria-hidden')).toBe(false);
    // No se repite dentro de la zona del contenido.
    expect(el.querySelector('.ap-escenario-zona .ap-imagen')).toBeNull();
    expect(el.querySelector('.ap-escenario-zona .ap-titulo-pantalla')?.textContent).toBe('Las seis energías');
    expect(el.getAttribute('style')).toContain(`--ap-ez-x:${ZONA_ILUSTRACION.x}%`);
    expect(el.getAttribute('style')).toContain(`--ap-ez-ancho:${ZONA_ILUSTRACION.ancho}%`);
  });

  it('decorativa: de fondo, sin descripción y oculta al lector de pantalla', () => {
    const el = dibujarPantalla(pantalla([titulo, imagen({ comoFondo: true, decorativa: true, alt: undefined })]), ctx());
    expect(el.querySelector('.ap-escenario-img')!.getAttribute('alt')).toBe('');
    expect(el.querySelector('.ap-escenario')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('manda sobre la escena del kit', () => {
    const el = dibujarPantalla(pantalla([titulo, imagen({ comoFondo: true })]), { ...ctx(), escena: { url: 'escena-kit.webp', zona: { x: 40, y: 10, ancho: 55, alto: 80 }, personaje: 'izquierda' } });
    expect(el.querySelector('.ap-escenario-img')!.getAttribute('src')).toBe('ilustracion.webp');
  });

  it('sin la marca, con actividad o sin el archivo, la imagen va como siempre', () => {
    const normal = dibujarPantalla(pantalla([titulo, imagen()]), ctx());
    expect(normal.classList.contains('ap-fondo-ilustracion')).toBe(false);
    expect(normal.querySelector('.ap-imagen img')).not.toBeNull();
    const actividad: Bloque = { id: 'p03-act', tipo: 'interaccion', interaccion: { tipo: 'INT-01', modo: 'formativa', datos: {} } } as unknown as Bloque;
    const conActividad = dibujarPantalla(pantalla([titulo, imagen({ comoFondo: true }), actividad]), ctx());
    expect(conActividad.classList.contains('ap-fondo-ilustracion')).toBe(false);
    expect(conActividad.querySelector('.ap-imagen img')).not.toBeNull();
    const sinArchivo = dibujarPantalla(pantalla([titulo, imagen({ comoFondo: true })]), ctx({}));
    expect(sinArchivo.classList.contains('ap-fondo-ilustracion')).toBe(false);
  });
});
