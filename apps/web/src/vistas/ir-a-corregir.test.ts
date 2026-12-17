import { describe, expect, it } from 'vitest';
import { bloqueDeRuta, destinoObservacion, urlEditor, usoDeRecurso } from './ir-a-corregir';

const p07 = { id: 'p07', bloques: [{ id: 'p07-titulo' }, { id: 'p07-imagen', recursoId: 'img-escena' }], extras: [{ id: 'p07-extra-1', recursoId: 'foto' }] };

describe('Ir a corregir (SUP-452)', () => {
  it('una observación de una pantalla lleva al editor, con el elemento de su ruta', () => {
    const o = { pantallaId: 'p07', tipo: 'ACCESIBILIDAD', categoria: 'accesibilidad', mensaje: 'La imagen no tiene texto alternativo.', ruta: '/modulos/0/capsulas/0/pantallas/6/bloques/1' };
    expect(destinoObservacion('pr1', o, p07)).toEqual({ href: '/proyectos/pr1/editor?pantalla=p07&elemento=p07-imagen', texto: 'Ir a corregir' });
    expect(destinoObservacion('pr1', { ...o, ruta: null }, p07)!.href).toBe('/proyectos/pr1/editor?pantalla=p07');
    expect(bloqueDeRuta('/modulos/0/capsulas/0/pantallas/6/bloques/9', p07)).toBeNull();
  });

  it('lo del inglés va a Idiomas, una actividad sin objetivo a Alineación y lo del curso sin pantalla no tiene enlace', () => {
    expect(destinoObservacion('pr1', { pantallaId: 'p02', tipo: 'IDIOMA', mensaje: 'El texto en inglés no cabe' })!.texto).toBe('Ir a Idiomas');
    expect(destinoObservacion('pr1', { pantallaId: 'p02', tipo: 'ACCESIBILIDAD', mensaje: 'No tiene alt en inglés: tradúcelo en Idiomas.' })!.href).toBe('/proyectos/pr1/idiomas');
    expect(destinoObservacion('pr1', { pantallaId: 'p04', tipo: 'ALINEACION', categoria: 'alineacion', mensaje: 'La actividad no está ligada' })!.href).toBe('/proyectos/pr1/alineacion');
    expect(destinoObservacion('pr1', { pantallaId: null, tipo: 'CALIDAD', categoria: 'contraste', mensaje: 'El contraste del kit' })).toBeNull();
  });

  it('un archivo que falta lleva a la primera pantalla que lo usa, con el bloque o el extra', () => {
    expect(usoDeRecurso([{ id: 'p01', bloques: [] }, p07], 'img-escena')).toEqual({ pantallaId: 'p07', elementoId: 'p07-imagen' });
    expect(usoDeRecurso([p07], 'foto')).toEqual({ pantallaId: 'p07', elementoId: 'p07-extra-1' });
    expect(usoDeRecurso([p07], 'otro')).toBeNull();
    expect(urlEditor('pr1', 'p07', 'p07-imagen')).toBe('/proyectos/pr1/editor?pantalla=p07&elemento=p07-imagen');
  });
});
