// Lo que el reproductor lee del documento del curso (packages/schema/esquemas/curso-v0.schema.json). Los tipos son
// propios para que el reproductor no dependa de ningún otro paquete: el mismo código va en la vista previa y en el SCORM.

export type Idioma = 'es' | 'en';
export type TextoI18n = { es?: string; en?: string };
export type RolColor = 'primario' | 'secundario' | 'acento' | 'texto' | 'blanco' | 'alerta' | 'fondo';

export interface Visual {
  texto?: TextoI18n;
  recursoId?: string;
  alt?: TextoI18n;
}

export type BloqueTexto = { id: string; tipo: 'texto'; rol: 'titulo' | 'subtitulo' | 'cuerpo' | 'destacado'; contenido: TextoI18n };
/** `comoFondo` (SUP-470): la ilustración es el fondo de la pantalla y el texto va en su zona libre de la izquierda. */
export type BloqueImagen = { id: string; tipo: 'imagen'; recursoId: string; decorativa: boolean; alt?: TextoI18n; comoFondo?: boolean; movimiento?: { recursoId: string; de: string } };
export type BloquePersonaje = { id: string; tipo: 'personaje'; recursoId: string; pose?: string; lado?: 'izquierda' | 'derecha' };
export type BloqueInteraccion = { id: string; tipo: 'interaccion'; interaccion: Interaccion };
/** HU-0901 · Marcador del video: una pregunta pausa el video en su tiempo (RN-09-1). */
export interface MarcadorVideo {
  id: string;
  tiempoMs: number;
  tipo: 'pregunta' | 'punto' | 'capitulo';
  obligatorio: boolean;
  pregunta?: { id: string; enunciado: TextoI18n; opciones: { id: string; contenido: Visual; correcta: boolean }[]; retroalimentacion: { correcta: TextoI18n; incorrecta: TextoI18n } };
  titulo?: TextoI18n;
  contenido?: TextoI18n;
}
export type BloqueVideo = {
  id: string; tipo: 'video'; recursoId: string; marcadores?: MarcadorVideo[]; reglas?: { impedirAdelantar: boolean; porcentajeMinimo: number };
  /** HU-2015 · Póster (WebP), subtítulos por idioma y si trae la narración de la pantalla (clip hablado). */
  poster?: string; subtitulos?: Partial<Record<Idioma, string>>; narracionIncluida?: boolean;
  /** ADR-031 · El color del fondo liso del clip («solo el personaje»): el reproductor lo quita. */
  croma?: string;
};
export type Bloque = BloqueTexto | BloqueImagen | BloquePersonaje | BloqueInteraccion | BloqueVideo;

export type TipoInteraccion = 'INT-01' | 'INT-02' | 'INT-03' | 'INT-04' | 'INT-05' | 'INT-06' | 'INT-07' | 'INT-08' | 'INT-09' | 'INT-10';
export interface Interaccion {
  tipo: TipoInteraccion;
  modo: 'formativa' | 'sumativa';
  peso?: number;
  instruccion?: TextoI18n;
  datos: Record<string, unknown>;
}

export interface Pantalla {
  id: string;
  titulo: TextoI18n;
  tipo: string;
  obligatoria: boolean;
  bloques: Bloque[];
  disposicion?: string;
  fondo?: RolColor;
  fondoRecursoId?: string;
  narracion?: { texto: TextoI18n; personajeBloqueId?: string; porIdioma?: Partial<Record<Idioma, AudioNarracion>> };
  /** HU-0602 · Retoques del editor por id de bloque o de extra (RN-06-1). */
  ajustes?: Record<string, AjusteElemento>;
  /** HU-0606 · Elementos agregados en el editor, sobre la pantalla (RN-06-1). */
  extras?: ElementoExtra[];
  /** HU-0610 · Disparadores simples: cuando llega un segundo o termina la voz, mostrar, ocultar o ir a otra pantalla. */
  disparadores?: Disparador[];
  /** HU-1819 · Cómo entra la pantalla al llegar a ella. Sin valor, la entrada de siempre. */
  transicion?: 'ninguna' | 'fundido' | 'deslizar' | 'zoom';
}

/** HU-0610 · Un disparador simple (curso-v0 `disparador`). */
export interface Disparador {
  id: string;
  cuando: { evento: 'tiempo' | 'fin-voz'; segundo?: number };
  accion: { tipo: 'mostrar' | 'ocultar' | 'ir-a'; elementoId?: string; pantallaId?: string };
}

/** Elemento agregado en el editor (curso-v0 `elementoExtra`): posición y ancho en % de la pantalla. */
export interface ElementoExtra {
  id: string;
  tipo: 'titulo' | 'texto' | 'dato' | 'boton' | 'imagen' | 'insignia' | 'forma' | 'personaje';
  texto?: TextoI18n;
  recursoId?: string;
  /** HU-0609 · Ilustración de la biblioteca del kit, en vez de un recurso (solo en `imagen`). */
  pieza?: 'candado' | 'alerta' | 'tablero' | 'escena' | 'trofeo' | 'casco';
  /** HU-0609 · Sin texto alternativo para el lector de pantalla (RN-14-3). */
  decorativa?: boolean;
  x: number;
  y: number;
  ancho: number;
  alClic?: 'nada' | 'siguiente' | 'retroalimentacion' | 'ventana' | 'audio' | 'puntos';
}

/** Retoque de un elemento (curso-v0 `ajusteElemento`). Lo que el reproductor aún no usa (desplazamiento, tiempos) se ignora. */
export interface AjusteElemento {
  tamanoCqw?: number;
  escala?: number;
  color?: RolColor;
  relleno?: RolColor;
  alineacion?: 'izquierda' | 'centro' | 'derecha';
  animacion?: 'auto' | 'ninguna' | 'aparecer' | 'deslizar' | 'zoom' | 'rebotar';
  retardoS?: number;
  finS?: number;
  anclaPalabra?: number;
  /** HU-1819 · Segundo en que se resalta un instante, porque la narración lo nombra (y la palabra con que se ancla). */
  resaltarS?: number;
  resaltarPalabra?: number;
  /** HU-1824 · Gesto del personaje (catálogo de gestos.ts); sin él, el de su pose. */
  gesto?: string;
  /** HU-1824 · Línea de gestos: desde el segundo `s`, el personaje hace `gesto`. */
  /** HU-1825: al señalar, `hacia` es el elemento al que apunta; `palabra`, la de la narración con que empieza. */
  gestos?: { gesto: string; s: number; hacia?: string; palabra?: number }[];
  oculto?: boolean;
  desplazamiento?: { x: number; y: number; dispositivo?: 'todos' | 'escritorio' | 'celular' };
}

/** Audio de la narración en un idioma (etapas 6 a 8): el recurso, su duración, las marcas [ms, boca] y el WebVTT. */
export interface AudioNarracion {
  recursoAudioId?: string;
  duracionMs?: number;
  bocas?: [number, string][];
  subtitulosId?: string;
}

export interface Capsula {
  id: string;
  titulo: TextoI18n;
  pantallas: Pantalla[];
}

export interface Modulo {
  id: string;
  titulo: TextoI18n;
  capsulas: Capsula[];
}

export type ModoNavegacion = 'libre' | 'condiciones' | 'secuencial';

export interface Navegacion {
  patron?: string;
  /** HU-1103 · Del patrón personalizado, por ahora solo cuenta su patrón base (RN-11-3). */
  patronPersonalizado?: { base?: string; [clave: string]: unknown };
  modo?: ModoNavegacion;
  siguienteSeHabilita?: 'siempre' | 'narracion' | 'actividad';
  mostrar?: string[];
  atajosTeclado?: boolean;
  /** ADR-038 · La narración empieza sola al llegar a cada pantalla; solo `false` lo apaga. */
  narracionAutomatica?: boolean;
  /** ADR-029 · En un LMS, saludar al participante con su nombre en la primera pantalla (nunca se guarda ni se envía). */
  saludarConNombre?: boolean;
  /** SUP-469 · La pantalla de entrada pide «Ingresa tu nombre»: queda en el navegador y se reutiliza donde un texto diga {nombre}. */
  pedirNombre?: boolean;
  /** HU-1105 · Al volver al paquete: preguntar (por defecto), reanudar sin preguntar o empezar siempre de cero. */
  reanudar?: 'preguntar' | 'automatica' | 'no';
}

export interface Seguimiento {
  criterioCompletado: 'pantallas-obligatorias' | 'sumativa';
  notaMinima: number;
  intentosMaximos?: number | null;
  notaReportada?: 'mejor' | 'ultima';
}

export interface Recurso {
  id: string;
  tipo: string;
  nombre: string;
}

export interface CursoReproductor {
  id: string;
  metadatos: { titulo: TextoI18n };
  idiomas: Idioma[];
  modulos: Modulo[];
  seguimiento: Seguimiento;
  recursos: Recurso[];
  navegacion?: Navegacion;
  /** SUP-104 · Términos del glosario del curso (se ven si `navegacion.mostrar` incluye «glosario»). */
  glosario?: { id: string; termino: TextoI18n; definicion: TextoI18n }[];
  /** Documentos del curso que se descargan desde «Recursos» (si `navegacion.mostrar` lo incluye). */
  descargables?: { id: string; recursoId: string; titulo: TextoI18n }[];
}

/** HU-1406 · Una fila de los créditos: qué se generó con IA, con qué proveedor y modelo, y con qué licencia. */
export interface FilaCreditos {
  que: string;
  proveedor: string;
  modelo: string;
  licencia: string;
}

/** HU-1406 · Créditos de IA del paquete: el aviso de revisión humana y el detalle por proveedor (REQ-062). */
export interface Creditos {
  aviso: string;
  filas: FilaCreditos[];
}

/** Colores y letras del kit del cliente. Sin kit se usa el estilo base. */
export interface KitReproductor {
  paleta?: Partial<Record<RolColor, string>>;
  tipografias?: { titulos?: string; textos?: string };
  personaje?: string | null;
  /** ADR-027 · Modo del personaje: con «cliente», sin SVG y el clip a pantalla completa con el contenido en `zona`. */
  modoPersonaje?: ModoPersonajeReproductor | null;
  /** ADR-032 · Los cuadros del personaje del cliente animado; con el modo «animado», reemplaza al narrador dibujado. */
  personajeAnimado?: PersonajeAnimadoReproductor | null;
  /** ADR-028 · Escenas de fondo que se alternan entre las pantallas de contenido. */
  escenas?: EscenaReproductor[] | null;
  /** ADR-030 · «escenario» (por defecto): lienzo 16:9 fijo que se escala; «adaptable»: la disposición que se acomoda. */
  lienzo?: 'escenario' | 'adaptable' | null;
}

/** ADR-028 · Una escena del kit: la imagen (por su recurso o su URL), la zona del contenido en % y el lado del narrador. */
export interface EscenaReproductor {
  recursoId?: string;
  /** URL directa (vista previa); sin ella, se busca `recursoId` entre los recursos del paquete. */
  url?: string;
  zona: { x: number; y: number; ancho: number; alto: number };
  personaje: 'izquierda' | 'derecha';
}

/** ADR-032 · Un cuadro del personaje animado: por su recurso del paquete o por su URL (vista previa). */
export interface CuadroReproductor { recursoId?: string; url?: string }
/** ADR-032 · Los cuadros del personaje: base, bocas, parpadeo y gestos (los nombres de `CUADROS_ANIMACION`). */
export interface PersonajeAnimadoReproductor { cuadros: Record<string, CuadroReproductor> }

export interface ModoPersonajeReproductor {
  /** animado (ADR-032): el personaje del cliente por cuadros, dentro del curso; cliente: su clip de video. */
  modo: 'narrador' | 'animado' | 'cliente';
  zona: 'izquierda' | 'arriba' | 'abajo';
  /** ADR-031 · recortado: solo el personaje, parado en la escena; video: a pantalla completa con su fondo (ADR-027). */
  fondo?: 'recortado' | 'video';
}

/** Resultado de una actividad: puntaje 0–100 o null si no califica (tarjetas, exploración). */
export interface ResultadoActividad {
  completada: boolean;
  puntaje: number | null;
  /** HU-1105 · Intentos usados (las sumativas con límite no se pueden repetir al volver). */
  intentos?: number;
}

/** Lo que se reportaría al LMS (SCORM 1.2: cmi.core.lesson_status y cmi.core.score.raw). */
export type EstadoLeccion = 'incomplete' | 'completed' | 'passed' | 'failed';
