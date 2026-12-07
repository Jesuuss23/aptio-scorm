// ADR-017 · fase 3, parte 2: corregir a mano los textos de las etapas 1 a 3 al aprobarlas.
import { describe, expect, it } from 'vitest';
import { aplicarEdiciones, camposEditables, type EstructuraCurso, type GuionCurso, type ResumenMaterial } from '../src/generacion.js';

const resumen: ResumenMaterial = {
  tema: null, documentos: [], metaMinutos: null, minutosEstimados: null, observaciones: [],
  temas: [{ id: 't01', materialId: 'm', titulo: 'Riesgos', resumen: '', paginas: [3], peso: 1, tipoContenido: 'texto', decision: 'conservar', motivo: '' }],
  ideas: [{ id: 't01-f01', temaId: 't01', materialId: 'm', archivo: 'loto.pdf', texto: 'La energía residual mata.', paginas: [3], tipo: 'idea', literal: false }],
  acta: { titulo: 'Acta', temas: [], textoActa: '# Acta' },
};
const estructura: EstructuraCurso = {
  objetivos: [{ id: 'O1', texto: { es: 'Identificar las energías' }, nivelBloom: 'recordar', verbo: 'identificar' }],
  modulos: [{ id: 'M1', titulo: { es: 'Módulo' }, capsulas: [{ id: 'C1', titulo: { es: 'Cápsula' }, objetivoIds: ['O1'], duracionEstimadaMin: 5, pantallas: [
    { id: 'p01', tipo: 'portada', proposito: 'Presentar', objetivoIds: [], fragmentoIds: [], paginas: [] },
  ] }] }],
  supuestos: [], actividades: { minimas: null, total: 0 },
};
const guion: GuionCurso = {
  capsulas: [{ id: 'C1', moduloId: 'M1', titulo: { es: 'Cápsula' }, pantallas: [{
    id: 'p02', tipo: 'contenido', titulo: 'Energías', textoPantalla: 'Corta la energía', narracion: 'Antes de intervenir, corta la energía.', visual: 'Tablero',
    actividad: { tipo: 'INT-05', consigna: 'Elige' }, objetivoIds: ['O1'], origen: { tipo: 'documento', paginas: [3], revisado: false }, palabras: { textoPantalla: 3, narracion: 6 },
  }] }],
  advertencias: [],
};

describe('edición directa al aprobar (fase 3, parte 2)', () => {
  it('lista los textos editables de cada etapa con su valor actual', () => {
    expect(camposEditables('RESUMEN_MATERIAL', resumen).map((c) => `${c.id}|${c.campo}|${c.grupo}`)).toEqual(['t01-f01|texto|Ideas clave · Riesgos', 'acta|textoActa|Acta de omitidos']);
    expect(camposEditables('OBJETIVOS_ESTRUCTURA', estructura).map((c) => `${c.id}|${c.campo}`)).toEqual(['O1|texto', 'O1|verbo', 'M1|tituloModulo', 'C1|tituloCapsula', 'p01|proposito']);
    expect(camposEditables('STORYBOARD_GUION', guion).map((c) => c.campo)).toEqual(['titulo', 'textoPantalla', 'narracion', 'visual', 'consigna', 'notas']);
    expect(camposEditables('PANTALLAS', {})).toEqual([]);
  });

  it('aplica sobre una copia, ignora lo que no cambia y deja igual los ids', () => {
    const r = aplicarEdiciones('OBJETIVOS_ESTRUCTURA', estructura, [
      { id: 'O1', campo: 'texto', valor: '  Reconocer las seis energías peligrosas ' },
      { id: 'p01', campo: 'proposito', valor: 'Presentar' },
    ]);
    expect(r.errores).toEqual([]);
    expect(r.aplicadas).toEqual([{ id: 'O1', campo: 'texto', valor: 'Reconocer las seis energías peligrosas' }]);
    expect((r.datos as EstructuraCurso).objetivos[0]!.texto.es).toBe('Reconocer las seis energías peligrosas');
    expect(estructura.objetivos[0]!.texto.es).toBe('Identificar las energías');
  });

  it('en el guion recalcula palabras y advertencias y marca el origen como revisado', () => {
    const larga = Array.from({ length: 50 }, (_, i) => `palabra${i}`).join(' ');
    const r = aplicarEdiciones('STORYBOARD_GUION', guion, [{ id: 'p02', campo: 'narracion', valor: larga }, { id: 'p02', campo: 'consigna', valor: 'Elige la respuesta correcta' }]);
    const p = (r.datos as GuionCurso).capsulas[0]!.pantallas[0]!;
    expect(p.palabras.narracion).toBe(50);
    expect(p.actividad!.consigna).toBe('Elige la respuesta correcta');
    expect(p.origen).toEqual({ tipo: 'documento', paginas: [3], revisado: true });
    expect((r.datos as GuionCurso).advertencias).toEqual([{ pantallaId: 'p02', campo: 'narracion', palabras: 50, limite: 45 }]);
  });

  it('rechaza todo si hay un campo desconocido, vacío, repetido o demasiado largo, o una etapa sin edición', () => {
    const r = aplicarEdiciones('RESUMEN_MATERIAL', resumen, [
      { id: 't01-f01', campo: 'texto', valor: 'Nuevo' },
      { id: 't99', campo: 'texto', valor: 'x' },
      { id: 'acta', campo: 'textoActa', valor: '  ' },
      { id: 't01-f01', campo: 'texto', valor: 'Otra' },
      { id: 't01-f01', campo: 'paginas', valor: '4' },
    ]);
    expect(r.aplicadas).toEqual([]);
    expect(r.datos).toBe(resumen);
    expect(r.errores).toEqual([
      'No hay un campo «texto» en «t99» que se pueda corregir',
      '«Texto del acta para el cliente» no puede quedar vacío',
      '«t01-f01 (pág. 3)» viene dos veces',
      'No hay un campo «paginas» en «t01-f01» que se pueda corregir',
    ]);
    expect(aplicarEdiciones('STORYBOARD_GUION', guion, [{ id: 'p02', campo: 'titulo', valor: 'x'.repeat(201) }]).errores).toEqual(['«p02 · Título»: hasta 200 caracteres']);
    expect(aplicarEdiciones('STORYBOARD_GUION', guion, [{ id: 'p02', campo: 'notas', valor: '' }]).errores).toEqual([]);
    expect(aplicarEdiciones('PANTALLAS', {}, [{ id: 'p01', campo: 'titulo', valor: 'x' }]).errores).toEqual(['«Pantallas con el kit» no se corrige a mano al aprobar']);
  });
});
