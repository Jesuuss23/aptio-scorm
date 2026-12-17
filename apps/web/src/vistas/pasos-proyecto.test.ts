import { describe, expect, it } from 'vitest';
import { pasosProyecto } from './pasos-proyecto';

const base = { id: 'pr1', idiomas: ['es'], materialListo: false, avance: { aprobadas: 0, total: 0 } } as const;
const resumen = (x: ReturnType<typeof pasosProyecto>) => x.map((p) => `${p.nombre}:${p.estado}`);

describe('pasos del proyecto (SUP-453)', () => {
  it('sin material, el siguiente paso es Material; con material, Generar', () => {
    expect(resumen(pasosProyecto({ ...base, estado: 'BORRADOR' }))).toEqual(['Material:siguiente', 'Generar:pendiente', 'Revisar:pendiente', 'Entregar:pendiente']);
    expect(resumen(pasosProyecto({ ...base, estado: 'BORRADOR', materialListo: true }))).toEqual(['Material:hecho', 'Generar:siguiente', 'Revisar:pendiente', 'Entregar:pendiente']);
  });

  it('generado y con pantallas por aprobar sigue Revisar; todas aprobadas, Idiomas si es bilingüe, y Entregar', () => {
    const generado = { ...base, estado: 'REVISION' as const, avance: { aprobadas: 4, total: 12 } };
    expect(pasosProyecto(generado).find((p) => p.estado === 'siguiente')).toMatchObject({ nombre: 'Revisar', href: '/proyectos/pr1/revision' });
    const aprobado = { ...generado, idiomas: ['es', 'en'], avance: { aprobadas: 12, total: 12 } };
    expect(resumen(pasosProyecto(aprobado))).toEqual(['Material:hecho', 'Generar:hecho', 'Revisar:hecho', 'Idiomas:siguiente', 'Entregar:pendiente']);
    expect(resumen(pasosProyecto({ ...aprobado, estado: 'ENTREGADO' })).every((x) => x.endsWith(':hecho'))).toBe(true);
  });

  it('mientras genera, Generar es el siguiente aunque ya haya pantallas', () => {
    expect(pasosProyecto({ ...base, estado: 'GENERANDO', avance: { aprobadas: 0, total: 6 } }).find((p) => p.estado === 'siguiente')!.nombre).toBe('Generar');
  });
});
