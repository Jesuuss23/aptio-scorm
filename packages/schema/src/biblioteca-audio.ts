// HU-2010 (ADR-025) · Biblioteca de música y efectos de la organización (`docs/ia-multimedia/04-videos-audio-voz.md`,
// apartados 4 y 5). La música y los efectos no se generan por video: se generan una vez en fal, alguien del equipo los
// escucha y los aprueba con su ficha, y solo los aprobados se pueden elegir. Reglas puras para la API, el worker y la web.

export const TIPOS_PIEZA_AUDIO = ['MUSICA', 'EFECTO'] as const;
export type TipoPiezaAudio = (typeof TIPOS_PIEZA_AUDIO)[number];

export const ESTADOS_PIEZA_AUDIO = ['GENERANDO', 'PROPUESTA', 'APROBADA', 'DESCARTADA', 'ERROR'] as const;
export type EstadoPiezaAudio = (typeof ESTADOS_PIEZA_AUDIO)[number];

/** El «tono» que propone el guion para la música del video (HU-2011). */
export const TONOS_MUSICA = ['tranquilo', 'corporativo', 'alegre', 'tension', 'inspirador'] as const;
export type TonoMusica = (typeof TONOS_MUSICA)[number];
export const NOMBRE_TONO: Record<TonoMusica, string> = {
  tranquilo: 'Tranquilo', corporativo: 'Corporativo', alegre: 'Alegre', tension: 'Tensión', inspirador: 'Inspirador',
};

/** Dónde los pone la plantilla de animación: un «whoosh» al cambiar de escena, un «pop» al aparecer un texto… */
export const USOS_EFECTO = ['whoosh', 'pop', 'clic', 'campana', 'alerta'] as const;
export type UsoEfecto = (typeof USOS_EFECTO)[number];
export const NOMBRE_USO: Record<UsoEfecto, string> = {
  whoosh: 'Transición (whoosh)', pop: 'Aparición de texto (pop)', clic: 'Clic', campana: 'Dato importante (campana)', alerta: 'Alerta suave',
};

/**
 * Modelos de fal (SUP-422: endpoints, entradas y precios de la documentación de fal, sin verificar con una llave).
 * La música se cobra por pedido; los efectos, por segundo.
 */
export const MODELOS_AUDIO = {
  'minimax-music': { tipo: 'MUSICA', nombre: 'MiniMax Music 2.0', endpoint: 'fal-ai/minimax-music/v2', precioUsd: 0.03, por: 'pista' },
  'stable-audio': { tipo: 'MUSICA', nombre: 'Stable Audio 2.5', endpoint: 'fal-ai/stable-audio-25/text-to-audio', precioUsd: 0.2, por: 'pista' },
  'sound-effects': { tipo: 'EFECTO', nombre: 'ElevenLabs Sound Effects V2', endpoint: 'fal-ai/elevenlabs/sound-effects/v2', precioUsd: 0.002, por: 'segundo' },
} as const;
export type ModeloAudio = keyof typeof MODELOS_AUDIO;
export const MODELOS_AUDIO_IDS = Object.keys(MODELOS_AUDIO) as ModeloAudio[];

/** Pistas de 60 a 120 s (se repiten en bucle si el video es más largo); efectos de medio segundo a 5 s. */
export const DURACION_PIEZA = { MUSICA: { min: 60, max: 120, porDefecto: 90 }, EFECTO: { min: 1, max: 5, porDefecto: 1 } } as const;

/** Instrucciones base: siempre instrumental, sin voces ni parecido a una canción conocida (se descarta al escucharla). */
export const PROMPT_TONO: Record<TonoMusica, string> = {
  tranquilo: 'Calm instrumental background music for an e-learning course, soft piano and warm pads, slow tempo, no vocals, seamless loop',
  corporativo: 'Corporate instrumental background music for a training video, light acoustic guitar and soft percussion, steady mid tempo, no vocals, seamless loop',
  alegre: 'Upbeat cheerful instrumental background music for a training video, ukulele and claps, bright, no vocals, seamless loop',
  tension: 'Subtle suspenseful instrumental background music for a safety training video, low strings and soft pulses, no vocals, seamless loop',
  inspirador: 'Inspiring instrumental background music for a course closing, building piano and strings, hopeful, no vocals, seamless loop',
};
export const PROMPT_USO: Record<UsoEfecto, string> = {
  whoosh: 'Short soft whoosh transition sound, clean, no music',
  pop: 'Short soft pop sound for text appearing on screen, clean, no music',
  clic: 'Short subtle interface click sound, clean',
  campana: 'Short gentle notification chime for an important fact, single bell tone',
  alerta: 'Short soft alert sound, two gentle tones, not alarming',
};

export interface PedidoPiezaAudio {
  tipo: TipoPiezaAudio;
  modelo: ModeloAudio;
  tono?: TonoMusica;
  uso?: UsoEfecto;
  /** Lo que se agrega a las instrucciones base (en inglés: los modelos responden mejor). */
  detalle?: string;
  duracionSeg?: number;
}

/** Errores del pedido. Lista vacía = válido. */
export function erroresPedidoPieza(p: PedidoPiezaAudio): string[] {
  const e: string[] = [];
  const m = MODELOS_AUDIO[p.modelo];
  if (!m) return ['El modelo no está en la lista'];
  if (m.tipo !== p.tipo) e.push(`${m.nombre} no genera ${p.tipo === 'MUSICA' ? 'música' : 'efectos'}`);
  if (p.tipo === 'MUSICA' && !p.tono) e.push('La música necesita un tono');
  if (p.tipo === 'EFECTO' && !p.uso) e.push('El efecto necesita un uso');
  if (p.tipo === 'MUSICA' && p.uso) e.push('La música no lleva uso');
  if (p.tipo === 'EFECTO' && p.tono) e.push('El efecto no lleva tono');
  const d = DURACION_PIEZA[p.tipo];
  if (p.duracionSeg !== undefined && (p.duracionSeg < d.min || p.duracionSeg > d.max)) e.push(`La duración va de ${d.min} a ${d.max} s`);
  if ((p.detalle ?? '').length > 300) e.push('El detalle tiene hasta 300 caracteres');
  return e;
}

/** Las instrucciones completas que se envían. */
export function promptPieza(p: PedidoPiezaAudio): string {
  const base = p.tipo === 'MUSICA' ? PROMPT_TONO[p.tono!] : PROMPT_USO[p.uso!];
  const extra = (p.detalle ?? '').trim();
  return extra ? `${base}. ${extra}` : base;
}

/** El nombre con que aparece en la biblioteca: «Corporativo · MiniMax Music 2.0». */
export function nombrePieza(p: PedidoPiezaAudio): string {
  return `${p.tipo === 'MUSICA' ? NOMBRE_TONO[p.tono!] : NOMBRE_USO[p.uso!]} · ${MODELOS_AUDIO[p.modelo].nombre}`;
}

/** El endpoint y la entrada de fal para el pedido (con las instrucciones ya guardadas en la pieza, si se pasan). */
export function entradaPieza(p: PedidoPiezaAudio, prompt = promptPieza(p)): { endpoint: string; entrada: Record<string, unknown>; duracionSeg: number } {
  const duracionSeg = p.duracionSeg ?? DURACION_PIEZA[p.tipo].porDefecto;
  const m = MODELOS_AUDIO[p.modelo];
  if (p.modelo === 'minimax-music') return { endpoint: m.endpoint, duracionSeg, entrada: { prompt, lyrics_prompt: '[instrumental]', audio_setting: { sample_rate: 44100, bitrate: 128000, format: 'mp3' } } };
  if (p.modelo === 'stable-audio') return { endpoint: m.endpoint, duracionSeg, entrada: { prompt, seconds_total: duracionSeg } };
  return { endpoint: m.endpoint, duracionSeg, entrada: { text: prompt, duration_seconds: duracionSeg, prompt_influence: 0.5 } };
}

/** Costo previsto en USD (el real lo registra la conciliación). */
export function costoPrevistoPieza(p: PedidoPiezaAudio): number {
  const m = MODELOS_AUDIO[p.modelo];
  const duracion = p.duracionSeg ?? DURACION_PIEZA[p.tipo].porDefecto;
  return Math.round((m.por === 'segundo' ? m.precioUsd * duracion : m.precioUsd) * 10_000) / 10_000;
}
