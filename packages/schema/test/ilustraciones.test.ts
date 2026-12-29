// HU-1805 y HU-1808 (ADR-018, SUP-379, SUP-380) · Dirección de arte y muestra de ilustraciones.
import { describe, expect, it } from 'vitest';
import {
  COSTO_IMAGEN_ESTIMADO_USD, DIRECCION_BASE, direccionDelCurso, erroresDecisiones, gastoPrevistoUsd, type ImagenIlustracion, imagenesPrevistas, MAX_REHECHOS_IMAGEN, direccionDesdeKit, elegirMuestra, erroresDireccion, estiloComun, mismaDireccion, pedidosDelCurso, REGLAS_BASE, respaldoDe, normalizarDireccion, promptNanoBanana,
  textoIlustraciones, type PedidoIlustracion,
} from '../src/ilustraciones.js';

const PALETA = { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033' };

describe('dirección de arte', () => {
  it('CP-400 · el fondo libre y el suelo de la dirección de arte se conservan con gemini-image y llegan al prompt', () => {
    const d = normalizarDireccion({ ...DIRECCION_BASE, proveedor: 'gemini-image', fondo: 'light beige', suelo: 'soil' });
    expect(d).toMatchObject({ proveedor: 'gemini-image', fondo: 'light beige', suelo: 'soil' });
    const prompt = promptNanoBanana({ asunto: 'a valve', fondo: d.fondo!, suelo: d.suelo, notas: [] });
    expect(prompt).toContain('light beige');
    expect(prompt).toContain('soil');
  });

  it.each([['nano-banana', 'gpt-image'], ['gemini-image', 'gpt-image'], ['gpt-image', 'gemini-image'], ['recraft', null], ['firefly', null]])('HU-2019 · CP-396 · el respaldo de %s es %s', (p, r) => {
    expect(respaldoDe(p)).toBe(r);
  });

  it('se deriva del estilo del kit con las reglas de siempre y Nano Banana Pro (SUP-431)', () => {
    const d = direccionDesdeKit({ estilo: 'Industrial' });
    expect(d.escenario).toMatch(/Planta industrial/);
    expect(d.reglas).toEqual([...REGLAS_BASE]);
    expect(d.proveedor).toBe('nano-banana');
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
    expect(erroresDireccion({ ...DIRECCION_BASE, proveedor: 'midjourney' })).toEqual(['El proveedor de imágenes debe ser Nano Banana Pro, Gemini 3 Pro Image, GPT Image, Recraft o Adobe Firefly']);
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

describe('decisiones por imagen, variantes y gasto previsto (ADR-019)', () => {
  const img = (pedidoId: string, extra: Partial<ImagenIlustracion> = {}): ImagenIlustracion => ({
    pedidoId, pantallaId: pedidoId.split('-')[0]!, uso: 'principal', descripcion: 'x', recursoId: `r-${pedidoId}`, mime: 'image/svg+xml', prompt: 'p', alt: 'a',
    decorativa: false, reutilizada: false, costoUsd: 0.08, ...extra,
  });
  const lote = { fase: 'lote' as const, imagenes: [img('p01-img'), img('p02-img', { variantes: [{ recursoId: 'r-p02-img', mime: 'image/svg+xml' }, { recursoId: 'v2', mime: 'image/svg+xml' }] }), img('p03-img', { rehechos: MAX_REHECHOS_IMAGEN })] };

  it('HU-1807 · acepta rehacer, reemplazar y elegir una imagen cada una', () => {
    expect(erroresDecisiones(lote, {
      rehacer: [{ pedidoId: 'p01-img', indicacion: 'Que el operario use casco', variantes: 3 }],
      elegir: [{ pedidoId: 'p02-img', recursoId: 'v2' }],
    })).toEqual([]);
    expect(erroresDecisiones(lote, { reemplazar: [{ pedidoId: 'p01-img', recursoId: 'bib-1' }] })).toEqual([]);
  });

  it('HU-1807 · rechaza la muestra, la lista vacía, ids ajenos, decisiones dobles y la indicación vacía o larga', () => {
    expect(erroresDecisiones({ ...lote, fase: 'muestra' }, { reemplazar: [{ pedidoId: 'p01-img', recursoId: 'x' }] })[0]).toMatch(/muestra/);
    expect(erroresDecisiones(null, {})[0]).toMatch(/muestra/);
    expect(erroresDecisiones(lote, {})[0]).toMatch(/al menos una/);
    expect(erroresDecisiones(lote, { reemplazar: [{ pedidoId: 'p99-img', recursoId: 'x' }] })[0]).toMatch(/no es de este curso/);
    expect(erroresDecisiones(lote, { rehacer: [{ pedidoId: 'p01-img', indicacion: 'a' }], reemplazar: [{ pedidoId: 'p01-img', recursoId: 'x' }] })[0]).toMatch(/más de una/);
    expect(erroresDecisiones(lote, { rehacer: [{ pedidoId: 'p01-img', indicacion: '   ' }] })[0]).toMatch(/Escribe qué cambiar/);
    expect(erroresDecisiones(lote, { rehacer: [{ pedidoId: 'p01-img', indicacion: 'x'.repeat(301) }] })[0]).toMatch(/300/);
  });

  it('HU-1806 · las variantes van de 1 a 4 y solo se elige entre las generadas; los rehechos tienen tope', () => {
    expect(erroresDecisiones(lote, { rehacer: [{ pedidoId: 'p01-img', indicacion: 'x', variantes: 5 }] })[0]).toMatch(/1 a 4/);
    expect(erroresDecisiones(lote, { rehacer: [{ pedidoId: 'p01-img', indicacion: 'x', variantes: 0 }] })[0]).toMatch(/1 a 4/);
    expect(erroresDecisiones(lote, { elegir: [{ pedidoId: 'p02-img', recursoId: 'otra' }] })[0]).toMatch(/no es una variante/);
    expect(erroresDecisiones(lote, { elegir: [{ pedidoId: 'p01-img', recursoId: 'r-p01-img' }] })[0]).toMatch(/no es una variante/);
    expect(erroresDecisiones(lote, { rehacer: [{ pedidoId: 'p03-img', indicacion: 'x' }] })[0]).toMatch(/biblioteca/);
  });

  it('HU-1812 · prevé lo que falta tras la muestra o las rehechas por sus variantes; reemplazar y elegir no cuestan', () => {
    expect(imagenesPrevistas({ fase: 'muestra', total: 10, imagenes: [img('a'), img('b'), img('c'), img('d')] })).toBe(6);
    expect(imagenesPrevistas({ ...lote, total: 3 })).toBe(0);
    expect(imagenesPrevistas({ ...lote, total: 3 }, {
      rehacer: [{ pedidoId: 'p01-img', indicacion: 'x', variantes: 3 }, { pedidoId: 'p03-img', indicacion: 'y' }],
      reemplazar: [{ pedidoId: 'p02-img', recursoId: 'b' }],
    })).toBe(4);
    expect(gastoPrevistoUsd(6)).toBe(Math.round(6 * COSTO_IMAGEN_ESTIMADO_USD * 100) / 100);
    expect(gastoPrevistoUsd(0)).toBe(0);
  });
});
