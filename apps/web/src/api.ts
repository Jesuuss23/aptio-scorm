// Cliente de la API (docs/api/openapi.yaml). Mismo origen: la cookie httpOnly `sesion` viaja sola.
import type { GuionCorto, PlantillaCorto, Relacion } from '@aptio/schema/video-corto';
import type { DisenoPersonaje, PropuestaPersonaje } from '@aptio/schema/personaje-ia';
import type { NivelCalidad } from '@aptio/schema/nivel-calidad';
import type { ModoPersonaje, ModoPersonajeKit } from '@aptio/schema/modo-personaje';
import type { EscenaKit } from '@aptio/schema/escenas-kit';
import type { CambioCorreccion, InformeAlineacion as InformeAlineacionBase, NivelBloom, PantallaAfectada } from '@aptio/schema/alineacion';
import type { AjusteElemento, Disparador, ElementoExtra } from '@aptio/player';
import type { DefinicionModelo, Paleta } from '@aptio/schema/marca';
import type { DecisionesImagenes, DireccionArte, ReferenciaEstilo } from '@aptio/schema/ilustraciones';
import type { PersonajeKit, ReferenciaPersonaje } from '@aptio/schema/personaje-kit';
import type { EdicionEtapa, Etapa, EstadoTrabajo, IndicacionesEtapa, VerificacionEtapa } from '@aptio/schema/generacion';
import type { OperacionPatch } from '@aptio/schema/patch';
import type { MarcadorVideo } from '@aptio/schema/marcadores';
import type { EstadoTraduccion } from '@aptio/schema/traduccion';
import type { DatosTecnicos, EstadoProyecto, PerfilLms } from '@aptio/schema/proyecto';
import type { ParametrosNegocio } from '@aptio/schema/rentabilidad';
import type { Operacion } from '@aptio/schema/operacion';
import type { EstadoPruebaPublico, InvitacionPrueba } from '@aptio/schema/pruebas';
import type { AjustesPlanes, DatosPlan } from '@aptio/schema/planes';
import type { CodigoPasarela, ModoPasarela } from '@aptio/schema/pasarelas';
import type { DatosPopup } from '@aptio/schema/popups';
import type { AjustesAgenda, EstadoCita, Feriado } from '@aptio/schema/agenda';
import type { AccionRapida, ObjetivoChatbot, ResultadoConversacion, TonoChatbot } from '@aptio/schema/chatbot';

export interface Usuario {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  clienteId: string | null;
  activo: boolean;
  metodos: ('clave' | 'google')[];
}
export type Rol = 'SUPERADMIN' | 'ADMINISTRADOR' | 'DISENADOR_INSTRUCCIONAL' | 'DISENADOR_GRAFICO' | 'PRODUCTOR' | 'REVISOR_CLIENTE';

export const NOMBRE_ROL: Record<Rol, string> = {
  SUPERADMIN: 'Superadmin',
  ADMINISTRADOR: 'Administración',
  DISENADOR_INSTRUCCIONAL: 'Diseño instruccional',
  DISENADOR_GRAFICO: 'Diseño gráfico',
  PRODUCTOR: 'Producción',
  REVISOR_CLIENTE: 'Revisión del cliente',
};

export interface Cliente {
  id: string;
  nombre: string;
  lmsHabitual: string | null;
  idiomas: ('es' | 'en')[];
  notas: string | null;
  retencionDocumentosDias: number;
  tieneKit: boolean;
  /** HU-1814 · El revisor del cliente puede editar la actividad de las pantallas. */
  revisorEditaActividad?: boolean;
  creadoEn: string;
}
export type ClienteEntrada = Partial<Pick<Cliente, 'lmsHabitual' | 'idiomas' | 'notas' | 'retencionDocumentosDias' | 'revisorEditaActividad'>> & { nombre: string };

/** LMS conocidos; el cliente puede usar otro (decisión 11: cualquier LMS). */
export const OPCIONES_LMS = ['Moodle 4.5 o superior', 'Blackboard', 'Chamilo', 'Canvas'];

/** Roles que registran y editan clientes (la API lo vuelve a verificar). */
export const EDITAN_CLIENTES: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'PRODUCTOR'];

/** Roles que editan el kit de marca; el productor solo lo ve y el revisor no entra (docs/14-modulos.md). */
export const EDITAN_KIT: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO'];
export const VEN_KIT: Rol[] = [...EDITAN_KIT, 'PRODUCTOR'];
/** Las pantallas modelo las diseñan diseño gráfico y administración (docs/14-modulos.md). */
export const DISENAN_MODELOS: Rol[] = ['ADMINISTRADOR', 'DISENADOR_GRAFICO'];
/** docs/14-modulos.md: crean proyectos y generan administración, diseño instruccional y producción. */
export const CREAN_PROYECTOS: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'PRODUCTOR'];
/** HU-0205: el glosario y la pronunciación los edita todo el equipo, también producción. */
/** docs/14-modulos.md: editan pantallas todos los del equipo; aprueban administración y diseño instruccional. */
export const EDITAN_PANTALLAS: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR'];
export const APRUEBAN_PANTALLAS: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL'];
/** HU-1001 · Cambian el nivel de Bloom en Alineación; diseño gráfico y producción solo ven, el revisor del cliente no. */
export const EDITAN_ALINEACION: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL'];
export const EDITAN_GLOSARIO: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR'];
/** HU-0703: regenera narraciones todo el equipo; el revisor del cliente no. */
export const REGENERAN_VOZ: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR'];

export interface PantallaModeloEntrada {
  disposicion: string;
  nombre: string;
  definicion: DefinicionModelo;
  orden?: number;
  activa?: boolean;
}
export interface PantallaModelo extends Required<PantallaModeloEntrada> {
  id: string;
  miniaturaRecursoId: string | null;
}

export interface Voz {
  proveedor: 'google' | 'azure' | 'elevenlabs' | 'eleven-v4';
  voz: string;
  velocidad?: number;
  /** HU-2007 · Con Eleven v4: nombre visible, voces de respaldo y último recurso, y velocidad en videos. */
  nombre?: string;
  respaldo?: string;
  ultimoRecurso?: string;
  velocidadVideos?: number;
}
export interface KitEntrada {
  estilo: string;
  paleta: Paleta;
  tipografias: { titulos: string; textos: string };
  logoRecursoId: string | null;
  voces: { es?: Voz; en?: Voz };
  version: number;
}
export interface Personaje {
  recursoId: string;
  nombre: string;
  bocasDisponibles: string[];
  bocasFaltantes: string[];
  reemplazos: Record<string, string>;
  poses: string[];
  /** HU-1824 · Se anima con gestos (tiene esqueleto completo). */
  articulado?: boolean;
  avisos: string[];
  eliminadosAlSanear: string[];
  url?: string;
  /** HU-1826 · El personaje base del catálogo del que salió. */
  baseId?: string;
  /** HU-1827 · Las piezas con que se armó sobre la plantilla de Ana, y si las propuso la IA. */
  diseno?: DisenoPersonaje;
  generadoConIa?: boolean;
}
/** HU-1827 · Los personajes propuestos por IA-25 desde el kit. */
export interface PropuestaPersonajes {
  trabajoId: string;
  estado: 'procesando' | 'lista' | 'error';
  descripcion: string;
  estilo: 'plano' | 'ilustrado' | null;
  creadoEn: string;
  propuestas?: PropuestaPersonaje[];
  error?: { codigo: string; mensaje: string };
}
export interface ReferenciaEstiloKit extends ReferenciaEstilo {
  nombre?: string;
  url?: string;
}
export interface Kit extends KitEntrada {
  id: string;
  clienteId: string;
  logoUrl?: string;
  personaje: Personaje | null;
  /** HU-1808 · Dirección de arte guardada (null: se deriva del estilo) y la que se propone desde el estilo. */
  direccionArte: DireccionArte | null;
  direccionSugerida: DireccionArte;
  /** HU-2001 (ADR-026) · Nivel de calidad que heredan los cursos del cliente. */
  nivelCalidad: NivelCalidad;
  /** HU-2004 (ADR-025) · Referencias de estilo de Nano Banana Pro, con la URL de su imagen. */
  referenciasEstilo: ReferenciaEstiloKit[];
  /** HU-2012 (ADR-025) · El personaje propio del cliente (null si no tiene), con las URL de sus imágenes. */
  personajeCliente?: PersonajeClienteKit | null;
  /** ADR-027 · Modo del personaje; con la ficha del personaje del cliente sin aprobar, vale como narrador. */
  modoPersonaje?: ModoPersonajeKit;
  /** ADR-032 · Los cuadros listos del personaje del cliente animado (null si la ficha aprobada no los tiene). */
  personajeAnimado?: { lista: boolean; cuadros: { cuadro: string; recursoId: string; url?: string }[] } | null;
  /** ADR-028 · Escenas de fondo de las pantallas, con la URL de su imagen. */
  escenas?: EscenaKitConUrl[];
  actualizadoEn: string;
  contraste: { textoFondo: number; cumpleAA: boolean };
  advertencias: { codigo: string; mensaje: string; colores: string[]; relacion: number }[];
}
/** ADR-028 · Una escena del kit como la devuelve la API. */
export type EscenaKitConUrl = EscenaKit & { url?: string };
/** ADR-028 (entrega 2) · Una escena generada con IA, propuesta hasta que se agrega a las escenas del kit. */
export interface EscenaIa {
  id: string; descripcion: string; zona: EscenaKit['zona']; personaje: EscenaKit['personaje']; estado: 'GENERANDO' | 'LISTA' | 'ERROR' | 'DESCARTADA';
  motivo: string | null; recursoId: string | null; url: string | null; licencia: string; costoUsd: number; creadoEn: string;
}
export interface EscenasIaRespuesta { costoEscenaUsd: number; resolucion: '2K' | '4K'; conReferencias: boolean; descripcionSugerida: string; escenas: EscenaIa[] }
/** HU-2012 · El personaje del cliente como lo devuelve la API: con la URL de cada imagen y los avisos. */
export interface PersonajeClienteKit extends Omit<PersonajeKit, 'referencias' | 'logosComoCapa'> {
  referencias: (ReferenciaPersonaje & { url?: string })[];
  logosComoCapa: true;
  escenarioUrl?: string;
  avisos?: string[];
}
/** HU-2013 · La ficha del personaje del cliente: 4 imágenes generadas que se aprueban antes de usarlo. */
/** HU-2016 (ADR-025) · Voz diseñada desde una descripción (solo LISTA, ya probada en Eleven v4, se usa en el kit). */
export interface VozDisenada {
  id: string; nombre: string; descripcion: string; texto: string; estado: 'GENERANDO' | 'COMPROBANDO' | 'LISTA' | 'ERROR';
  voiceId: string | null; motivo: string | null; muestraUrl: string | null; pruebaUrl: string | null;
  costoEstimadoUsd: number; costoUsd: number; enUso: boolean; creadoEn: string;
}

/** HU-2015 (ADR-025) · Clip hablado del personaje del cliente (Kling AI Avatar). */
export interface ClipAvatar {
  id: string; pantallaId: string; idioma: string; estado: 'GENERANDO' | 'LISTO' | 'ERROR'; modelo: string; respaldo: boolean;
  motivoRespaldo: string | null; duracionS: number; costoEstimadoUsd: number; costoUsd: number; motivo: string | null;
  url: string | null; posterUrl: string | null; bytes: number | null; creadoEn: string;
  /** ADR-033 · El clip ya no corresponde a la narración de su pantalla. */
  desactualizado?: 'texto' | 'voz' | null;
}
export interface ClipsAvatar {
  disponible: boolean; motivo: string | null; modelo: string; costoSegUsd: number;
  pantallas: { pantallaId: string; titulo: string; duracionS: number; costoEstimadoUsd: number }[];
  clips: ClipAvatar[];
  /** ADR-033 · Pantallas cuyo personaje hay que volver a generar. */
  desactualizados?: { clipId: string; pantallaId: string; idioma: string; motivo: 'texto' | 'voz' }[];
  /** ADR-027 · Modo del personaje del kit, pantallas narradas sin clip y lo que costarían. */
  modoPersonaje: ModoPersonaje;
  pendientes: string[];
  costoPendientesUsd: number;
}

/** HU-2025 (ADR-037) · «Dar movimiento» a una ilustración. */
export interface Movimiento {
  id: string; pantallaId: string; bloqueId: string; estado: 'GENERANDO' | 'LISTO' | 'ERROR'; indicacion: string | null;
  costoEstimadoUsd: number; costoUsd: number; motivo: string | null; bytes: number | null; creadoEn: string;
}
export interface Movimientos { disponible: boolean; motivo: string | null; modelo: string; duracionS: number; costoEstimadoUsd: number; movimientos: Movimiento[] }

export interface FichaPersonaje {
  id: string;
  estado: 'GENERANDO' | 'PROPUESTA' | 'APROBADA' | 'ERROR' | 'REEMPLAZADA';
  tomas: { toma: string; nombre: string; estado: 'GENERANDO' | 'LISTA' | 'ERROR'; motivo: string | null; recursoId: string | null; url: string | null; costoUsd: number }[];
  /** ADR-032 · Los cuadros del personaje animado dentro del curso (base, bocas, parpadeo y gestos). */
  animacion?: { estado: 'SIN_GENERAR' | 'GENERANDO' | 'LISTA' | 'ERROR'; costoEstimadoUsd: number; cuadros: { cuadro: string; nombre: string; estado: 'GENERANDO' | 'LISTA' | 'ERROR'; motivo: string | null; recursoId: string | null; url: string | null; costoUsd: number }[] };
  costoEstimadoUsd: number;
  aprobadaPor: string | null;
  aprobadaEn: string | null;
  creadoEn: string;
}
/** HU-0206 · La propuesta de kit desde un curso anterior o un manual de marca (IA-18 v2). */
export interface PropuestaKit {
  trabajoId: string;
  estado: 'procesando' | 'lista' | 'error';
  recursoId: string;
  nombreArchivo: string;
  creadoEn: string;
  evidencias?: { origen: 'zip' | 'pdf'; leidos: number; colores: { valor: string; veces: number }[]; fuentes: { valor: string; veces: number }[]; avisos: string[] };
  propuesta?: {
    paleta: Paleta;
    tipografias: { titulos: string; texto: string; alternativasLibres?: string[] };
    tipografiaMarca: { titulos: string; texto: string };
    estilo: { ilustracion: string; esquinas: string; tono: string; kit: KitEntrada['estilo'] };
    contrasteOk: boolean;
    evidencias: string[];
    confianza: number;
  };
  avisosTipografia: string[];
  error?: { codigo: string; mensaje: string };
}
export interface Recurso {
  id: string;
  tipo: string;
  origen?: 'BIBLIOTECA' | 'GENERADO' | 'SUBIDO' | 'CLIENTE';
  nombre: string;
  mime: string;
  bytes: number;
  /** HU-1406 · Procedencia (REQ-062): proveedor `aptio` si lo armó la plataforma sin IA. */
  proveedor?: string | null;
  modelo?: string | null;
  licencia?: string | null;
  eliminadosAlSanear?: string[];
  url?: string;
}
/** HU-1406 · Créditos de IA del paquete, tal como saldrán (CP-107). */
export interface Creditos {
  aviso: string;
  filas: { que: string; proveedor: string; modelo: string; licencia: string }[];
}

/** Página extraída del material (HU-0304). `posibleInstruccion`: el texto parece dirigido a la IA (CP-102). */
export interface PaginaMaterial {
  n: number;
  texto: string;
  escaneada: boolean;
  posibleInstruccion?: boolean;
  /** Curso de Storyline: videos, audios e imágenes que usa la diapositiva (HU-2018). */
  medios?: string[];
}
export interface Material {
  id: string;
  tipo: 'PDF' | 'WORD' | 'POWERPOINT' | 'VIDEO' | 'AUDIO' | 'TEMA' | 'STORYLINE';
  recursoId: string | null;
  nombre: string | null;
  tema: string | null;
  estado: 'pendiente' | 'procesando' | 'listo' | 'error';
  error: string | null;
  paginas: PaginaMaterial[];
  /** Video o audio: transcripción con marcas de tiempo (HU-0305). */
  transcripcion: SegmentoTranscripcion[];
  duracionS: number | null;
  creadoEn: string;
}

export interface SegmentoTranscripcion {
  desde: number;
  hasta: number;
  texto: string;
  posibleInstruccion?: boolean;
}

export interface TerminoGlosario {
  termino: string;
  traduccion: string | null;
  noTraducir: boolean;
}

export interface TerminoPronunciacion {
  idioma: 'es' | 'en';
  escrito: string;
  pronunciado: string;
}

export interface MuestraVoz {
  audioUrl: string;
  ssml: string;
  dicho: string;
  aplicados: string[];
  proveedor: string;
  voz: string;
  simulada: boolean;
}

export interface Proyecto {
  id: string;
  clienteId: string;
  clienteNombre: string;
  nombre: string;
  estado: EstadoProyecto;
  idiomas: ('es' | 'en')[];
  modoIdioma: string;
  publico: string | null;
  tono: string | null;
  pantallasObjetivo: number | null;
  porcentajeActividades: number | null;
  datosTecnicos: DatosTecnicos;
  perfilPropuesto: PerfilLms;
  avance: { aprobadas: number; total: number };
  /** HU-2001 (ADR-026) · Nivel propio del curso (null: el del cliente), el que se usa y el del cliente. */
  nivelCalidad: NivelCalidad | null;
  nivelCalidadEfectivo: NivelCalidad;
  nivelCalidadCliente: NivelCalidad;
  costoIaUsd: number;
  creadoEn: string;
  actualizadoEn: string;
}

/** Lo que responde marcar un proyecto como entregado: cuándo se borran los documentos del cliente (ADR-009). */
export interface EntregaProyecto {
  proyecto: Proyecto;
  entregadoEn: string;
  eliminarDocumentosEn: string;
  documentos: number;
  retencionDias: number;
}

export interface ProyectoEntrada {
  clienteId: string;
  nombre: string;
  idiomas?: ('es' | 'en')[];
  publico?: string;
  tono?: string;
  pantallasObjetivo?: number;
  porcentajeActividades?: number;
  datosTecnicos?: DatosTecnicos;
  /** HU-2001 · null vuelve al nivel del cliente. */
  nivelCalidad?: NivelCalidad | null;
}

/** HU-0401 · Una generación del SCORM y sus 11 etapas. */
export interface EtapaGeneracion {
  etapa: Etapa;
  orden: number;
  estado: EstadoTrabajo;
  detalle: string | null;
  inicio: string | null;
  fin: string | null;
  costoUsd: number;
  /** ADR-017 · Rondas de revisión humana de la etapa. */
  rondas?: number;
}
/** ADR-017 · Una ronda de revisión: se aprobó o se pidió rehacer con indicaciones. */
export interface RevisionEtapa {
  ronda: number;
  decision: 'APROBADA' | 'REHACER';
  indicaciones: IndicacionesEtapa | null;
  autorId: string;
  autor: string | null;
  creadoEn: string;
  /** ADR-017 · Fase 2: informe de la IA revisora después de rehacer. */
  verificacion?: VerificacionEtapa | null;
  /** ADR-017 · Fase 3: los textos corregidos a mano al aprobar. */
  ediciones?: EdicionEtapa[] | null;
}
/** Resultado de una etapa con su historial de revisión. */
export type ResultadoEtapa<T> = EtapaGeneracion & {
  datos: T | null; revisiones?: RevisionEtapa[]; admiteIndicaciones?: boolean; admiteEdicion?: boolean;
  /** HU-1812 · Solo en Ilustraciones: lo gastado en imágenes este mes y el límite, para el gasto previsto. */
  gastoImagenes?: GastoImagenes | null;
  /** ADR-027 · Solo en Voz en español con el personaje del cliente en video: los clips que se piden al aprobar. */
  clipsPersonaje?: ClipsPersonaje | null;
};
/** ADR-027 · Clips del personaje del cliente que se piden al aprobar la voz en español. */
export interface ClipsPersonaje { pendientes: number; costoEstimadoUsd: number; modelo: string; pedidos?: number }
/** HU-1812 · Gasto del mes en imágenes contra el límite de su conexión. */
export interface GastoImagenes { gastoMesUsd: number; limiteGastoMensualUsd: number | null; costoImagenUsd: number }
export interface Generacion {
  id: string;
  proyectoId: string;
  estado: EstadoTrabajo;
  avance: number;
  costoUsd: number;
  parametros: Record<string, unknown>;
  etapas: EtapaGeneracion[];
  creadoEn: string;
  terminadoEn: string | null;
  /** ADR-027 · Al aprobar la voz: los clips del personaje del cliente que se pidieron. */
  clipsPersonaje?: ClipsPersonaje;
  /** ADR-033 · El paso «Personaje hablado» (solo con el personaje del cliente en video). */
  personajeHablado?: PersonajeHablado;
}

/** ADR-033 · Cómo van los clips del personaje del cliente en español. */
export interface PersonajeHablado {
  disponible: boolean;
  motivo: string | null;
  pantallas: number;
  listos: number;
  enCurso: number;
  conError: number;
  porRegenerar: number;
  pendientes: number;
  costoPendientesUsd: number;
}

/** HU-1101 · Documento del curso del proyecto (lo dibuja el reproductor). */
export interface Curso {
  id: string;
  proyectoId: string;
  versionEsquema: string;
  version: number;
  documento: Record<string, unknown>;
  actualizadoEn: string;
  /** HU-0702 · URL firmada de cada audio de narración, por id de recurso. */
  urlsRecursos?: Record<string, string>;
  /** HU-0702 · SVG del personaje (saneado), por id de recurso. */
  svgPersonajes?: Record<string, string>;
  /** HU-0801 · Texto WebVTT de cada narración, por id de recurso de subtítulos. */
  subtitulos?: Record<string, string>;
}

export type TextoI18n = { es?: string; en?: string };

/** HU-0501 · Observación de una pantalla (reglas, IA o personas). */
/** HU-0506 · Comentario de una pantalla: el texto no se edita; el equipo lo resuelve o lo reabre. */
export interface Comentario {
  id: string; cursoId: string; pantallaId: string; autor: { id: string; nombre: string; rol: Rol }; texto: string;
  resuelto: boolean; resueltoPor: string | null; resueltoEn: string | null; creadoEn: string;
}
/** HU-0506 · Resuelven y reabren comentarios los del equipo (el revisor del cliente solo comenta). */
export const RESUELVEN_COMENTARIOS: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR'];
export const MAX_COMENTARIO = 1000;

export interface Observacion {
  id: string;
  pantallaId: string | null;
  tipo: string;
  severidad: 'info' | 'aviso' | 'bloquea-entrega';
  mensaje: string;
  origen: string;
  resuelta: boolean;
  creadoEn: string;
  /** HU-0505 · Categoría (ortografia, longitud, accesibilidad…), sugerencia de IA-12 y ruta del texto. */
  categoria?: string | null;
  sugerencia?: string | null;
  ruta?: string | null;
}

/** HU-0701 · Narración de una pantalla: ACTUALIZADA se muestra como «Lista». */
/** HU-0703 · Respuesta de `POST /cursos/{id}/narraciones/regenerar`: la generación que se continúa. */
export interface Regeneracion {
  id: string;
  estado: Generacion['estado'];
  eventos: string;
  pendientes: number;
}

export interface Narracion {
  pantallaId: string;
  idioma: 'es' | 'en';
  texto?: string;
  duracionS?: number;
  origen: 'tts' | 'grabacion';
  voz?: string;
  estado: 'ACTUALIZADA' | 'DESACTUALIZADA' | 'GENERANDO' | 'ERROR';
  audioUrl?: string;
  /** HU-0702 · Marcas de boca calculadas del audio. */
  bocas?: unknown[];
  /** HU-0801 · WebVTT firmado. */
  subtitulosUrl?: string;
  /** HU-0704 · Origen grabacion: el material, la versión del audio y quién autorizó usarla y cuándo. */
  grabacion?: { materialId: string; recursoOrigenId?: string; version?: 'original' | 'limpio'; autorizadoPor: string; autorizadoEn: string };
}

/** HU-0704 · Un audio del cliente transcrito, con su versión limpia si se pidió. */
export interface AudioCliente {
  materialId: string;
  recursoId: string;
  nombre: string;
  duracionS: number | null;
  texto: string;
  url: string;
  limpieza: { estado: 'procesando' | 'listo' | 'error'; recursoId?: string; url?: string; error?: string } | null;
}

/** HU-0704 · Respuesta de usar o re-locutar la grabación. */
export interface ResultadoGrabacion {
  version: number;
  estado: 'GENERANDO' | 'DESACTUALIZADA';
  regenerando: string[];
  textoAnterior?: string;
}

/** HU-0502 · Resultado de editar o aprobar. */
export interface CambioResultado {
  version: number;
  /** HU-0503 · Lo que se regenera en cascada: `voz-es`, `boca` y `subtitulos-es`. */
  regenerando: string[];
  aprobadas?: string[];
  pendientes?: string[];
  estado?: string;
  /** HU-0903 · Los ids nuevos de los marcadores sumados al video y por qué se omitió alguno. */
  agregados?: string[];
  observaciones?: string[];
  /** HU-1002 · Pantallas nuevas o cambiadas por la corrección de la alineación: quedan en borrador. */
  pantallasPorRevisar?: PantallaAfectada[];
}

/** HU-0903 · Salida de IA-09 v2: los cambios de tema y los marcadores propuestos (ids provisionales «ia-N»). */
export interface PausasPropuestas {
  bloqueId: string;
  duracionMs: number;
  cambiosTema: { tiempoMs: number; tema: string }[];
  marcadores: MarcadorVideo[];
  observaciones: string[];
}

/** HU-1819 · Una palabra de la narración elegida por la IA (índice desde 0). */
export interface PalabraElegida { indice: number; palabra: string }
/** HU-1825 · Un paso de la línea de gestos del personaje (al señalar, `hacia` es el elemento al que apunta). */
export interface PasoGesto { gesto: string; s: number; hacia?: string; palabra?: number }
/** HU-1825 · La línea de gestos propuesta (IA-23): lo que eligió la IA y la línea con los segundos de la voz. */
export interface GestosPropuestos {
  personajeId: string;
  gestos: { gesto: string; palabra: PalabraElegida | null; hacia: string | null; motivo: string }[];
  linea: PasoGesto[];
}
/** HU-1819 · La animación propuesta (IA-22) y los ajustes que resultan, con los segundos de la voz. */
export interface AnimacionPropuesta {
  transicion: 'ninguna' | 'fundido' | 'deslizar' | 'zoom';
  elementos: { elementoId: string; orden: number; entrada: string; aparece: PalabraElegida | null; resaltar: PalabraElegida | null; motivo: string }[];
  ajustes: Record<string, { animacion: string; retardoS: number; anclaPalabra?: number; resaltarS?: number; resaltarPalabra?: number }>;
}

/** HU-0504 · Propuesta de la IA sobre una pantalla. `cambios` es el JSON Patch; las variantes van en `vistaPrevia`. */
export interface Propuesta {
  id: string;
  tipo: 'mas-visual' | 'menos-texto' | 'actividad' | 'variantes' | 'libre' | 'alineacion' | 'patron' | 'pausas-video' | 'animacion' | 'gestos' | 'video-corto';
  pantallaId: string | null;
  titulo: string;
  descripcion: string;
  cambios: OperacionPatch[];
  vistaPrevia?: { nombre: string; disposicion: string; patch: OperacionPatch[] }[];
  /** HU-1002 · Los cambios de la corrección de la alineación (tipo `alineacion`, del curso entero). */
  correcciones?: CambioCorreccion[];
  /** HU-1104 · El patrón propuesto por IA-14 (tipo `patron`, del curso entero). */
  patron?: PatronPropuesto;
  /** HU-0903 · Las pausas propuestas desde la transcripción (tipo `pausas-video`, de una pantalla). */
  pausas?: PausasPropuestas;
  /** HU-1819 · La animación propuesta por IA-22 (tipo `animacion`, de una pantalla). */
  animacion?: AnimacionPropuesta;
  /** HU-1825 · La línea de gestos propuesta por IA-23 (tipo `gestos`, de una pantalla con personaje). */
  gestos?: GestosPropuestos;
  /** HU-1901 · El guion del video corto propuesto por IA-24 (tipo `video-corto`, del curso entero; no se aplica). */
  videoCorto?: { duracionObjetivoS: number; plantilla?: PlantillaCorto; duracionS: number; guion: GuionCorto; motivos: Record<string, string> };
  versionBase: number;
  estado: 'PENDIENTE' | 'APLICADA' | 'DESCARTADA' | 'VENCIDA';
  costoUsd: number;
  creadoEn: string;
}

/** HU-0802 · Un texto del curso con su inglés y su estado (PNT-11). */
export interface Traduccion {
  id: string;
  ruta: string;
  pantallaId: string | null;
  es: string;
  en: string | null;
  estado: EstadoTraduccion;
  /** HU-0803 · Caracteres que caben en el componente; null si no ocupa espacio en pantalla. */
  limite: number | null;
  caracteres: number | null;
  /** HU-0803 · Versión corta de la IA para un texto en Desborde. */
  propuesta: string | null;
}
/** HU-0802 · Traducen y revisan todos los del equipo; el revisor del cliente solo ve. */
export const TRADUCEN: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR'];

/** Un trabajo de la cola (GET /trabajos/{id}). */
export interface TrabajoEstado {
  id: string;
  estado: EstadoTrabajo;
  error: string | null;
}

/** Error de la API con la forma { codigo, mensaje, detalles }. */
/** HU-1711 · Facturación de la organización (REQ-091, CP-153, PNT-40). */
export interface DatosFacturacionEntrada {
  razonSocial: string; ruc: string | null; direccion: string | null; correoFacturacion: string; tipoComprobantePreferido: 'FACTURA' | 'BOLETA';
  /** HU-1712 · DNI del comprador para la boleta. */
  dni: string | null;
}
export interface DatosFacturacionOrg extends DatosFacturacionEntrada { origen: 'PORTAL' | 'ALTA' }
export interface MedioPagoOrg { pasarela: string; ultimos4Digitos: string | null; editable: boolean; aviso: string | null }
export interface ComprobanteOrg {
  id: string; tipo: 'FACTURA' | 'BOLETA' | 'NOTA_CREDITO'; numeroCompleto: string; referencia: string | null; emitidoEn: string; moneda: 'PEN' | 'USD'; total: number;
  estado: EstadoComprobante; conPdf: boolean; conXml: boolean; conCdr: boolean;
}
export interface FacturacionOrg {
  plan: { nombre: string; ciclo: 'MENSUAL' | 'ANUAL'; precioPactadoSinIgv: number; moneda: 'PEN' | 'USD'; estado: EstadoSuscripcion; finPeriodo: string } | null;
  consumo: CuotaCapsulas; medioPago: MedioPagoOrg | null; datos: DatosFacturacionOrg; comprobantes: ComprobanteOrg[];
}

export class ErrorApi extends Error {
  readonly estado: number;
  readonly codigo: string;
  readonly detalles: Record<string, unknown>[];
  constructor(estado: number, codigo: string, mensaje: string, detalles: Record<string, unknown>[] = []) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

/** SUP-434 · Cómo va una subida: lo enviado (0 a 1) y el paso de verificación del tipo real en la API. */
export interface AvanceSubida {
  enviado: (fraccion: number) => void;
  verificando: () => void;
}

/** El PUT con XMLHttpRequest, que sí informa el avance del envío (fetch no lo hace). Devuelve el estado HTTP. */
function ponerConAvance(url: string, cabeceras: Record<string, string>, archivo: File, enviado: (fraccion: number) => void): Promise<number> {
  return new Promise((resolver, rechazar) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(cabeceras)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && e.total > 0) enviado(e.loaded / e.total); };
    xhr.onload = () => resolver(xhr.status);
    xhr.onerror = () => rechazar(new Error('red'));
    xhr.onabort = () => rechazar(new Error('cancelada'));
    xhr.send(archivo);
  });
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${ruta}`, {
      credentials: 'same-origin',
      ...opciones,
      headers: { 'Content-Type': 'application/json', ...opciones.headers },
    });
  } catch {
    throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.');
  }
  if (res.status === 204) return undefined as T;
  // Un 202 puede traer cuerpo (la generación aceptada) o venir vacío (el correo de recuperación).
  const cuerpo = (await res.json().catch(() => (res.status === 202 ? undefined : {}))) as { codigo?: string; mensaje?: string; detalles?: Record<string, unknown>[] };
  if (!res.ok) throw new ErrorApi(res.status, cuerpo.codigo ?? 'ERROR', cuerpo.mensaje ?? 'Ocurrió un error inesperado', cuerpo.detalles);
  return cuerpo as T;
}

const json = (datos: unknown, method = 'POST'): RequestInit => ({ method, body: JSON.stringify(datos) });

/** HU-2024 · El enlace público de un paquete: la página es /ver/{token}. */
export interface EnlaceMaterial { token: string; aperturas: number; creadoEn: string }

/** HU-1202 · Una exportación del curso (M12): queda ligada a la versión del curso que se exportó (RN-12-4). */
export interface Exportacion {
  id: string;
  cursoId: string;
  formato: string;
  perfilLms: PerfilExportacion;
  modoIdioma: string;
  versionCurso: number;
  estado: 'EN_COLA' | 'EN_CURSO' | 'COMPLETADO' | 'ERROR' | 'CANCELADO';
  bytes: number | null;
  informe: { errores: string[]; advertencias: string[]; recursosFaltantes?: string[]; idioma?: string; idiomas?: string[]; archivos?: number; lms?: string; insignias?: number; duracionS?: number; relacion?: string } | null;
  /** HU-1901 · Con VIDEO_CORTO: el formato del video. */
  relacion?: Relacion;
  motivo: string | null;
  nombreArchivo: string | null;
  /** HU-2024 · El enlace público, si está activo. */
  enlace?: EnlaceMaterial | null;
  /** Solo al pedir una exportación terminada: descarga firmada por 15 minutos. */
  descargaUrl: string | null;
  creadoEn: string;
}
export type PerfilExportacion = 'generico' | 'moodle' | 'blackboard' | 'chamilo' | 'canvas';
/** HU-1201 · Validar antes de exportar: solo `errores` impiden exportar; el peso nunca bloquea (RN-12-2). */
/** HU-1203 · Formatos que se exportan hoy: SCORM 1.2 y HTML autocontenido. HU-1815: SCORM 1.2 dinámico. HU-1816: video. */
export type FormatoExportacion = 'SCORM12' | 'SCORM12_DINAMICO' | 'HTML' | 'VIDEO';
/** HU-1815 · La publicación del SCORM dinámico de un curso, por modo de idioma. */
export interface PublicacionDinamica {
  id: string;
  modoIdioma: ModoIdiomaExportacion;
  versionCurso: number;
  activa: boolean;
  servidor: string;
  actualizadoEn: string;
}
/** HU-1205 · El kit de gamificación se exporta pero no se valida antes. */
export type FormatoPedido = FormatoExportacion | 'KIT_GAMIFICACION' | 'VIDEO_CORTO';
/** HU-0804 · Un idioma (el primero del curso) o español e inglés en el mismo paquete. */
export type ModoIdiomaExportacion = 'unico' | 'mismo-paquete';
export interface Validacion {
  formato: FormatoExportacion;
  errores: string[];
  advertencias: string[];
  pesoEstimadoMb: number;
  pesoEstimadoBytes: number;
  /** null en HTML: no hay LMS. */
  limiteMb: number | null;
  origenLimite: 'ficha' | 'referencia' | null;
  superaLimite: boolean;
  alternativas: string[];
  recursosPesados: { id: string; nombre: string; bytes: number }[];
  suspendDataCaracteres: number | null;
  pantallasTotal: number;
  pantallasSinAprobar: number;
  recursosFaltantes: string[];
  /** HU-1406 · null si ningún recurso es de IA (el paquete no lleva créditos). */
  creditos?: Creditos | null;
  /** HU-0804 · Idiomas del paquete validado y, en el bilingüe, cuántos textos tienen su inglés. */
  modoIdioma?: ModoIdiomaExportacion;
  textosIngles?: { traducidos: number; total: number } | null;
  /** HU-1001 · Objetivos con alertas de alineación (advierten, no bloquean). */
  objetivosSinAlinear?: number;
  /** HU-2017 · Lista de control del paquete (no bloquea). */
  listaControl?: { id: string; titulo: string; estado: 'ok' | 'falla' | 'no-aplica'; detalle: string; arreglo?: string }[];
  /** HU-1816 · Solo en VIDEO: duración estimada en segundos. */
  duracionS?: number | null;
}
/** HU-1204 · Ficha de compatibilidad del LMS de un cliente, con el informe del modo diagnóstico si se pegó. */
export interface FichaCompatibilidad {
  id: string;
  lmsNombre: string;
  lmsVersion: string | null;
  limiteSubidaMb: number | null;
  notas: string | null;
  resultadoDiagnostico: Record<string, unknown> | null;
  actualizadoEn: string;
}
export type FichaCompatibilidadEntrada = { lmsNombre: string; lmsVersion?: string; limiteSubidaMb?: number; notas?: string; resultadoDiagnostico?: Record<string, unknown> };
/** Exportan administración, diseño instruccional y producción (HU-1202). */
export const EXPORTAN: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'PRODUCTOR'];

/** HU-1001 · Informe de alineación pedagógica (PNT-18). */
export type InformeAlineacion = InformeAlineacionBase & { version: number };

/** HU-1103 · Patrón y reglas de navegación del curso (PNT-17), con el preferido del cliente de su kit de marca. */
export type PatronNavegacion = 'clasico' | 'historias' | 'vertical' | 'mapa' | 'hub' | 'ramificado' | 'inmersivo' | 'personalizado';
export type ModoNavegacion = 'libre' | 'condiciones' | 'secuencial';
export type Reanudar = 'preguntar' | 'automatica' | 'no';
/** HU-1104 · Patrón personalizado: un patrón base del catálogo con 5 opciones (las aplica el reproductor). */
export interface PatronPersonalizado {
  nombre: string;
  base: Exclude<PatronNavegacion, 'personalizado'>;
  progreso?: 'barra' | 'segmentos' | 'puntos' | 'porcentaje' | 'ninguno';
  avance?: 'botones' | 'deslizar-y-botones' | 'desplazar';
  menu?: 'temario' | 'mapa' | 'temas' | 'ninguno';
  marcador?: boolean;
  barra?: 'arriba' | 'abajo' | 'flotante' | 'ninguna';
  origen?: 'ia' | 'manual';
}
export type ModoPatron = 'recomendar' | 'crear';
/** HU-1104 · Lo que trae una propuesta `patron`: la navegación propuesta, el recomendado y la alternativa con su motivo. */
export interface PatronPropuesto {
  modo: ModoPatron;
  navegacion: { patron: PatronNavegacion; patronPersonalizado?: PatronPersonalizado };
  recomendado: { patron: PatronNavegacion; motivo: string };
  alternativa: { patron: PatronNavegacion; motivo: string };
  descripcion: string | null;
}
export interface Navegacion {
  version: number;
  patron: PatronNavegacion;
  patronPersonalizado?: PatronPersonalizado;
  modo?: ModoNavegacion;
  reanudar?: Reanudar;
  mostrar?: string[];
  /** ADR-029 · Saludar con el nombre que da el LMS. */
  narracionAutomatica?: boolean;
  saludarConNombre?: boolean;
  /** SUP-469 · Pedir el nombre al participante en la pantalla de entrada. */
  pedirNombre?: boolean;
  patronPreferido: PatronNavegacion | null;
  patronPreferidoDelCliente: boolean;
  hayKit: boolean;
  /** SUP-104 · Glosario del curso que muestra el reproductor. */
  glosario: TerminoGlosarioCurso[];
  /** SUP-445 · PDF del curso que el alumno descarga desde «Recursos». */
  descargables: DescargableCurso[];
}
export interface DescargableCurso { id: string; recursoId: string; titulo: { es?: string; en?: string }; nombre?: string }
export interface TerminoGlosarioCurso { id: string; termino: { es?: string; en?: string }; definicion: { es?: string; en?: string } }
export interface NavegacionCambio {
  version: number;
  patron?: PatronNavegacion;
  modo?: ModoNavegacion;
  reanudar?: Reanudar;
  mostrar?: string[];
  narracionAutomatica?: boolean;
  saludarConNombre?: boolean;
  pedirNombre?: boolean;
  patronPreferidoDelCliente?: boolean;
  glosario?: TerminoGlosarioCurso[];
  descargables?: Omit<DescargableCurso, 'nombre'>[];
}
/** Editan la navegación administración y diseño instruccional; diseño gráfico y producción solo ven (M14). */
export const EDITAN_NAVEGACION: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL'];

/** HU-1302 · Ven los costos de IA administración y diseño instruccional (solo lectura); la API lo vuelve a verificar. */
export const VEN_COSTOS: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL'];
export interface FiltroCostos { desde?: string; hasta?: string; clienteId?: string; proyectoId?: string }
export interface ResumenCostos {
  totalUsd: number;
  scormContados: number;
  promedioPorScormUsd: number;
  criterioPromedio: 'exportados' | 'con-gasto';
  porProyecto: { proyectoId: string; nombre: string; clienteId: string; cliente: string; llamadas: number; usd: number; exportado: boolean }[];
  porCliente: { clienteId: string; nombre: string; proyectosUsd: number; sinProyectoUsd: number; usd: number }[];
  porProveedorTarea: { proveedor: string; tarea: string; llamadas: number; usd: number }[];
}

/** HU-1303 · Parámetros de rentabilidad: los edita administración; diseño instruccional los ve y registra mediciones. */
export const EDITAN_PARAMETROS: Rol[] = ['ADMINISTRADOR'];
/** HU-1304 · Empresa › Conexiones IA y el medidor del mes: solo administración (la API responde 403 al resto). */
export const VEN_CONEXIONES: Rol[] = ['ADMINISTRADOR'];
/** HU-2010 · Música y efectos: administración la arma; diseño y producción ven las piezas aprobadas. */
export const VEN_BIBLIOTECA_AUDIO: Rol[] = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR'];

/** HU-2010 · Una pieza de la biblioteca de música y efectos, con su ficha. */
export interface PiezaAudio {
  id: string;
  tipo: 'MUSICA' | 'EFECTO';
  nombre: string;
  tono: string | null;
  uso: string | null;
  modelo: string;
  endpoint: string;
  prompt: string;
  duracionSeg: number;
  buclePerfecto: boolean;
  estado: 'GENERANDO' | 'PROPUESTA' | 'APROBADA' | 'DESCARTADA' | 'ERROR';
  motivo: string | null;
  requestId: string | null;
  costoUsd: number;
  url: string | null;
  aprobadaPor: string | null;
  aprobadaEn: string | null;
  creadoEn: string;
}
export interface PedidoPieza { tipo: 'MUSICA' | 'EFECTO'; modelo: string; tono?: string; uso?: string; detalle?: string; duracionSeg?: number }
/** HU-1403 · Empresa › Operación (errores, colas, etapas y copias de seguridad): solo administración. */
export const VEN_OPERACION: Rol[] = ['ADMINISTRADOR'];
/** HU-1501 · El grupo «Sitio web» es solo del superadmin de plataforma (ADR-011, CP-109). */
export const VEN_SITIO: Rol[] = ['SUPERADMIN'];

/** HU-1502 · Página del sitio comercial con su estado (RN-16-6). */
export interface PaginaSitio {
  id: string;
  ruta: string;
  idioma: 'es' | 'en';
  titulo: string;
  estado: 'BORRADOR' | 'PROGRAMADA' | 'PUBLICADA';
  publicarEn: string | null;
  publicadaEn: string | null;
  /** HU-1514 · `sector` en una landing por sector, con su nombre, portada, meta título y categoría inicial del blog. */
  tipo: 'general' | 'sector';
  sector: string | null;
  portada: { titulo: string; texto: string } | null;
  /** HU-1512 · Meta título de cualquier página (en una landing, obligatorio para publicar). */
  metaTitulo: string | null;
  blogCategoriaInicial: string | null;
  /** HU-1512 · SEO de la página (PNT-26). */
  metaDescripcion: string | null;
  canonical: string | null;
  indexar: boolean;
  datosEstructurados: 'WebPage' | 'FAQPage' | 'Product';
  creadoEn: string;
  actualizadoEn: string;
  /** HU-1512 · Al cambiar la ruta de una publicada: la redirección 301 creada y el aviso. */
  redireccion?: { id: string; desde: string; hacia: string };
  avisoRedireccion?: string;
  /** HU-1505 · Solo al publicar en pruebas: cuántos datos ficticios visibles hay (CP-117). */
  avisoFicticios?: number;
  /** HU-1507 · Si el cambio publicó o retiró la página: la versión del sitio que creó. */
  version?: number;
}
/** HU-1507 · Versión publicada del sitio (RN-16-5). */
export interface VersionSitio {
  numero: number;
  creadoEn: string;
  entorno: 'produccion' | 'pruebas';
  origen: 'publicacion' | 'pagina' | 'programada' | 'restauracion';
  restauradaDe: number | null;
  publicadoPor: { id: string; nombre: string } | null;
  paginas: number;
  /** HU-1508 · El HTML pre-renderizado de la versión (DA-08). */
  prerender: { estado: 'en_curso' | 'listo' | 'error'; en: string | null; error: string | null };
  avisoFicticios?: number;
}
/** HU-1509 · Ajustes del sitio (REQ-073, PNT-38). */
export interface AjustesSitio {
  dominio: string | null;
  nombre: string;
  logo: { archivo: string; mime: string } | null;
  favicon: { archivo: string; mime: string } | null;
  analitica: { ga4: string | null; gtm: string | null; metaPixel: string | null };
  /** HU-1606 · El aviso de cookies y la versión de la política; salen al sitio al publicar. */
  cookies: { visible: boolean; version: number };
  whatsapp: { visible: boolean; numero: string | null; mensaje: string | null };
  correoLeads: string | null;
  mantenimiento: { activo: boolean; mensaje: string | null; desde: string | null };
  /** HU-1510 · El sitio muestra el selector ES · EN; sale al sitio al publicar. */
  mostrarSelectorIdioma: boolean;
  actualizadoEn: string | null;
}
export interface CambiosAjustesSitio {
  dominio?: string | null;
  nombre?: string;
  analitica?: Partial<AjustesSitio['analitica']>;
  cookies?: { visible?: boolean; subirVersion?: boolean };
  whatsapp?: Partial<AjustesSitio['whatsapp']>;
  correoLeads?: string | null;
  mantenimiento?: { activo?: boolean; mensaje?: string | null };
  mostrarSelectorIdioma?: boolean;
}
/** HU-1511 · Sitio web › Blog (REQ-070, PNT-28): la conexión con WordPress y la copia de lectura. */
export interface CategoriaBlog { id: number; nombre: string; slug: string; orden: number; visible: boolean; articulos: number }
export interface ArticuloBlog {
  id: number; titulo: string; extracto: string; categorias: number[]; autor: string | null; fecha: string; enlace: string;
  /** «Editar en WordPress». */ editar: string;
  /** La imagen copiada, servida por el sitio (/s/_blog/…). */ imagen: string | null;
  visible: boolean;
}
export interface BlogSitio {
  url: string | null; frecuenciaMin: number; porPagina: number; mostrarImagen: boolean; mostrarAutor: boolean;
  sincronizadoEn: string | null; intentoEn: string | null; error: string | null;
  categorias: CategoriaBlog[]; articulos: ArticuloBlog[];
}
export interface CambiosBlogSitio { url?: string | null; frecuenciaMin?: number; porPagina?: number; mostrarImagen?: boolean; mostrarAutor?: boolean }
export interface ComprobacionDominio { dominio: string; ok: boolean; venceEn: string | null; emisor: string | null; error: string | null }
export interface VersionesSitio { entorno: 'produccion' | 'pruebas'; actual: number | null; pendientes: boolean; total: number; versiones: VersionSitio[] }
export interface ElementoVistaPrevia { datos: Record<string, string | number>; ficticio?: boolean }
export interface VistaPreviaPagina {
  estado: 'BORRADOR' | 'PROGRAMADA' | 'PUBLICADA';
  entorno: 'produccion' | 'pruebas';
  pagina: { ruta: string; idioma: string; titulo: string; publicadaEn: string | null; bloques: { tipo: string; ajustes: Record<string, unknown> | null; elementos?: ElementoVistaPrevia[] }[] };
  navegacion: { menu: { texto: string; ruta: string; externo: boolean }[]; pie: { titulo: string; enlaces: { texto: string; ruta: string; externo: boolean }[] }[] };
}
export type AccionPagina = 'borrador' | 'programar' | 'publicar';
export type PaginaSitioEntrada = { ruta: string; idioma: 'es' | 'en'; titulo: string } | { tipo: 'sector'; sector: string; idioma: 'es' | 'en' };
export interface PaginaSitioCambio {
  ruta?: string; titulo?: string; accion?: AccionPagina; publicarEn?: string;
  /** HU-1514 · Solo en una landing por sector. */
  sector?: string; portada?: { titulo: string; texto: string } | null; metaTitulo?: string | null; blogCategoriaInicial?: string | null;
  /** HU-1512 · SEO de cualquier página. */
  metaDescripcion?: string | null; canonical?: string | null; indexar?: boolean; datosEstructurados?: PaginaSitio['datosEstructurados'];
}
/** HU-1512 · Redirección 301 del sitio público (CP-124). */
export interface RedireccionSitio { id: string; desde: string; hacia: string; activa: boolean; creadoEn: string; actualizadoEn: string }
/** HU-1512 · Un problema de la revisión SEO (PNT-29). */
export interface ProblemaSeo {
  tipo: 'sin-descripcion' | 'titulo-largo' | 'descripcion-larga' | 'sin-indexar' | 'redireccion-sin-destino' | 'redireccion-tapada';
  severidad: 'alta' | 'media' | 'baja';
  titulo: string;
  detalle: string;
  paginaId?: string;
  redireccionId?: string;
}
/** HU-1512 · Sitio web › SEO (PNT-29). */
export interface SeoSitio { robotsExtra: string; robotsVistaPrevia: string; redirecciones: RedireccionSitio[]; problemas: ProblemaSeo[] }
/** HU-1513 · Sitio web › SEO para IA (PNT-30). */
export type EstadoMencionIa = 'sin_revisar' | 'si' | 'no';
export type AsistenteIaId = 'chatgpt' | 'claude' | 'gemini' | 'perplexity';
export interface PreguntaIa {
  id: string;
  pregunta: string;
  /** Lo marca el superadmin a mano; `revisadoEn` es la fecha de la última marca Sí o No. */
  menciones: Record<AsistenteIaId, { estado: EstadoMencionIa; revisadoEn: string | null }>;
  creadoEn: string;
  actualizadoEn: string;
}
/** Una propuesta de IA-19 (CP-127): una página nueva o una pregunta frecuente; solo se vuelve borrador. */
export interface PropuestaIaSitio {
  id: string;
  tipo: 'pagina' | 'pregunta';
  datos: { titulo?: string; ruta?: string; metaTitulo?: string; metaDescripcion?: string; pregunta?: string; respuesta?: string; pagina?: string; motivo: string };
  estado: 'pendiente' | 'borrador_creado' | 'descartada';
  /** La página en borrador o la pregunta oculta que creó «Crear borrador». */
  creadoId?: string;
  creadoEn: string;
}
/** HU-1601 · Un lead del sitio con la atribución de su primer contacto (PNT-34). */
/** HU-1603 · Un popup del sitio (PNT-31). */
export interface PopupSitio extends DatosPopup {
  id: string;
  orden: number;
  impresiones: number;
  conversiones: number;
  tasaConversion: number | null;
  actualizadoEn: string;
}

/** HU-1702 · Ventas › Planes (PNT-35): el plan con su precio anual efectivo (el propio o con el descuento). */
export interface PlanVenta extends DatosPlan {
  id: string;
  orden: number;
  ficticio: boolean;
  precioAnualEfectivo: number | null;
  /** HU-1704 · El anual en USD que se cobra (el propio o con el descuento); null sin precio en dólares. */
  precioAnualUsdEfectivo: number | null;
  /** HU-2003 · Topes internos de IA en USD (por curso y por clip de video); null = sin tope. */
  limiteIaCursoUsd: number | null;
  limiteIaVideoUsd: number | null;
  actualizadoEn: string;
}
export type EntradaPlan = Partial<DatosPlan> & { ficticio?: boolean; limiteIaCursoUsd?: number | null; limiteIaVideoUsd?: number | null };

/** HU-1704 · Ventas › Pasarelas (PNT-37): sin llaves ni secretos, solo los nombres de las variables que faltan. */
export interface PasarelaVenta {
  codigo: CodigoPasarela; nombre: string; visible: boolean; orden: number; modo: ModoPasarela; monedas: ('PEN' | 'USD')[];
  flujo: 'simulado' | 'redireccion' | 'formulario'; simulada: boolean; activa: boolean; variablesFaltantes: string[];
}
/** HU-1704 · Un cobro aprobado (sin datos de tarjeta, REQ-110). */
export interface CobroVenta {
  id: string; solicitudId: string | null; compraCapsulasId: string | null; cambioPlanId: string | null; concepto: 'SUSCRIPCION' | 'CAPSULAS' | 'CAMBIO_PLAN'; suscripcionId: string | null; razonSocial: string; correoAdmin: string; nombrePlan: string; monto: number; moneda: 'PEN' | 'USD'; pasarela: string;
  ultimos4Digitos: string | null; estado: 'APROBADO' | 'REEMBOLSADO'; motivoSinAlta: string | null; reembolsable: boolean; reembolsoId: string | null; reembolsadoEn: string | null; creadoEn: string;
}

/** HU-1707 · Un comprobante electrónico SUNAT (Ventas › Facturación, PNT-37). */
export type EstadoComprobante = 'PENDIENTE' | 'ACEPTADO' | 'OBSERVADO' | 'RECHAZADO';
export interface ComprobanteVenta {
  id: string; tipo: 'FACTURA' | 'BOLETA' | 'NOTA_CREDITO'; serie: string; numero: number; numeroCompleto: string; cobroId: string; referencia: string | null;
  ruc: string | null; dni: string | null; razonSocial: string; direccion: string | null; correoFacturacion: string; moneda: 'PEN' | 'USD'; baseSinIgv: number; igv: number; total: number;
  detraccion: number | null; estado: EstadoComprobante; motivo: string | null; proveedor: string; ambiente: string; conArchivos: boolean; conCdr: boolean; reenviable: boolean;
  intentos: number; emitidoEn: string; correoEnviadoEn: string | null;
}
export interface ReceptorComprobante { ruc: string | null; dni?: string | null; razonSocial: string; direccion: string | null; correoFacturacion: string }
/** HU-1707 · Los datos fiscales del emisor. Los secretos del OSE viven en variables de entorno, nunca aquí. */
export interface DatosFiscalesVenta {
  rucEmisor: string | null; razonSocialEmisor: string; direccionEmisor: string; serieFactura: string; serieBoleta: string; serieNotaFactura: string; serieNotaBoleta: string;
  proveedor: string; ambiente: 'pruebas' | 'produccion'; detraccionActiva: boolean; detraccionTasa: number; detraccionUmbralPen: number;
  /** HU-1712 · Ubigeo y anexo del emisor; cuenta de detracciones y código SPOT (los pide Mifact). */
  ubigeoEmisor: string; codigoAnexo: string; cuentaDetraccion: string; codigoDetraccion: string;
}
export interface DatosFiscalesConProveedores extends DatosFiscalesVenta {
  proveedores: { codigo: string; nombre: string; disponible: boolean }[]; actualizadoEn: string;
}

/** HU-1705 · La cuota de cápsulas de la ventana mensual y la compra de adicionales (REQ-085, CP-146). */
export interface OfertaAdicional { unitario: number; igv: number; total: number; moneda: 'PEN' | 'USD'; disponible: boolean }
export interface CuotaCapsulas {
  ilimitada: boolean; ventanaInicio: string; ventanaFin: string; incluidas: number | null; adicionales: number; usadas: number; disponibles: number | null;
  oferta: OfertaAdicional | null; puedeComprar: boolean; planes: string;
  /** HU-1706 · La suscripción terminó: cuota 0 y sin adicionales. */
  cancelada: boolean;
}
export type PagoCompra =
  | { tipo: 'simulado' }
  | { tipo: 'redireccion'; url: string; referencia?: string }
  | { tipo: 'formulario'; llavePublica: string; montoCentimos: number; moneda: 'PEN' | 'USD'; descripcion: string };
export interface CompraCapsulas {
  id: string; estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA'; cantidad: number; subtotal: number; igv: number; total: number; moneda: 'PEN' | 'USD'; pasarela: string;
  motivoRechazo: string | null; pago?: PagoCompra; cuota: CuotaCapsulas;
}

/** HU-1706 · La suscripción de la organización: cambio de plan con prorrateo y cancelación (REQ-086, CP-147). */
export interface PlanBreve { slug: string; nombre: string; capsulasMes: number | null }
export interface PlanOpcion extends PlanBreve { precioCiclo: number | null; actual: boolean; tipo: 'SUBIDA' | 'BAJADA' | null }
export type EstadoSuscripcion = 'ACTIVA' | 'PAGO_PENDIENTE' | 'SUSPENDIDA' | 'CANCELADA';
export interface SuscripcionOrg {
  plan: PlanBreve; ciclo: 'MENSUAL' | 'ANUAL'; precioPactadoSinIgv: number; moneda: 'PEN' | 'USD'; estado: EstadoSuscripcion; inicioPeriodo: string; finPeriodo: string;
  cancelarAlFin: boolean; canceladaEn: string | null; planProgramado: PlanBreve | null; planes: PlanOpcion[]; pagoDisponible: boolean; renovacion: Renovacion | null;
  /** HU-1709 · El cupón del alta, mientras le queden renovaciones con descuento. */
  descuento?: { codigo: string; porcentaje: number; ciclosRestantes: number | null } | null;
}
/** HU-1708 · Cobranza y suspensión (REQ-088, CP-150, RN-18-8, PNT-36). */
export interface Renovacion {
  id: string; estado: 'PENDIENTE' | 'APROBADA' | 'VENCIDA'; plan: PlanBreve; periodoInicio: string; periodoFin: string; montoSinIgv: number; igv: number; total: number;
  moneda: 'PEN' | 'USD'; pasarela: string; intentos: number; proximoIntento: string | null; suspensionEn: string; motivoRechazo: string | null;
  /** HU-1709 · El porcentaje del cupón aplicado (null = sin descuento) y el descuento sin IGV. */
  porcentajeDescuento?: number | null; descuentoSinIgv?: number;
}
/** HU-1709 · Cupones y convenios (REQ-089, CP-151, PNT-37). */
export type EstadoCupon = 'ACTIVO' | 'PROGRAMADO' | 'VENCIDO' | 'AGOTADO' | 'OCULTO';
export interface CuponEntrada {
  codigo: string; nombre: string; tipo: 'CAMPANA' | 'CONVENIO'; porcentaje: number; ciclosDescuento: number | null; vigenciaDesde: string | null; vigenciaHasta: string | null;
  limiteUsos: number | null; planesPermitidos: string[]; dominiosCorreo: string[]; visible: boolean; orden: number;
}
export interface CuponVenta extends CuponEntrada { id: string; usos: number; beneficio: string; estado: EstadoCupon }
/** HU-1710 · El panel de ingresos de Ventas › Planes (REQ-090, PNT-35). Montos sin IGV; soles y dólares por separado. */
export interface IngresoMoneda { moneda: 'PEN' | 'USD'; mrr: number; enRiesgo: number; activas: number; arpu: number }
export interface ResumenIngresosMes { mes: string; inicio: string; corte: string; monedas: IngresoMoneda[]; activas: number; vigentesAlInicio: number; canceladas: number; tasaCancelacion: number }
export interface PanelIngresos { actual: ResumenIngresosMes; anterior: ResumenIngresosMes; variacionCancelacion: number }
export interface PagoRenovacion { renovacion: Renovacion; pago?: PagoCompra; suscripcion: SuscripcionOrg }
export interface Cobranza {
  estado: 'AL_DIA' | 'PAGO_PENDIENTE' | 'SUSPENDIDA'; total: number | null; moneda: 'PEN' | 'USD' | null; finPeriodo: string | null; suspensionEn: string | null; puedePagar: boolean; regularizar: string;
}
/** HU-1801 · Configuración › Llaves: el estado de cada llave, nunca su valor. */
export interface EstadoLlave {
  variable: string; etiqueta: string; formato?: string; origen: 'boveda' | 'entorno' | null; guardadaEn: string | null; guardadaPor: string | null;
  prueba: { en: string; ok: boolean; mensaje: string } | null;
}
export interface ServicioLlaves { codigo: string; nombre: string; enlace: string; probar: boolean; llaves: EstadoLlave[] }
export interface SeccionLlaves { codigo: string; nombre: string; servicios: ServicioLlaves[] }
export interface Llaves { boveda: { disponible: boolean; modo: 'kms' | 'clave' | 'desarrollo' | null }; secciones: SeccionLlaves[] }
export interface PruebaLlaves { ok: boolean; modo: 'simulado' | 'real'; mensaje: string }

/** SUP-367 · Configuración › Superadmins: quién administra la plataforma (sin clave ni secreto). */
export interface Superadmin { id: string; email: string; nombre: string; activo: boolean; claveCreada: boolean; segundoFactor: boolean; ultimoIngreso: string | null; creadoEn: string; actual: boolean }

/** SUP-365 · Usuarios de prueba: Ventas › Pruebas del superadmin y el medidor de la organización. */
export interface PruebaVenta {
  id: string; organizacionId: string; organizacion: string; correo: string; nombre: string; rol: Exclude<Rol, 'SUPERADMIN'>; dias: number; capsulas: number; usadas: number;
  permiteDescarga: boolean; estado: 'ACTIVA' | 'VENCIDA' | 'CONVERTIDA'; diasRestantes: number; iniciaEn: string; venceEn: string; ingreso: boolean;
}
export interface PruebaOrg { prueba: (EstadoPruebaPublico & { planes: string }) | null }
export interface SuscripcionVenta {
  id: string; organizacion: { id: string; nombre: string }; plan: PlanBreve; ciclo: 'MENSUAL' | 'ANUAL'; estado: EstadoSuscripcion; finPeriodo: string; pasarela: string;
  ultimos4Digitos: string | null; renovacion: Renovacion | null; reintentable: boolean;
}
export interface CambioPlan {
  id: string | null; tipo: 'SUBIDA' | 'BAJADA'; estado: 'VISTA_PREVIA' | 'PROGRAMADO' | 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'; planOrigen: PlanBreve; planDestino: PlanBreve;
  ciclo: 'MENSUAL' | 'ANUAL'; precioNuevoSinIgv: number; diasRestantes: number; diasPeriodo: number; diferenciaSinIgv: number; igv: number; total: number; moneda: 'PEN' | 'USD';
  rigeDesde: string; pasarela: string | null; motivoRechazo: string | null; pago?: PagoCompra; suscripcion: SuscripcionOrg;
}

/** HU-1605 · Captación › Agendamiento (PNT-33). */
export interface TipoReunion { id: string; nombreEs: string; nombreEn: string; minutos: number; asesorIds: string[]; visible: boolean; orden: number; ficticio: boolean }
export interface AsesorAgenda { id: string; nombre: string; correo: string; enlaceVideollamada: string; visible: boolean; ficticio: boolean; citasProximas: number }
export interface Agenda { ajustes: AjustesAgenda; feriados: Feriado[]; tipos: TipoReunion[]; asesores: AsesorAgenda[] }
export interface CitaAgenda {
  id: string; inicio: string; fin: string; fecha: string; hora: string; estado: EstadoCita; tipoId: string; tipo: string; asesorId: string; asesor: string;
  nombre: string; correo: string; empresa: string | null; lms: string | null; idioma: 'es' | 'en'; leadId: string | null; canceladaPor: 'visitante' | 'superadmin' | null;
  invitacionEnviadaEn: string | null; recordatorio24hEnviadoEn: string | null; recordatorio1hEnviadoEn: string | null; creadoEn: string;
}
export interface FiltroCitas { estado?: EstadoCita | ''; desde?: string; hasta?: string }
export type EntradaTipo = Partial<Pick<TipoReunion, 'nombreEs' | 'nombreEn' | 'minutos' | 'asesorIds' | 'visible' | 'ficticio'>>;
export type EntradaAsesor = Partial<Pick<AsesorAgenda, 'nombre' | 'correo' | 'enlaceVideollamada' | 'visible' | 'ficticio'>>;

/** HU-1604 · Captación › Chatbot (PNT-32). */
export interface AjustesChatbotWeb { nombre: string; saludoEs: string; saludoEn: string; tono: TonoChatbot; objetivo: ObjetivoChatbot; horarioInicio: string; horarioFin: string; diasAtencion: number[]; visible: boolean }
export interface RapidaChat { id: string; textoEs: string; textoEn: string; accion: AccionRapida; visible: boolean; orden: number; ficticio: boolean }
export interface FuenteChatWeb { id: string; titulo: string; contenido: string; idioma: 'es' | 'en'; visible: boolean; actualizadoEn: string }
export interface Chatbot {
  ajustes: AjustesChatbotWeb; horario: string; enHorario: boolean; rapidas: RapidaChat[]; fuentes: FuenteChatWeb[];
  base: { paginasEs: number; paginasEn: number; preguntasEs: number; preguntasEn: number };
}
export interface MensajeConversacion { de: 'visitante' | 'bot'; texto: string; en: string; fuentes?: string[]; acciones?: AccionRapida[] }
export interface Conversacion { id: string; idioma: 'es' | 'en'; resultado: ResultadoConversacion; mensajes: MensajeConversacion[]; creadoEn: string; actualizadoEn: string; expiraEn: string }
export interface Conversaciones { conversaciones: Conversacion[]; total: number; porResultado: Partial<Record<ResultadoConversacion, number>> }
export type EntradaRapida = Partial<Pick<RapidaChat, 'textoEs' | 'textoEn' | 'accion' | 'visible' | 'ficticio'>>;
export type EntradaFuente = Partial<Pick<FuenteChatWeb, 'titulo' | 'contenido' | 'idioma' | 'visible'>>;

/** SUP-237 · Lo que se borró a pedido del titular. */
export interface TitularEliminado {
  lead: boolean;
  citas: number;
  citasCanceladas: number;
  crm: { tipo: string; idExterno: string | null }[];
}

export interface LeadSitio {
  id: string; correo: string; nombre: string; empresa: string | null; mensaje: string | null;
  origen: string; via: string; paginaEntrada: string; paginaFormulario: string | null;
  utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; utmTerm: string | null; utmContent: string | null;
  referente: string | null; idioma: 'es' | 'en'; etapa: string; consentimiento: boolean; consentimientoEn: string | null;
  totalContactos: number; historialContactos: { en: string; via: string; pagina: string; mensaje?: string }[]; creadoEn: string; actualizadoEn: string;
  /** HU-1602 · La columna «CRM»: el resumen y el envío a cada conexión activa. */
  crm: CrmLead;
}
export interface EnvioCrm { tipo: string; estado: 'pendiente' | 'enviado' | 'error' | string; intentos: number; motivo: string | null; enviadoEn: string | null }
export interface CrmLead { estado: 'sincronizado' | 'pendiente' | 'error' | 'sin_envio'; texto: string; envios: EnvioCrm[] }
/** HU-1602 · Una conexión de Leads y CRM (HubSpot, Pipedrive, Zoho o el webhook firmado). */
export interface ConexionCrm {
  tipo: 'hubspot' | 'pipedrive' | 'zoho' | 'webhook'; nombre: string; descripcion: string; activa: boolean; configurada: boolean; faltan: string[];
  mapeo: Record<string, string> | null; mapeoPorDefecto: Record<string, string> | null; url: string | null; secreto: string | null; actualizadoEn: string | null;
}
export interface EstadoCrm { conexiones: ConexionCrm[]; campos: { campo: string; etiqueta: string }[]; cabeceraFirma: string; toleranciaSegundos: number }
export interface CambioCrm { tipo: ConexionCrm['tipo']; activa?: boolean; mapeo?: Record<string, string>; url?: string | null }
export interface ListaLeads { leads: LeadSitio[]; total: number; pagina: number; porPagina: number }
export interface FiltroLeads { origen?: string; etapa?: string }
const consultaLeads = (f: FiltroLeads & { pagina?: number; porPagina?: number }) => {
  const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));
  return q.size ? `?${q}` : '';
};

/** HU-1601 · El CSV de los leads con los filtros aplicados, como archivo para descargar. */
async function exportarLeads(f: FiltroLeads): Promise<{ archivo: Blob; nombre: string }> {
  let res: Response;
  try {
    res = await fetch(`/api/v1/captacion/leads/exportar.csv${consultaLeads(f)}`, { credentials: 'same-origin' });
  } catch {
    throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.');
  }
  if (!res.ok) {
    const cuerpo = (await res.json().catch(() => ({}))) as { codigo?: string; mensaje?: string };
    throw new ErrorApi(res.status, cuerpo.codigo ?? 'ERROR', cuerpo.mensaje ?? 'No se pudo exportar el CSV');
  }
  const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'leads.csv';
  return { archivo: await res.blob(), nombre };
}

export interface SeoIaSitio {
  llmsTxt: string;
  rastreadores: { nombre: string; permitido: boolean }[];
  asistentes: { id: AsistenteIaId; nombre: string }[];
  preguntas: PreguntaIa[];
  propuestas: PropuestaIaSitio[];
  paginasFaq: { conFaq: number; publicadas: number };
}
export interface PropuestasPedidas { nuevas: number; observaciones: string[]; propuestas: PropuestaIaSitio[]; trabajoId: string }
/** HU-1504 · Elemento de contenido del sitio (cifras, testimonios, logos…). Nace oculto (RN-16-2). */
export interface ElementoSitio {
  id: string;
  coleccion: string;
  /** HU-1510 · Idioma del elemento; cada idioma tiene su orden. */
  idioma: 'es' | 'en';
  orden: number;
  visible: boolean;
  /** HU-1505 · Dato inventado: si está visible, bloquea publicar en producción (RN-16-3). */
  ficticio: boolean;
  datos: Record<string, string | number>;
  creadoEn: string;
  actualizadoEn: string;
}
/** HU-1505 · Ficticios visibles del sitio y el entorno (RN-16-3). */
export interface FicticiosSitio { entorno: 'produccion' | 'pruebas'; ficticios: ElementoSitio[] }
/** HU-1506 · Enlace del menú, columna del pie (sin padre) o enlace de una columna del pie. Nace oculto (RN-16-2). */
export interface EnlaceSitio {
  id: string;
  zona: 'menu' | 'pie';
  padreId: string | null;
  /** HU-1510 · Idioma del enlace; cada idioma tiene su menú y su pie. */
  idioma: 'es' | 'en';
  texto: string;
  ruta: string | null;
  externo: boolean;
  orden: number;
  visible: boolean;
  creadoEn: string;
  actualizadoEn: string;
}
export type ColumnaPieSitio = EnlaceSitio & { enlaces: EnlaceSitio[] };
export interface NavegacionSitio { menu: EnlaceSitio[]; pie: ColumnaPieSitio[] }
export interface EnlaceSitioEntrada { zona: 'menu' | 'pie'; padreId?: string; idioma?: 'es' | 'en'; texto: string; ruta?: string }
/** HU-1503 · Bloque de una página del sitio (REQ-066). Nace oculto (RN-16-2). */
export interface BloqueSitio {
  id: string;
  paginaId: string;
  tipo: string;
  orden: number;
  visible: boolean;
  ajustes: Record<string, unknown> | null;
  creadoEn: string;
  actualizadoEn: string;
}
export type { Operacion };
export interface ConexionIA {
  tarea: 'TEXTO' | 'PANTALLAS' | 'TRADUCCION' | 'CALIDAD' | 'VOZ' | 'IMAGEN' | 'BOCA' | 'TRANSCRIPCION' | 'AVATAR';
  nombre: string; proveedor: string; modelo: string;
  opciones: { proveedor: string; nombre: string; proximamente?: boolean; modelos?: string[] }[];
  modelos: string[]; fijo: boolean; voces: { es?: string; en?: string } | null; claveConfigurada: boolean;
  costoEstimadoScormUsd: number; gastoMesUsd: number; limiteGastoMensualUsd: number | null; limiteAlcanzado: boolean;
  configurada: boolean; actualizadoEn: string | null;
  /** Cierre 4.4 · Con qué se trabajó en el mes (puede no ser lo elegido: la voz del kit manda). */
  usadoMes?: { proveedor: string; modelo: string; trabajos: number; costoUsd: number }[];
  /** CP-413 · Solo en Ilustraciones: el proveedor lo elige cada kit. */
  porKit?: { proveedor: string; clientes: string[] }[] | null;
}
export interface ConexionesIA { mes: string; modo: 'simulado' | 'real'; gastoMesUsd: number; limiteTotalUsd: number | null; conexiones: ConexionIA[] }
export interface ConexionEntrada { proveedor?: string; modelo?: string; voces?: { es?: string; en?: string }; limiteGastoMensualUsd?: number | null }
export interface PruebaConexion { ok: boolean; modo: 'simulado' | 'real'; proveedor: string; modelo: string; mensaje: string; latenciaMs: number }
export type ParametrosGuardados = ParametrosNegocio & { ejemplo: boolean; actualizadoEn: string | null };
export interface MedicionHoras {
  id: string; proyectoRef: string; proyectoId: string | null; escenario: 'hoy' | 'generador'; etapa: string; horas: number;
  notas: string | null; registradoPor: string | null; creadoEn: string;
}
export interface MedicionEntrada { proyectoRef?: string; proyectoId?: string; escenario: string; etapa: string; horas: number; notas?: string }

/** HU-1607 · Resumen del sitio (REQ-080, PNT-24): las cifras de `GET /sitio/resumen`. */
export type PeriodoResumen = '7d' | '30d' | '90d';
export interface IndicadorResumen { actual: number; anterior: number; variacion: number | null }
export interface ResumenSitio {
  periodo: PeriodoResumen; desde: string; hasta: string;
  indicadores: { visitas: IndicadorResumen; leads: IndicadorResumen; demos: IndicadorResumen; suscripciones: IndicadorResumen | null };
  serie: { dia: string; visitas: number; leads: number; demos: number }[];
  origenes: { origen: string; etiqueta: string; leads: number; porcentaje: number }[];
  paginas: { ruta: string; visitas: number; leads: number; conversion: number }[];
  proximasDemos: { id: string; inicio: string; fecha: string; hora: string; nombre: string; empresa: string | null; tipo: string; asesor: string; estado: string }[];
}

/** El PDF, el XML o el CDR de un comprobante como archivo (con la sesión): el nombre viene de Content-Disposition. */
export type FormatoComprobante = 'pdf' | 'xml' | 'cdr';
async function archivo(ruta: string, formato: FormatoComprobante): Promise<{ archivo: Blob; nombre: string }> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${ruta}`, { credentials: 'same-origin' });
  } catch {
    throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.');
  }
  if (!res.ok) {
    const cuerpo = (await res.json().catch(() => ({}))) as { codigo?: string; mensaje?: string };
    throw new ErrorApi(res.status, cuerpo.codigo ?? 'ERROR', cuerpo.mensaje ?? 'No se pudo descargar el archivo');
  }
  const nombre = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `comprobante.${formato === 'pdf' ? 'pdf' : 'xml'}`;
  return { archivo: await res.blob(), nombre };
}

/** HU-1515 · Respuesta de `ingresar` para el superadmin: falta el código de su aplicación autenticadora. */
export interface Desafio {
  segundoFactor: 'verificar' | 'configurar';
  expira: string;
}

export interface ConfiguracionSegundoFactor {
  secreto: string;
  uri: string;
  qrSvg: string;
}

export const api = {
  yo: () => pedir<Usuario>('/yo'),
  ingresar: (email: string, clave: string) => pedir<{ usuario: Usuario; expira: string } | Desafio>('/auth/ingresar', json({ email, clave })),
  // HU-1515 · Segundo factor del superadmin.
  estadoSegundoFactor: () => pedir<{ segundoFactor: Desafio['segundoFactor']; email: string }>('/auth/segundo-factor'),
  configurarSegundoFactor: () => pedir<ConfiguracionSegundoFactor>('/auth/segundo-factor/configurar', { method: 'POST' }),
  confirmarSegundoFactor: (codigo: string) => pedir<{ usuario: Usuario; expira: string; codigosRecuperacion: string[] }>('/auth/segundo-factor/confirmar', json({ codigo })),
  verificarSegundoFactor: (entrada: { codigo: string } | { codigoRecuperacion: string }) =>
    pedir<{ usuario: Usuario; expira: string; codigosRestantes?: number }>('/auth/segundo-factor', json(entrada)),
  salir: () => pedir<void>('/auth/salir', { method: 'POST' }),
  pedirClave: (email: string) => pedir<void>('/auth/clave/olvido', json({ email })),
  crearClave: (token: string, clave: string) => pedir<void>('/auth/clave/restablecer', json({ token, clave })),
  costos: (f: FiltroCostos = {}) => {
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
    return pedir<ResumenCostos>(`/costos${q ? `?${q}` : ''}`);
  },
  conexionesIA: () => pedir<ConexionesIA>('/conexiones-ia'),
  // HU-2010 · Biblioteca de música y efectos.
  bibliotecaAudio: (tipo?: 'MUSICA' | 'EFECTO') => pedir<{ piezas: PiezaAudio[]; puedeAdministrar: boolean }>(`/biblioteca-audio${tipo ? `?tipo=${tipo}` : ''}`),
  generarPiezaAudio: (pedido: PedidoPieza) => pedir<PiezaAudio>('/biblioteca-audio', json(pedido)),
  aprobarPiezaAudio: (id: string, datos: { buclePerfecto?: boolean; nombre?: string } = {}) => pedir<PiezaAudio>(`/biblioteca-audio/${id}/aprobar`, json(datos)),
  descartarPiezaAudio: (id: string, motivo?: string) => pedir<PiezaAudio>(`/biblioteca-audio/${id}/descartar`, json(motivo ? { motivo } : {})),
  operacion: () => pedir<Operacion>('/operacion'),
  paginasSitio: () => pedir<PaginaSitio[]>('/sitio/paginas'),
  crearPaginaSitio: (datos: PaginaSitioEntrada) => pedir<PaginaSitio>('/sitio/paginas', json(datos)),
  cambiarPaginaSitio: (id: string, datos: PaginaSitioCambio) => pedir<PaginaSitio>(`/sitio/paginas/${id}`, json(datos, 'PATCH')),
  borrarPaginaSitio: (id: string) => pedir<void>(`/sitio/paginas/${id}`, { method: 'DELETE' }),
  elementosSitio: (coleccion: string, idioma: 'es' | 'en' = 'es') => pedir<ElementoSitio[]>(`/sitio/elementos?coleccion=${encodeURIComponent(coleccion)}&idioma=${idioma}`),
  agregarElemento: (coleccion: string, datos: Record<string, string | number>, idioma: 'es' | 'en' = 'es') => pedir<ElementoSitio>('/sitio/elementos', json({ coleccion, datos, idioma })),
  cambiarElemento: (id: string, cambio: { datos?: Record<string, string | number>; visible?: boolean; ficticio?: boolean }) => pedir<ElementoSitio>(`/sitio/elementos/${id}`, json(cambio, 'PATCH')),
  ordenarElementos: (coleccion: string, orden: string[], idioma: 'es' | 'en' = 'es') => pedir<ElementoSitio[]>('/sitio/elementos', json({ coleccion, idioma, orden }, 'PATCH')),
  borrarElemento: (id: string) => pedir<void>(`/sitio/elementos/${id}`, { method: 'DELETE' }),
  ficticiosSitio: () => pedir<FicticiosSitio>('/sitio/ficticios'),
  ocultarFicticios: () => pedir<FicticiosSitio & { ocultados: number }>('/sitio/ficticios/ocultar', { method: 'POST' }),
  publicarSitio: () => pedir<VersionSitio>('/sitio/publicar', { method: 'POST' }),
  versionesSitio: () => pedir<VersionesSitio>('/sitio/versiones'),
  ajustesSitio: () => pedir<AjustesSitio>('/sitio/ajustes'),
  /** HU-1607 · Sitio web › Resumen (PNT-24, CP-138). */
  resumenSitio: (periodo: PeriodoResumen) => pedir<ResumenSitio>(`/sitio/resumen?periodo=${periodo}`),
  guardarAjustesSitio: (cambios: CambiosAjustesSitio) => pedir<AjustesSitio>('/sitio/ajustes', json(cambios, 'PATCH')),
  subirMarcaSitio: (tipo: 'logo' | 'favicon', archivo: File) => pedir<AjustesSitio>(`/sitio/ajustes/marca/${tipo}`, { method: 'PUT', body: archivo, headers: { 'Content-Type': archivo.type } }),
  quitarMarcaSitio: (tipo: 'logo' | 'favicon') => pedir<AjustesSitio>(`/sitio/ajustes/marca/${tipo}`, { method: 'DELETE' }),
  correoPruebaSitio: () => pedir<{ para: string }>('/sitio/ajustes/correo-prueba', { method: 'POST' }),
  comprobarDominioSitio: () => pedir<ComprobacionDominio>('/sitio/ajustes/dominio/comprobar', { method: 'POST' }),
  seoSitio: () => pedir<SeoSitio>('/sitio/seo'),
  guardarRobotsSitio: (robotsExtra: string) => pedir<SeoSitio>('/sitio/seo', json({ robotsExtra }, 'PATCH')),
  crearRedireccion: (datos: { desde: string; hacia: string; activa?: boolean }) => pedir<RedireccionSitio>('/sitio/seo/redirecciones', json(datos)),
  cambiarRedireccion: (id: string, cambio: { desde?: string; hacia?: string; activa?: boolean }) => pedir<RedireccionSitio>(`/sitio/seo/redirecciones/${id}`, json(cambio, 'PATCH')),
  borrarRedireccion: (id: string) => pedir<void>(`/sitio/seo/redirecciones/${id}`, { method: 'DELETE' }),
  // HU-1601 · Captación › Leads y CRM (PNT-34).
  leads: (f: FiltroLeads & { pagina?: number; porPagina?: number } = {}) => pedir<ListaLeads>(`/captacion/leads${consultaLeads(f)}`),
  cambiarEtapaLead: (id: string, etapa: string) => pedir<LeadSitio>(`/captacion/leads/${id}`, json({ etapa }, 'PATCH')),
  exportarLeads,
  // HU-1602 · Conexiones con CRM y webhook firmado (PNT-34).
  crm: () => pedir<EstadoCrm>('/captacion/crm'),
  cambiarCrm: (c: CambioCrm) => pedir<EstadoCrm>('/captacion/crm', json(c, 'PATCH')),
  regenerarSecretoCrm: () => pedir<EstadoCrm>('/captacion/crm/webhook/secreto', { method: 'POST' }),
  probarCrm: (tipo: ConexionCrm['tipo']) => pedir<{ ok: boolean; mensaje: string }>(`/captacion/crm/${tipo}/probar`, { method: 'POST' }),
  eliminarTitular: (correo: string, motivo: string) => pedir<TitularEliminado>('/captacion/leads/eliminar-titular', json({ correo, motivo })),
  sincronizarLead: (id: string) => pedir<{ encolados: string[] }>(`/captacion/leads/${id}/sincronizar`, { method: 'POST' }),
  // HU-1603 · Captación › Popups (PNT-31).
  popups: () => pedir<{ popups: PopupSitio[] }>('/captacion/popups'),
  crearPopup: (d: Partial<DatosPopup>) => pedir<PopupSitio>('/captacion/popups', json(d)),
  cambiarPopup: (id: string, d: Partial<DatosPopup>) => pedir<PopupSitio>(`/captacion/popups/${id}`, json(d, 'PATCH')),
  borrarPopup: (id: string) => pedir<void>(`/captacion/popups/${id}`, { method: 'DELETE' }),
  ordenarPopups: (ids: string[]) => pedir<{ popups: PopupSitio[] }>('/captacion/popups/orden', json({ ids }, 'PUT')),
  reiniciarPopup: (id: string) => pedir<PopupSitio>(`/captacion/popups/${id}/reiniciar`, { method: 'POST' }),
  // HU-1702 · Ventas › Planes (PNT-35).
  planes: () => pedir<{ planes: PlanVenta[]; ajustes: AjustesPlanes }>('/ventas/planes'),
  crearPlan: (d: EntradaPlan) => pedir<PlanVenta>('/ventas/planes', json(d)),
  cambiarPlan: (id: string, d: EntradaPlan) => pedir<PlanVenta>(`/ventas/planes/${id}`, json(d, 'PATCH')),
  ordenarPlanes: (ids: string[]) => pedir<{ planes: PlanVenta[]; ajustes: AjustesPlanes }>('/ventas/planes/orden', json({ ids }, 'PUT')),
  guardarAjustesPlanes: (a: AjustesPlanes) => pedir<AjustesPlanes>('/ventas/planes/ajustes', json(a, 'PUT')),
  // HU-1704 · Ventas › Pasarelas y cobros
  pasarelas: () => pedir<{ pasarelas: PasarelaVenta[] }>('/ventas/pasarelas'),
  cambiarPasarela: (codigo: CodigoPasarela, d: Partial<Pick<PasarelaVenta, 'nombre' | 'visible' | 'modo'>>) => pedir<PasarelaVenta>(`/ventas/pasarelas/${codigo}`, json(d, 'PATCH')),
  ordenarPasarelas: (codigos: CodigoPasarela[]) => pedir<{ pasarelas: PasarelaVenta[] }>('/ventas/pasarelas/orden', json({ codigos }, 'PUT')),
  cobros: (sinAlta?: boolean) => pedir<{ cobros: CobroVenta[] }>(`/ventas/cobros${sinAlta === undefined ? '' : `?sinAlta=${sinAlta}`}`),
  reembolsarCobro: (id: string) => pedir<CobroVenta>(`/ventas/cobros/${id}/reembolsar`, { method: 'POST' }),
  // HU-1707 · Ventas › Facturación
  comprobantes: (estado?: EstadoComprobante) => pedir<{ comprobantes: ComprobanteVenta[] }>(`/ventas/comprobantes${estado ? `?estado=${estado}` : ''}`),
  reenviarComprobante: (id: string, r: ReceptorComprobante) => pedir<ComprobanteVenta>(`/ventas/comprobantes/${id}/reenviar`, json(r)),
  /** El PDF o el XML como archivo (con la sesión): el nombre viene de Content-Disposition. */
  archivoComprobante: (id: string, formato: FormatoComprobante) => archivo(`/ventas/comprobantes/${id}/${formato}`, formato),
  // HU-1711 · Facturación de la organización (PNT-40), solo el administrador.
  facturacionOrg: () => pedir<FacturacionOrg>('/organizacion/facturacion'),
  guardarDatosFacturacion: (d: DatosFacturacionEntrada) => pedir<DatosFacturacionOrg>('/organizacion/facturacion/datos', json(d, 'PUT')),
  cambiarMedioPago: (tarjeta: string) => pedir<MedioPagoOrg>('/organizacion/facturacion/medio-pago', json({ tarjeta })),
  archivoComprobanteOrg: (id: string, formato: FormatoComprobante) => archivo(`/organizacion/comprobantes/${id}/${formato}`, formato),
  datosFiscales: () => pedir<DatosFiscalesConProveedores>('/ventas/datos-fiscales'),
  guardarDatosFiscales: (d: DatosFiscalesVenta) => pedir<DatosFiscalesConProveedores>('/ventas/datos-fiscales', json(d, 'PUT')),
  cupones: () => pedir<{ cupones: CuponVenta[] }>('/ventas/cupones'),
  ingresos: (mes: string) => pedir<PanelIngresos>(`/ventas/ingresos?mes=${encodeURIComponent(mes)}`),
  crearCupon: (d: CuponEntrada) => pedir<CuponVenta>('/ventas/cupones', json(d)),
  editarCupon: (id: string, d: Partial<CuponEntrada>) => pedir<CuponVenta>(`/ventas/cupones/${id}`, json(d, 'PATCH')),
  cuota: () => pedir<CuotaCapsulas>('/organizacion/cuota'),
  comprarCapsulas: (cantidad: number) => pedir<CompraCapsulas>('/organizacion/cuota/adicionales', json({ cantidad })),
  compraCapsulas: (id: string) => pedir<CompraCapsulas>(`/organizacion/cuota/adicionales/${id}`),
  pagarPruebaCompra: (id: string, tarjeta: string) => pedir<CompraCapsulas>(`/organizacion/cuota/adicionales/${id}/pago-prueba`, json({ tarjeta })),
  tokenCompra: (id: string, token: string) => pedir<CompraCapsulas>(`/organizacion/cuota/adicionales/${id}/token`, json({ token })),
  // HU-1706 · Plan y suscripción
  suscripcion: () => pedir<SuscripcionOrg>('/organizacion/suscripcion'),
  cambiarDePlan: (plan: string, confirmar: boolean) => pedir<CambioPlan>('/organizacion/suscripcion/cambio', json({ plan, confirmar })),
  cambioPlan: (id: string) => pedir<CambioPlan>(`/organizacion/suscripcion/cambios/${id}`),
  pagarPruebaCambio: (id: string, tarjeta: string) => pedir<CambioPlan>(`/organizacion/suscripcion/cambios/${id}/pago-prueba`, json({ tarjeta })),
  tokenCambio: (id: string, token: string) => pedir<CambioPlan>(`/organizacion/suscripcion/cambios/${id}/token`, json({ token })),
  cancelarSuscripcion: () => pedir<SuscripcionOrg>('/organizacion/suscripcion/cancelar', { method: 'POST' }),
  reanudarSuscripcion: () => pedir<SuscripcionOrg>('/organizacion/suscripcion/reanudar', { method: 'POST' }),
  // SUP-365 · Usuarios de prueba
  pruebas: () => pedir<{ pruebas: PruebaVenta[] }>('/ventas/pruebas'),
  invitarPrueba: (d: InvitacionPrueba) => pedir<PruebaVenta>('/ventas/pruebas', json(d)),
  extenderPrueba: (id: string, dias: number) => pedir<PruebaVenta>(`/ventas/pruebas/${id}/extender`, json({ dias })),
  // HU-1801 · Configuración › Llaves (solo el superadmin).
  llaves: () => pedir<Llaves>('/configuracion/llaves'),
  guardarLlave: (variable: string, valor: string) => pedir<void>(`/configuracion/llaves/${encodeURIComponent(variable)}`, json({ valor }, 'PUT')),
  eliminarLlave: (variable: string) => pedir<void>(`/configuracion/llaves/${encodeURIComponent(variable)}`, { method: 'DELETE' }),
  probarLlaves: (servicio: string) => pedir<PruebaLlaves>(`/configuracion/llaves/servicios/${encodeURIComponent(servicio)}/probar`, { method: 'POST' }),
  // SUP-367 · Configuración › Superadmins (solo el superadmin).
  superadmins: () => pedir<Superadmin[]>('/configuracion/superadmins'),
  invitarSuperadmin: (datos: { email: string; nombre: string }) => pedir<Superadmin>('/configuracion/superadmins', json(datos)),
  reenviarInvitacionSuperadmin: (id: string) => pedir<void>(`/configuracion/superadmins/${id}/invitacion`, { method: 'POST' }),
  activarSuperadmin: (id: string, activo: boolean) => pedir<Superadmin>(`/configuracion/superadmins/${id}`, json({ activo }, 'PATCH')),
  pruebaOrg: () => pedir<PruebaOrg>('/organizacion/prueba'),
  // HU-1708 · Cobranza y suspensión
  cobranza: () => pedir<Cobranza>('/organizacion/cobranza'),
  pagarRenovacion: () => pedir<PagoRenovacion>('/organizacion/suscripcion/renovacion/pago', { method: 'POST' }),
  pagarPruebaRenovacion: (tarjeta: string) => pedir<PagoRenovacion>('/organizacion/suscripcion/renovacion/pago-prueba', json({ tarjeta })),
  tokenRenovacion: (token: string) => pedir<PagoRenovacion>('/organizacion/suscripcion/renovacion/token', json({ token })),
  suscripcionesVentas: (estado?: EstadoSuscripcion) => pedir<{ suscripciones: SuscripcionVenta[] }>(`/ventas/suscripciones${estado ? `?estado=${estado}` : ''}`),
  reintentarRenovacion: (id: string) => pedir<{ suscripcion: SuscripcionVenta; encolado: boolean }>(`/ventas/suscripciones/${id}/reintentar`, { method: 'POST' }),
  // HU-1605 · Captación › Agendamiento (PNT-33).
  agenda: () => pedir<Agenda>('/captacion/agenda'),
  cambiarAjustesAgenda: (c: Partial<AjustesAgenda>) => pedir<AjustesAgenda>('/captacion/agenda', json(c, 'PATCH')),
  crearTipoReunion: (d: EntradaTipo) => pedir<TipoReunion>('/captacion/agenda/tipos', json(d)),
  cambiarTipoReunion: (id: string, d: EntradaTipo) => pedir<TipoReunion>(`/captacion/agenda/tipos/${id}`, json(d, 'PATCH')),
  borrarTipoReunion: (id: string) => pedir<void>(`/captacion/agenda/tipos/${id}`, { method: 'DELETE' }),
  ordenarTiposReunion: (ids: string[]) => pedir<TipoReunion[]>('/captacion/agenda/tipos/orden', json({ ids }, 'PUT')),
  crearAsesor: (d: EntradaAsesor) => pedir<AsesorAgenda>('/captacion/agenda/asesores', json(d)),
  cambiarAsesor: (id: string, d: EntradaAsesor) => pedir<AsesorAgenda>(`/captacion/agenda/asesores/${id}`, json(d, 'PATCH')),
  borrarAsesor: (id: string) => pedir<void>(`/captacion/agenda/asesores/${id}`, { method: 'DELETE' }),
  citas: (f: FiltroCitas = {}) => {
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    return pedir<{ citas: CitaAgenda[]; total: number }>(`/captacion/agenda/citas${q.size ? `?${q}` : ''}`);
  },
  cambiarCita: (id: string, estado: 'cancelada' | 'realizada' | 'no_asistio') => pedir<CitaAgenda>(`/captacion/agenda/citas/${id}`, json({ estado }, 'PATCH')),
  chatbot: () => pedir<Chatbot>('/captacion/chatbot'),
  cambiarChatbot: (c: Partial<AjustesChatbotWeb>) => pedir<AjustesChatbotWeb>('/captacion/chatbot', json(c, 'PATCH')),
  crearRapida: (d: EntradaRapida) => pedir<RapidaChat>('/captacion/chatbot/rapidas', json(d)),
  cambiarRapida: (id: string, d: EntradaRapida) => pedir<RapidaChat>(`/captacion/chatbot/rapidas/${id}`, json(d, 'PATCH')),
  borrarRapida: (id: string) => pedir<void>(`/captacion/chatbot/rapidas/${id}`, { method: 'DELETE' }),
  ordenarRapidas: (ids: string[]) => pedir<RapidaChat[]>('/captacion/chatbot/rapidas/orden', json({ ids }, 'PUT')),
  crearFuente: (d: EntradaFuente) => pedir<FuenteChatWeb>('/captacion/chatbot/fuentes', json(d)),
  cambiarFuente: (id: string, d: EntradaFuente) => pedir<FuenteChatWeb>(`/captacion/chatbot/fuentes/${id}`, json(d, 'PATCH')),
  borrarFuente: (id: string) => pedir<void>(`/captacion/chatbot/fuentes/${id}`, { method: 'DELETE' }),
  conversaciones: (resultado?: ResultadoConversacion | '') => pedir<Conversaciones>(`/captacion/chatbot/conversaciones${resultado ? `?resultado=${resultado}` : ''}`),
  seoIaSitio: () => pedir<SeoIaSitio>('/sitio/seo-ia'),
  guardarSeoIaSitio: (cambios: { llmsTxt?: string; rastreadores?: Record<string, boolean> }) => pedir<SeoIaSitio>('/sitio/seo-ia', json(cambios, 'PATCH')),
  crearPreguntaIa: (pregunta: string) => pedir<PreguntaIa>('/sitio/seo-ia/preguntas', json({ pregunta })),
  cambiarPreguntaIa: (id: string, cambio: { pregunta?: string; menciones?: Partial<Record<AsistenteIaId, EstadoMencionIa>> }) => pedir<PreguntaIa>(`/sitio/seo-ia/preguntas/${id}`, json(cambio, 'PATCH')),
  borrarPreguntaIa: (id: string) => pedir<void>(`/sitio/seo-ia/preguntas/${id}`, { method: 'DELETE' }),
  proponerContenidoIa: () => pedir<PropuestasPedidas>('/sitio/seo-ia/proponer', { method: 'POST' }),
  crearBorradorPropuestaIa: (id: string) => pedir<PropuestaIaSitio>(`/sitio/seo-ia/propuestas/${id}/borrador`, { method: 'POST' }),
  descartarPropuestaIa: (id: string) => pedir<PropuestaIaSitio>(`/sitio/seo-ia/propuestas/${id}/descartar`, { method: 'POST' }),
  blogSitio: () => pedir<BlogSitio>('/sitio/blog'),
  guardarBlogSitio: (cambios: CambiosBlogSitio) => pedir<BlogSitio>('/sitio/blog', json(cambios, 'PATCH')),
  sincronizarBlog: () => pedir<{ encolado: boolean }>('/sitio/blog/sincronizar', { method: 'POST' }),
  ordenarCategoriasBlog: (orden: number[]) => pedir<BlogSitio>('/sitio/blog/categorias', json({ orden }, 'PATCH')),
  mostrarCategoriaBlog: (id: number, visible: boolean) => pedir<BlogSitio>(`/sitio/blog/categorias/${id}`, json({ visible }, 'PATCH')),
  mostrarArticuloBlog: (id: number, visible: boolean) => pedir<BlogSitio>(`/sitio/blog/articulos/${id}`, json({ visible }, 'PATCH')),
  restaurarVersionSitio: (numero: number) => pedir<VersionSitio>(`/sitio/versiones/${numero}/restaurar`, { method: 'POST' }),
  vistaPreviaPagina: (paginaId: string) => pedir<VistaPreviaPagina>(`/sitio/paginas/${paginaId}/vista-previa`),
  navegacionSitio: (idioma: 'es' | 'en' = 'es') => pedir<NavegacionSitio>(`/sitio/navegacion?idioma=${idioma}`),
  agregarEnlace: (datos: EnlaceSitioEntrada) => pedir<EnlaceSitio>('/sitio/navegacion', json(datos)),
  cambiarEnlace: (id: string, cambio: { texto?: string; ruta?: string | null; visible?: boolean }) => pedir<EnlaceSitio>(`/sitio/navegacion/${id}`, json(cambio, 'PATCH')),
  ordenarEnlaces: (zona: 'menu' | 'pie', padreId: string | null, orden: string[], idioma: 'es' | 'en' = 'es') => pedir<EnlaceSitio[]>('/sitio/navegacion', json({ zona, ...(padreId ? { padreId } : {}), idioma, orden }, 'PATCH')),
  borrarEnlace: (id: string) => pedir<void>(`/sitio/navegacion/${id}`, { method: 'DELETE' }),
  bloquesPagina: (paginaId: string) => pedir<BloqueSitio[]>(`/sitio/paginas/${paginaId}/bloques`),
  agregarBloque: (paginaId: string, tipo: string) => pedir<BloqueSitio>(`/sitio/paginas/${paginaId}/bloques`, json({ tipo })),
  ordenarBloques: (paginaId: string, orden: string[]) => pedir<BloqueSitio[]>(`/sitio/paginas/${paginaId}/bloques`, json({ orden }, 'PATCH')),
  mostrarBloque: (paginaId: string, bloqueId: string, visible: boolean) => pedir<BloqueSitio>(`/sitio/paginas/${paginaId}/bloques/${bloqueId}`, json({ visible }, 'PATCH')),
  borrarBloque: (paginaId: string, bloqueId: string) => pedir<void>(`/sitio/paginas/${paginaId}/bloques/${bloqueId}`, { method: 'DELETE' }),
  respaldar: () => pedir<{ encolado: boolean }>('/operacion/respaldar', { method: 'POST' }),
  guardarConexionIA: (tarea: ConexionIA['tarea'], datos: ConexionEntrada) => pedir<ConexionIA>(`/conexiones-ia/${tarea.toLowerCase()}`, json(datos, 'PUT')),
  probarConexionIA: (tarea: ConexionIA['tarea']) => pedir<PruebaConexion>(`/conexiones-ia/${tarea.toLowerCase()}/probar`, { method: 'POST' }),
  parametrosNegocio: () => pedir<ParametrosGuardados>('/negocio/parametros'),
  guardarParametrosNegocio: (datos: ParametrosNegocio) => pedir<ParametrosGuardados>('/negocio/parametros', json(datos, 'PUT')),
  mediciones: () => pedir<MedicionHoras[]>('/negocio/mediciones'),
  registrarMedicion: (datos: MedicionEntrada) => pedir<MedicionHoras>('/negocio/mediciones', json(datos)),
  borrarMedicion: (id: string) => pedir<void>(`/negocio/mediciones/${id}`, { method: 'DELETE' }),
  clientes: (buscar = '') => pedir<Cliente[]>(`/clientes${buscar ? `?buscar=${encodeURIComponent(buscar)}` : ''}`),
  cliente: (id: string) => pedir<Cliente>(`/clientes/${id}`),
  crearCliente: (datos: ClienteEntrada) => pedir<Cliente>('/clientes', json(datos)),
  editarCliente: (id: string, datos: Partial<ClienteEntrada>) => pedir<Cliente>(`/clientes/${id}`, json(datos, 'PATCH')),
  narraciones: (cursoId: string, idioma: 'es' | 'en' = 'es') => pedir<Narracion[]>(`/cursos/${cursoId}/narraciones?idioma=${idioma}`),
  /** HU-0704 · Audio del cliente: listar, usar como narración (RN-07-4), limpiar ruido y re-locutar con la voz del kit. */
  audiosCliente: (cursoId: string) => pedir<AudioCliente[]>(`/cursos/${cursoId}/audios-cliente`),
  usarGrabacion: (cursoId: string, pantallaId: string, datos: { materialId: string; autorizado: boolean; usarLimpio?: boolean; version: number }) =>
    pedir<ResultadoGrabacion>(`/cursos/${cursoId}/narraciones/${pantallaId}/grabacion`, json(datos)),
  relocutar: (cursoId: string, pantallaId: string, datos: { materialId: string; version: number }) => pedir<ResultadoGrabacion>(`/cursos/${cursoId}/narraciones/${pantallaId}/relocutar`, json(datos)),
  limpiarAudio: (materialId: string) => pedir<{ estado: 'procesando' | 'listo' }>(`/materiales/${materialId}/limpiar`, { method: 'POST' }),
  regenerarNarraciones: (cursoId: string, datos: { pantallaIds?: string[]; soloDesactualizadas?: boolean; idiomas?: ('es' | 'en')[] } = {}) =>
    pedir<Regeneracion>(`/cursos/${cursoId}/narraciones/regenerar`, json(datos)),
  comentarios: (cursoId: string) => pedir<Comentario[]>(`/cursos/${cursoId}/comentarios`),
  comentar: (cursoId: string, pantallaId: string, texto: string) => pedir<Comentario>(`/cursos/${cursoId}/comentarios`, json({ pantallaId, texto })),
  resolverComentario: (id: string, resuelto: boolean) => pedir<Comentario>(`/comentarios/${id}`, json({ resuelto }, 'PATCH')),
  observaciones: (cursoId: string) => pedir<Observacion[]>(`/cursos/${cursoId}/observaciones?resuelta=false`),
  /** HU-0505 · «✦ Revisar con IA» (IA-12) y descartar una observación de la IA. */
  controlCalidad: (cursoId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/control-calidad`, { method: 'POST' }),
  descartarObservacion: (id: string) => pedir<Observacion>(`/observaciones/${id}`, json({ resuelta: true }, 'PATCH')),
  /** HU-1001 · Matriz de alineación (sin IA) y cambio del nivel de Bloom de un objetivo, una pantalla o una pregunta. */
  alineacion: (cursoId: string) => pedir<InformeAlineacion>(`/cursos/${cursoId}/alineacion`),
  cambiarAlineacion: (cursoId: string, datos: { version: number; objetivos?: { id: string; nivelBloom: NivelBloom }[]; elementos?: { pantallaId: string; preguntaId?: string; nivelBloom: NivelBloom }[] }) =>
    pedir<InformeAlineacion>(`/cursos/${cursoId}/alineacion`, json(datos, 'PATCH')),
  /** HU-1103 · Patrón y reglas de navegación; guardar crea una versión del curso (409 si otra persona guardó antes). */
  navegacion: (cursoId: string) => pedir<Navegacion>(`/cursos/${cursoId}/navegacion`),
  guardarNavegacion: (cursoId: string, datos: NavegacionCambio) => pedir<Navegacion>(`/cursos/${cursoId}/navegacion`, json(datos, 'PUT')),
  editarPantalla: (cursoId: string, pantallaId: string, datos: { version: number; titulo?: TextoI18n; textos?: Record<string, TextoI18n>; narracion?: TextoI18n; ajustes?: Record<string, AjusteElemento | null>; disposicion?: string; extras?: ElementoExtra[]; disparadores?: Disparador[]; imagenes?: Record<string, string>; marcadores?: Record<string, unknown[]>; reglasVideo?: Record<string, { impedirAdelantar: boolean; porcentajeMinimo?: number }>; motivo?: 'deshacer' | 'rehacer' }) =>
    pedir<CambioResultado>(`/cursos/${cursoId}/pantallas/${pantallaId}`, json(datos, 'PATCH')),
  aprobarPantalla: (cursoId: string, pantallaId: string) => pedir<CambioResultado>(`/cursos/${cursoId}/pantallas/${pantallaId}/aprobar`, { method: 'POST' }),
  // HU-0504 · Propuestas de la IA y Deshacer.
  pedirPropuesta: (cursoId: string, datos: { tipo: Propuesta['tipo']; pantallaId: string; pedido?: string }) =>
    pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json(datos)),
  propuestas: (cursoId: string) => pedir<Propuesta[]>(`/cursos/${cursoId}/propuestas`),
  // HU-1002 · «✦ Proponer correcciones» de la alineación (IA-17, curso entero).
  /** HU-1104 · «✦ Recomendar» (modo recomendar) o «✦ Crear con IA» (modo crear, con la descripción). */
  pedirPatron: (cursoId: string, datos: { modo: ModoPatron; descripcion?: string }) =>
    pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json({ tipo: 'patron', ...datos })),
  pedirCorreccion: (cursoId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json({ tipo: 'alineacion' })),
  aplicarPropuesta: (id: string, varianteIndice?: number) => pedir<CambioResultado>(`/propuestas/${id}/aplicar`, json(varianteIndice === undefined ? {} : { varianteIndice })),
  /** HU-0903 · «✦ Proponer pausas desde la transcripción» (IA-09, de la pantalla con video) y aplicar las elegidas. */
  /** HU-1819 · «✦ Animar con intención»: encola IA-22 sobre la pantalla (necesita voz en español). */
  /** HU-1825 · «✦ Gestos según la narración»: encola IA-23 sobre la pantalla (necesita personaje y voz en español). */
  /** HU-1901 · «✦ Proponer guion» del video corto para redes: encola IA-24 con la duración pedida. */
  pedirVideoCorto: (cursoId: string, duracionObjetivoS: number, plantilla: PlantillaCorto = 'libre') => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json({ tipo: 'video-corto', duracionObjetivoS, plantilla })),
  pedirGestos: (cursoId: string, pantallaId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json({ tipo: 'gestos', pantallaId })),
  pedirAnimacion: (cursoId: string, pantallaId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json({ tipo: 'animacion', pantallaId })),
  pedirPausas: (cursoId: string, pantallaId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/propuestas`, json({ tipo: 'pausas-video', pantallaId })),
  aplicarPausas: (id: string, marcadorIds: string[]) => pedir<CambioResultado>(`/propuestas/${id}/aplicar`, json({ marcadorIds })),
  descartarPropuesta: (id: string) => pedir<void>(`/propuestas/${id}/descartar`, { method: 'POST' }),
  restaurarVersion: (cursoId: string, version: number) => pedir<{ version: number }>(`/cursos/${cursoId}/versiones/${version}/restaurar`, { method: 'POST' }),
  trabajo: (id: string) => pedir<TrabajoEstado>(`/trabajos/${id}`),
  aprobarSinObservaciones: (cursoId: string) => pedir<CambioResultado>(`/cursos/${cursoId}/pantallas/aprobar`, json({ soloSinObservaciones: true })),
  curso: (proyectoId: string) => pedir<Curso>(`/proyectos/${proyectoId}/curso`),
  // HU-0802 · Idiomas (PNT-11).
  traducciones: (cursoId: string, estado?: EstadoTraduccion) => pedir<Traduccion[]>(`/cursos/${cursoId}/traducciones${estado ? `?estado=${estado}` : ''}`),
  traducir: (cursoId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/cursos/${cursoId}/traducciones/traducir`, { method: 'POST' }),
  cambiarTraduccion: (id: string, datos: { en?: string; estado?: 'REVISADA' }) => pedir<Traduccion>(`/traducciones/${id}`, json(datos, 'PATCH')),
  /** SUP-436 · Marca como revisado todo lo traducido por la IA (los Desbordes y lo Pendiente no cambian). */
  revisarTodasTraducciones: (cursoId: string) =>
    pedir<{ revisadas: number; desbordes: number; pendientes: number }>(`/cursos/${cursoId}/traducciones/revisar-todo`, { method: 'POST' }),
  exportar: (cursoId: string, datos: { formato: FormatoPedido; perfilLms: PerfilExportacion; modoIdioma?: ModoIdiomaExportacion; videoCorto?: { relacion: Relacion; guion: GuionCorto; confirmaCostoUsd?: number }; musica?: { piezaId: string | null } }) => pedir<Exportacion>(`/cursos/${cursoId}/exportaciones`, json(datos)),
  validar: (cursoId: string, datos: { formato: FormatoExportacion; perfilLms: PerfilExportacion; modoIdioma?: ModoIdiomaExportacion }) => pedir<Validacion>(`/cursos/${cursoId}/validar`, json(datos)),
  exportaciones: (cursoId: string) => pedir<Exportacion[]>(`/cursos/${cursoId}/exportaciones`),
  exportacion: (id: string) => pedir<Exportacion>(`/exportaciones/${id}`),
  // HU-2024 · Enlace público del material.
  exportacionPorHuella: (sha256: string) => pedir<Exportacion>(`/exportaciones?huella=${sha256}`),
  compartirMaterial: (id: string) => pedir<EnlaceMaterial>(`/exportaciones/${id}/enlace`, { method: 'POST' }),
  dejarDeCompartir: (id: string) => pedir<void>(`/exportaciones/${id}/enlace`, { method: 'DELETE' }),
  materialPublico: (token: string) => pedir<{ titulo: string; bytes: number; paqueteUrl: string }>(`/material-publico/${encodeURIComponent(token)}`),
  // HU-1815 · Publicaciones del SCORM dinámico.
  publicaciones: (cursoId: string) => pedir<PublicacionDinamica[]>(`/cursos/${cursoId}/publicaciones`),
  cambiarPublicacion: (id: string, activa: boolean) => pedir<PublicacionDinamica>(`/publicaciones/${id}`, json({ activa }, 'PATCH')),
  kit: (clienteId: string) => pedir<Kit>(`/clientes/${clienteId}/kit`),
  guardarKit: (clienteId: string, datos: KitEntrada) => pedir<Kit>(`/clientes/${clienteId}/kit`, json(datos, 'PUT')),
  /** HU-2001 (ADR-026) · Nivel de calidad del cliente. */
  guardarNivelCalidad: (clienteId: string, nivel: NivelCalidad, version: number) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/nivel-calidad`, json({ nivel, version }, 'PUT')),
  /** HU-2004 (ADR-025) · Referencias de estilo para Nano Banana Pro. */
  guardarReferenciasEstilo: (clienteId: string, referencias: ReferenciaEstilo[], version: number) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/referencias-estilo`, json({ referencias, version }, 'PUT')),
  /** HU-2012 (ADR-025) · El personaje propio del cliente; null lo quita. */
  guardarPersonajeCliente: (clienteId: string, personaje: PersonajeKit | null, version: number) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/personaje-cliente`, json({ personaje, version }, 'PUT')),
  fichaPersonaje: (clienteId: string) => pedir<{ ficha: FichaPersonaje | null }>(`/clientes/${clienteId}/kit/personaje-cliente/ficha`),
  generarFichaPersonaje: (clienteId: string) => pedir<FichaPersonaje>(`/clientes/${clienteId}/kit/personaje-cliente/ficha`, { method: 'POST' }),
  aprobarFichaPersonaje: (clienteId: string, fichaId: string) => pedir<FichaPersonaje>(`/clientes/${clienteId}/kit/personaje-cliente/ficha/${fichaId}/aprobar`, { method: 'POST' }),
  /** ADR-031 · La toma sobre verde de la ficha aprobada, para el clip «solo el personaje». */
  // ADR-032 · Los 8 cuadros del personaje animado; `soloFallidos` rehace los que no quedaron listos.
  animacionFichaPersonaje: (clienteId: string, fichaId: string, soloFallidos = false) => pedir<FichaPersonaje>(`/clientes/${clienteId}/kit/personaje-cliente/ficha/${fichaId}/animacion${soloFallidos ? '?soloFallidos=true' : ''}`, { method: 'POST' }),
  tomaVerdeFichaPersonaje: (clienteId: string, fichaId: string) => pedir<FichaPersonaje>(`/clientes/${clienteId}/kit/personaje-cliente/ficha/${fichaId}/toma-verde`, { method: 'POST' }),
  /** HU-2016 (ADR-025) · Voces diseñadas del kit. */
  vocesDisenadas: (clienteId: string) => pedir<VozDisenada[]>(`/clientes/${clienteId}/kit/voces-disenadas`),
  disenarVoz: (clienteId: string, datos: { nombre: string; descripcion: string; texto: string }) =>
    pedir<VozDisenada>(`/clientes/${clienteId}/kit/voces-disenadas`, json(datos)),
  usarVozDisenada: (clienteId: string, vozId: string, datos: { idioma: 'es' | 'en'; version: number }) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/voces-disenadas/${vozId}/usar`, json(datos)),
  /** HU-2015 (ADR-025) · Clips hablados del personaje por pantalla. */
  clipsAvatar: (cursoId: string) => pedir<ClipsAvatar>(`/cursos/${cursoId}/clips-avatar`),
  pedirClipAvatar: (cursoId: string, datos: { pantallaId: string; confirmarCosto?: boolean }) =>
    pedir<ClipAvatar>(`/cursos/${cursoId}/clips-avatar`, json(datos)),
  /** HU-2025 (ADR-037) · Movimiento de las ilustraciones. */
  movimientos: (cursoId: string) => pedir<Movimientos>(`/cursos/${cursoId}/movimientos`),
  pedirMovimiento: (cursoId: string, datos: { pantallaId: string; bloqueId: string; indicacion?: string; confirmarCosto: boolean }) =>
    pedir<Movimiento>(`/cursos/${cursoId}/movimientos`, json(datos)),
  quitarMovimiento: (cursoId: string, pantallaId: string, bloqueId: string) =>
    pedir<{ version: number }>(`/cursos/${cursoId}/movimientos/${encodeURIComponent(pantallaId)}/${encodeURIComponent(bloqueId)}`, { method: 'DELETE' }),
  /** ADR-027 · Los clips de todas las pantallas narradas que no tienen uno, con el costo total confirmado. */
  pedirClipsTodas: (cursoId: string, datos: { idioma?: 'es' | 'en'; confirmarCosto: boolean }) =>
    pedir<{ pedidos: number; costoEstimadoUsd: number; clips: ClipAvatar[] }>(`/cursos/${cursoId}/clips-avatar/todas`, json(datos)),
  /** ADR-028 (entrega 2) · Escenas generadas con IA desde la dirección de arte del kit. */
  escenasIa: (clienteId: string) => pedir<EscenasIaRespuesta>(`/clientes/${clienteId}/kit/escenas-ia`),
  generarEscenaIa: (clienteId: string, pedido: Pick<EscenaIa, 'descripcion' | 'zona' | 'personaje'>) => pedir<EscenaIa>(`/clientes/${clienteId}/kit/escenas-ia`, json(pedido)),
  descartarEscenaIa: (clienteId: string, escenaId: string) => pedir<void>(`/clientes/${clienteId}/kit/escenas-ia/${escenaId}`, { method: 'DELETE' }),
  /** ADR-028 · Escenas de fondo de las pantallas del kit. */
  guardarEscenas: (clienteId: string, escenas: EscenaKit[], version: number) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/escenas`, json({ escenas, version }, 'PUT')),
  /** ADR-027 · Modo del personaje del kit y zona del contenido. */
  guardarModoPersonaje: (clienteId: string, datos: ModoPersonajeKit & { version: number }) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/modo-personaje`, json(datos, 'PUT')),
  guardarDireccionArte: (clienteId: string, direccion: DireccionArte | null, version: number) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/direccion-arte`, json({ direccion, version }, 'PUT')),
  // HU-0206 · Kit propuesto desde un curso anterior (ZIP) o un manual de marca (PDF).
  extraerKit: (clienteId: string, recursoId: string) => pedir<{ id: string; estado: EstadoTrabajo }>(`/clientes/${clienteId}/kit/extraer`, json({ recursoId })),
  propuestaKit: (clienteId: string) => pedir<PropuestaKit>(`/clientes/${clienteId}/kit/propuesta`),
  descartarPropuestaKit: (clienteId: string) => pedir<void>(`/clientes/${clienteId}/kit/propuesta`, { method: 'DELETE' }),
  pantallasModelo: (clienteId: string) => pedir<PantallaModelo[]>(`/clientes/${clienteId}/kit/pantallas-modelo`),
  /** HU-1814 · La actividad de una pantalla editada a mano (quiz, verdadero o falso, decisión y diálogo); HU-1829 · `tipo` convierte la decisión en diálogo. */
  editarActividad: (cursoId: string, pantallaId: string, datos: { version: number; bloqueId: string; instruccion?: TextoI18n; datos: unknown; tipo?: 'INT-03' | 'INT-09' | 'INT-10' }) =>
    pedir<{ version: number; estado?: string }>(`/cursos/${cursoId}/pantallas/${pantallaId}/actividad`, json(datos, 'PUT')),
  guardarPantallaModelo: (clienteId: string, datos: PantallaModeloEntrada, id?: string) =>
    id
      ? pedir<PantallaModelo>(`/clientes/${clienteId}/kit/pantallas-modelo/${id}`, json(datos, 'PUT'))
      : pedir<PantallaModelo>(`/clientes/${clienteId}/kit/pantallas-modelo`, json(datos)),
  desactivarPantallaModelo: (clienteId: string, id: string) =>
    pedir<void>(`/clientes/${clienteId}/kit/pantallas-modelo/${id}`, { method: 'DELETE' }),
  proyectos: (filtro: { clienteId?: string; estado?: string; buscar?: string } = {}) => {
    const q = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v) as [string, string][]).toString();
    return pedir<Proyecto[]>(`/proyectos${q ? `?${q}` : ''}`);
  },
  proyecto: (id: string) => pedir<Proyecto>(`/proyectos/${id}`),
  crearProyecto: (datos: ProyectoEntrada) => pedir<Proyecto>('/proyectos', json(datos)),
  editarProyecto: (id: string, datos: Partial<ProyectoEntrada>) => pedir<Proyecto>(`/proyectos/${id}`, json(datos, 'PATCH')),
  archivarProyecto: (id: string) => pedir<void>(`/proyectos/${id}`, { method: 'DELETE' }),
  entregarProyecto: (id: string) => pedir<EntregaProyecto>(`/proyectos/${id}/entregar`, { method: 'POST' }),
  materiales: (proyectoId: string) => pedir<Material[]>(`/proyectos/${proyectoId}/materiales`),
  agregarMaterial: (proyectoId: string, datos: { recursoId: string } | { tema: string }) =>
    pedir<Material>(`/proyectos/${proyectoId}/materiales`, json(datos)),
  /** SUP-434 · Quita un material del proyecto (409 MATERIAL_EN_USO si una generación activa todavía lo lee). */
  quitarMaterial: (proyectoId: string, materialId: string) => pedir<void>(`/proyectos/${proyectoId}/materiales/${materialId}`, { method: 'DELETE' }),
  generaciones: (proyectoId: string) => pedir<Generacion[]>(`/proyectos/${proyectoId}/generaciones`),
  generacion: (id: string) => pedir<Generacion>(`/generaciones/${id}`),
  generar: (proyectoId: string, automatico?: { ingles?: boolean; paquete?: boolean }, informacionAdicional = false) =>
    pedir<Generacion>(`/proyectos/${proyectoId}/generaciones`, json({
      ...(automatico && (automatico.ingles || automatico.paquete) ? { automatico } : {}),
      ...(informacionAdicional ? { informacionAdicional: true } : {}),
    })),
  etapaGeneracion: <T = unknown>(id: string, etapa: Etapa) => pedir<ResultadoEtapa<T>>(`/generaciones/${id}/etapas/${etapa}`),
  /** ADR-017 · Aprueba la etapa en revisión y la generación sigue con la siguiente. */
  aprobarEtapa: (id: string, etapa: Etapa, ediciones: EdicionEtapa[] = []) =>
    pedir<Generacion>(`/generaciones/${id}/etapas/${etapa}/aprobar`, ediciones.length ? json({ ediciones }) : { method: 'POST' }),
  /** ADR-017 · Rehace la etapa con las indicaciones del diseñador (etapas 1 a 3). */
  rehacerEtapa: (id: string, etapa: Etapa, indicaciones: IndicacionesEtapa) => pedir<Generacion>(`/generaciones/${id}/etapas/${etapa}/rehacer`, json(indicaciones)),
  /** HU-1807 y HU-1806 · Rehacer, cambiar por una de la biblioteca o elegir otra variante, imagen por imagen. */
  decidirImagenes: (id: string, decisiones: DecisionesImagenes) => pedir<Generacion>(`/generaciones/${id}/etapas/ILUSTRACIONES/imagenes`, json(decisiones)),
  cancelarGeneracion: (id: string) => pedir<Generacion>(`/generaciones/${id}/cancelar`, { method: 'POST' }),
  continuarGeneracion: (id: string) => pedir<Generacion>(`/generaciones/${id}/continuar`, { method: 'POST' }),
  fichasLms: (clienteId: string) => pedir<FichaCompatibilidad[]>(`/clientes/${clienteId}/fichas-lms`),
  crearFichaLms: (clienteId: string, datos: FichaCompatibilidadEntrada) => pedir<FichaCompatibilidad>(`/clientes/${clienteId}/fichas-lms`, json(datos)),
  glosario: (clienteId: string) => pedir<TerminoGlosario[]>(`/clientes/${clienteId}/glosario`),
  guardarGlosario: (clienteId: string, terminos: TerminoGlosario[]) => pedir<TerminoGlosario[]>(`/clientes/${clienteId}/glosario`, json(terminos, 'PUT')),
  pronunciacion: (clienteId: string) => pedir<TerminoPronunciacion[]>(`/clientes/${clienteId}/pronunciacion`),
  guardarPronunciacion: (clienteId: string, terminos: TerminoPronunciacion[]) =>
    pedir<TerminoPronunciacion[]>(`/clientes/${clienteId}/pronunciacion`, json(terminos, 'PUT')),
  muestraVoz: (datos: { texto: string; idioma: 'es' | 'en'; clienteId?: string }) => pedir<MuestraVoz>('/voz/muestra', json(datos)),
  /** HU-0203 · Personaje propio (`recursoId`), HU-1826, uno base del catálogo (`baseId`) o, HU-1827, armado con piezas (`diseno`). */
  guardarPersonaje: (clienteId: string, datos: ({ recursoId: string } | { baseId: string } | { diseno: DisenoPersonaje; trabajoId?: string }) & { nombre: string; version: number }) =>
    pedir<Kit>(`/clientes/${clienteId}/kit/personaje`, json(datos, 'PUT')),
  /** HU-1827 · «✦ Generar con IA» (IA-25): 3 personajes desde el kit y la descripción. */
  generarPersonajes: (clienteId: string, datos: { descripcion?: string; estilo?: 'plano' | 'ilustrado' }) => pedir<{ id: string; estado: EstadoTrabajo }>(`/clientes/${clienteId}/kit/personaje/generar`, json(datos)),
  personajesPropuestos: (clienteId: string) => pedir<PropuestaPersonajes>(`/clientes/${clienteId}/kit/personaje/propuestas`),
  descartarPersonajes: (clienteId: string) => pedir<void>(`/clientes/${clienteId}/kit/personaje/propuestas`, { method: 'DELETE' }),
  /** HU-1406 · Recursos generados de un proyecto, con su procedencia. */
  recursosGenerados: (proyectoId: string) => pedir<Recurso[]>(`/recursos?${new URLSearchParams({ proyectoId, origen: 'GENERADO' })}`),
  recurso: (id: string) => pedir<Recurso>(`/recursos/${id}`),
  /** HU-0609 · La biblioteca del proyecto: sus imágenes y SVG subidos o generados, con URL firmada (sin el material del cliente). */
  /** HU-1807 · La biblioteca del cliente (imágenes y SVG de todos sus proyectos), con URL firmada. */
  bibliotecaCliente: (clienteId: string) => pedir<Recurso[]>(`/recursos?${new URLSearchParams({ clienteId, biblioteca: 'true' })}`),
  bibliotecaProyecto: (proyectoId: string) => pedir<Recurso[]>(`/recursos?${new URLSearchParams({ proyectoId, biblioteca: 'true' })}`),
  /**
   * Sube un archivo directo al almacenamiento cifrado (HU-1404): pide la URL firmada, envía el PUT y confirma. SUP-434:
   * con `avance`, informa cuánto se envió (0 a 1) y cuándo empieza la verificación.
   */
  async subir(archivo: File, destino: { clienteId?: string; proyectoId?: string; origen?: 'SUBIDO' | 'CLIENTE' }, avance?: AvanceSubida): Promise<Recurso> {
    const subida = await pedir<{ subidaId: string; url: string; cabeceras: Record<string, string> }>(
      '/recursos/subidas',
      json({ nombre: archivo.name, mime: archivo.type, bytes: archivo.size, ...destino }),
    );
    let estado: number;
    try {
      estado = avance ? await ponerConAvance(subida.url, subida.cabeceras, archivo, avance.enviado) : (await fetch(subida.url, { method: 'PUT', headers: subida.cabeceras, body: archivo })).status;
    } catch {
      throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo subir el archivo. Revisa tu conexión e intenta de nuevo.');
    }
    if (estado < 200 || estado >= 300) throw new ErrorApi(estado, 'SUBIDA_FALLIDA', 'El almacenamiento rechazó el archivo');
    avance?.verificando();
    return pedir<Recurso>(`/recursos/subidas/${subida.subidaId}/confirmar`, { method: 'POST' });
  },
};
