// HU-0505 · Reglas del control de calidad (CP-054): accesibilidad, longitud por idioma, alineación básica y faltantes,
// sobre copias del caso LOTO (que no rompe ninguna regla).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actividadCoherente, observacionesRegla } from '../src/calidad.js';
import type { CursoDoc, PantallaDoc } from '../src/revision.js';

const original = JSON.parse(readFileSync(new URL('../../ai/casos/loto/curso-esperado-es.json', import.meta.url), 'utf8')) as CursoDoc;
const loto = () => structuredClone(original);
const pantalla = (doc: CursoDoc, id: string) => doc.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).find((p) => p.id === id)!;
type Bloque = PantallaDoc['bloques'][number];
const bloque = (p: PantallaDoc, tipo: string) => p.bloques.find((b) => b.tipo === tipo)!;
const datos = (p: PantallaDoc) => bloque(p, 'interaccion').interaccion!.datos as Record<string, Record<string, unknown>[]>;
const PALETA = { primario: '#0B4F6C', secundario: '#20A39E', acento: '#FFBA49', fondo: '#FFFFFF', texto: '#1D1D1D' };

describe('control de calidad: accesibilidad', () => {
  it('CP-054 · una imagen no decorativa sin texto alternativo bloquea la entrega en esa pantalla', () => {
    const doc = loto();
    const p20 = pantalla(doc, 'p20');
    const img: Bloque = { id: 'p20-foto', tipo: 'imagen', decorativa: false };
    p20.bloques.push(img);
    const obs = observacionesRegla(doc);
    expect(obs).toEqual([{
      pantallaId: 'p20', tipo: 'ACCESIBILIDAD', severidad: 'bloquea-entrega', categoria: 'accesibilidad',
      mensaje: 'La imagen p20-foto no tiene texto alternativo.', ruta: `/modulos/0/capsulas/0/pantallas/19/bloques/${p20.bloques.length - 1}`,
    }]);
    // Decorativa, no se avisa; con alternativo en español y sin inglés en el curso, tampoco.
    img.decorativa = true;
    expect(observacionesRegla(doc)).toEqual([]);
    Object.assign(img, { decorativa: false, alt: { es: 'Foto del tablero' } });
    expect(observacionesRegla(doc)).toEqual([]);
  });

  it('con inglés en el curso, la imagen sin alternativo en inglés avisa', () => {
    const doc = loto();
    pantalla(doc, 'p01').titulo.en = 'Lockout/tagout';
    pantalla(doc, 'p20').bloques.push({ id: 'p20-foto', tipo: 'imagen', decorativa: false, alt: { es: 'Foto del tablero' } });
    // Las imágenes de LOTO (p05, p08, p16) tienen alternativo solo en español.
    expect(observacionesRegla(doc).map((o) => [o.pantallaId, o.severidad, o.mensaje])).toEqual(['p05-imagen', 'p08-imagen', 'p16-imagen', 'p20-foto'].map((id) => [
      id.slice(0, 3), 'aviso', `La imagen ${id} no tiene texto alternativo en inglés: tradúcelo en Idiomas.`,
    ]));
  });

  it('una narración con voz y sin subtítulos avisa, en cada idioma', () => {
    const doc = loto();
    const p03 = pantalla(doc, 'p03');
    delete p03.narracion!.porIdioma!.es!.subtitulosId;
    p03.narracion!.porIdioma!.en = { recursoAudioId: 'aud-p03-en' };
    expect(observacionesRegla(doc).map((o) => o.mensaje)).toEqual([
      'La narración en español no tiene subtítulos: genéralos en Producción.',
      'La narración en inglés no tiene subtítulos: genéralos en Producción.',
    ]);
  });

  it('el kit con poco contraste es una observación del curso (SUP-63)', () => {
    expect(observacionesRegla(loto(), { paleta: PALETA })).toEqual([]);
    const obs = observacionesRegla(loto(), { paleta: { ...PALETA, texto: '#9A9A9A', primario: '#7FB3D5' } });
    expect(obs.map((o) => [o.pantallaId, o.tipo, o.categoria])).toEqual([[null, 'ACCESIBILIDAD', 'accesibilidad'], [null, 'ACCESIBILIDAD', 'accesibilidad']]);
    expect(obs[0]!.mensaje).toMatch(/^Kit de marca: el texto sobre el fondo tiene contraste 2,\d:1, menor a 4,5:1/);
    expect(obs[1]!.mensaje).toMatch(/^Kit de marca: el primario sobre el fondo/);
  });
});

describe('control de calidad: longitud por idioma', () => {
  it('el español que no cabe en su componente avisa con su ruta y los caracteres (SUP-72)', () => {
    const doc = loto();
    pantalla(doc, 'p04').titulo.es = 'Bloqueo y etiquetado de todas las fuentes de energía peligrosa';
    const [o] = observacionesRegla(doc);
    expect(o).toEqual({
      pantallaId: 'p04', tipo: 'CALIDAD', severidad: 'aviso', categoria: 'longitud', ruta: '/modulos/0/capsulas/0/pantallas/3/titulo',
      mensaje: '«Bloqueo y etiquetado de todas las fuent…» no cabe en su espacio: 62 de 45 caracteres.',
    });
  });

  it('el inglés solo avisa si su fila quedó en Desborde (lo aceptado largo por una persona no)', () => {
    const doc = loto();
    const p07 = pantalla(doc, 'p07');
    const tarjeta = (datos(p07).pares![2]!.b as { texto: { es: string; en?: string } }).texto;
    tarjeta.en = '[EN] Cilindros y mangueras';
    // Sin inglés en las imágenes, el curso ya avisa por sus alternativos: se traducen para mirar solo la longitud.
    for (const p of doc.modulos[0]!.capsulas[0]!.pantallas) for (const b of p.bloques) if (b.alt?.es) b.alt.en = `[EN] ${b.alt.es}`;
    const ruta = '/modulos/0/capsulas/0/pantallas/6/bloques/1/interaccion/datos/pares/2/b/texto';
    expect(observacionesRegla(doc)).toEqual([]);
    expect(observacionesRegla(doc, { desbordesEn: [ruta] })).toEqual([{
      pantallaId: 'p07', tipo: 'IDIOMA', severidad: 'aviso', categoria: 'longitud', ruta,
      mensaje: 'En inglés, «[EN] Cilindros y mangueras» no cabe en su espacio (26 de 24 caracteres): revísalo en Idiomas.',
    }]);
  });
});

describe('control de calidad: alineación y faltantes', () => {
  it('una actividad sin objetivo y un objetivo sin actividad ni pregunta', () => {
    const doc = loto();
    // p10 es la única actividad de obj-2 junto con p17, p25 y p26: se quitan todas sus pantallas de práctica.
    for (const id of ['p10', 'p17', 'p25', 'p26']) pantalla(doc, id).objetivoIds = [];
    for (const q of datos(pantalla(doc, 'p28')).preguntas!) if (q.objetivoId === 'obj-2') q.objetivoId = 'obj-1';
    const p28 = pantalla(doc, 'p28');
    p28.objetivoIds = ['obj-1', 'obj-3'];
    const obs = observacionesRegla(doc);
    expect(obs.filter((o) => o.pantallaId).map((o) => [o.pantallaId, o.tipo, o.mensaje])).toEqual(['p10', 'p17', 'p25', 'p26'].map((id) => [id, 'ALINEACION', 'La actividad no está ligada a ningún objetivo: elige el objetivo que practica.']));
    expect(obs.filter((o) => !o.pantallaId)).toEqual([{
      pantallaId: null, tipo: 'ALINEACION', severidad: 'aviso', categoria: 'alineacion',
      mensaje: 'El objetivo «Distinguir prácticas seguras de prácticas riesgosas durante…» no tiene ninguna actividad ni pregunta.',
    }]);
  });

  it('actividad sin retroalimentación: quiz, clasificar, deslizar y decisión', () => {
    const doc = loto();
    const q = datos(pantalla(doc, 'p22')).preguntas![0]!;
    (q.retroalimentacion as { incorrecta: { es: string } }).incorrecta.es = ' ';
    for (const e of datos(pantalla(doc, 'p10')).elementos!) delete e.retroalimentacion;
    for (const a of datos(pantalla(doc, 'p26')).afirmaciones!) delete a.retroalimentacion;
    const opcion = (datos(pantalla(doc, 'p17')).nodos![0]!.opciones as Record<string, unknown>[])[0]!;
    opcion.consecuencia = { es: '' };
    const obs = observacionesRegla(doc);
    expect(obs.map((o) => [o.pantallaId, o.categoria])).toEqual([['p10', 'faltante'], ['p17', 'faltante'], ['p22', 'faltante'], ['p26', 'faltante']]);
    expect(obs[0]!.mensaje).toBe('La actividad no tiene retroalimentación: agrega qué decir al acertar y al fallar.');
    // Basta un elemento con retroalimentación en clasificar.
    datos(pantalla(doc, 'p10')).elementos![0]!.retroalimentacion = { es: 'Bien' };
    expect(observacionesRegla(doc).some((o) => o.pantallaId === 'p10')).toBe(false);
  });
});

describe('control de calidad: título y actividad (SUP-453)', () => {
  it('CP-339 · el título que pide otra actividad avisa, con la ruta del título; LOTO no avisa', () => {
    expect(observacionesRegla(loto())).toEqual([]);
    const doc = loto();
    const p15 = pantalla(doc, 'p15');
    // Como en el piloto: «Ordena los pasos» y la actividad pasó a sopa de letras.
    bloque(p15, 'interaccion').interaccion!.tipo = 'INT-10';
    const obs = observacionesRegla(doc).filter((o) => o.categoria === 'coherencia');
    const iTitulo = p15.bloques.findIndex((b) => b.tipo === 'texto' && b.rol === 'titulo');
    expect(obs).toEqual([{
      pantallaId: 'p15', tipo: 'CALIDAD', severidad: 'aviso', categoria: 'coherencia',
      mensaje: 'El título pide «ordenar» pero la actividad es «Sopa de letras»: cambia el título para que diga qué hay que hacer.',
      ruta: `/modulos/0/capsulas/0/pantallas/14/bloques/${iTitulo}`,
    }]);
    // «¿Qué energía es? Clasifícala» sobre ordenar pasos también avisa; un título sin verbo de actividad, no.
    p15.titulo = { es: '¿Qué energía es? Clasifícala' };
    bloque(p15, 'interaccion').interaccion!.tipo = 'INT-03';
    expect(observacionesRegla(doc).filter((o) => o.categoria === 'coherencia').map((o) => o.mensaje)).toEqual(['El título pide «clasificar» pero la actividad es «Ordenar pasos»: cambia el título para que diga qué hay que hacer.']);
    p15.titulo = { es: 'Los pasos del bloqueo' };
    expect(observacionesRegla(doc).filter((o) => o.categoria === 'coherencia')).toEqual([]);
  });
});

describe('SUP-475 · CP-393 · la actividad que pide el texto', () => {
  it.each([
    ['INT-04', 'actividad', ['Ordena el recorrido de una operación'], 'INT-03'],
    ['INT-04', 'actividad', ['Ordenar las 8 etapas de la operación'], 'INT-03'],
    ['INT-03', 'actividad', ['Clasifica cada fuente'], 'INT-02'],
    ['INT-04', 'contenido', ['¿Qué va primero?', 'Empareja cada término'], 'INT-01'],
    // El título manda sobre la consigna.
    ['INT-04', 'actividad', ['Ordena los pasos', 'Clasifica las tarjetas'], 'INT-03'],
    // Sustantivos, dos gestos a la vez, sin gesto y evaluaciones: se queda como está.
    ['INT-04', 'actividad', ['La clasificación arancelaria y la orden de compra'], 'INT-04'],
    ['INT-04', 'actividad', ['Pon en orden tu escritorio'], 'INT-04'],
    ['INT-08', 'actividad', ['Clasifica y ordena los pedidos'], 'INT-08'],
    ['INT-05', 'evaluacion', ['Ordena lo aprendido'], 'INT-05'],
    ['INT-04', undefined, [undefined], 'INT-04'],
  ] as const)('%s en %s con %j → %s', (tipo, pantalla, textos, esperado) => {
    expect(actividadCoherente(tipo, pantalla, textos)).toBe(esperado);
  });
});

describe('control de calidad: lo que hace ver básico el paquete (QA 2026-12-31)', () => {
  it('avisa el curso con un título de código o de proyecto («V5»), que el alumno y el LMS ven', () => {
    const doc = loto();
    (doc as unknown as { metadatos: { titulo: { es: string } } }).metadatos.titulo.es = 'V5';
    expect(observacionesRegla(doc)).toEqual([expect.objectContaining({
      pantallaId: null, severidad: 'aviso', categoria: 'coherencia', ruta: '/metadatos/titulo', mensaje: expect.stringMatching(/^El curso se llama «V5»/),
    })]);
  });

  it('avisa la instrucción de la actividad que repite el texto de la pantalla', () => {
    const doc = loto();
    const p = pantalla(doc, 'p07');
    const actividad = bloque(p, 'interaccion').interaccion as unknown as { instruccion?: { es: string } };
    actividad.instruccion = { es: 'Toca los tres puntos de la faja 3 para ver cada energía y cómo se aísla.' };
    p.bloques.push({ id: 'p07-texto', tipo: 'texto', rol: 'cuerpo', contenido: { es: 'Un equipo suele tener varias energías. Toca cada punto de la faja 3 y descubre qué energía tiene y cómo se aísla.' } } as Bloque);
    expect(observacionesRegla(doc).map((o) => [o.pantallaId, o.severidad, o.categoria])).toEqual([['p07', 'info', 'diseno']]);
  });
});
