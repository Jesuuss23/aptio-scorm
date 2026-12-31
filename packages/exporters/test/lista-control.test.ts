// HU-2017 (ADR-025) · CP-270 · Lista de control del paquete: LOTO pasa los 9 puntos en SCORM 1.2; cada punto que falla
// dice cómo arreglarlo (sin evaluación sumativa, video pesado, ilustración pesada, total sobre la meta, restos de otros
// cursos del cliente, tipografía sin licencia web y audio o video sin subtítulos); en HTML, nota, respuestas y
// suspend_data no aplican. La lista no bloquea: viene en la validación sin sumar errores.
import type { CursoReproductor } from '@aptio/player';
import { describe, expect, it } from 'vitest';
import { CONTROLES, type ItemControl, listaControl } from '../src/lista-control.ts';
import { MB, type PesoRecurso, validarScorm12 } from '../src/validar.ts';
import { cursoLoto, recursosLoto } from './loto.ts';

const tamano = (d: Uint8Array | string) => (typeof d === 'string' ? Buffer.byteLength(d) : d.byteLength);
const pesosLoto = (cambios: Record<string, number> = {}): PesoRecurso[] =>
  recursosLoto().map((r) => ({ id: r.id, nombre: r.nombre, bytes: r.id in cambios ? cambios[r.id]! : tamano(r.datos) }));
const ctx = { formato: 'SCORM12' as const, idioma: 'es', pesos: pesosLoto(), suspendDataCaracteres: 1200, kit: null, otrosCursos: ['Trabajo en altura', 'Bloqueo y etiquetado'] };
const de = (items: ItemControl[], id: string) => items.find((i) => i.id === id)!;
type Doc = CursoReproductor;
const pantalla = (c: Doc, id: string) => c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas)).find((p) => p.id === id)!;

describe('lista de control del paquete (CP-270)', () => {
  it('LOTO pasa la lista completa en SCORM 1.2, y la validación la trae sin sumar errores', () => {
    const items = listaControl(cursoLoto(), ctx);
    expect(items.map((i) => i.id)).toEqual([...CONTROLES]);
    expect(items.filter((i) => i.estado !== 'ok')).toEqual([]);
    expect(de(items, 'interacciones').detalle).toContain('p28');
    expect(de(items, 'nota').detalle).toContain('nota mínima 70');
    expect(de(items, 'restos-otros-cursos').detalle).toBe('No aparece ninguno de los 1 títulos de otros cursos del cliente.');
    const v = validarScorm12(cursoLoto(), pesosLoto(), 50_000, 100);
    expect(v.errores).toEqual([]);
    expect(v.listaControl.map((i) => i.estado)).toEqual(CONTROLES.map(() => 'ok'));
  });

  it('cada punto que falla trae su arreglo', () => {
    const c: Doc = cursoLoto();
    // Sin evaluación sumativa, con un resto de otro curso, sin subtítulos en p03 ni en el video, y medios pesados.
    for (const p of c.modulos.flatMap((m) => m.capsulas.flatMap((x) => x.pantallas))) {
      for (const b of p.bloques) if (b.tipo === 'interaccion') b.interaccion.modo = 'formativa';
    }
    const p05 = pantalla(c, 'p05') as unknown as { titulo: { es: string } };
    p05.titulo.es = 'Lo visto en Trabajo en altura';
    delete (pantalla(c, 'p03') as unknown as { narracion: { porIdioma: { es: { subtitulosId?: string } } } }).narracion.porIdioma.es.subtitulosId;
    delete (pantalla(c, 'p18').bloques.find((b) => b.tipo === 'video') as { subtitulos?: unknown }).subtitulos;
    (c.recursos.find((r) => r.id === 'vid-procedimiento') as unknown as { duracionMs: number }).duracionMs = 60_000;
    const items = listaControl(c, {
      ...ctx, pesos: pesosLoto({ 'vid-procedimiento': 12 * MB, 'img-p20-faja': 300 * 1024 }), suspendDataCaracteres: 5000, kit: { tipografias: { titulos: 'Comic Sans MS', textos: 'Open Sans' } },
    });
    const fallas = items.filter((i) => i.estado === 'falla');
    expect(fallas.map((i) => i.id)).toEqual(['nota', 'suspend-data', 'peso-medios', 'restos-otros-cursos', 'tipografias', 'subtitulos']);
    expect(fallas.every((i) => i.arreglo && i.arreglo.length > 20)).toBe(true);
    expect(de(items, 'interacciones').estado).toBe('no-aplica');
    expect(de(items, 'peso-medios').detalle).toBe('Pasan la meta: el video «procedimiento-loto.mp4» (205 KB/s), la imagen «' + pesosLoto().find((p) => p.id === 'img-p20-faja')!.nombre + '» (300 KB).');
    expect(de(items, 'restos-otros-cursos').detalle).toBe('Aparecen títulos de otros cursos del cliente: «Trabajo en altura».');
    expect(de(items, 'tipografias').detalle).toBe('«Comic Sans MS» no está en el catálogo con licencia web: el paquete usa la del sistema.');
    expect(de(items, 'subtitulos').detalle).toBe('Sin subtítulos: la narración de p03, el video de p18.');

    const total = listaControl(cursoLoto(), { ...ctx, pesos: pesosLoto({ 'vid-procedimiento': 20 * MB }) });
    expect(de(total, 'peso-medios').detalle).toMatch(/^Pasan la meta: el total de los medios \(20(\.\d)? MB de una meta de 13 MB\)\.$/);
  });

  // ADR-033 · La lista dice la verdad sobre el sonido: con personaje hablado, la narración de esas pantallas arranca sola.
  it('con personaje hablado, dice en cuántas pantallas la narración arranca sola; con el personaje animado, en ninguna', () => {
    const c = cursoLoto() as unknown as { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[] }[] }[] }[] };
    c.modulos[0]!.capsulas[0]!.pantallas.find((p) => p.id === 'p02')!.bloques.unshift({ id: 'p02-avatar', tipo: 'video', recursoId: 'clip', narracionIncluida: true, marcadores: [] });
    const sonido = (items: ItemControl[]) => items.find((i) => i.id === 'sin-sonido-automatico')!;
    // ADR-038 · Por defecto la narración arranca sola en todas; los puntos de abajo son con la opción apagada.
    expect(sonido(listaControl(cursoLoto(), ctx)).detalle).toMatch(/^La narración \(\d+ pantallas\) arranca sola cuando el alumno llega/);
    const manual = <T extends object>(x: T): T => ({ ...x, navegacion: { ...(x as { navegacion?: object }).navegacion, narracionAutomatica: false } });
    expect(sonido(listaControl(manual(cursoLoto()), ctx)).detalle).toMatch(/empiezan cuando el alumno los inicia\.$/);
    expect(sonido(listaControl(manual(cursoLoto()), ctx)).detalle).not.toMatch(/arranca sola/);
    const hablado = sonido(listaControl(manual(c), ctx));
    expect(hablado.estado).toBe('ok');
    expect(hablado.detalle).toMatch(/^En 1 pantalla con personaje hablado la narración arranca sola cuando el alumno llega/);
    expect(sonido(listaControl(manual(c), { ...ctx, kit: { modoPersonaje: { modo: 'animado' } } })).detalle).not.toMatch(/arranca sola/);
  });

  it('en HTML no aplican la nota, las respuestas ni suspend_data', () => {
    const items = listaControl(cursoLoto(), { ...ctx, formato: 'HTML', suspendDataCaracteres: null });
    expect(items.filter((i) => i.estado === 'no-aplica').map((i) => i.id)).toEqual(['nota', 'interacciones', 'suspend-data']);
    expect(items.filter((i) => i.estado === 'falla')).toEqual([]);
  });
});
