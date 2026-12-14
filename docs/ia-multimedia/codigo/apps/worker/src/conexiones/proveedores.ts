/**
 * Contratos de los proveedores de IA multimedia (ADR de proveedores).
 *
 * Los ejecutores de etapa (ILUSTRACIONES, NARRACIÓN, VIDEO) solo conocen estas
 * interfaces. Qué modelo y qué plataforma hay detrás lo decide `conexiones.ts`.
 * Cambiar de modelo, o pasar un modelo de fal a contrato directo, es agregar
 * una implementación y cambiar la configuración.
 */

/** Datos comunes que toda generación devuelve para auditoría y control de gasto. */
export interface Trazabilidad {
  plataforma: 'fal' | 'openai' | 'google';
  /** Id del endpoint o del modelo, p. ej. 'fal-ai/nano-banana-pro/edit'. */
  modelo: string;
  /** Id de la petición en la plataforma (request_id de fal, id de OpenAI). */
  idPeticion: string;
  /** Costo real en USD si la plataforma lo informa; si no, el estimado por tarifa. */
  costoUsd: number;
  costoEsEstimado: boolean;
  duracionMs: number;
}

// ---------------------------------------------------------------- Imágenes

export interface PeticionImagen {
  prompt: string;
  /** URLs accesibles por la plataforma: referencias de estilo del kit (1–3). */
  referencias: string[];
  /** Siempre se envía; nunca se deja el valor por defecto del modelo. */
  proporcion: '16:9' | '9:16' | '1:1' | '4:5';
  /** Siempre se envía. */
  resolucion: '1K' | '2K';
  /** Para «rehacer con indicaciones» (ADR-017): la ilustración actual va primero. */
  imagenAEditar?: string;
}

export interface ResultadoImagen extends Trazabilidad {
  /** Imagen original tal como la entrega el modelo (PNG). Copiarla de inmediato: la URL caduca. */
  urlTemporal: string;
  ancho: number;
  alto: number;
}

export interface ProveedorImagen {
  generar(p: PeticionImagen): Promise<ResultadoImagen>;
}

// ---------------------------------------------------------------- Voz

export interface PeticionVoz {
  texto: string;
  /** Id de voz del catálogo del modelo o de una voz diseñada para el cliente. */
  voz: string;
  /** ISO 639-1. Para Aptio, 'es' (o 'en' en VERSION_EN). */
  idioma: string;
  /** Multiplicador de velocidad; 1 = normal. */
  velocidad?: number;
  /** Texto de la escena anterior, si el modelo lo admite, para que la entonación sea continua. */
  textoAnterior?: string;
}

export interface PalabraConTiempo {
  palabra: string;
  /** Segundos desde el inicio del audio. */
  inicio: number;
  fin: number;
}

export interface ResultadoVoz extends Trazabilidad {
  urlTemporal: string;
  formato: 'mp3' | 'wav' | 'opus';
  duracionSeg: number;
  /** Siempre se pide. Si el modelo no las da, se obtienen con transcripción (ver 04-videos-audio-voz.md). */
  palabras: PalabraConTiempo[];
  /** Caracteres facturados, para el control de gasto. */
  caracteres: number;
}

export interface ProveedorVoz {
  /** Límite de caracteres por petición del modelo (p. ej. 5,000 en Eleven v3). */
  readonly maxCaracteres: number;
  sintetizar(p: PeticionVoz): Promise<ResultadoVoz>;
}

// ---------------------------------------------------------------- Música y efectos

/** Solo se usa para llenar la biblioteca de audio (tarea administrativa), no por cada video. */
export interface PeticionAudio {
  tipo: 'musica' | 'efecto';
  descripcion: string;
  duracionSeg: number;
}

export interface ResultadoAudio extends Trazabilidad {
  urlTemporal: string;
  duracionSeg: number;
}

export interface ProveedorAudio {
  generar(p: PeticionAudio): Promise<ResultadoAudio>;
}

// ---------------------------------------------------------------- Avatar hablado (06-avatar-del-cliente.md)

export interface PeticionAvatar {
  /** Imagen del personaje en plano medio (URL firmada de nuestro almacén). */
  imagenUrl: string;
  /** Narración ya generada (URL firmada). La duración del clip la marca este audio. */
  audioUrl: string;
  /** Duración del audio en segundos, para estimar costo y validar límites antes de enviar. */
  duracionAudioSeg: number;
  prompt: string;
  calidad: 'pro' | 'standard';
}

export interface ResultadoAvatar extends Trazabilidad {
  /** MP4 tal como lo entrega el modelo (Kling Pro: 1920 × 1072, 30 fps, con audio). Copiarlo de inmediato. */
  urlTemporal: string;
  ancho: number;
  alto: number;
  duracionSeg: number;
}

export interface ProveedorAvatar {
  /** Kling Pro tardó 5 min 16 s por 7.7 s de clip: implementar solo con cola + webhook. */
  animar(p: PeticionAvatar): Promise<ResultadoAvatar>;
}

// ---------------------------------------------------------------- Configuración

/**
 * Forma de la configuración de `conexiones.ts`. Los valores reales (modelos,
 * concurrencia) viven en configuración, no en el código del ejecutor.
 */
export interface ConfigProveedores {
  imagen: { principal: ConectorConfig; respaldo?: ConectorConfig };
  voz: { principal: ConectorConfig; respaldo?: ConectorConfig };
  audio: { principal: ConectorConfig };
  avatar: { principal: ConectorConfig; respaldo?: ConectorConfig };
}

export interface ConectorConfig {
  plataforma: 'fal' | 'openai' | 'google';
  modelo: string;
  /** Peticiones simultáneas máximas que Aptio envía a este conector. */
  concurrencia: number;
  /** Variable de entorno con la clave. Nunca la clave misma. */
  variableClave: 'FAL_KEY' | 'OPENAI_API_KEY' | 'GOOGLE_API_KEY';
}
