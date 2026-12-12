// HU-1815 (ADR-021) · SCORM 1.2 dinámico: un envoltorio pequeño que se sube una vez al LMS y trae el contenido del
// servidor de Aptio en cada lanzamiento. El envoltorio es el SCO: la API SCORM del LMS se busca desde su ventana, igual
// que en el paquete autocontenido, así que el seguimiento no cambia. Lo que trae del servidor son tres cosas: el
// reproductor (`reproductor.js`), los datos del curso publicado (`datos.js`, el mismo objeto que el paquete lleva en su
// `datos.js`) y los recursos (`recursos/...`). Todo se carga con <script>, <img> y <audio>, que no necesitan CORS; las
// tipografías sí, y el servidor responde con `Access-Control-Allow-Origin: *`.
// El ZIP es determinista y no depende de la versión del curso: volver a publicar no cambia el envoltorio.
import { comprimir } from './scorm12.ts';
import { escaparXml, manifiestoScorm12 } from './manifiesto.ts';

/** Ruta de la API pública del SCORM dinámico, bajo el prefijo de la API. */
export const RUTA_DINAMICO = 'scorm-dinamico';

/** Archivos del envoltorio, sin el manifiesto. */
export const ARCHIVOS_ENVOLTORIO = ['index.html', 'aptio-envoltorio.js'] as const;

/**
 * La URL pública de la API (`API_URL_PUBLICA`, por ejemplo `https://app.aptio.pe/api/v1`); sin ella, la web más
 * `/api/v1`, que es como el VPS sirve la API (ADR-022). Sin barra al final.
 */
export function urlApiPublica(env: NodeJS.ProcessEnv = process.env): string {
  const base = env.API_URL_PUBLICA?.trim() || `${(env.WEB_URL ?? 'http://localhost:5173').replace(/\/+$/, '')}/api/v1`;
  return base.replace(/\/+$/, '');
}

/** La carpeta del servidor que lee un envoltorio, con barra al final: `<api>/scorm-dinamico/<token>/`. */
export const urlServidorDinamico = (token: string, api = urlApiPublica()): string => `${api}/${RUTA_DINAMICO}/${encodeURIComponent(token)}/`;

/**
 * El arranque del envoltorio. ES5 y sin dependencias: corre en cualquier navegador que abra el LMS. Si el servidor no
 * responde, lo dice con un botón «Reintentar» en lugar de dejar la pantalla en blanco.
 */
export const ENVOLTORIO_JS = `(function () {
  'use strict';
  var curso = document.getElementById('curso');
  var estado = document.getElementById('aptio-estado');
  var base = curso.getAttribute('data-servidor');
  function cargar(src, listo, fallo) {
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = listo;
    s.onerror = fallo;
    document.head.appendChild(s);
  }
  function fallo() {
    estado.hidden = false;
    estado.textContent = 'No se pudo cargar el curso desde el servidor. Revisa tu conexión a internet e inténtalo de nuevo. ';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Reintentar';
    b.onclick = iniciar;
    estado.appendChild(b);
    b.focus();
  }
  function iniciar() {
    estado.hidden = false;
    estado.textContent = 'Cargando el curso…';
    window.APTIO_DATOS = undefined;
    cargar(base + 'reproductor.js', function () {
      cargar(base + 'datos.js?t=' + new Date().getTime(), function () {
        var datos = window.APTIO_DATOS;
        if (!datos || !window.AptioReproductor) return fallo();
        if (datos.fuentes) {
          var l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = base + 'fuentes/fuentes.css';
          document.head.appendChild(l);
        }
        datos.base = base;
        estado.textContent = '';
        estado.hidden = true;
        window.AptioPaquete = window.AptioReproductor.iniciarPaquete(curso, datos);
      }, fallo);
    }, fallo);
  }
  iniciar();
})();
`;

/** index.html del envoltorio: la URL del servidor va en un atributo, sin script en línea (políticas de contenido estrictas). */
export function indexEnvoltorio(titulo: string, idioma: string, servidor: string): string {
  return `<!doctype html>
<html lang="${escaparXml(idioma)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaparXml(titulo)}</title>
<style>html,body{margin:0;height:100%;background:#fff}#curso{height:100%;min-height:100vh}#aptio-estado{margin:32px;font:16px/1.5 system-ui,sans-serif;color:#0F172A}#aptio-estado button{min-height:44px;padding:8px 16px;font:inherit;font-weight:700;cursor:pointer}</style>
</head>
<body>
<p id="aptio-estado" role="status">Cargando el curso…</p>
<div id="curso" data-servidor="${escaparXml(servidor)}"></div>
<script src="aptio-envoltorio.js"></script>
</body>
</html>
`;
}

export interface EntradaEnvoltorio {
  cursoId: string;
  titulo: string;
  idioma: string;
  /** Nota mínima si el curso se aprueba por la evaluación sumativa; si no, null. */
  masteryscore: number | null;
  /** `urlServidorDinamico(token)`. */
  servidor: string;
}

export interface Envoltorio {
  zip: Uint8Array;
  archivos: string[];
}

/** El ZIP del envoltorio: imsmanifest.xml, index.html y aptio-envoltorio.js. */
export async function construirEnvoltorio(e: EntradaEnvoltorio): Promise<Envoltorio> {
  const lista = [...ARCHIVOS_ENVOLTORIO];
  const manifiesto = manifiestoScorm12({ cursoId: e.cursoId, titulo: e.titulo, masteryscore: e.masteryscore, archivos: lista });
  const contenido: Record<(typeof ARCHIVOS_ENVOLTORIO)[number], string> = { 'index.html': indexEnvoltorio(e.titulo, e.idioma, e.servidor), 'aptio-envoltorio.js': ENVOLTORIO_JS };
  const zip = await comprimir([['imsmanifest.xml', manifiesto], ...lista.map((r) => [r, contenido[r]] as [string, string])]);
  return { zip, archivos: ['imsmanifest.xml', ...lista] };
}
