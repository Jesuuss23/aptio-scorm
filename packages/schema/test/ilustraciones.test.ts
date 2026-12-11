// HU-1805 y HU-1808 (ADR-018, SUP-379, SUP-380) · Dirección de arte y muestra de ilustraciones.
import { describe, expect, it } from 'vitest';
import {
  DIRECCION_BASE, direccionDelCurso, direccionDesdeKit, elegirMuestra, erroresDireccion, estiloComun, mismaDireccion, pedidosDelCurso, REGLAS_BASE,
  textoIlustraciones, type PedidoIlustracion,
} from '../src/ilustraciones.js';

const PALETA = { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033' };

describe('dirección de arte', () => {
  it('se deriva del estilo del kit con las reglas de siempre y Recraft', () => {
    const d = direccionDesdeKit({ estilo: 'Industrial' });
    expect(d.escenario).toMatch(/Planta industrial/);
    expect(d.reglas).toEqual([...REGLAS_BASE]);
    expect(d.proveedor).toBe('recraft');
    expect(direccionDesdeKit(null)).toEqual(DIRECCION_BASE);
    // Un estilo desconocido no rompe: usa el corporativo.
    expect(direccionDesdeKit({ estilo: 'Otro' }).tecnica).toBe(DIRECCION_BASE.tecnica);
  });

  it('el curso usa la propia, luego la del kit, luego la derivada y sin kit la base (SUP-379)', () => {
    const propia = { ...DIRECCION_BASE, tecnica: 'Acuarela' };
    const delKit = { ...DIRECCION_BASE, tecnica: 'Línea fina' };
    expect(direccionDelCurso(propia, { estilo: 'Salud', direccionArte: delKit })).toMatchObject({ origen: 'curso', direccion: { tecnica: 'Acuarela' } });
    expect(direccionDelCurso(undefined, { estilo: 'Salud', direccionArte: delKit })).toMatchObject({ origen: 'kit', direccion: { tecnica: 'Línea fina' } });
    expect(direccionDelCurso(undefined, { estilo: 'Salud', direccionArte: null }).origen).toBe('derivada');
    expect(direccionDelCurso(undefined, null)).toEqual({ origen: 'base', direccion: DIRECCION_BASE });
    // Una dirección guardada que no sirve no se usa.
    expect(direccionDelCurso({ tecnica: '' }, { estilo: 'Salud', direccionArte: { proveedor: 'midjourney' } }).origen).toBe('derivada');
  });

  it('rechaza campos vacíos, largos, demasiadas reglas y un proveedor desconocido', () => {
    expect(erroresDireccion(DIRECCION_BASE)).toEqual([]);
    expect(erroresDireccion({ ...DIRECCION_BASE, tecnica: ' ', escenario: '' })).toEqual(['La técnica no puede quedar vacía', 'El escenario recurrente no puede quedar vacío']);
    expect(erroresDireccion({ ...DIRECCION_BASE, luz: 'x'.repeat(301) })).toEqual(['La luz pasa de 300 caracteres']);
    expect(erroresDireccion({ ...DIRECCION_BASE, reglas: Array.from({ length: 9 }, (_, i) => `r${i}`) })).toEqual(['Hay más de 8 reglas']);
    expect(erroresDireccion({ ...DIRECCION_BASE, proveedor: 'midjourney' })).toEqual(['El proveedor de imágenes debe ser Recraft o Adobe Firefly']);
    expect(erroresDireccion(null)).toHaveLength(1);
  });

  it('el estilo común lleva la técnica, la luz, el escenario, la paleta exacta, las reglas y las notas', () => {
    const t = estiloComun(DIRECCION_BASE, PALETA, ['Note: más luz']);
    for (const parte of [DIRECCION_BASE.tecnica, DIRECCION_BASE.luz, DIRECCION_BASE.escenario, '#12355B', '#F2A900', '#F5F7FA', REGLAS_BASE[1], 'Art director notes: Note: más luz']) {
      expect(t).toContain(parte);
    }
    expect(mismaDireccion(DIRECCION_BASE, { ...DIRECCION_BASE, tecnica: ` ${DIRECCION_BASE.tecnica} ` })).toBe(true);
    expect(mismaDireccion(DIRECCION_BASE, { ...DIRECCION_BASE, luz: 'Otra' })).toBe(false);
  });
});

describe('pedidos y muestra', () => {
  it('da un id único por pedido y conserva el de la escena de una exploración', () => {
    const lista = pedidosDelCurso([
      { id: 'p05', pedidosImagen: [{ id: 'p05-img', uso: 'principal', descripcion: 'Tablero' }] },
      { id: 'p06', pedidosImagen: [{ id: 'img', uso: 'principal', descripcion: 'A' }, { id: 'img', uso: 'icono', descripcion: 'B' }] },
      { id: 'p20', pedidosImagen: [{ id: 'p20-escena', uso: 'escena', descripcion: 'Planta' }] },
    ]);
    expect(lista.map((x) => x.pedidoId)).toEqual(['p05-img', 'p06-imagen', 'p06-icono-2', 'p20-escena']);
    expect(lista.every((x, i, t) => t.findIndex((y) => y.pedidoId === x.pedidoId) === i)).toBe(true);
  });

  it('SUP-380 · la muestra toma hasta 4 de pantallas distintas, repartidas, prefiriendo escenas y principales', () => {
    const pedidos: PedidoIlustracion[] = Array.from({ length: 12 }, (_, i) => [
      { pedidoId: `p${i}-icono`, pantallaId: `p${i}`, uso: 'icono' as const, descripcion: '' },
      { pedidoId: `p${i}-imagen`, pantallaId: `p${i}`, uso: 'principal' as const, descripcion: '' },
    ]).flat();
    const m = elegirMuestra(pedidos);
    expect(m).toEqual(['p0-imagen', 'p4-imagen', 'p7-imagen', 'p11-imagen']);
    // Con pocas pantallas completa con lo que haya.
    expect(elegirMuestra(pedidos.slice(0, 4))).toEqual(['p0-imagen', 'p1-imagen', 'p0-icono', 'p1-icono']);
    expect(elegirMuestra([])).toEqual([]);
  });

  it('resume la muestra y el lote', () => {
    const img = { reutilizada: false } as never;
    expect(textoIlustraciones({ fase: 'muestra', imagenes: [img, img, img, img], total: 20, muestraIds: ['a', 'b', 'c', 'd'] }, true)).toBe('Muestra de 4 imágenes con la dirección de arte: apruébala para dibujar las 20');
    expect(textoIlustraciones({ fase: 'muestra', imagenes: [img], total: 20, muestraIds: ['a', 'b', 'c', 'd'] }, false)).toBe('1 de 4 imágenes de la muestra listas');
    expect(textoIlustraciones({ fase: 'lote', imagenes: [img, { reutilizada: true } as never], total: 2, muestraIds: [] }, true)).toBe('2 ilustraciones listas (1 de la biblioteca)');
  });
});
