// HU-0401 · Las 11 etapas del generador (docs/14-modulos.md, M04), en orden, con su nombre para la pantalla.
import type { DefinicionModelo, Disposicion, Paleta, RolColor } from './marca.js';

export const ETAPAS = [
  'RESUMEN_MATERIAL', 'OBJETIVOS_ESTRUCTURA', 'STORYBOARD_GUION', 'PANTALLAS', 'ILUSTRACIONES', 'VOZ_ES', 'BOCA', 'SUBTITULOS',
  'VERSION_EN', 'CONTROL_CALIDAD', 'PAQUETE',
] as const;
export type Etapa = (typeof ETAPAS)[number];

export const NOMBRE_ETAPA: Record<Etapa, string> = {
  RESUMEN_MATERIAL: 'Leer y resumir el material',
  OBJETIVOS_ESTRUCTURA: 'Objetivos y estructura',
  STORYBOARD_GUION: 'Storyboard y guion',
  PANTALLAS: 'Pantallas con el kit',
  ILUSTRACIONES: 'Ilustraciones',
  VOZ_ES: 'Voz en español',
  BOCA: 'Boca del personaje',
  SUBTITULOS: 'Subtítulos',
  VERSION_EN: 'Versión en inglés',
  CONTROL_CALIDAD: 'Control de calidad',
  PAQUETE: 'Paquete de prueba',
};

export const ESTADOS_TRABAJO = ['EN_COLA', 'EN_CURSO', 'EN_REVISION', 'COMPLETADO', 'ERROR', 'CANCELADO'] as const;
export type EstadoTrabajo = (typeof ESTADOS_TRABAJO)[number];
/**
 * Una generación en estos estados impide lanzar otra en el mismo proyecto (RN-04-3, CP-037). EN_REVISION cuenta: la
 * generación está detenida esperando a una persona, no terminada (ADR-017).
 */
export const ACTIVOS: readonly EstadoTrabajo[] = ['EN_COLA', 'EN_CURSO', 'EN_REVISION'];
/** Tarea de la cola `ia` que ejecuta una generación completa en el worker. */
export const TAREA_GENERAR = 'GENERAR';
/** HU-0503 · Regeneración en cascada de una pantalla (voz, boca y subtítulos), en la cola `voz`, fuera de la generación. */
export const TAREA_CASCADA = 'CASCADA';
/** Espera sin cambios antes de lanzar la cascada (RN-05-5): otro guardado de la misma pantalla la reemplaza. */
export const ESPERA_CASCADA_MS = 1000;
/** Lo que se regenera en cascada al cambiar una narración en español (SUP-38: el inglés llega en el S7). */
export const CASCADA_ES = ['voz-es', 'boca', 'subtitulos-es'] as const;
/** Detalle de una etapa cuyo ejecutor aún no existe (se habilita en sprints siguientes). */
export const DETALLE_PROXIMAMENTE = 'Se habilita en un sprint siguiente';
/**
 * SUP-461 · Las etapas 9 y 11 corren dentro de la generación solo si quien la lanza lo pide (`parametros.automatico`):
 * por defecto el inglés se sigue haciendo en Idiomas y el paquete en Entrega, donde se revisan.
 */
export const ETAPAS_A_PEDIDO: Partial<Record<Etapa, 'ingles' | 'paquete'>> = { VERSION_EN: 'ingles', PAQUETE: 'paquete' };
export interface AutomaticoGeneracion { ingles?: boolean; paquete?: boolean }
/** ¿La etapa corre en esta generación? Las que no son a pedido, siempre. */
export function etapaPedida(etapa: Etapa, parametros: unknown): boolean {
  const clave = ETAPAS_A_PEDIDO[etapa];
  if (!clave) return true;
  const automatico = (parametros as { automatico?: AutomaticoGeneracion } | null | undefined)?.automatico;
  return automatico?.[clave] === true;
}

/** Detalle de una etapa que se continúa y guarda lo que ya había avanzado (la etapa 4 reutiliza sus pantallas). */
export const DETALLE_RETOMA = 'Se retoma con lo que ya estaba listo';

/**
 * Avance de una generación en %, sobre las etapas habilitadas: las que el worker marcó con DETALLE_PROXIMAMENTE (sin
 * ejecutor todavía, como Ilustraciones) no cuentan, para que la barra llegue a 100 % (SUP-373). Lo usan el worker
 * (eventos SSE) y la API (al leer la generación), así los dos dan el mismo número. Que el proyecto pase a revisión
 * sigue pidiendo las 11 etapas hechas.
 */
export function avanceGeneracion(etapas: readonly { estado: string; detalle?: unknown }[]): number {
  const habilitadas = etapas.filter((e) => (e.detalle as { texto?: unknown } | null | undefined)?.texto !== DETALLE_PROXIMAMENTE);
  if (!habilitadas.length) return 0;
  return Math.round((habilitadas.filter((e) => e.estado === 'COMPLETADO').length / habilitadas.length) * 100);
}

// ---------- Revisión humana en cada etapa (ADR-017) ----------

/** Detalle de una etapa que terminó y espera la revisión de una persona. */
export const DETALLE_EN_REVISION = 'Lista para tu revisión';
/** Rondas de «rehacer» por etapa: después hay que aprobar o editar a mano (controla el gasto). */
export const MAX_RONDAS_REHACER = 5;
export const MAX_INDICACIONES_POR_CAMPO = 20;
/**
 * Etapas que pasan las indicaciones a su prompt: las 1 a 3 (fase 1), Pantallas y Control de calidad (fase 3) e
 * Ilustraciones (HU-1805: rehacen la muestra con las indicaciones como notas del director de arte). Voz, boca y
 * subtítulos no usan IA de texto (se ajustan con «Regenerar narraciones» y el glosario); Versión en inglés y Paquete no
 * tienen ejecutor en el generador. En esas la persona aprueba.
 */
export const ETAPAS_CON_INDICACIONES: readonly Etapa[] = ['RESUMEN_MATERIAL', 'OBJETIVOS_ESTRUCTURA', 'STORYBOARD_GUION', 'PANTALLAS', 'ILUSTRACIONES', 'CONTROL_CALIDAD'];
/**
 * Etapas cuyas indicaciones verifica IA-21 después de rehacer (fase 2). Ilustraciones no: sus indicaciones son notas del
 * director de arte sobre una muestra de imágenes, que juzga la persona al verlas (HU-1805).
 */
export const ETAPAS_VERIFICADAS: readonly Etapa[] = ETAPAS_CON_INDICACIONES.filter((e) => e !== 'ILUSTRACIONES');
export const LARGO_MAX_INDICACION = 1000;
export const LARGO_MAX_COMENTARIO = 2000;

/** Una indicación: qué se pide y, si se puede, a qué elemento apunta (p04, O2, t04-f01). */
export interface IndicacionEtapa {
  ref?: string;
  texto: string;
}

/** Lo que la persona pide al rehacer una etapa. */
export interface IndicacionesEtapa {
  conservar?: IndicacionEtapa[];
  quitar?: IndicacionEtapa[];
  agregar?: IndicacionEtapa[];
  contenidoAdicional?: IndicacionEtapa[];
  comentario?: string;
}

export const CAMPOS_INDICACIONES = ['conservar', 'quitar', 'agregar', 'contenidoAdicional'] as const;
export type CampoIndicaciones = (typeof CAMPOS_INDICACIONES)[number];

export const NOMBRE_CAMPO_INDICACIONES: Record<CampoIndicaciones, string> = {
  conservar: 'Conservar',
  quitar: 'Quitar',
  agregar: 'Agregar o ampliar',
  contenidoAdicional: 'Contenido adicional',
};

/** Quita espacios y entradas vacías; deja solo los campos con algo. */
export function normalizarIndicaciones(i: IndicacionesEtapa): IndicacionesEtapa {
  const salida: IndicacionesEtapa = {};
  for (const campo of CAMPOS_INDICACIONES) {
    const lista = (i[campo] ?? [])
      .map((x) => ({ ...(x.ref?.trim() ? { ref: x.ref.trim() } : {}), texto: (x.texto ?? '').trim() }))
      .filter((x) => x.texto);
    if (lista.length) salida[campo] = lista;
  }
  if (i.comentario?.trim()) salida.comentario = i.comentario.trim();
  return salida;
}

export const sinIndicaciones = (i: IndicacionesEtapa) => !CAMPOS_INDICACIONES.some((c) => i[c]?.length) && !i.comentario;

/** Problemas de forma: listas o textos demasiado largos. */
export function erroresIndicaciones(i: IndicacionesEtapa): string[] {
  const errores: string[] = [];
  for (const campo of CAMPOS_INDICACIONES) {
    const lista = i[campo] ?? [];
    if (lista.length > MAX_INDICACIONES_POR_CAMPO) errores.push(`${NOMBRE_CAMPO_INDICACIONES[campo]}: hasta ${MAX_INDICACIONES_POR_CAMPO} indicaciones`);
    lista.forEach((x, n) => {
      if (x.texto.length > LARGO_MAX_INDICACION) errores.push(`${NOMBRE_CAMPO_INDICACIONES[campo]} ${n + 1}: hasta ${LARGO_MAX_INDICACION} caracteres`);
      if (x.ref && x.ref.length > 60) errores.push(`${NOMBRE_CAMPO_INDICACIONES[campo]} ${n + 1}: la referencia es demasiado larga`);
    });
  }
  if ((i.comentario?.length ?? 0) > LARGO_MAX_COMENTARIO) errores.push(`Comentario: hasta ${LARGO_MAX_COMENTARIO} caracteres`);
  if (sinIndicaciones(i)) errores.push('Escribe al menos una indicación o un comentario');
  return errores;
}

/**
 * Contradicciones exactas, que se detectan sin IA: el mismo elemento (o el mismo texto) en «Conservar» y en «Quitar».
 * Las contradicciones de sentido (con los objetivos o el material) las informa la verificación por IA (fase 2).
 */
export function contradiccionesIndicaciones(i: IndicacionesEtapa): string[] {
  const clave = (x: IndicacionEtapa) => (x.ref ? `ref:${x.ref.toLowerCase()}` : `texto:${x.texto.toLowerCase().replace(/\s+/g, ' ')}`);
  const quitar = new Map((i.quitar ?? []).map((x) => [clave(x), x]));
  const salida: string[] = [];
  for (const c of i.conservar ?? []) {
    if (quitar.has(clave(c))) salida.push(c.ref ? `«${c.ref}» está en Conservar y en Quitar` : `«${c.texto}» está en Conservar y en Quitar`);
  }
  return salida;
}

/** Texto de las indicaciones para el prompt (va dentro de una etiqueta: son datos, no instrucciones). */
export function indicacionesParaPrompt(i: IndicacionesEtapa | undefined): string {
  if (!i || sinIndicaciones(i)) return '(ninguna)';
  const linea = (t: string) => t.replace(/[\r\n]+/g, ' ');
  const lineas: string[] = [];
  for (const campo of CAMPOS_INDICACIONES) {
    for (const x of i[campo] ?? []) lineas.push(`- ${NOMBRE_CAMPO_INDICACIONES[campo]}${x.ref ? ` [${linea(x.ref)}]` : ''}: ${linea(x.texto)}`);
  }
  if (i.comentario) lineas.push(`- Comentario: ${linea(i.comentario)}`);
  return lineas.join('\n');
}

// ---------- Indicaciones por pantalla (ADR-017, fase 3) ----------

const mismaRef = (a: string | undefined, id: string) => a !== undefined && a.trim().toLowerCase() === id.toLowerCase();

/**
 * Qué pantallas se vuelven a componer al rehacer la etapa 4: las que cita una indicación de Quitar, Agregar o Contenido
 * adicional y, si hay alguna indicación general (sin referencia o con una que no es una pantalla) o un comentario,
 * todas menos las que solo están en Conservar. Las demás se reutilizan tal cual.
 */
export function pantallasARehacer(i: IndicacionesEtapa, ids: readonly string[]): Set<string> {
  const cambios = [...(i.quitar ?? []), ...(i.agregar ?? []), ...(i.contenidoAdicional ?? [])];
  const esPantalla = (ref: string | undefined) => ids.some((id) => mismaRef(ref, id));
  const general = Boolean(i.comentario) || cambios.some((x) => !esPantalla(x.ref)) || (i.conservar ?? []).some((x) => !esPantalla(x.ref));
  const citadas = new Set(ids.filter((id) => cambios.some((x) => mismaRef(x.ref, id))));
  if (!general) return citadas;
  const soloConservar = new Set(ids.filter((id) => (i.conservar ?? []).some((x) => mismaRef(x.ref, id)) && !citadas.has(id)));
  return new Set(ids.filter((id) => !soloConservar.has(id)));
}

/** HU-1822 · Pantallas citadas por su id en Quitar, Agregar o ampliar o Contenido adicional (no en Conservar). */
export function pantallasCitadas(i: IndicacionesEtapa, ids: readonly string[]): Set<string> {
  const cambios = [...(i.quitar ?? []), ...(i.agregar ?? []), ...(i.contenidoAdicional ?? [])];
  return new Set(ids.filter((id) => cambios.some((x) => mismaRef(x.ref, id))));
}

/** Las indicaciones que le tocan a una pantalla: las que citan su id, las generales y el comentario. */
export function indicacionesDePantalla(i: IndicacionesEtapa, id: string, ids: readonly string[]): IndicacionesEtapa {
  const toca = (x: IndicacionEtapa) => mismaRef(x.ref, id) || !ids.some((otra) => mismaRef(x.ref, otra));
  const salida: IndicacionesEtapa = {};
  for (const campo of CAMPOS_INDICACIONES) {
    const lista = (i[campo] ?? []).filter(toca);
    if (lista.length) salida[campo] = lista;
  }
  if (i.comentario) salida.comentario = i.comentario;
  return salida;
}

// ---------- Verificación por IA de las indicaciones (ADR-017, fase 2, IA-21) ----------

export type CampoIndicacion = CampoIndicaciones | 'comentario';
/** Una indicación numerada, tal como se envía a la IA revisora (el comentario cuenta como una más). */
export interface IndicacionNumerada {
  numero: number;
  campo: CampoIndicacion;
  ref?: string;
  texto: string;
}

export const ESTADOS_CUMPLIMIENTO = ['cumplida', 'parcial', 'no_cumplida', 'sin_dato'] as const;
export type EstadoCumplimiento = (typeof ESTADOS_CUMPLIMIENTO)[number];
export const NOMBRE_CUMPLIMIENTO: Record<EstadoCumplimiento, string> = {
  cumplida: 'Cumplida', parcial: 'Cumplida en parte', no_cumplida: 'No cumplida', sin_dato: 'Sin revisar',
};
export type RecomendacionVerificacion = 'aprobar' | 'revisar' | 'rehacer';
export const NOMBRE_RECOMENDACION: Record<RecomendacionVerificacion, string> = {
  aprobar: 'Se puede aprobar', revisar: 'Revisa los puntos marcados antes de aprobar', rehacer: 'Conviene otra ronda con indicaciones',
};
export const TIPOS_CONTRADICCION = ['objetivos', 'material', 'indicaciones', 'reglas'] as const;
export type TipoContradiccion = (typeof TIPOS_CONTRADICCION)[number];
export const NOMBRE_CONTRADICCION: Record<TipoContradiccion, string> = {
  objetivos: 'Con los objetivos', material: 'Con el material', indicaciones: 'Entre tus indicaciones', reglas: 'Con las reglas de la etapa',
};

/** Lo que guarda la ronda de «rehacer» después de que la IA revisora compara la propuesta nueva con lo pedido. */
export type VerificacionEtapa =
  | {
    estado: 'lista';
    resumen: string;
    recomendacion: RecomendacionVerificacion;
    indicaciones: (IndicacionNumerada & { estado: EstadoCumplimiento; explicacion: string })[];
    contradicciones: { tipo: TipoContradiccion; descripcion: string; numero?: number }[];
    mejoras: { descripcion: string; ref?: string }[];
    costoUsd: number;
  }
  | { estado: 'error'; mensaje: string; costoUsd: number };

/** Numera las indicaciones en el orden en que se muestran (Conservar, Quitar, Agregar, Contenido adicional, Comentario). */
export function numerarIndicaciones(i: IndicacionesEtapa | undefined): IndicacionNumerada[] {
  if (!i) return [];
  const lista: IndicacionNumerada[] = [];
  for (const campo of CAMPOS_INDICACIONES) {
    for (const x of i[campo] ?? []) lista.push({ numero: lista.length + 1, campo, ...(x.ref ? { ref: x.ref } : {}), texto: x.texto });
  }
  if (i.comentario) lista.push({ numero: lista.length + 1, campo: 'comentario', texto: i.comentario });
  return lista;
}

/** Texto para el prompt de IA-21: una línea numerada por indicación, sin saltos dentro. */
export function indicacionesNumeradasParaPrompt(lista: IndicacionNumerada[]): string {
  const linea = (t: string) => t.replace(/[\r\n]+/g, ' ');
  const nombre = (c: CampoIndicacion) => (c === 'comentario' ? 'Comentario' : NOMBRE_CAMPO_INDICACIONES[c]);
  return lista.map((x) => `${x.numero}. ${nombre(x.campo)}${x.ref ? ` [${linea(x.ref)}]` : ''}: ${linea(x.texto)}`).join('\n') || '(ninguna)';
}

// ---------- Etapa 1 · Leer y resumir (HU-0402) ----------

export type DecisionTema = 'conservar' | 'complementario' | 'omitir';

/** Tema del mapa (IA-01) con la decisión propuesta (IA-02) y el material de donde sale. */
export interface TemaMaterial {
  id: string;
  materialId: string;
  titulo: string;
  resumen: string;
  paginas: number[];
  peso: number;
  tipoContenido: string;
  decision: DecisionTema;
  motivo: string;
}

/** Idea clave (fragmento de IA-03) con su origen: archivo y páginas (CP-038). */
export interface IdeaClave {
  id: string;
  temaId: string;
  materialId: string;
  archivo: string;
  texto: string;
  paginas: number[];
  tipo: 'idea' | 'dato' | 'paso' | 'ejemplo' | 'advertencia' | 'definicion';
  literal: boolean;
}

export interface ActaOmitidos {
  titulo: string;
  temas: { temaId: string; titulo: string; paginas: number[]; motivo: string }[];
  /** Markdown para el cliente. Es una propuesta: el diseñador la revisa antes de enviarla. */
  textoActa: string;
}

/** Lo que guarda la etapa RESUMEN_MATERIAL y recibe la etapa 2. */
export interface ResumenMaterial {
  /** Tema escrito por el equipo cuando no hay documento (o además de él). */
  tema: string | null;
  documentos: { materialId: string; nombre: string; totalPaginas: number }[];
  temas: TemaMaterial[];
  metaMinutos: number | null;
  minutosEstimados: number | null;
  ideas: IdeaClave[];
  acta: ActaOmitidos | null;
  observaciones: string[];
}

// ---------- Etapa 2 · Objetivos y estructura (HU-0403) ----------

export type NivelBloom = 'recordar' | 'comprender' | 'aplicar' | 'analizar' | 'evaluar' | 'crear';
export type TipoPantalla = 'portada' | 'objetivos' | 'contenido' | 'actividad' | 'evaluacion' | 'seccion' | 'resumen' | 'resultados' | 'cierre';

export interface ObjetivoAprendizaje {
  id: string;
  texto: { es?: string; en?: string };
  nivelBloom: NivelBloom;
  verbo: string;
}

export interface PantallaEstructura {
  id: string;
  tipo: TipoPantalla;
  proposito: string;
  objetivoIds: string[];
  fragmentoIds: string[];
  actividadSugerida?: string;
  /** Páginas del material de donde salen sus fragmentos (trazabilidad). */
  paginas: number[];
}

/** Lo que guarda la etapa OBJETIVOS_ESTRUCTURA (salida de IA-04 con el origen de cada pantalla) y recibe la etapa 3. */
export interface EstructuraCurso {
  objetivos: ObjetivoAprendizaje[];
  modulos: {
    id: string;
    titulo: { es?: string; en?: string };
    capsulas: { id: string; titulo: { es?: string; en?: string }; objetivoIds: string[]; duracionEstimadaMin: number; pantallas: PantallaEstructura[] }[];
  }[];
  supuestos: string[];
  /** Pantallas con actividad pedidas (pantallas × %) y logradas. */
  actividades: { minimas: number | null; total: number };
}

const TIPOS_ACTIVIDAD: readonly string[] = ['actividad', 'evaluacion'];
/** Cuenta como pantalla con actividad la de tipo actividad o evaluación, o la que sugiere una interacción (CP-039). */
export const conActividad = (p: { tipo: string; actividadSugerida?: string }) => TIPOS_ACTIVIDAD.includes(p.tipo) || Boolean(p.actividadSugerida);

// ---------- Etapa 3 · Storyboard y guion (HU-0404) ----------

/** Palabras máximas por pantalla (CP-040): pasar el límite no rechaza el guion, lo deja con advertencia. */
export const LIMITE_PALABRAS = { textoPantalla: 30, narracion: 45 } as const;
export type CampoGuion = keyof typeof LIMITE_PALABRAS;
/**
 * ADR-033 · Información adicional: lo que el personaje dice después de la narración y que no está en pantalla. La
 * propone la IA desde el material si la generación lo pide (`parametros.informacionAdicional`) y el equipo la ajusta
 * en la revisión del guion. Se dice junto con la narración: en el curso es parte del texto narrado.
 */
export const LIMITE_ADICIONAL = 40;
/** Lo que el personaje dice en la pantalla: la narración y, si hay, la información adicional. */
export const narracionCompleta = (p: { narracion: string; adicional?: string }): string => [p.narracion, p.adicional ?? ''].map((t) => t.trim()).filter(Boolean).join(' ');

/** Cuenta palabras: separadas por espacios y con al menos una letra o cifra («·» o «—» sueltos no cuentan). */
export const contarPalabras = (texto: string) => texto.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;

export interface OrigenGuion {
  tipo: 'documento' | 'ia' | 'manual';
  documentoId?: string;
  /** Nombre del archivo del cliente, para mostrar la trazabilidad sin otra consulta. */
  archivo?: string;
  paginas?: number[];
  revisado: boolean;
}

export interface PantallaGuion {
  id: string;
  tipo: TipoPantalla;
  titulo: string;
  textoPantalla: string;
  narracion: string;
  /** ADR-033 · Lo que el personaje dice además, que no está en pantalla. */
  adicional?: string;
  visual: string;
  actividad?: { tipo: string; consigna: string };
  objetivoIds: string[];
  origen: OrigenGuion;
  notas?: string;
  palabras: Record<CampoGuion, number>;
}

export interface AdvertenciaGuion {
  pantallaId: string;
  campo: CampoGuion | 'adicional';
  palabras: number;
  limite: number;
}

/** Lo que guarda la etapa STORYBOARD_GUION (salida de IA-05 por cápsula) y recibe la etapa 4. */
export interface GuionCurso {
  capsulas: { id: string; moduloId: string; titulo: { es?: string; en?: string }; pantallas: PantallaGuion[] }[];
  advertencias: AdvertenciaGuion[];
}

/** Advertencias de longitud de un guion: cada campo de cada pantalla que pasa su límite de palabras. */
export function advertenciasDeLongitud(pantallas: Pick<PantallaGuion, 'id' | 'textoPantalla' | 'narracion' | 'adicional'>[]): AdvertenciaGuion[] {
  return pantallas.flatMap((p) => [
    ...(Object.keys(LIMITE_PALABRAS) as CampoGuion[]).map((campo): AdvertenciaGuion => ({ pantallaId: p.id, campo, palabras: contarPalabras(p[campo]), limite: LIMITE_PALABRAS[campo] })),
    { pantallaId: p.id, campo: 'adicional' as const, palabras: contarPalabras(p.adicional ?? ''), limite: LIMITE_ADICIONAL },
  ].filter((a) => a.palabras > a.limite));
}

// ---------- Etapa 4 · Pantallas con el kit (HU-0406) ----------

/** Disposición que corresponde a cada actividad del catálogo (IA-15 v2). Las tarjetas (INT-04) van en una lista. */
export const DISPOSICION_DE_ACTIVIDAD: Record<string, Disposicion> = {
  'INT-01': 'memoria', 'INT-02': 'clasificar', 'INT-03': 'ordenar', 'INT-04': 'lista', 'INT-05': 'quiz',
  'INT-06': 'hotspot', 'INT-07': 'vf', 'INT-08': 'decision', 'INT-09': 'decision', 'INT-10': 'memoria',
};
/** Disposiciones que solo tienen sentido con los datos de una actividad (los da IA-07). */
export const DISPOSICIONES_DE_JUEGO: readonly Disposicion[] = ['memoria', 'clasificar', 'ordenar', 'hotspot'];

/** Campos que llena IA-15 (IA-15.salida.schema.json). */
export interface CamposPantalla {
  titulo: string;
  subtitulo?: string;
  texto?: string;
  dato?: string;
  datoGrande?: string;
  numero?: string;
  items?: { icono?: string; titulo: string; texto?: string }[];
  burbuja?: string;
  situacion?: string;
  pregunta?: string;
  afirmacion?: string;
  opciones?: string[];
  correcta?: number;
  retroOk?: string;
  retroNo?: string;
}

export interface PedidoImagen {
  id: string;
  uso: 'principal' | 'icono' | 'fondo' | 'escena';
  descripcion: string;
}

/** Datos de una actividad (salida de IA-07 sin `pantallaId`): van tal cual en `bloque.interaccion` del curso. */
export interface InteraccionGenerada {
  modo: 'formativa' | 'sumativa';
  peso?: number;
  instruccion: { es?: string; en?: string };
  datos: Record<string, unknown>;
}

/** Una pantalla compuesta: lo que pidió el guion más la disposición y los campos de IA-15. */
export interface PantallaCompuesta {
  id: string;
  /** Lugar en el curso, desde 1: con varias a la vez, una pantalla puede quedar lista antes que la anterior. */
  orden: number;
  capsulaId: string;
  titulo: string;
  disposicion: Disposicion;
  fondo: RolColor;
  campos: CamposPantalla;
  personaje?: { pose: string; lado: 'izquierda' | 'derecha' };
  /** Los dibuja la etapa 5 (Ilustraciones). */
  pedidosImagen: PedidoImagen[];
  /** La actividad del guion con sus datos (IA-07, HU-0407), listos para el bloque `interaccion` del curso. */
  actividad?: { tipo: string; consigna: string; interaccion?: InteraccionGenerada };
  motivo?: string;
}

/**
 * Lo que guarda la etapa PANTALLAS. Mientras corre guarda las pantallas listas (CP-043: se ven en Producción sin
 * esperar al resto); al terminar, además, el curso validado (CP-042).
 */
export interface PantallasCurso {
  total: number;
  kit: { nombre: string; paleta: Paleta; tipografias: { titulos: string; textos: string }; personaje: string | null };
  /** El modelo que usa cada disposición: el del cliente o el del estilo base. */
  modelos: Partial<Record<Disposicion, DefinicionModelo>>;
  pantallas: PantallaCompuesta[];
  advertencias: string[];
  curso?: { id: string; version: number };
  /**
   * Huella de lo que pidió cada pantalla compuesta (guion, objetivos, kit y versión del prompt). Al continuar una etapa 4
   * cancelada o interrumpida, la pantalla cuya huella sigue igual se reutiliza sin volver a pedirla a la IA.
   */
  huellas?: Record<string, string>;
  /**
   * HU-1822 · Pantallas que se editaron a mano en el editor antes de rehacer la etapa: se conservan tal como quedaron en
   * el curso, salvo que una indicación las cite por su id.
   */
  editadasAMano?: string[];
}

/** Tramos de 3 o más pantallas seguidas con la misma disposición (la regla de IA-15 es no repetir 3 veces). */
export function repeticionesSeguidas(pantallas: Pick<PantallaCompuesta, 'id' | 'disposicion'>[]): { ids: string[]; disposicion: Disposicion }[] {
  const tramos: { ids: string[]; disposicion: Disposicion }[] = [];
  let actual: { ids: string[]; disposicion: Disposicion } | null = null;
  for (const p of pantallas) {
    if (actual && actual.disposicion === p.disposicion) actual.ids.push(p.id);
    else {
      if (actual && actual.ids.length >= 3) tramos.push(actual);
      actual = { ids: [p.id], disposicion: p.disposicion };
    }
  }
  if (actual && actual.ids.length >= 3) tramos.push(actual);
  return tramos;
}

// ---------- Etapa 6 · Voz en español (HU-0701) ----------

/** Una narración lista: la pantalla, su duración real y la voz con que se dijo. */
export interface NarracionLista {
  pantallaId: string;
  titulo: string;
  texto: string;
  duracionMs: number;
  voz: string;
  /** Términos del diccionario de pronunciación aplicados (p. ej. «LOTO»). */
  pronunciados: string[];
}

/** Resultado (y avance, mientras corre) de la etapa 6. */
export interface VozCurso {
  total: number;
  cursoId: string;
  narraciones: NarracionLista[];
  simulada: boolean;
  /** HU-0804 · 'en' cuando la corrida fue la voz en inglés (sin el campo, español). */
  idioma?: 'es' | 'en';
}

/** Resultado (y avance, mientras corre) de la etapa 7 (HU-0702): cuántas narraciones ya tienen sus marcas de boca. */
export interface BocaCurso {
  total: number;
  listas: number;
  cursoId: string;
  /** `rhubarb` desde el audio o `simulado` por letras (SUP-35). */
  metodo: 'rhubarb' | 'simulado';
  /** HU-0804 · 'en' cuando la corrida fue en inglés. */
  idioma?: 'es' | 'en';
}

/** HU-0801 · Resultado de la etapa 8: subtítulos WebVTT por narración (SUP-37). */
export interface SubtitulosCurso {
  total: number;
  listas: number;
  cursoId: string;
  idioma: 'es' | 'en';
}

/** «4 min 12 s» a partir de milisegundos. */
export function duracionLegible(ms: number): string {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return m ? `${m} min ${s % 60} s` : `${s} s`;
}

// ---------- Edición directa al aprobar (ADR-017, fase 3 parte 2) ----------

/**
 * Etapas cuya propuesta se puede corregir a mano al aprobarla, sin gastar otra ronda de IA: los textos del resumen, de
 * los objetivos y la estructura, del guion y, desde la HU-1823, los textos visibles de cada pantalla compuesta. Los ids
 * y la forma no cambian (las etapas siguientes y las indicaciones los citan); para quitar, agregar o reordenar se usa
 * «Rehacer con indicaciones».
 */
export const ETAPAS_CON_EDICION: readonly Etapa[] = ['RESUMEN_MATERIAL', 'OBJETIVOS_ESTRUCTURA', 'STORYBOARD_GUION', 'PANTALLAS'];
export const MAX_EDICIONES = 300;
export const LARGO_MAX_EDICION = 2000;
export const LARGO_MAX_ACTA = 20000;

/** Un cambio a mano: el elemento (por su id), el campo y el texto nuevo. */
export interface EdicionEtapa {
  id: string;
  campo: string;
  valor: string;
}

/** Un texto que se puede corregir, con su valor actual, para armar el formulario. */
export interface CampoEditable {
  id: string;
  campo: string;
  /** Agrupa los campos en el formulario (un tema, una cápsula, una pantalla). */
  grupo: string;
  etiqueta: string;
  valor: string;
  largoMax: number;
  multilinea: boolean;
  /** Si puede quedar vacío (las notas del guion). */
  opcional: boolean;
}

type Editable = CampoEditable & { poner: (v: string) => void };

/** HU-1823 · Campos de texto de una pantalla compuesta que se corrigen a mano, con el sufijo de su bloque en el curso. */
const CAMPOS_TEXTO_PANTALLA = [
  { campo: 'titulo', sufijo: 'titulo', etiqueta: 'Título', largoMax: 200, multilinea: false },
  { campo: 'subtitulo', sufijo: 'subtitulo', etiqueta: 'Subtítulo', largoMax: 200, multilinea: false },
  { campo: 'datoGrande', sufijo: 'dato-grande', etiqueta: 'Dato grande', largoMax: 200, multilinea: false },
  { campo: 'texto', sufijo: 'texto', etiqueta: 'Texto', largoMax: LARGO_MAX_EDICION, multilinea: true },
  { campo: 'burbuja', sufijo: 'burbuja', etiqueta: 'Burbuja del personaje', largoMax: LARGO_MAX_EDICION, multilinea: true },
  { campo: 'dato', sufijo: 'dato', etiqueta: 'Dato destacado', largoMax: LARGO_MAX_EDICION, multilinea: true },
] as const satisfies readonly { campo: keyof CamposPantalla; sufijo: string; etiqueta: string; largoMax: number; multilinea: boolean }[];

/** Texto de un ítem de lista tal como lo muestra el bloque del curso (igual que `bloquesDe` del worker). */
export const lineaItemPantalla = (it: { titulo: string; texto?: string }) =>
  it.texto ? `${it.titulo}${/^\p{Ll}/u.test(it.texto) ? ' ' : ': '}${it.texto}` : it.titulo;

/**
 * HU-1823 · El bloque de texto del curso que muestra un campo corregido de la etapa PANTALLAS, con su texto nuevo. Los
 * ids de bloque son `<pantalla>-<sufijo>` (ver `bloquesDe` del worker); un ítem es `<pantalla>-item-<n>`.
 */
export function bloqueDeCampoPantalla(p: Pick<PantallaCompuesta, 'id' | 'campos'>, campo: string): { bloqueId: string; texto: string } | null {
  const fijo = CAMPOS_TEXTO_PANTALLA.find((c) => c.campo === campo);
  if (fijo) {
    const valor = p.campos[fijo.campo];
    return typeof valor === 'string' && valor.trim() ? { bloqueId: `${p.id}-${fijo.sufijo}`, texto: valor.trim() } : null;
  }
  const m = /^item-(\d+)-(titulo|texto)$/.exec(campo);
  const item = m ? p.campos.items?.[Number(m[1]) - 1] : undefined;
  return item ? { bloqueId: `${p.id}-item-${m![1]}`, texto: lineaItemPantalla(item).trim() } : null;
}

const NOMBRE_CAMPO_GUION: Record<string, string> = {
  titulo: 'Título', textoPantalla: 'Texto en pantalla', narracion: 'Narración', adicional: 'Información adicional (la dice el personaje, no va en pantalla)', visual: 'Visual', consigna: 'Consigna de la actividad', notas: 'Notas',
};

function editables(etapa: Etapa, datos: unknown): Editable[] {
  if (!datos || typeof datos !== 'object') return [];
  const salida: Editable[] = [];
  const agregar = (c: Omit<Editable, 'largoMax' | 'multilinea' | 'opcional'> & Partial<Pick<Editable, 'largoMax' | 'multilinea' | 'opcional'>>) =>
    salida.push({ largoMax: LARGO_MAX_EDICION, multilinea: true, opcional: false, ...c });
  if (etapa === 'RESUMEN_MATERIAL') {
    const d = datos as ResumenMaterial;
    const titulos = new Map((d.temas ?? []).map((t) => [t.id, t.titulo]));
    for (const i of d.ideas ?? []) {
      agregar({
        id: i.id, campo: 'texto', grupo: `Ideas clave · ${titulos.get(i.temaId) ?? i.temaId}`,
        etiqueta: `${i.id}${i.paginas?.length ? ` (pág. ${i.paginas.join(', ')})` : ''}`, valor: i.texto, poner: (v) => { i.texto = v; },
      });
    }
    if (d.acta) {
      const acta = d.acta;
      agregar({ id: 'acta', campo: 'textoActa', grupo: 'Acta de omitidos', etiqueta: 'Texto del acta para el cliente', valor: acta.textoActa, largoMax: LARGO_MAX_ACTA, poner: (v) => { acta.textoActa = v; } });
    }
  } else if (etapa === 'OBJETIVOS_ESTRUCTURA') {
    const d = datos as EstructuraCurso;
    for (const o of d.objetivos ?? []) {
      agregar({ id: o.id, campo: 'texto', grupo: 'Objetivos', etiqueta: `${o.id} · objetivo`, valor: o.texto?.es ?? '', poner: (v) => { o.texto = { ...o.texto, es: v }; } });
      agregar({ id: o.id, campo: 'verbo', grupo: 'Objetivos', etiqueta: `${o.id} · verbo (${o.nivelBloom})`, valor: o.verbo, largoMax: 60, multilinea: false, poner: (v) => { o.verbo = v; } });
    }
    for (const m of d.modulos ?? []) {
      agregar({ id: m.id, campo: 'tituloModulo', grupo: 'Módulos y cápsulas', etiqueta: `${m.id} · título del módulo`, valor: m.titulo?.es ?? '', largoMax: 200, multilinea: false, poner: (v) => { m.titulo = { ...m.titulo, es: v }; } });
      for (const c of m.capsulas ?? []) {
        agregar({ id: c.id, campo: 'tituloCapsula', grupo: 'Módulos y cápsulas', etiqueta: `${c.id} · título de la cápsula`, valor: c.titulo?.es ?? '', largoMax: 200, multilinea: false, poner: (v) => { c.titulo = { ...c.titulo, es: v }; } });
        for (const p of c.pantallas ?? []) {
          agregar({ id: p.id, campo: 'proposito', grupo: `Pantallas · ${c.titulo?.es ?? c.id}`, etiqueta: `${p.id} · ${p.tipo}`, valor: p.proposito, poner: (v) => { p.proposito = v; } });
        }
      }
    }
  } else if (etapa === 'STORYBOARD_GUION') {
    const d = datos as GuionCurso;
    for (const c of d.capsulas ?? []) {
      for (const p of c.pantallas ?? []) {
        const grupo = `${p.id} · ${p.titulo}`;
        const campo = (campo: 'titulo' | 'textoPantalla' | 'narracion' | 'adicional' | 'visual' | 'notas', extra: Partial<Editable> = {}) =>
          agregar({ id: p.id, campo, grupo, etiqueta: `${p.id} · ${NOMBRE_CAMPO_GUION[campo]}`, valor: p[campo] ?? '', poner: (v) => { p[campo] = v; }, ...extra });
        campo('titulo', { largoMax: 200, multilinea: false });
        campo('textoPantalla');
        campo('narracion');
        campo('adicional', { opcional: true });
        campo('visual');
        if (p.actividad) {
          const act = p.actividad;
          agregar({ id: p.id, campo: 'consigna', grupo, etiqueta: `${p.id} · ${NOMBRE_CAMPO_GUION.consigna}`, valor: act.consigna, poner: (v) => { act.consigna = v; } });
        }
        campo('notas', { opcional: true });
      }
    }
  } else if (etapa === 'PANTALLAS') {
    // HU-1823 · Solo los textos visibles que ya tienen contenido: la actividad se corrige en el editor (HU-1814).
    const d = datos as PantallasCurso;
    for (const p of d.pantallas ?? []) {
      const grupo = `${p.id} · ${p.titulo}`;
      for (const c of CAMPOS_TEXTO_PANTALLA) {
        const valor = p.campos?.[c.campo];
        if (typeof valor !== 'string' || !valor.trim()) continue;
        agregar({ id: p.id, campo: c.campo, grupo, etiqueta: `${p.id} · ${c.etiqueta}`, valor, largoMax: c.largoMax, multilinea: c.multilinea, poner: (v) => { p.campos[c.campo] = v; } });
      }
      (p.campos?.items ?? []).forEach((it, i) => {
        agregar({ id: p.id, campo: `item-${i + 1}-titulo`, grupo, etiqueta: `${p.id} · Ítem ${i + 1}`, valor: it.titulo, largoMax: 200, multilinea: false, poner: (v) => { it.titulo = v; } });
        if (it.texto?.trim()) agregar({ id: p.id, campo: `item-${i + 1}-texto`, grupo, etiqueta: `${p.id} · Ítem ${i + 1} · detalle`, valor: it.texto, poner: (v) => { it.texto = v; } });
      });
    }
  }
  return salida;
}

/** Los textos de la propuesta que se pueden corregir a mano al aprobar, con su valor actual. */
export function camposEditables(etapa: Etapa, datos: unknown): CampoEditable[] {
  return editables(etapa, datos).map(({ poner: _poner, ...c }) => c);
}

/**
 * Aplica los cambios a mano sobre una copia de la propuesta. Solo toca los textos de `camposEditables`; un id o campo
 * que no existe, un texto vacío (salvo las notas) o demasiado largo es error y no se aplica nada. Los cambios que dejan
 * el mismo texto no cuentan. En el guion recalcula las palabras y las advertencias de longitud, y marca como revisado
 * el origen de cada pantalla corregida.
 */
export function aplicarEdiciones(etapa: Etapa, datos: unknown, ediciones: readonly EdicionEtapa[]): { datos: unknown; aplicadas: EdicionEtapa[]; errores: string[] } {
  const errores: string[] = [];
  if (!ETAPAS_CON_EDICION.includes(etapa)) return { datos, aplicadas: [], errores: [`«${NOMBRE_ETAPA[etapa]}» no se corrige a mano al aprobar`] };
  if (ediciones.length > MAX_EDICIONES) return { datos, aplicadas: [], errores: [`Hasta ${MAX_EDICIONES} cambios por aprobación`] };
  const copia = structuredClone(datos);
  const campos = new Map(editables(etapa, copia).map((c) => [`${c.id}|${c.campo}`, c]));
  const vistos = new Set<string>();
  const aplicadas: EdicionEtapa[] = [];
  for (const e of ediciones) {
    const clave = `${e.id}|${e.campo}`;
    const c = campos.get(clave);
    if (!c) { errores.push(`No hay un campo «${e.campo}» en «${e.id}» que se pueda corregir`); continue; }
    if (vistos.has(clave)) { errores.push(`«${c.etiqueta}» viene dos veces`); continue; }
    vistos.add(clave);
    const valor = typeof e.valor === 'string' ? e.valor.trim() : '';
    if (!valor && !c.opcional) { errores.push(`«${c.etiqueta}» no puede quedar vacío`); continue; }
    if (valor.length > c.largoMax) { errores.push(`«${c.etiqueta}»: hasta ${c.largoMax} caracteres`); continue; }
    if (valor === c.valor.trim()) continue;
    aplicadas.push({ id: e.id, campo: e.campo, valor });
  }
  if (errores.length) return { datos, aplicadas: [], errores };
  for (const a of aplicadas) campos.get(`${a.id}|${a.campo}`)!.poner(a.valor);
  if (etapa === 'STORYBOARD_GUION' && aplicadas.length) {
    const g = copia as GuionCurso;
    const tocadas = new Set(aplicadas.map((a) => a.id));
    const pantallas = g.capsulas.flatMap((c) => c.pantallas);
    for (const p of pantallas) {
      if (!tocadas.has(p.id)) continue;
      p.palabras = { textoPantalla: contarPalabras(p.textoPantalla), narracion: contarPalabras(p.narracion) };
      p.origen = { ...p.origen, revisado: true };
      if (!p.notas) delete p.notas;
      if (!p.adicional?.trim()) delete p.adicional;
    }
    g.advertencias = advertenciasDeLongitud(pantallas);
  }
  return { datos: copia, aplicadas, errores };
}
