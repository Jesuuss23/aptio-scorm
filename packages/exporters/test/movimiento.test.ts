// HU-2025 (ADR-037) · CP-428 · El movimiento de una ilustración va en el paquete con su archivo; el de una imagen que ya
// se reemplazó, no: ni en los datos del curso ni como archivo, y tampoco se informa como faltante.
import { describe, expect, it } from 'vitest';
import { armarContenido } from '../src/scorm12.ts';
import { cursoLoto, recursosLoto } from './loto.ts';

const armar = (de: string) => {
  const curso = cursoLoto();
  const p05 = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === 'p05')!;
  Object.assign(p05.bloques.find((b) => b.tipo === 'imagen')!, { movimiento: { recursoId: 'mov-1', de } });
  (curso.recursos as unknown[]).push({ id: 'mov-1', tipo: 'video', origen: 'generado', nombre: 'mov.mp4', mime: 'video/mp4' });
  const r = armarContenido({ curso, recursos: [...recursosLoto(), { id: 'mov-1', nombre: 'mov.mp4', datos: new Uint8Array([1]) }], reproductor: '' });
  return { r, curso };
};

describe('movimiento en el paquete (CP-428)', () => {
  it('va con su archivo si es de la imagen actual', () => {
    const { r } = armar('img-p05-tablero');
    expect(r.contenido.has('recursos/mov-1.mp4')).toBe(true);
    expect(JSON.stringify(r.datos)).toContain('"movimiento"');
  });
  it('el de una imagen reemplazada se deja fuera sin tocar el curso', () => {
    const { r, curso } = armar('otra-imagen');
    expect(r.contenido.has('recursos/mov-1.mp4')).toBe(false);
    expect(JSON.stringify(r.datos)).not.toContain('mov-1');
    expect(r.faltantes).not.toContain('mov-1');
    expect(JSON.stringify(curso)).toContain('mov-1');
  });
});
