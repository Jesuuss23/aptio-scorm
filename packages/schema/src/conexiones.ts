// HU-1304 · Conexiones IA: qué proveedor y modelo usa cada tarea de la organización, su clave (solo «configurada sí o
// no», RN-13-3) y su límite de gasto mensual (RN-04-7). Lo comparten la API, el worker y la pantalla Empresa › Conexiones IA.

/** Las tareas de la lista cerrada, con el mismo nombre que el enum TareaProveedor. */
export const TAREAS_CONEXION = ['TEXTO', 'PANTALLAS', 'TRADUCCION', 'CALIDAD', 'VOZ', 'IMAGEN', 'BOCA', 'TRANSCRIPCION', 'AVATAR'] as const;
/** SUP-468 · La tarea de los clips hablados del personaje del cliente y el nombre con que se registra cada clip. */
export const TAREA_AVATAR = 'AVATAR' as const;
export const TAREA_IA_CLIP = 'HU-2015';
export type TareaConexion = (typeof TAREAS_CONEXION)[number];

export interface OpcionProveedor {
  proveedor: string;
  nombre: string;
  /** Todavía sin ejecutor: se muestra deshabilitada («próximamente»). */
  proximamente?: boolean;
  /** Variable de entorno con la clave (nunca se guarda en la base ni se devuelve). */
  variableClave?: string;
  /** ADR-014 · Modelos de este proveedor, cuando la tarea tiene más de uno (texto: Claude, ChatGPT o Gemini). */
  modelos?: string[];
  /** Modelo de este proveedor cuando no se indica otro. */
  modeloPorDefecto?: string;
}

export interface DefinicionConexion {
  tarea: TareaConexion;
  nombre: string;
  opciones: OpcionProveedor[];
  /** El proveedor no se elige: hay uno solo (Imagen, Boca, Transcripción). */
  fijo: boolean;
  /** Proveedor y modelo cuando la organización no configuró nada (los del entorno). */
  proveedorPorDefecto: string;
  modeloPorDefecto: string;
  /** Modelos que se pueden elegir (los de texto deben tener tarifa registrada). */
  modelos: string[];
  /** USD estimados por SCORM (los del prototipo). */
  costoEstimadoScorm: number;
}

/** Modelos de Claude con tarifa registrada en `TARIFAS` de @aptio/ai (el worker rechaza otro). */
export const MODELOS_CLAUDE = ['claude-opus-5-5', 'claude-opus-5-6', 'claude-opus-5', 'claude-opus-4-8', 'claude-sonnet-5-5', 'claude-sonnet-5', 'claude-haiku-5-5'];
/** ADR-014 · Modelos de OpenAI con tarifa registrada en `TARIFAS` de @aptio/ai. */
export const MODELOS_OPENAI = ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6-luna'];
/** ADR-015 · Modelos de Gemini con tarifa registrada en `TARIFAS` de @aptio/ai. */
export const MODELOS_GEMINI = ['gemini-4-carbon', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const CLAUDE: OpcionProveedor = { proveedor: 'anthropic', nombre: 'Claude (Anthropic)', variableClave: 'ANTHROPIC_API_KEY', modelos: MODELOS_CLAUDE, modeloPorDefecto: 'claude-opus-5-5' };
const CHATGPT: OpcionProveedor = { proveedor: 'openai', nombre: 'ChatGPT (OpenAI)', variableClave: 'OPENAI_API_KEY', modelos: MODELOS_OPENAI, modeloPorDefecto: 'gpt-6.2-astra' };
const GEMINI: OpcionProveedor = { proveedor: 'gemini', nombre: 'Gemini (Google)', variableClave: 'GEMINI_API_KEY', modelos: MODELOS_GEMINI, modeloPorDefecto: 'gemini-4-carbon' };
const texto = (tarea: TareaConexion, nombre: string, costoEstimadoScorm: number): DefinicionConexion => ({
  tarea, nombre, opciones: [CLAUDE, CHATGPT, GEMINI], fijo: false, proveedorPorDefecto: 'anthropic', modeloPorDefecto: 'claude-opus-5-5', modelos: MODELOS_CLAUDE, costoEstimadoScorm,
});

/** Los modelos que se pueden elegir con ese proveedor (los de la opción o, si no tiene, los de la tarea). */
export function modelosDe(d: DefinicionConexion, proveedor: string): string[] {
  return d.opciones.find((o) => o.proveedor === proveedor)?.modelos ?? d.modelos;
}

export const CONEXIONES: DefinicionConexion[] = [
  texto('TEXTO', 'Resumen, estructura y guion', 0.9),
  texto('PANTALLAS', 'Pantallas animadas', 1.6),
  texto('TRADUCCION', 'Traducción al inglés', 0.5),
  texto('CALIDAD', 'Control de calidad', 0.2),
  {
    tarea: 'VOZ', nombre: 'Voz', fijo: false, proveedorPorDefecto: 'google', modeloPorDefecto: 'tts-v1', modelos: [], costoEstimadoScorm: 1.3,
    opciones: [
      { proveedor: 'google', nombre: 'Google Text-to-Speech', variableClave: 'GOOGLE_TTS_API_KEY' },
      { proveedor: 'elevenlabs', nombre: 'ElevenLabs', variableClave: 'ELEVENLABS_API_KEY' },
      // Cierre 4.4 · La voz por defecto de los kits (ADR-025): se factura por la cuenta de fal, con su misma llave.
      { proveedor: 'eleven-v4', nombre: 'Eleven v4 (fal.ai)', variableClave: 'FAL_KEY' },
      { proveedor: 'azure', nombre: 'Azure Speech', proximamente: true },
    ],
  },
  {
    // ADR-025 y SUP-431 · Nano Banana Pro por fal.ai por defecto, con GPT Image (OpenAI) de respaldo; el proveedor de cada
    // curso lo dice su dirección de arte, donde Recraft queda como opción. Firefly, solo con indemnización.
    tarea: 'IMAGEN', nombre: 'Ilustraciones', fijo: true, proveedorPorDefecto: 'nano-banana', modeloPorDefecto: 'fal-ai/nano-banana-pro', modelos: [], costoEstimadoScorm: 1.8,
    opciones: [
      { proveedor: 'nano-banana', nombre: 'Nano Banana Pro (fal.ai)', variableClave: 'FAL_KEY' },
      // HU-2019 (ADR-035) · El mismo modelo que Nano Banana Pro, comprado directo en Google con la llave de Gemini.
      { proveedor: 'gemini-image', nombre: 'Gemini 3 Pro Image (Google)', variableClave: 'GEMINI_API_KEY', modeloPorDefecto: 'gemini-3-pro-image' },
      { proveedor: 'gpt-image', nombre: 'GPT Image (OpenAI, respaldo)', variableClave: 'OPENAI_API_KEY', modeloPorDefecto: 'gpt-image-2.6-sunburst' },
      { proveedor: 'recraft', nombre: 'Recraft', variableClave: 'RECRAFT_API_KEY' },
      { proveedor: 'firefly', nombre: 'Adobe Firefly', proximamente: true },
    ],
  },
  {
    tarea: 'BOCA', nombre: 'Boca del personaje', fijo: true, proveedorPorDefecto: 'rhubarb', modeloPorDefecto: 'rhubarb', modelos: [], costoEstimadoScorm: 0,
    opciones: [{ proveedor: 'rhubarb', nombre: 'Automática desde el audio (Rhubarb)' }],
  },
  {
    tarea: 'TRANSCRIPCION', nombre: 'Transcripción de video y audio', fijo: true, proveedorPorDefecto: 'google', modeloPorDefecto: 'speech-v1', modelos: [], costoEstimadoScorm: 0.1,
    opciones: [{ proveedor: 'google', nombre: 'Google Speech-to-Text', variableClave: 'GOOGLE_STT_API_KEY' }],
  },
  {
    // SUP-468 · Opcional y aparte del SCORM base (US$ 0,115 por segundo con Pro): por eso su costo estimado por SCORM es 0.
    tarea: 'AVATAR', nombre: 'Personaje hablado (clips del personaje del cliente)', fijo: true, proveedorPorDefecto: 'fal', modeloPorDefecto: 'kling-avatar-v2', modelos: [], costoEstimadoScorm: 0,
    opciones: [{ proveedor: 'fal', nombre: 'Kling AI Avatar v2 (fal.ai)', variableClave: 'FAL_KEY' }],
  },
];

export const definicionConexion = (tarea: TareaConexion): DefinicionConexion => CONEXIONES.find((c) => c.tarea === tarea)!;

/** La tarea de la ruta (`texto`, `voz`…) en mayúsculas; null si no es de la lista cerrada. */
export function tareaDeRuta(valor: string): TareaConexion | null {
  const t = valor.toUpperCase();
  return (TAREAS_CONEXION as readonly string[]).includes(t) ? (t as TareaConexion) : null;
}

/** El tipo de una tarea de IA de texto (IA-##): pantallas, traducción, calidad o texto. */
export function tipoDeTareaIA(tarea: string): TareaConexion {
  if (tarea === 'IA-15' || tarea === 'IA-16' || tarea === 'IA-22' || tarea === 'IA-23') return 'PANTALLAS';
  if (tarea === 'IA-10') return 'TRADUCCION';
  if (tarea === 'IA-12') return 'CALIDAD';
  return 'TEXTO';
}

/** Voz por idioma de la conexión de voz (`parametros.voces`). */
export type VocesConexion = Partial<Record<'es' | 'en', string>>;

/** Lima no cambia de hora: el mes de Lima empieza el día 1 a las 05:00 UTC. */
const DESFASE_LIMA_MS = 5 * 3600_000;
/** Inicio (incluido) del mes de Lima que contiene `ahora`, en UTC. */
export function inicioMesLima(ahora: Date): Date {
  const lima = new Date(ahora.getTime() - DESFASE_LIMA_MS);
  return new Date(Date.UTC(lima.getUTCFullYear(), lima.getUTCMonth(), 1) + DESFASE_LIMA_MS);
}

/** Código del error de un trabajo detenido por el límite de gasto (CP-100). */
export const CODIGO_LIMITE_GASTO = 'LIMITE_GASTO';
export function mensajeLimiteGasto(nombreTarea: string, gastoUsd: number, limiteUsd: number): string {
  return `${CODIGO_LIMITE_GASTO}: la tarea «${nombreTarea}» llegó a su límite de gasto del mes (USD ${gastoUsd.toFixed(2)} de ${limiteUsd.toFixed(2)}). Sube el límite en Empresa › Conexiones IA y continúa.`;
}
export const esLimiteGasto = (mensaje: string | null | undefined) => !!mensaje?.startsWith(`${CODIGO_LIMITE_GASTO}:`);
