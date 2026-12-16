// HU-1202 · Adaptador SCORM 1.2 del paquete. Implementación estricta y defensiva del estándar (docs/08-entregas-y-lms.md):
// busca la API con el algoritmo de ADL (ventanas padre y luego `opener`), usa solo elementos obligatorios de cmi.core y
// cmi.suspend_data, respeta los 4096 caracteres de suspend_data y nunca rompe la navegación si el LMS responde con error.
// Sin API (HTML abierto fuera de un LMS) no hace nada. Es igual para todos los perfiles de LMS (RN-12-1).
import type { MetodoLms, OrigenVentana, RegistroDiagnostico } from './diagnostico.ts';
import type { EstadoReproductor } from './reproductor.ts';
import { codificarSuspend, huellaCurso } from './suspend.ts';

export { codificarSuspend, type DatosSuspend, huellaCurso, leerSuspend } from './suspend.ts';

/** La API que un LMS SCORM 1.2 deja en `window.API`. */
export interface ApiScorm12 {
  LMSInitialize(v: ''): string;
  LMSFinish(v: ''): string;
  LMSGetValue(elemento: string): string;
  LMSSetValue(elemento: string, valor: string): string;
  LMSCommit(v: ''): string;
  LMSGetLastError(): string;
  LMSGetErrorString(codigo: string): string;
  LMSGetDiagnostic(codigo: string): string;
}

/** Lo mínimo de una ventana que se recorre para buscar la API (permite probar sin navegador). */
export interface VentanaLms {
  API?: unknown;
  parent?: VentanaLms | null;
  opener?: VentanaLms | null;
}

/** Límite de suspend_data en SCORM 1.2 (CMIString4096). */
export const LIMITE_SUSPEND = 4096;
/** El algoritmo de ADL sube como máximo 7 niveles de ventanas padre antes de rendirse. */
export const NIVELES_ADL = 7;

const esApi = (x: unknown): x is ApiScorm12 =>
  typeof x === 'object' && x !== null && typeof (x as ApiScorm12).LMSInitialize === 'function' && typeof (x as ApiScorm12).LMSSetValue === 'function';

/** Lee `ventana.API` sin fallar cuando la ventana es de otro origen (el navegador lanza al tocarla). */
function inspeccionar(ventana: VentanaLms): { api: ApiScorm12 | null; otroOrigen: boolean } {
  try {
    return { api: esApi(ventana.API) ? ventana.API : null, otroOrigen: false };
  } catch {
    return { api: null, otroOrigen: true };
  }
}

function padreDe(ventana: VentanaLms): VentanaLms | null {
  try {
    return ventana.parent && ventana.parent !== ventana ? ventana.parent : null;
  } catch {
    return null;
  }
}

/** Sube por las ventanas padre desde `ventana` (ella incluida) hasta encontrar la API o pasar los niveles de ADL. */
function subir(ventana: VentanaLms | null, origen: 'propia' | 'opener', registro?: RegistroDiagnostico): ApiScorm12 | null {
  let actual = ventana;
  for (let nivel = 0; actual && nivel <= NIVELES_ADL; nivel++) {
    const { api, otroOrigen } = inspeccionar(actual);
    const donde: OrigenVentana = nivel === 0 ? origen : 'padre';
    registro?.anotarBusqueda({ nivel, origen: donde, resultado: api ? 'api' : otroOrigen ? 'otro-origen' : 'sin-api' });
    if (api) return api;
    actual = padreDe(actual);
  }
  return null;
}

/**
 * Algoritmo de búsqueda de ADL: primero la propia ventana y sus padres; si no está, la ventana que abrió esta y sus
 * padres. Con `registro` (HU-1204) anota cada ventana revisada.
 */
export function buscarApi(ventana: VentanaLms, registro?: RegistroDiagnostico): ApiScorm12 | null {
  const propia = subir(ventana, 'propia', registro);
  if (propia) return propia;
  let abridora: VentanaLms | null = null;
  try {
    abridora = ventana.opener ?? null;
  } catch {
    abridora = null;
  }
  return abridora ? subir(abridora, 'opener', registro) : null;
}

/** CMITimespan de SCORM 1.2: HHHH:MM:SS (horas de 2 a 4 dígitos). */
export function tiempoScorm(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const horas = Math.min(9999, Math.floor(total / 3600));
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${dos(horas)}:${dos(Math.floor((total % 3600) / 60))}:${dos(total % 60)}`;
}

// ---------- Conexión con el LMS ----------

export interface OpcionesScorm12 {
  /** Ids de pantalla en el orden del curso, para `suspend_data`. */
  orden: readonly string[];
  idioma: string;
  /** HU-1105 · Huella del curso para suspend_data v2 (`huellaCurso`); por defecto, la del orden de pantallas. */
  huella?: string;
  /** HU-1105 · true (por defecto): nunca se envía una nota menor que la que el LMS ya tenía («mejor nota»). */
  mejorNota?: boolean;
  /** Avisos del adaptador (errores del LMS, suspend_data muy largo). Por defecto, `console.warn`. */
  avisar?: (mensaje: string) => void;
  /** Reloj en ms; se cambia en las pruebas. */
  ahora?: () => number;
  /** HU-1204 · Registro del modo diagnóstico: anota cada llamada al LMS con su respuesta y su error. */
  registro?: RegistroDiagnostico;
  /**
   * HU-2017 · Actividades sumativas que se reportan en `cmi.interactions` (id de pantalla → tipo de SCORM 1.2), para que
   * el LMS muestre qué respondió bien o mal cada alumno. Cada intento terminado se reporta una vez.
   */
  interacciones?: Readonly<Record<string, TipoInteraccionScorm>>;
  /**
   * ADR-029 · true: al entrar se lee `cmi.core.student_name` solo para saludar. El nombre queda en memoria; nunca se
   * escribe en el LMS ni en suspend_data, y el modo diagnóstico lo oculta (ELEMENTOS_PRIVADOS).
   */
  leerNombre?: boolean;
}

/** Vocabulario de `cmi.interactions.n.type` en SCORM 1.2. */
export type TipoInteraccionScorm = 'true-false' | 'choice' | 'fill-in' | 'matching' | 'performance' | 'sequencing' | 'likert' | 'numeric';

/** HU-2017 · El resultado de una actividad para `cmi.interactions.n.result`: correct, wrong o el puntaje (0–100). */
export function resultadoInteraccion(puntaje: number | null): string {
  if (puntaje === null) return 'neutral';
  const n = Math.round(puntaje);
  return n >= 100 ? 'correct' : n <= 0 ? 'wrong' : String(n);
}

export interface ConexionScorm12 {
  /** true si encontró la API y el LMS aceptó LMSInitialize. */
  conectado: boolean;
  /** Lo que el LMS tenía guardado al entrar (lo usa la reanudación, HU-1105). */
  inicial: { entrada: string; ubicacion: string; suspendData: string; estado: string; nota: string };
  /** Envía al LMS lo que cambió del estado y hace LMSCommit si hubo cambios. Devuelve true si guardó algo. */
  reportar(estado: Pick<EstadoReproductor, 'pantallaId' | 'nota' | 'leccion' | 'vistas' | 'resultados'>): boolean;
  /** Guarda el tiempo de la sesión, hace LMSCommit y LMSFinish. Solo la primera vez. */
  terminar(): void;
  /** HU-0804 · Idioma que se guarda en suspend_data desde ahora (el siguiente `reportar` lo envía y hace LMSCommit). */
  cambiarIdioma(idioma: string): void;
  /** ADR-029 · El nombre de pila del participante si se pidió `leerNombre` y el LMS lo dio; si no, ''. Solo para saludar. */
  nombre: string;
}

/** Largo máximo del nombre con el que se saluda. */
export const LARGO_NOMBRE = 30;

/**
 * ADR-029 · El nombre de pila a partir de `cmi.core.student_name`. SCORM 1.2 lo define como «Apellido, Nombre» y muchos
 * LMS lo cumplen (Moodle manda «Apellido, Nombre»), pero otros mandan «Nombre Apellido»: con coma se toma lo que sigue a
 * la coma y, en todos los casos, la primera palabra. Un nombre todo en mayúsculas pasa a «Ana». Sin letras, ''.
 */
export function nombrePila(valor: string): string {
  // Sin caracteres de control ni < >: el nombre solo se muestra como texto, pero no tiene por qué traerlos.
  const limpio = [...valor].map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 || c === '<' || c === '>' ? ' ' : c)).join('').trim();
  const parte = limpio.includes(',') ? limpio.slice(limpio.indexOf(',') + 1) : limpio;
  const primera = parte.trim().split(/\s+/)[0] ?? '';
  if (!/\p{L}/u.test(primera)) return '';
  const corto = primera.slice(0, LARGO_NOMBRE);
  return corto.length > 1 && corto === corto.toUpperCase() ? corto.charAt(0) + corto.slice(1).toLowerCase() : corto;
}

/** Orden de los estados de SCORM 1.2 para no degradar uno ya alcanzado. */
const RANGO: Record<string, number | undefined> = {
  'not attempted': 0, browsed: 0, incomplete: 0, failed: 1, completed: 2, passed: 3,
};

/** Inicia la comunicación con el LMS. Nunca lanza: sin API o con errores del LMS, el curso sigue funcionando. */
export function conectarScorm12(api: ApiScorm12 | null, opciones: OpcionesScorm12): ConexionScorm12 {
  const avisar = opciones.avisar ?? ((m: string) => console.warn(`[Aptio SCORM] ${m}`));
  const ahora = opciones.ahora ?? (() => Date.now());
  const inicio = ahora();
  const enviados = new Map<string, string>();
  let idioma = opciones.idioma;
  let terminado = false;
  let avisoLargo = false;
  /** HU-2017 · Intentos ya reportados en cmi.interactions (`pantalla#intento`) y el siguiente índice (null: sin leer). */
  const reportadas = new Set<string>();
  let siguienteInteraccion: number | null = null;

  const registro = opciones.registro;
  /** Revisa el último error del LMS después de una llamada; avisa y sigue. Las escrituras deben responder "true". */
  const revisar = (llamada: string, respuesta: unknown, lectura: boolean, nota?: { metodo: MetodoLms; elemento?: string; valor?: string }): boolean => {
    let codigo = '0';
    try { codigo = String(api?.LMSGetLastError() ?? '0'); } catch { codigo = '0'; }
    if (nota) registro?.anotarLlamada(nota.metodo, String(respuesta ?? ''), codigo, nota.elemento, nota.valor);
    if (codigo !== '0' && codigo !== '') {
      let detalle = '';
      try { detalle = String(api?.LMSGetErrorString(codigo) ?? ''); } catch { detalle = ''; }
      avisar(`${llamada} respondió el error ${codigo}${detalle ? ` (${detalle})` : ''}.`);
      return false;
    }
    if (!lectura && String(respuesta) !== 'true') {
      avisar(`${llamada} respondió ${String(respuesta)}.`);
      return false;
    }
    return true;
  };
  const llamar = (llamada: string, f: () => string, lectura = false, nota?: { metodo: MetodoLms; elemento?: string; valor?: string }): string | null => {
    try {
      const r = f();
      return revisar(llamada, r, lectura, nota) ? String(r ?? '') : null;
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      if (nota) registro?.anotarLlamada(nota.metodo, `(excepción) ${mensaje}`, '', nota.elemento, nota.valor);
      avisar(`${llamada} falló: ${mensaje}.`);
      return null;
    }
  };
  const leer = (elemento: string): string => (api ? llamar(`LMSGetValue("${elemento}")`, () => api.LMSGetValue(elemento), true, { metodo: 'LMSGetValue', elemento }) ?? '' : '');
  const escribir = (elemento: string, valor: string): boolean => {
    if (!api || enviados.get(elemento) === valor) return false;
    if (llamar(`LMSSetValue("${elemento}")`, () => api.LMSSetValue(elemento, valor), false, { metodo: 'LMSSetValue', elemento, valor }) === null) return false;
    enviados.set(elemento, valor);
    return true;
  };
  const guardar = () => api && llamar('LMSCommit', () => api.LMSCommit(''), false, { metodo: 'LMSCommit' });

  const conectado = api !== null && llamar('LMSInitialize', () => api.LMSInitialize(''), false, { metodo: 'LMSInitialize' }) !== null;
  const inicial = { entrada: '', ubicacion: '', suspendData: '', estado: '', nota: '' };
  const huella = opciones.huella ?? huellaCurso('', opciones.orden);
  const mejorNota = opciones.mejorNota !== false;
  /** HU-1105 · El estado más alto que tuvo el LMS en este intento: nunca se envía uno menor (un «passed» no vuelve a «incomplete»). */
  let piso = 0;
  let notaPiso: number | null = null;
  let nombre = '';
  if (conectado) {
    inicial.entrada = leer('cmi.core.entry');
    inicial.ubicacion = leer('cmi.core.lesson_location');
    inicial.suspendData = leer('cmi.suspend_data');
    inicial.estado = leer('cmi.core.lesson_status');
    inicial.nota = leer('cmi.core.score.raw');
    piso = RANGO[inicial.estado] ?? 0;
    const n = Number(inicial.nota);
    if (mejorNota && inicial.nota.trim() !== '' && Number.isFinite(n)) notaPiso = n;
    // «not attempted» (o vacío) pasa a «incomplete» al entrar; un estado ya cerrado no se toca hasta que cambie.
    // No se hace LMSCommit al entrar: lo guardado no cambia hasta el primer avance (y, si hay que preguntar si se
    // reanuda, hasta que el participante elige, HU-1105).
    if (inicial.estado === '' || inicial.estado === 'not attempted') escribir('cmi.core.lesson_status', 'incomplete');
    escribir('cmi.core.exit', 'suspend');
    // ADR-029 · Solo si el curso saluda con el nombre; el valor no pasa por `escribir` ni por suspend_data.
    if (opciones.leerNombre) nombre = nombrePila(leer('cmi.core.student_name'));
  }

  return {
    conectado,
    inicial,
    nombre,
    reportar(estado) {
      if (!conectado || terminado) return false;
      let cambio = false;
      cambio = escribir('cmi.core.lesson_location', estado.pantallaId) || cambio;
      const rango = RANGO[estado.leccion] ?? 0;
      if (rango >= piso) {
        piso = rango;
        cambio = escribir('cmi.core.lesson_status', estado.leccion) || cambio;
      }
      const nota = estado.nota === null ? null : Math.round(estado.nota);
      if (nota !== null && (notaPiso === null || nota >= notaPiso)) {
        if (mejorNota) notaPiso = nota;
        cambio = escribir('cmi.core.score.min', '0') || cambio;
        cambio = escribir('cmi.core.score.max', '100') || cambio;
        cambio = escribir('cmi.core.score.raw', String(nota)) || cambio;
      }
      // HU-2017 · Cada intento terminado de una actividad sumativa, una vez, en cmi.interactions.
      for (const [id, tipo] of Object.entries(opciones.interacciones ?? {})) {
        const r = estado.resultados[id];
        const clave = `${id}#${r?.intentos ?? 1}`;
        if (!r?.completada || reportadas.has(clave)) continue;
        reportadas.add(clave);
        if (siguienteInteraccion === null) {
          const leido = Number(leer('cmi.interactions._count'));
          siguienteInteraccion = Number.isInteger(leido) && leido > 0 ? leido : 0;
        }
        const n = siguienteInteraccion++;
        cambio = escribir(`cmi.interactions.${n}.id`, id) || cambio;
        cambio = escribir(`cmi.interactions.${n}.type`, tipo) || cambio;
        cambio = escribir(`cmi.interactions.${n}.weighting`, '1') || cambio;
        cambio = escribir(`cmi.interactions.${n}.result`, resultadoInteraccion(r.puntaje)) || cambio;
      }
      const suspend = codificarSuspend(opciones.orden, { idioma, vistas: estado.vistas, resultados: estado.resultados }, huella);
      if (suspend.length <= LIMITE_SUSPEND) cambio = escribir('cmi.suspend_data', suspend) || cambio;
      else if (!avisoLargo) {
        avisoLargo = true;
        avisar(`suspend_data tendría ${suspend.length} caracteres y el límite es ${LIMITE_SUSPEND}: no se guarda el avance detallado.`);
      }
      if (cambio) {
        escribir('cmi.core.session_time', tiempoScorm(ahora() - inicio));
        guardar();
      }
      return cambio;
    },
    cambiarIdioma(nuevo) {
      idioma = nuevo;
    },
    terminar() {
      if (!conectado || terminado) return;
      terminado = true;
      escribir('cmi.core.session_time', tiempoScorm(ahora() - inicio));
      guardar();
      llamar('LMSFinish', () => api!.LMSFinish(''), false, { metodo: 'LMSFinish' });
    },
  };
}
