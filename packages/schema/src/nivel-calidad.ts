// HU-2001 (ADR-026) · Nivel de calidad de la generación, a elección del cliente: estándar, alto o máximo. Un solo
// catálogo dice qué cambia en cada nivel; la API, el worker y la web lo leen de aquí. El nivel se guarda en el kit del
// cliente (lo heredan sus cursos) y cada curso puede pedir otro. «estandar» conserva el comportamiento anterior.
import { CONEXIONES } from './conexiones.js';

export const NIVELES_CALIDAD = ['estandar', 'alto', 'maximo'] as const;
export type NivelCalidad = (typeof NIVELES_CALIDAD)[number];
export const NIVEL_CALIDAD_POR_DEFECTO: NivelCalidad = 'estandar';

/** Esfuerzo del modelo de texto. null = el del entorno (ANTHROPIC_ESFUERZO…, «medium» si no hay). */
export type EsfuerzoNivel = 'high' | 'xhigh' | 'max';

export interface CalidadTexto {
  esfuerzo: EsfuerzoNivel | null;
  /** Intentos totales de validación contra el esquema (el primero más los reintentos con el error). */
  intentos: number;
  /** Tras una salida válida, la IA la revisa con criterios de revisor y entrega una versión mejorada, que se valida otra vez. */
  segundaPasada: boolean;
  /** Tokens de salida mínimos: más esfuerzo necesita más espacio para razonar. */
  maxTokensMinimo: number;
}

export interface DefinicionNivel {
  nivel: NivelCalidad;
  nombre: string;
  /** Una línea para el selector, sin tecnologías (la lee el cliente). */
  descripcion: string;
  texto: CalidadTexto;
  /** Lo que cada nivel pide a las etapas que llegan en las fases siguientes (ADR-025); se aplica cuando cada una exista. */
  ilustraciones: { resolucion: '2K' | '4K'; referencias: number; propuestas: number };
  voz: { revisionPronunciacion: boolean; vozDisenada: boolean };
  avatar: { modelo: 'standard' | 'pro'; planoMedioPorClip: boolean };
  /**
   * Cuánto cuesta el texto frente al nivel estándar. Punto de partida (SUP-413): más esfuerzo gasta más tokens de
   * razonamiento y la segunda pasada vuelve a leer y a escribir la salida. Se calibra con los primeros cursos reales.
   */
  factorCostoTexto: number;
}

export const CATALOGO_CALIDAD: Record<NivelCalidad, DefinicionNivel> = {
  estandar: {
    nivel: 'estandar', nombre: 'Estándar',
    descripcion: 'Buena calidad al menor costo. Es como se genera hoy.',
    texto: { esfuerzo: null, intentos: 3, segundaPasada: false, maxTokensMinimo: 16_000 },
    ilustraciones: { resolucion: '2K', referencias: 1, propuestas: 1 },
    voz: { revisionPronunciacion: false, vozDisenada: false },
    avatar: { modelo: 'standard', planoMedioPorClip: false },
    factorCostoTexto: 1,
  },
  alto: {
    nivel: 'alto', nombre: 'Alto',
    descripcion: 'La IA piensa más cada texto y propone más opciones de imagen para elegir.',
    texto: { esfuerzo: 'high', intentos: 3, segundaPasada: false, maxTokensMinimo: 32_000 },
    ilustraciones: { resolucion: '2K', referencias: 3, propuestas: 2 },
    voz: { revisionPronunciacion: true, vozDisenada: false },
    avatar: { modelo: 'pro', planoMedioPorClip: false },
    factorCostoTexto: 1.6,
  },
  maximo: {
    nivel: 'maximo', nombre: 'Máximo',
    descripcion: 'El mayor esfuerzo: la IA revisa y mejora cada texto antes de entregarlo, con imágenes en la mayor resolución.',
    texto: { esfuerzo: 'max', intentos: 5, segundaPasada: true, maxTokensMinimo: 64_000 },
    ilustraciones: { resolucion: '4K', referencias: 3, propuestas: 3 },
    voz: { revisionPronunciacion: true, vozDisenada: true },
    avatar: { modelo: 'pro', planoMedioPorClip: true },
    factorCostoTexto: 3.5,
  },
};

export const esNivelCalidad = (v: unknown): v is NivelCalidad => typeof v === 'string' && (NIVELES_CALIDAD as readonly string[]).includes(v);

/** El nivel con el que corre un curso: el suyo si lo eligió; si no, el del kit del cliente; si no, el estándar. */
export function nivelEfectivo(nivelCurso: string | null | undefined, nivelKit: string | null | undefined): NivelCalidad {
  if (esNivelCalidad(nivelCurso)) return nivelCurso;
  if (esNivelCalidad(nivelKit)) return nivelKit;
  return NIVEL_CALIDAD_POR_DEFECTO;
}

/** De dónde sale el nivel efectivo, para explicarlo en la interfaz. */
export function origenNivel(nivelCurso: string | null | undefined, nivelKit: string | null | undefined): 'curso' | 'cliente' | 'defecto' {
  if (esNivelCalidad(nivelCurso)) return 'curso';
  if (esNivelCalidad(nivelKit)) return 'cliente';
  return 'defecto';
}

const TAREAS_TEXTO = new Set(['TEXTO', 'PANTALLAS', 'TRADUCCION', 'CALIDAD']);
/** USD estimados de texto por SCORM en el nivel estándar: la suma de las conexiones de texto (los del prototipo). */
export const COSTO_TEXTO_SCORM_ESTANDAR = Math.round(CONEXIONES.filter((c) => TAREAS_TEXTO.has(c.tarea)).reduce((n, c) => n + c.costoEstimadoScorm, 0) * 100) / 100;

/** USD estimados de texto por SCORM en cada nivel, para mostrar el costo antes de elegir (ADR-026). */
export function costoTextoPorNivel(base = COSTO_TEXTO_SCORM_ESTANDAR): Record<NivelCalidad, number> {
  const r = {} as Record<NivelCalidad, number>;
  for (const n of NIVELES_CALIDAD) r[n] = Math.round(base * CATALOGO_CALIDAD[n].factorCostoTexto * 100) / 100;
  return r;
}
