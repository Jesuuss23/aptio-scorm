// HU-2023 · «Probar SCORM»: reglas puras para abrir un paquete exportado por Aptio y para el LMS simulado que lo recibe.
// La vista lee el ZIP y le pasa aquí sus rutas y sus textos; nada del paquete se ejecuta para revisarlo.

/** Lo que se lee de un ZIP antes de abrirlo: archivos y peso ya descomprimido (un ZIP trampa no llena la memoria). */
export const LIMITES_PRUEBA = { archivos: 3000, bytes: 1024 * 1024 * 1024 } as const;
/** Largo máximo de `cmi.suspend_data` en SCORM 1.2. */
export const LARGO_SUSPEND = 4096;

export interface Observacion { nivel: 'error' | 'aviso'; texto: string }
export interface PaqueteRevisado {
  /** Por qué no se puede abrir; null si se abre. */
  motivo: string | null;
  tipo: 'scorm12' | 'html';
  /** La carpeta en la que viene todo dentro del ZIP ('' si está en la raíz). */
  carpeta: string;
  titulo: string;
  pantallas: number;
  idiomas: string[];
  notaMinima: number | null;
  observaciones: Observacion[];
}

type DatosCurso = {
  curso?: {
    metadatos?: { titulo?: Record<string, string | undefined> }; idiomas?: string[]; seguimiento?: { notaMinima?: number };
    modulos?: { capsulas?: { pantallas?: unknown[] }[] }[]; recursos?: { id: string; nombre?: string; tipo?: string; idioma?: string }[];
  };
  idioma?: string; modo?: string; rutas?: Record<string, string>;
};

/** La carpeta donde está `index.html` (la de más arriba); null si el ZIP no lo trae. */
export function carpetaDelPaquete(rutas: readonly string[]): string | null {
  const indices = rutas.filter((r) => r === 'index.html' || r.endsWith('/index.html')).sort((a, b) => a.split('/').length - b.split('/').length);
  return indices.length ? indices[0]!.slice(0, -'index.html'.length) : null;
}

/** Los datos del curso que van en `datos.js` (`window.APTIO_DATOS = {…};`), leídos como JSON, sin ejecutarlos. */
export function leerDatosPaquete(js: string): DatosCurso | null {
  const desde = js.indexOf('{');
  const hasta = js.lastIndexOf('}');
  if (!/^\s*window\.APTIO_DATOS\s*=/.test(js) || desde < 0 || hasta < desde) return null;
  try {
    return JSON.parse(js.slice(desde, hasta + 1)) as DatosCurso;
  } catch {
    return null;
  }
}

const sinEntidades = (s: string) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Revisa el paquete por sus rutas y sus textos. `textos`: `datos.js` e `imsmanifest.xml` de su carpeta, si están. */
export function revisarPaquete(todas: readonly string[], textos: { datos?: string | undefined; manifiesto?: string | undefined }): PaqueteRevisado {
  const vacio: PaqueteRevisado = { motivo: null, tipo: 'scorm12', carpeta: '', titulo: '', pantallas: 0, idiomas: [], notaMinima: null, observaciones: [] };
  const carpeta = carpetaDelPaquete(todas);
  if (carpeta === null) return { ...vacio, motivo: 'El archivo no es un paquete SCORM ni HTML: no trae index.html.' };
  const rutas = new Set(todas.filter((r) => r.startsWith(carpeta)).map((r) => r.slice(carpeta.length)));
  if (rutas.has('aptio-envoltorio.js')) return { ...vacio, carpeta, motivo: 'Es un SCORM dinámico: el zip solo trae la conexión y el curso se lee del servidor. Míralo en la Vista previa del proyecto o en tu LMS.' };
  if (!rutas.has('aptio-reproductor.js') || !rutas.has('datos.js') || !rutas.has('iniciar.js')) return { ...vacio, carpeta, motivo: 'Este paquete no se generó en Aptio, o le faltan archivos para abrirse. Aquí solo se prueban los paquetes SCORM 1.2 y HTML que exporta Aptio.' };
  const datos = leerDatosPaquete(textos.datos ?? '');
  if (!datos?.curso) return { ...vacio, carpeta, motivo: 'Los datos del curso dentro del paquete están dañados. Expórtalo de nuevo.' };

  const observaciones: Observacion[] = [];
  const tipo = datos.modo === 'html' ? 'html' : 'scorm12';
  if (tipo === 'scorm12') {
    if (!rutas.has('imsmanifest.xml')) observaciones.push({ nivel: 'error', texto: 'Falta imsmanifest.xml: ningún LMS va a aceptar este zip.' });
    else {
      const faltan = [...(textos.manifiesto ?? '').matchAll(/<file\s+href="([^"]*)"/g)].map((m) => sinEntidades(m[1]!)).filter((r) => !rutas.has(r));
      if (faltan.length) observaciones.push({ nivel: 'error', texto: `El paquete dice que trae ${faltan.length === 1 ? 'un archivo que no está' : `${faltan.length} archivos que no están`}: ${faltan.slice(0, 3).join(', ')}${faltan.length > 3 ? '…' : ''}.` });
    }
    if (carpeta) observaciones.push({ nivel: 'error', texto: `Todo está dentro de la carpeta «${carpeta.replace(/\/$/, '')}». Un LMS necesita imsmanifest.xml en la raíz del zip: sube el zip original, sin descomprimirlo ni volver a comprimirlo.` });
  }
  const enRutas = datos.rutas ?? {};
  const perdidos = Object.values(enRutas).filter((r) => !rutas.has(r));
  if (perdidos.length) observaciones.push({ nivel: 'error', texto: `${perdidos.length === 1 ? 'Falta un archivo' : `Faltan ${perdidos.length} archivos`} del curso (imágenes, voz o video): ${perdidos.slice(0, 3).join(', ')}${perdidos.length > 3 ? '…' : ''}.` });
  const idiomas = datos.curso.idiomas ?? [];
  const sinArchivo = (datos.curso.recursos ?? []).filter((r) => r.tipo !== 'documento' && !(r.id in enRutas) && (!r.idioma || idiomas.length > 1 || r.idioma === datos.idioma));
  if (sinArchivo.length) observaciones.push({ nivel: 'aviso', texto: `${sinArchivo.length === 1 ? 'Un recurso se exportó' : `${sinArchivo.length} recursos se exportaron`} sin su archivo: ${sinArchivo.slice(0, 3).map((r) => r.nombre ?? r.id).join(', ')}${sinArchivo.length > 3 ? '…' : ''}. Revisa las pantallas que los usan.` });
  const titulo = datos.curso.metadatos?.titulo ?? {};
  return {
    motivo: null, tipo, carpeta, observaciones, idiomas,
    titulo: titulo[datos.idioma ?? 'es'] ?? titulo.es ?? titulo.en ?? 'Curso sin título',
    pantallas: (datos.curso.modulos ?? []).reduce((n, m) => n + (m.capsulas ?? []).reduce((k, c) => k + (c.pantallas?.length ?? 0), 0), 0),
    notaMinima: typeof datos.curso.seguimiento?.notaMinima === 'number' ? datos.curso.seguimiento.notaMinima : null,
  };
}

// ---------- LMS simulado ----------

export interface LlamadaLms { metodo: string; elemento: string; valor: string }
export interface LmsSimulado {
  /** Lo que el LMS tiene guardado (`cmi.*`). */
  valores: Record<string, string>;
  /** Las últimas llamadas, para quien quiera el detalle. */
  registro: LlamadaLms[];
  guardados: number;
  ingresos: number;
  /** Lo que un LMS real rechazaría. */
  problemas: string[];
}

export const REGISTRO_MAXIMO = 200;
/** «Apellido, Nombre», como lo mandan los LMS. */
export const ALUMNO_PRUEBA = 'Prueba, Alumno';
const ESTADOS = ['passed', 'completed', 'failed', 'incomplete', 'browsed', 'not attempted'];

export const lmsNuevo = (): LmsSimulado => ({
  valores: { 'cmi.core.student_id': 'prueba', 'cmi.core.student_name': ALUMNO_PRUEBA, 'cmi.core.lesson_status': 'not attempted', 'cmi.core.entry': 'ab-initio', 'cmi.core.lesson_location': '', 'cmi.core.score.raw': '', 'cmi.core.total_time': '0000:00:00', 'cmi.suspend_data': '' },
  registro: [], guardados: 0, ingresos: 1, problemas: [],
});

function problemaDe({ metodo, elemento, valor }: LlamadaLms): string | null {
  if (metodo !== 'LMSSetValue') return null;
  if (elemento === 'cmi.suspend_data' && valor.length > LARGO_SUSPEND) return `El avance ocupa ${valor.length} caracteres y SCORM 1.2 admite ${LARGO_SUSPEND}: el LMS no podría retomar el curso.`;
  if (elemento === 'cmi.core.lesson_status' && !ESTADOS.includes(valor)) return `El estado «${valor}» no existe en SCORM 1.2.`;
  if (elemento === 'cmi.core.score.raw' && valor !== '' && !(Number(valor) >= 0 && Number(valor) <= 100)) return `La nota «${valor}» no está entre 0 y 100.`;
  if (elemento === 'cmi.core.session_time' && !/^\d{2,4}:\d{2}:\d{2}(\.\d{1,2})?$/.test(valor)) return `El tiempo «${valor}» no tiene el formato de SCORM 1.2.`;
  return null;
}

/** El LMS después de una llamada del paquete. */
export function anotarLlamada(lms: LmsSimulado, llamada: LlamadaLms): LmsSimulado {
  const problema = problemaDe(llamada);
  return {
    ...lms,
    valores: llamada.metodo === 'LMSSetValue' ? { ...lms.valores, [llamada.elemento]: llamada.valor } : lms.valores,
    registro: [...lms.registro, llamada].slice(-REGISTRO_MAXIMO),
    guardados: lms.guardados + (llamada.metodo === 'LMSCommit' ? 1 : 0),
    problemas: problema && !lms.problemas.includes(problema) ? [...lms.problemas, problema] : lms.problemas,
  };
}

export const segundosDe = (t: string | undefined): number => {
  const m = /^(\d+):(\d{2}):(\d{2})/.exec(t ?? '');
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
};
const comoTiempo = (s: number) => `${String(Math.floor(s / 3600)).padStart(4, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** El LMS cuando el alumno sale y vuelve a entrar: suma el tiempo de la sesión y, si salió con «suspend», retoma. */
export function volverAEntrar(lms: LmsSimulado): LmsSimulado {
  const { 'cmi.core.session_time': sesion, 'cmi.core.exit': salida, ...resto } = lms.valores;
  return {
    ...lms, ingresos: lms.ingresos + 1,
    valores: { ...resto, 'cmi.core.entry': salida === 'suspend' ? 'resume' : '', 'cmi.core.total_time': comoTiempo(segundosDe(resto['cmi.core.total_time']) + segundosDe(sesion)) },
  };
}
