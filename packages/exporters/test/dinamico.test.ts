// HU-1815 (ADR-021) · El envoltorio del SCORM dinámico: tres archivos (manifiesto, index.html y el arranque), la URL del
// servidor en un atributo sin script en línea, el mismo manifiesto que el paquete autocontenido y un ZIP que no cambia
// al volver a publicar. `armarContenido` devuelve los datos que el servidor sirve en `datos.js`.
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { armarContenido, ARCHIVOS_ENVOLTORIO, construirEnvoltorio, ENVOLTORIO_JS, urlApiPublica, urlServidorDinamico } from '../src/index.ts';
import { cursoLoto, recursosLoto } from './loto.ts';

const TOKEN = 'a'.repeat(43);
const entrada = (servidor = urlServidorDinamico(TOKEN, 'https://app.aptio.pe/api/v1')) => ({ cursoId: 'loto', titulo: 'Bloqueo & etiquetado', idioma: 'es', masteryscore: 70, servidor });

describe('SCORM 1.2 dinámico (HU-1815)', () => {
  it('el envoltorio lleva solo el manifiesto, index.html y el arranque, y el manifiesto los declara', async () => {
    const env = await construirEnvoltorio(entrada());
    expect(env.archivos).toEqual(['imsmanifest.xml', ...ARCHIVOS_ENVOLTORIO]);
    const zip = await JSZip.loadAsync(env.zip);
    expect(Object.keys(zip.files).sort()).toEqual([...env.archivos].sort());
    const manifiesto = await zip.file('imsmanifest.xml')!.async('string');
    expect(manifiesto).toContain('<schemaversion>1.2</schemaversion>');
    expect(manifiesto).toContain('adlcp:scormtype="sco" href="index.html"');
    expect(manifiesto).toContain('<file href="aptio-envoltorio.js"/>');
    expect(manifiesto).toContain('<adlcp:masteryscore>70</adlcp:masteryscore>');
    expect(manifiesto).toContain('Bloqueo &amp; etiquetado');
    expect(env.zip.byteLength).toBeLessThan(5_000);
  });

  it('index.html lleva la URL del servidor en un atributo y ningún script en línea', async () => {
    const zip = await JSZip.loadAsync((await construirEnvoltorio(entrada('https://app.aptio.pe/api/v1/scorm-dinamico/x"y/'))).zip);
    const index = await zip.file('index.html')!.async('string');
    expect(index).toContain('data-servidor="https://app.aptio.pe/api/v1/scorm-dinamico/x&quot;y/"');
    expect(index).toMatch(/<p id="aptio-estado" role="status">/);
    expect([...index.matchAll(/<script\b[^>]*>/g)].map((m) => m[0])).toEqual(['<script src="aptio-envoltorio.js">']);
    expect(await zip.file('aptio-envoltorio.js')!.async('string')).toBe(ENVOLTORIO_JS);
  });

  it('con el mismo token el ZIP es el mismo byte a byte: volver a publicar no obliga a subirlo otra vez', async () => {
    const a = await construirEnvoltorio(entrada());
    const b = await construirEnvoltorio(entrada());
    expect(Buffer.from(a.zip).equals(Buffer.from(b.zip))).toBe(true);
  });

  it('el arranque trae el reproductor y los datos del servidor, sin caché en los datos, y ofrece reintentar', () => {
    expect(ENVOLTORIO_JS).toContain("base + 'reproductor.js'");
    expect(ENVOLTORIO_JS).toContain("base + 'datos.js?t='");
    expect(ENVOLTORIO_JS).toContain("base + 'fuentes/fuentes.css'");
    expect(ENVOLTORIO_JS).toContain('Reintentar');
    expect(ENVOLTORIO_JS).toContain('iniciarPaquete(curso, datos)');
  });

  it('la URL pública de la API sale de API_URL_PUBLICA o, sin ella, de la web', () => {
    expect(urlApiPublica({ API_URL_PUBLICA: 'https://api.aptio.pe/api/v1/' })).toBe('https://api.aptio.pe/api/v1');
    expect(urlApiPublica({ WEB_URL: 'https://app.aptio.pe/' })).toBe('https://app.aptio.pe/api/v1');
    expect(urlServidorDinamico('t_k-n', 'https://app.aptio.pe/api/v1')).toBe('https://app.aptio.pe/api/v1/scorm-dinamico/t_k-n/');
  });

  it('armarContenido devuelve los datos de datos.js: el curso, las rutas y los SVG como texto', () => {
    const c = armarContenido({ curso: cursoLoto(), recursos: recursosLoto(), reproductor: '' }, { fuentes: true });
    expect(c.datos).toMatchObject({ idioma: 'es', fuentes: true });
    const rutas = c.datos.rutas as Record<string, string>;
    expect(Object.values(rutas).every((r) => r.startsWith('recursos/'))).toBe(true);
    expect(Object.keys(c.datos.svgs as object).length).toBeGreaterThan(0);
    expect(c.contenido.get('datos.js')).toBe(`window.APTIO_DATOS = ${JSON.stringify(c.datos)};\n`);
  });
});
