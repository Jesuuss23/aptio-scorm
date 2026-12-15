// HU-2018 · CP-273: un curso de Storyline 3 entra como material con sus textos y sus pantallas, sin ejecutar su JavaScript.
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { datosStoryline, extraerStoryline, literalJs, StorylineNoValido } from '../src/extraer/storyline.js';
import { proveer, storylineDePrueba } from './storyline.js';

describe('CP-273 · importar un curso anterior de Storyline', () => {
  it('una página por diapositiva, en el orden de las escenas, con sus textos y sus medios', async () => {
    const paginas = await extraerStoryline(await storylineDePrueba());
    expect(paginas).toEqual([
      {
        n: 1, escaneada: false, medios: ['5f1Wv0bienvenida.mp4', '6aBc_fondo.png'],
        texto: 'Introducción · Bienvenida\nHola, soy Ana y hoy aprenderás a bloquear equipos.\nMedios: 5f1Wv0bienvenida.mp4, 6aBc_fondo.png',
      },
      {
        n: 2, escaneada: false, medios: ['6Gh2narracion.mp3'],
        texto: 'Introducción · Qué es LOTO\nLOTO significa Lockout/Tagout: aislar la energía.\nCada trabajador pone su candado.\nMedios: 6Gh2narracion.mp3',
      },
      {
        n: 3, escaneada: false,
        texto: 'Evaluación · Pregunta 1\n¿Quién retira el candado?\nEl mismo trabajador que lo puso\nEl supervisor',
      },
    ]);
  });

  it('nunca ejecuta el JavaScript del paquete: el código antes de los datos no corre', async () => {
    const marca = '__aptioStorylineEjecutado';
    const trampa = `globalThis.${marca} = true; require('child_process').execSync('touch /tmp/aptio-trampa');`;
    const paginas = await extraerStoryline(await storylineDePrueba({ trampa }));
    expect(paginas).toHaveLength(3);
    expect((globalThis as Record<string, unknown>)[marca]).toBeUndefined();
    // El código de la trampa no aparece como texto del curso: solo se leen los datos.
    expect(paginas.map((p) => p.texto).join('\n')).not.toContain('execSync');
  });

  it('decodifica los literales de JavaScript sin evaluarlos', () => {
    const fuente = String.raw`'a\'b\"c\\d\n\x41é\u{1F600}'`;
    expect(literalJs(fuente, 0)).toEqual({ valor: 'a\'b"c\\d\nAé😀', fin: fuente.length });
    expect(datosStoryline(proveer('slide', { title: 'Señal «peligro»' })).datos).toEqual({ title: 'Señal «peligro»' });
    expect(() => literalJs("'sin cerrar", 0)).toThrow(StorylineNoValido);
    expect(() => datosStoryline("window.globalProvideData('slide', '{no es json')")).toThrow('no son JSON válido');
  });

  it('la publicación dentro de una carpeta también se lee', async () => {
    const paginas = await extraerStoryline(await storylineDePrueba({ carpeta: 'Curso LOTO - Storyline output/' }));
    expect(paginas.map((p) => p.texto.split('\n')[0])).toEqual(['Introducción · Bienvenida', 'Introducción · Qué es LOTO', 'Evaluación · Pregunta 1']);
  });

  it('un ZIP que no es de Storyline o un archivo que no es ZIP se rechazan con un motivo claro', async () => {
    const otro = new JSZip();
    otro.file('index.html', '<html></html>');
    await expect(extraerStoryline(await otro.generateAsync({ type: 'uint8array' }))).rejects.toThrow('falta html5/data/js/data.js');
    await expect(extraerStoryline(new TextEncoder().encode('no soy un zip'))).rejects.toThrow('no es un ZIP');
  });

  it('respeta los topes del ZIP: demasiadas entradas se rechazan y los archivos grandes no se descomprimen', async () => {
    const bytes = await storylineDePrueba();
    const limites = { entradas: 5000, bytesArchivo: 2 * 1024 * 1024, bytesTotal: 20 * 1024 * 1024, archivos: 400, extensiones: ['.css', '.html', '.htm', '.js', '.json'] };
    await expect(extraerStoryline(bytes, { ...limites, entradas: 3 })).rejects.toThrow('se leen como mucho 3');
    // Con un tope de 200 bytes por archivo, data.js ya no entra: no se lee a medias.
    await expect(extraerStoryline(bytes, { ...limites, bytesArchivo: 200 })).rejects.toThrow('supera el tamaño');
  });
});
