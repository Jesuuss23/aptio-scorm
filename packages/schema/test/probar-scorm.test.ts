// HU-2023 · CP-421 y CP-422 · Lo que se revisa de un paquete antes de abrirlo y el LMS simulado que recibe el avance.
import { describe, expect, it } from 'vitest';
import { anotarLlamada, carpetaDelPaquete, leerDatosPaquete, lmsNuevo, revisarPaquete, segundosDe, volverAEntrar } from '../src/probar-scorm.js';

const DATOS = {
  idioma: 'es', rutas: { a: 'recursos/a.png' },
  curso: { idiomas: ['es'], metadatos: { titulo: { es: 'Bloqueo' } }, seguimiento: { notaMinima: 80 }, recursos: [{ id: 'a', nombre: 'a.png' }], modulos: [{ capsulas: [{ pantallas: [{}, {}] }] }] },
};
const js = (d: object = DATOS) => `window.APTIO_DATOS = ${JSON.stringify(d)};\n`;
const RUTAS = ['imsmanifest.xml', 'index.html', 'aptio-reproductor.js', 'datos.js', 'iniciar.js', 'recursos/a.png'];
const manifiesto = RUTAS.slice(1).map((r) => `<file href="${r}"/>`).join('');

describe('revisión del paquete (HU-2023)', () => {
  it('CP-421 · un paquete completo se abre sin observaciones', () => {
    expect(revisarPaquete(RUTAS, { datos: js(), manifiesto })).toEqual({ motivo: null, tipo: 'scorm12', carpeta: '', titulo: 'Bloqueo', pantallas: 2, idiomas: ['es'], notaMinima: 80, observaciones: [] });
    expect(revisarPaquete(RUTAS.slice(1), { datos: js({ ...DATOS, modo: 'html' }) })).toMatchObject({ motivo: null, tipo: 'html', observaciones: [] });
  });

  it('CP-421 · dice qué falta con palabras claras', () => {
    const sinImagen = revisarPaquete(RUTAS.filter((r) => r !== 'recursos/a.png'), { datos: js(), manifiesto });
    expect(sinImagen.observaciones.map((o) => o.texto).join(' ')).toMatch(/un archivo que no está: recursos\/a\.png.*Falta un archivo del curso/);
    expect(revisarPaquete(RUTAS.slice(1), { datos: js() }).observaciones[0]).toMatchObject({ nivel: 'error', texto: expect.stringContaining('Falta imsmanifest.xml') });
    const enCarpeta = revisarPaquete(RUTAS.map((r) => `curso/${r}`), { datos: js(), manifiesto });
    expect(enCarpeta).toMatchObject({ motivo: null, carpeta: 'curso/', observaciones: [{ nivel: 'error', texto: expect.stringContaining('dentro de la carpeta «curso»') }] });
    const sinRuta = revisarPaquete(RUTAS, { datos: js({ ...DATOS, curso: { ...DATOS.curso, recursos: [{ id: 'a' }, { id: 'b', nombre: 'voz.mp3', idioma: 'es' }, { id: 'c', nombre: 'voice.mp3', idioma: 'en' }] } }), manifiesto });
    expect(sinRuta.observaciones).toEqual([{ nivel: 'aviso', texto: 'Un recurso se exportó sin su archivo: voz.mp3. Revisa las pantallas que los usan.' }]);
  });

  it('CP-421 · lo que no se puede abrir dice por qué', () => {
    expect(revisarPaquete(['foto.png'], {}).motivo).toContain('no trae index.html');
    expect(revisarPaquete(['imsmanifest.xml', 'index.html', 'aptio-envoltorio.js'], {}).motivo).toContain('SCORM dinámico');
    expect(revisarPaquete(['imsmanifest.xml', 'index.html', 'story.html'], {}).motivo).toContain('no se generó en Aptio');
    expect(revisarPaquete(RUTAS, { datos: 'window.APTIO_DATOS = {roto' }).motivo).toContain('dañados');
    expect(leerDatosPaquete('alert(1); {"curso":{}}')).toBeNull();
    expect(carpetaDelPaquete(['a/b/index.html', 'a/index.html'])).toBe('a/');
  });
});

describe('LMS simulado (HU-2023)', () => {
  const escribir = (elemento: string, valor: string) => ({ metodo: 'LMSSetValue', elemento, valor });

  it('CP-422 · guarda lo que reporta el paquete y retoma al volver a entrar', () => {
    let lms = lmsNuevo();
    for (const l of [escribir('cmi.core.lesson_location', 'p03'), escribir('cmi.core.exit', 'suspend'), escribir('cmi.core.session_time', '00:01:30'), { metodo: 'LMSCommit', elemento: '', valor: '' }]) lms = anotarLlamada(lms, l);
    expect(lms).toMatchObject({ guardados: 1, problemas: [] });
    lms = volverAEntrar(lms);
    expect(lms.valores).toMatchObject({ 'cmi.core.entry': 'resume', 'cmi.core.lesson_location': 'p03', 'cmi.core.total_time': '0000:01:30' });
    expect(lms.valores['cmi.core.session_time']).toBeUndefined();
    lms = volverAEntrar(anotarLlamada(lms, escribir('cmi.core.session_time', '00:00:45')));
    expect(segundosDe(lms.valores['cmi.core.total_time'])).toBe(135);
    expect(lms.ingresos).toBe(3);
  });

  it('CP-422 · avisa de lo que un LMS real rechazaría, una sola vez', () => {
    let lms = lmsNuevo();
    for (const l of [escribir('cmi.suspend_data', 'x'.repeat(5000)), escribir('cmi.suspend_data', 'x'.repeat(5000)), escribir('cmi.core.lesson_status', 'terminado'), escribir('cmi.core.score.raw', '120'), escribir('cmi.core.session_time', '90')]) lms = anotarLlamada(lms, l);
    expect(lms.problemas).toHaveLength(4);
    expect(lms.problemas[0]).toContain('5000 caracteres');
  });
});
