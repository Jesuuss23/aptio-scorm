// HU-2023 · «Probar SCORM»: la página donde se abre un paquete ya exportado, como en un LMS, sin subirlo a ninguna parte.
// El paquete trae código (su propio reproductor), así que corre en un iframe con `sandbox` y sin `allow-same-origin`: no
// puede leer la sesión ni llamar a la API, y su política de contenido no deja pedir nada por la red. La vista le pasa los
// archivos del ZIP con postMessage; la página los convierte en URL `blob:` propias, pone la API de SCORM 1.2 en su ventana
// (los datos que el LMS tenía guardados llegan con los archivos) y avisa a la vista de cada llamada.
import { createHash } from 'node:crypto';

/** Ruta de la página, bajo el prefijo de la API: la sirve la API para que tenga su propia política de contenido. */
export const RUTA_VISOR = 'visor-scorm';

/** El guion de la página (texto fijo: no lleva nada del paquete). */
export const VISOR_JS = `(function () {
  'use strict';
  var vista = window.parent;
  var abierto = false;
  function avisar(m) { m.origen = 'visor-scorm'; vista.postMessage(m, '*'); }
  function anotar(metodo, elemento, valor) { avisar({ tipo: 'lms', metodo: metodo, elemento: elemento || '', valor: valor === undefined ? '' : String(valor) }); }
  // «ResizeObserver loop…» no es una falla: el navegador avisa que termina de acomodar la pantalla en el cuadro siguiente.
  window.addEventListener('error', function (e) { if (e.message && e.message.indexOf('ResizeObserver loop') !== 0) avisar({ tipo: 'error', mensaje: String(e.message) }); });
  window.addEventListener('unhandledrejection', function (e) { avisar({ tipo: 'error', mensaje: String((e.reason && e.reason.message) || e.reason) }); });

  /** La API de SCORM 1.2: guarda en memoria y avisa a la vista, que es la que revisa los valores. */
  function ponerApi(valores) {
    function contar() {
      var n = 0;
      while (Object.prototype.hasOwnProperty.call(valores, 'cmi.interactions.' + n + '.id')) n++;
      return String(n);
    }
    window.API = {
      LMSInitialize: function () { anotar('LMSInitialize'); return 'true'; },
      LMSFinish: function () { anotar('LMSFinish'); return 'true'; },
      LMSGetValue: function (k) { return k === 'cmi.interactions._count' ? contar() : Object.prototype.hasOwnProperty.call(valores, k) ? valores[k] : ''; },
      LMSSetValue: function (k, v) { valores[k] = String(v); anotar('LMSSetValue', k, v); return 'true'; },
      LMSCommit: function () { anotar('LMSCommit'); return 'true'; },
      LMSGetLastError: function () { return '0'; },
      LMSGetErrorString: function () { return ''; },
      LMSGetDiagnostic: function () { return ''; }
    };
  }

  function guion(url) {
    return new Promise(function (listo, fallo) {
      var s = document.createElement('script');
      s.src = url;
      s.async = false;
      s.onload = listo;
      s.onerror = function () { fallo(new Error('No se pudo leer un archivo del paquete')); };
      document.head.appendChild(s);
    });
  }
  function comoDatos(blob) {
    return new Promise(function (listo, fallo) {
      var l = new FileReader();
      l.onload = function () { listo(l.result); };
      l.onerror = fallo;
      l.readAsDataURL(blob);
    });
  }
  /** Una ruta relativa a la carpeta de otro archivo del paquete. */
  function resolver(base, ruta) {
    var partes = base.split('/').slice(0, -1);
    ruta.split(/[?#]/)[0].split('/').forEach(function (p) { if (p === '..') partes.pop(); else if (p && p !== '.') partes.push(p); });
    return decodeURIComponent(partes.join('/'));
  }

  async function abrir(m) {
    var archivos = new Map(m.archivos);
    var urls = new Map();
    function url(ruta) {
      if (!archivos.has(ruta)) return null;
      if (!urls.has(ruta)) urls.set(ruta, URL.createObjectURL(archivos.get(ruta)));
      return urls.get(ruta);
    }
    var doc = new DOMParser().parseFromString(await archivos.get('index.html').text(), 'text/html');
    document.documentElement.lang = doc.documentElement.lang || 'es';
    document.title = doc.title;
    // Las hojas de estilo del paquete, con sus tipografías dentro.
    var hojas = Array.prototype.slice.call(doc.querySelectorAll('link[rel="stylesheet"], style'));
    for (var i = 0; i < hojas.length; i++) {
      var css = hojas[i].textContent;
      if (hojas[i].tagName === 'LINK') {
        var ruta = resolver('index.html', hojas[i].getAttribute('href') || '');
        if (!archivos.has(ruta)) continue;
        css = await archivos.get(ruta).text();
        var usadas = css.match(/url\\([^)]*\\)/g) || [];
        for (var j = 0; j < usadas.length; j++) {
          var archivo = resolver(ruta, usadas[j].slice(4, -1).replace(/["']/g, '').trim());
          if (archivos.has(archivo)) css = css.split(usadas[j]).join('url("' + await comoDatos(archivos.get(archivo)) + '")');
        }
      }
      var estilo = document.createElement('style');
      estilo.textContent = css;
      document.head.appendChild(estilo);
    }
    var guiones = Array.prototype.slice.call(doc.querySelectorAll('script[src]')).map(function (s) { return resolver('index.html', s.getAttribute('src')); });
    Array.prototype.slice.call(doc.querySelectorAll('script')).forEach(function (s) { s.remove(); });
    document.body.replaceChildren.apply(document.body, Array.prototype.slice.call(doc.body.childNodes));
    if (m.valores) ponerApi(m.valores);
    for (var g = 0; g < guiones.length; g++) {
      var u = url(guiones[g]);
      if (!u) throw new Error('Falta el archivo ' + guiones[g]);
      await guion(u);
      // En cuanto están los datos del curso, sus rutas apuntan a los archivos del ZIP.
      var datos = window.APTIO_DATOS;
      if (guiones[g] === 'datos.js' && datos && datos.rutas) {
        Object.keys(datos.rutas).forEach(function (id) { var x = url(datos.rutas[id]); if (x) datos.rutas[id] = x; });
      }
    }
    if (!window.AptioPaquete) throw new Error('El paquete no arrancó');
    avisar({ tipo: 'abierto' });
  }

  window.addEventListener('message', function (e) {
    if (e.source !== vista || !e.data) return;
    if (e.data.tipo === 'abrir' && !abierto) {
      abierto = true;
      abrir(e.data).catch(function (x) { avisar({ tipo: 'fallo', mensaje: String((x && x.message) || x) }); });
    }
    if (e.data.tipo === 'cerrar') {
      try { if (window.AptioPaquete) window.AptioPaquete.lms.terminar(); } catch (x) { avisar({ tipo: 'error', mensaje: String(x) }); }
      avisar({ tipo: 'cerrado' });
    }
  });
  avisar({ tipo: 'listo' });
})();
`;

/** La página y sus cabeceras. Solo corre su propio guion y los del paquete (`blob:`); no puede pedir nada por la red. */
export function paginaVisor(): { html: string; cabeceras: Record<string, string> } {
  const hash = createHash('sha256').update(VISOR_JS).digest('base64');
  const politica = [
    "default-src 'none'",
    `script-src 'sha256-${hash}' blob:`,
    "style-src 'unsafe-inline'",
    'img-src data: blob:',
    'media-src data: blob:',
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
    'sandbox allow-scripts allow-downloads',
  ].join('; ');
  return {
    html: `<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Paquete</title>\n</head>\n<body><script>${VISOR_JS}</script></body>\n</html>\n`,
    cabeceras: {
      'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': politica, 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache',
    },
  };
}
