// HU-2017 · CP-269 · Interacciones reportadas: cada intento terminado de una actividad sumativa va una vez a
// cmi.interactions (id, tipo de SCORM 1.2, peso y resultado), a continuación de las que el LMS ya tenía; las formativas
// y las actividades sin terminar no se reportan. En LOTO, el reto final (INT-05) es «choice».
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aplanar } from '../src/navegacion.ts';
import { interaccionesSumativas } from '../src/paquete.ts';
import { type ApiScorm12, conectarScorm12, resultadoInteraccion } from '../src/scorm12.ts';
import type { CursoReproductor, ResultadoActividad } from '../src/tipos.ts';

const loto = JSON.parse(readFileSync(new URL('../../ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8')) as CursoReproductor;
const orden = aplanar(loto).map((x) => x.pantalla.id);

function lms(inicial: Record<string, string> = {}) {
  const valores: Record<string, string> = { 'cmi.core.lesson_status': 'incomplete', ...inicial };
  const api: ApiScorm12 = {
    LMSInitialize: () => 'true', LMSFinish: () => 'true', LMSCommit: () => 'true', LMSGetLastError: () => '0', LMSGetErrorString: () => '', LMSGetDiagnostic: () => '',
    LMSGetValue: (k) => valores[k] ?? '',
    LMSSetValue: (k, v) => { valores[k] = v; return 'true'; },
  };
  return { api, valores };
}

const estado = (resultados: Record<string, ResultadoActividad>) => ({ pantallaId: 'p28', nota: null, leccion: 'incomplete' as const, vistas: orden, resultados });

describe('interacciones reportadas (CP-269)', () => {
  it('en LOTO solo el reto final es sumativo y se reporta como «choice»', () => {
    expect(interaccionesSumativas(loto)).toEqual({ p28: 'choice' });
  });

  it('el resultado es correct, wrong o el puntaje', () => {
    expect([resultadoInteraccion(100), resultadoInteraccion(0), resultadoInteraccion(66.6), resultadoInteraccion(null)]).toEqual(['correct', 'wrong', '67', 'neutral']);
  });

  it('cada intento terminado va una vez, después de las que el LMS ya tenía', () => {
    const { api, valores } = lms({ 'cmi.interactions._count': '2' });
    const c = conectarScorm12(api, { orden, idioma: 'es', avisar: () => undefined, interacciones: { p28: 'choice' } });
    c.reportar(estado({ p07: { completada: true, puntaje: 100 }, p28: { completada: false, puntaje: null, intentos: 1 } }));
    expect(Object.keys(valores).filter((k) => k.startsWith('cmi.interactions.') && k !== 'cmi.interactions._count')).toEqual([]);
    c.reportar(estado({ p28: { completada: true, puntaje: 60, intentos: 1 } }));
    c.reportar(estado({ p28: { completada: true, puntaje: 60, intentos: 1 } }));
    expect(valores).toMatchObject({ 'cmi.interactions.2.id': 'p28', 'cmi.interactions.2.type': 'choice', 'cmi.interactions.2.weighting': '1', 'cmi.interactions.2.result': '60' });
    expect(valores).not.toHaveProperty('cmi.interactions.3.id');
    c.reportar(estado({ p28: { completada: true, puntaje: 100, intentos: 2 } }));
    expect(valores).toMatchObject({ 'cmi.interactions.3.id': 'p28', 'cmi.interactions.3.result': 'correct' });
  });
});
