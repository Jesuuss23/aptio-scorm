// HU-2018 · Publicación HTML5 de Storyline 3 sintética para las pruebas: data.js con escenas y diapositivas, un archivo
// de datos por diapositiva y medios en story_content/. Los datos van como `window.globalProvideData('tipo', '<json>')`.
import JSZip from 'jszip';

/** Escapa el JSON como lo hace Storyline: dentro de comillas simples, con \' y escapes \uXXXX. */
export const proveer = (tipo: string, datos: unknown, antes = '') =>
  `${antes}window.globalProvideData('${tipo}', '${JSON.stringify(datos).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}');`;

export interface OpcionesStoryline {
  carpeta?: string;
  /** Código que se agrega antes de la llamada: si alguien lo ejecutara, dejaría una marca global. */
  trampa?: string;
  extra?: Record<string, string>;
}

export async function storylineDePrueba(o: OpcionesStoryline = {}): Promise<Uint8Array> {
  const zip = new JSZip();
  const base = o.carpeta ?? '';
  zip.file(`${base}story.html`, '<html><script src="html5/lib/scripts/app.min.js"></script></html>');
  zip.file(`${base}imsmanifest.xml`, '<manifest/>');
  zip.file(`${base}html5/data/js/data.js`, proveer('data', {
    title: 'Bloqueo y etiquetado',
    scenes: [
      { kind: 'scene', id: 'escena1', title: 'Introducción', slides: [
        { kind: 'slide', id: '6aBc', title: 'Bienvenida' },
        { kind: 'slide', id: '5xYz', title: 'Qué es LOTO' },
      ] },
      { kind: 'scene', id: 'escena2', title: 'Evaluación', slides: [{ kind: 'slide', id: '7qRs', title: 'Pregunta 1' }] },
    ],
  }, o.trampa ?? ''));
  zip.file(`${base}html5/data/js/6aBc.js`, proveer('slide', {
    id: '6aBc', title: 'Bienvenida',
    slideLayers: [{ objects: [
      { kind: 'vectorshape', textLib: [{ kind: 'textdata', altText: 'Hola, soy Ana y hoy aprenderás a bloquear equipos.', vectortext: { lines: [{ text: 'Hola, soy Ana' }] } }] },
      { kind: 'video', videoUrl: 'story_content/5f1Wv0bienvenida.mp4' },
      { kind: 'image', imageLib: [{ url: 'mobile/6aBc_fondo.png' }] },
    ] }],
  }, o.trampa ?? ''));
  zip.file(`${base}html5/data/js/5xYz.js`, proveer('slide', {
    id: '5xYz', title: 'Qué es LOTO',
    slideLayers: [{ objects: [
      { kind: 'textinput', html: '<p>LOTO significa <b>Lockout/Tagout</b>:&nbsp;aislar la energía.</p><p>Cada trabajador pone su candado.</p>' },
      { kind: 'audio', audioUrl: 'story_content/6Gh2narracion.mp3' },
    ] }],
  }));
  zip.file(`${base}html5/data/js/7qRs.js`, proveer('slide', {
    id: '7qRs', title: 'Pregunta 1',
    slideLayers: [{ objects: [
      { kind: 'quiz', accText: '¿Quién retira el candado?', answers: [{ text: 'El mismo trabajador que lo puso' }, { text: 'El supervisor' }] },
    ] }],
  }));
  zip.file(`${base}html5/data/js/frame.js`, proveer('frame', { controlOptions: { text: 'Menú' } }));
  zip.file(`${base}story_content/5f1Wv0bienvenida.mp4`, new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]));
  zip.file(`${base}story_content/6Gh2narracion.mp3`, new Uint8Array([73, 68, 51]));
  for (const [ruta, contenido] of Object.entries(o.extra ?? {})) zip.file(ruta, contenido);
  return zip.generateAsync({ type: 'uint8array' });
}
