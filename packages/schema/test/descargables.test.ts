// CP-305 · Recursos descargables del curso: cada uno es un PDF del curso, sin repetir, hasta 10.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { erroresCurso, MAX_DESCARGABLES } from '../src/validar.js';

const loto = () => JSON.parse(readFileSync(new URL('../../ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8'));
const pdf = (id: string) => ({ id, tipo: 'documento', origen: 'subido', nombre: `${id}.pdf`, mime: 'application/pdf' });
const conDescargables = (descargables: unknown[], recursos = [pdf('guia-loto'), pdf('ficha-loto')]) => {
  const c = loto();
  c.recursos.push(...recursos);
  c.descargables = descargables;
  return c;
};

describe('recursos descargables (CP-305)', () => {
  it('acepta PDFs del curso con su título', () => {
    expect(erroresCurso(conDescargables([{ id: 'guia', recursoId: 'guia-loto', titulo: { es: 'Guía de bloqueo' } }, { id: 'ficha', recursoId: 'ficha-loto', titulo: { es: 'Ficha' } }]))).toEqual([]);
    expect(erroresCurso(conDescargables([]))).toEqual([]);
  });

  it('rechaza lo que no es un PDF del curso, los repetidos y más de 10', () => {
    const imagen = loto().recursos.find((r: { tipo: string }) => r.tipo === 'imagen').id;
    expect(erroresCurso(conDescargables([{ id: 'img', recursoId: imagen, titulo: { es: 'Imagen' } }]))).toContain('El descargable "img" debe ser un PDF del curso');
    expect(erroresCurso(conDescargables([{ id: 'otro', recursoId: 'no-existe', titulo: { es: 'X' } }]))).toContain('El descargable "otro" debe ser un PDF del curso');
    expect(erroresCurso(conDescargables([{ id: 'word', recursoId: 'doc-word', titulo: { es: 'X' } }], [{ ...pdf('doc-word'), mime: 'application/msword' }]))).toContain('El descargable "word" debe ser un PDF del curso');
    const repetidos = erroresCurso(conDescargables([{ id: 'aa', recursoId: 'guia-loto', titulo: { es: 'A' } }, { id: 'aa', recursoId: 'guia-loto', titulo: { es: 'B' } }]));
    expect(repetidos).toEqual(expect.arrayContaining(['El descargable "aa" está repetido', 'Dos descargables usan el mismo documento']));
    const muchos = Array.from({ length: MAX_DESCARGABLES + 1 }, (_, i) => pdf(`doc-${i + 10}`));
    expect(erroresCurso(conDescargables(muchos.map((r, i) => ({ id: `d-${i + 10}`, recursoId: r.id, titulo: { es: `Doc ${i}` } })), muchos))).toContain('El curso admite hasta 10 descargables');
    // La forma la valida el esquema: el título es obligatorio.
    expect(erroresCurso(conDescargables([{ id: 'guia', recursoId: 'guia-loto' }])).join(' ')).toMatch(/titulo/);
  });
});
