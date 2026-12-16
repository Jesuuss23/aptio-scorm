// LMS de prueba para los paquetes SCORM 1.2 (HU-1202, HU-1105): una página que deja `window.API` (SCORM 1.2) en la
// ventana padre y abre el paquete en un iframe, como hacen los LMS. Registra cada llamada en `window.registro` y guarda
// los valores en `window.valores`, que sobreviven al cerrar y volver a abrir el paquete (como en un LMS real).
import { expect, type FrameLocator, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { armarContenido, codigoReproductor, construirEnvoltorio, construirScorm12, urlServidorDinamico } from '@aptio/exporters';
import type { RecursoPaquete } from '../../../packages/exporters/src/scorm12.ts';
import { cursoLoto, recursosLoto } from '../../../packages/exporters/test/loto.ts';

export type Curso = ReturnType<typeof cursoLoto>;
export type Llamada = [string, ...string[]];

const LMS = 'https://lms.prueba';

/** La API de SCORM 1.2 del LMS de prueba: guarda los valores en memoria y registra cada llamada en `window.registro`. */
const LMS_HTML = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>LMS de prueba</title></head><body>
<script>
  window.registro = [];
  window.valores = { 'cmi.core.lesson_status': 'not attempted', 'cmi.core.entry': 'ab-initio', 'cmi.core.lesson_location': '', 'cmi.suspend_data': '' };
  var ok = function (nombre, extra) { window.registro.push([nombre].concat(extra || [])); return 'true'; };
  window.API = {
    LMSInitialize: function () { return ok('LMSInitialize'); },
    LMSFinish: function () { return ok('LMSFinish'); },
    LMSGetValue: function (k) { window.registro.push(['LMSGetValue', k]); return window.valores[k] || ''; },
    LMSSetValue: function (k, v) { window.valores[k] = String(v); return ok('LMSSetValue', [k, String(v)]); },
    LMSCommit: function () { return ok('LMSCommit'); },
    LMSGetLastError: function () { return '0'; },
    LMSGetErrorString: function () { return ''; },
    LMSGetDiagnostic: function () { return ''; }
  };
</script>
<iframe id="sco" title="Curso" src="paquete/index.html" style="width:1000px;height:700px;border:0"></iframe>
</body></html>`;

/** HU-1204 · Una página que abre el paquete en un iframe pero no tiene la API de SCORM (como un sitio web cualquiera). */
const SIN_API_HTML = (consulta: string) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Sin LMS</title></head><body>
<iframe id="sco" title="Curso" src="paquete/index.html${consulta}" style="width:1000px;height:700px;border:0"></iframe>
</body></html>`;

export interface OpcionesLms {
  /** HU-1204 · La página que abre el paquete no tiene `window.API`. */
  sinApi?: boolean;
  /** HU-1204 · Consulta del iframe, p. ej. `diagnostico=1`. */
  consulta?: string;
  /** HU-1204 · Paquete exportado con o sin modo diagnóstico (por defecto, con). */
  incluirDiagnostico?: boolean;
  /** HU-0804 · Español e inglés en el mismo paquete. */
  modoIdioma?: 'unico' | 'mismo-paquete';
  /** HU-0804 · Recursos que se suman a los de LOTO (p. ej. el audio y los subtítulos en inglés). */
  recursosExtra?: RecursoPaquete[];
  /** ADR-029 · El nombre que el LMS da en `cmi.core.student_name` («Apellido, Nombre»). */
  nombre?: string;
}

export async function abrirEnLms(page: Page, curso: Curso, opciones: OpcionesLms = {}) {
  const { zip } = await construirScorm12({
    curso, recursos: [...recursosLoto({ sinAudio: true }), ...(opciones.recursosExtra ?? [])], reproductor: await codigoReproductor(),
    ...(opciones.incluirDiagnostico === undefined ? {} : { incluirDiagnostico: opciones.incluirDiagnostico }),
    ...(opciones.modoIdioma ? { modoIdioma: opciones.modoIdioma } : {}),
  });
  const consulta = opciones.consulta ? `?${opciones.consulta}` : '';
  const pagina = opciones.sinApi ? SIN_API_HTML(consulta) : LMS_HTML.replace('src="paquete/index.html"', `src="paquete/index.html${consulta}"`)
    .replace("'cmi.suspend_data': '' };", `'cmi.suspend_data': ''${opciones.nombre === undefined ? '' : `, 'cmi.core.student_name': ${JSON.stringify(opciones.nombre)}`} };`);
  const archivos = await JSZip.loadAsync(zip);
  await page.route(`${LMS}/**`, async (ruta) => {
    const camino = new URL(ruta.request().url()).pathname;
    if (camino === '/lms.html') return ruta.fulfill({ contentType: 'text/html; charset=utf-8', body: pagina });
    const archivo = archivos.file(camino.replace(/^\/paquete\//, ''));
    if (!archivo) return ruta.fulfill({ status: 404, body: '' });
    const tipo = camino.endsWith('.html') ? 'text/html; charset=utf-8' : camino.endsWith('.js') ? 'text/javascript' : camino.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    return ruta.fulfill({ contentType: tipo, body: Buffer.from(await archivo.async('uint8array')) });
  });
  await page.goto(`${LMS}/lms.html`);
  return page.frameLocator('#sco');
}

export const registro = (page: Page) => page.evaluate(() => (window as unknown as { registro: Llamada[] }).registro);
export const valores = (page: Page) => page.evaluate(() => (window as unknown as { valores: Record<string, string> }).valores);
export const pantallaVisible = (sco: FrameLocator, id: string) => expect(sco.locator(`[data-pantalla="${id}"]`)).toBeVisible();


/** Cierra el paquete (el LMS cambia el iframe: pagehide hace LMSFinish) y espera que se haya cerrado la sesión. */
export async function salir(page: Page) {
  const antes = (await registro(page)).filter((l) => l[0] === 'LMSFinish').length;
  await page.evaluate(() => { (document.getElementById('sco') as HTMLIFrameElement).src = 'about:blank'; });
  await expect.poll(async () => (await registro(page)).filter((l) => l[0] === 'LMSFinish').length).toBe(antes + 1);
}

/** Vuelve a abrir el paquete como lo hace el LMS en un reingreso: `cmi.core.entry` en `resume` y el registro en cero. */
export async function reingresar(page: Page, cambios: Record<string, string> = {}, marca = 'otra-vez') {
  await page.evaluate(({ cambios, marca }) => {
    const w = window as unknown as { valores: Record<string, string>; registro: unknown[] };
    Object.assign(w.valores, { 'cmi.core.entry': 'resume' }, cambios);
    w.registro = [];
    (document.getElementById('sco') as HTMLIFrameElement).src = `paquete/index.html?${marca}`;
  }, { cambios, marca });
}

/** HU-1815 · El servidor de Aptio que lee el envoltorio del SCORM dinámico (otro dominio que el LMS). */
export const SERVIDOR_DINAMICO = 'https://aptio.prueba/api/v1';
export const TOKEN_DINAMICO = 'T'.repeat(43);

export interface ServidorDinamico {
  /** Cambia el curso publicado, como una nueva exportación dinámica. */
  publicar: (curso: Curso) => void;
  /** false: el servidor no responde (todas las rutas fallan). */
  disponible: (si: boolean) => void;
  /** Rutas pedidas al servidor, en orden. */
  pedidos: string[];
}

/**
 * HU-1815 · Abre en el LMS de prueba el envoltorio del SCORM dinámico (el ZIP real de @aptio/exporters) y simula el
 * servidor de Aptio en otro dominio: reproductor, datos del curso publicado y recursos, con CORS abierto.
 */
export async function abrirDinamicoEnLms(page: Page, curso: Curso): Promise<{ sco: FrameLocator; servidor: ServidorDinamico; envoltorio: Uint8Array }> {
  const servidorUrl = urlServidorDinamico(TOKEN_DINAMICO, SERVIDOR_DINAMICO);
  const { zip } = await construirEnvoltorio({ cursoId: curso.id, titulo: curso.metadatos.titulo.es ?? curso.id, idioma: 'es', masteryscore: null, servidor: servidorUrl });
  const reproductor = await codigoReproductor();
  const recursos = recursosLoto({ sinAudio: true });
  let publicado = armarContenido({ curso, recursos, reproductor: '' });
  let disponible = true;
  const pedidos: string[] = [];
  const archivos = await JSZip.loadAsync(zip);
  await page.route(`${LMS}/**`, async (ruta) => {
    const camino = new URL(ruta.request().url()).pathname;
    if (camino === '/lms.html') return ruta.fulfill({ contentType: 'text/html; charset=utf-8', body: LMS_HTML });
    const archivo = archivos.file(camino.replace(/^\/paquete\//, ''));
    if (!archivo) return ruta.fulfill({ status: 404, body: '' });
    return ruta.fulfill({ contentType: camino.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript', body: Buffer.from(await archivo.async('uint8array')) });
  });
  await page.route(`${servidorUrl}**`, async (ruta) => {
    const url = new URL(ruta.request().url());
    const resto = url.pathname.slice(new URL(servidorUrl).pathname.length);
    pedidos.push(`${resto}${url.search}`);
    const cabeceras = { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' };
    if (!disponible) return ruta.abort('connectionrefused');
    if (resto === 'reproductor.js') return ruta.fulfill({ headers: cabeceras, contentType: 'text/javascript', body: reproductor });
    if (resto === 'datos.js') return ruta.fulfill({ headers: cabeceras, contentType: 'text/javascript', body: `window.APTIO_DATOS = ${JSON.stringify(publicado.datos)};\n` });
    const dato = publicado.contenido.get(resto);
    if (dato === undefined) return ruta.fulfill({ status: 404, headers: cabeceras, body: '' });
    return ruta.fulfill({ headers: cabeceras, contentType: resto.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream', body: typeof dato === 'string' ? dato : Buffer.from(dato) });
  });
  await page.goto(`${LMS}/lms.html`);
  const servidor: ServidorDinamico = {
    publicar: (c) => { publicado = armarContenido({ curso: c, recursos, reproductor: '' }); },
    disponible: (si) => { disponible = si; },
    pedidos,
  };
  return { sco: page.frameLocator('#sco'), servidor, envoltorio: zip };
}
