// HU-2015 (ADR-025) · Clips hablados del personaje del cliente con Kling AI Avatar v2 en fal: la imagen en plano medio
// de su ficha aprobada y la narración de la pantalla. Pro o Standard según el nivel de calidad; si Pro falla, Standard.
// La duración la marca el audio; un clip de más de 30 s pide confirmar su costo. En el posproceso se descarta el audio
// de Kling (llega 3 dB más bajo) y se usa la narración original normalizada, a 720p con `+faststart`
// (docs/ia-multimedia/06-avatar-del-cliente.md §6).
import type { NivelCalidad } from './nivel-calidad.js';

export const MODELOS_KLING = ['pro', 'standard'] as const;
export type ModeloKling = (typeof MODELOS_KLING)[number];
export const ENDPOINT_KLING: Record<ModeloKling, string> = {
  pro: 'fal-ai/kling-video/ai-avatar/v2/pro',
  standard: 'fal-ai/kling-video/ai-avatar/v2/standard',
};
export const NOMBRE_KLING: Record<ModeloKling, string> = { pro: 'Kling Avatar v2 Pro', standard: 'Kling Avatar v2 Standard' };
/** Se cobra por segundo de salida (tarifas de diciembre de 2026). */
export const COSTO_SEG_KLING: Record<ModeloKling, number> = { pro: 0.115, standard: 0.0562 };
/** Más de esto pide confirmar el costo; lo recomendado es de 10 a 30 s. */
export const MAX_SEG_SIN_CONFIRMAR = 30;
/** El clip del SCORM debe pesar menos de esto por segundo (criterio de aceptación de HU-2015). */
export const MAX_KB_POR_SEG = 100;
export const ESTADOS_CLIP = ['GENERANDO', 'LISTO', 'ERROR'] as const;
export type EstadoClip = (typeof ESTADOS_CLIP)[number];

/** Estándar usa Standard; alto y máximo, Pro (ADR-026: la calidad la elige el cliente). */
export const modeloKlingDe = (nivel: NivelCalidad): ModeloKling => (nivel === 'estandar' ? 'standard' : 'pro');

export const costoClipUsd = (segundos: number, modelo: ModeloKling): number => Math.round(Math.max(0, segundos) * COSTO_SEG_KLING[modelo] * 100) / 100;

/**
 * ADR-033 · Por qué un clip ya no corresponde a su pantalla: `texto` si la narración cambió y su voz todavía no se
 * generó de nuevo (o ya no existe), `voz` si la voz se generó de nuevo después del clip. Un clip se hace con un audio:
 * si la pantalla ya no suena con ese audio, la boca del personaje no coincide con lo que se oye.
 */
export const MOTIVOS_CLIP_VIEJO = ['texto', 'voz'] as const;
export type MotivoClipViejo = (typeof MOTIVOS_CLIP_VIEJO)[number];
export function clipDesactualizado(clip: { audioRecursoId: string }, narracion: { estado: string; audioRecursoId: string | null } | null | undefined): MotivoClipViejo | null {
  if (!narracion || narracion.estado !== 'ACTUALIZADA' || !narracion.audioRecursoId) return 'texto';
  return narracion.audioRecursoId === clip.audioRecursoId ? null : 'voz';
}
/** Lo que hay que hacer, para el aviso. */
export const avisoClipViejo = (pantallaId: string, motivo: MotivoClipViejo): string =>
  motivo === 'texto'
    ? `Cambió el texto que dice el personaje en ${pantallaId}: genera su voz de nuevo y después vuelve a generar el personaje de esa pantalla.`
    : `La voz de ${pantallaId} se generó de nuevo: vuelve a generar el personaje de esa pantalla.`;

/** El id del bloque de video del clip en su pantalla (uno por pantalla: rehacerlo lo reemplaza). */
export const bloqueClipId = (pantallaId: string): string => `${pantallaId}-avatar`;

/**
 * ADR-031 · «Solo el personaje»: el clip sobre verde se recorta a un retrato 3:4 centrado (el personaje va al centro de
 * la toma) de 540 × 720. El verde se queda: el reproductor lo quita en el navegador.
 */
export const FILTRO_RECORTE = 'crop=trunc(ih*3/8)*2:ih,scale=540:720:flags=lanczos,setsar=1';
/** El póster del clip recortado: la misma porción de la toma, a 540 × 720. */
export const TAMANO_RETRATO = { ancho: 540, alto: 720 } as const;

/** El prompt de Kling (§4): habla con naturalidad, sin salir del estilo, con el fondo quieto. */
export function promptKling(opciones: { verde?: boolean } = {}): string {
  return opciones.verde
    ? 'The character talks naturally and warmly to the viewer, clear lip movements matching the speech, small friendly hand gestures. Keep the same flat illustrated style. The flat green background stays exactly the same, still and uniform, with no shadows.'
    : 'The character talks naturally and warmly to the viewer, clear lip movements matching the speech, small friendly hand gestures. Keep the same flat illustrated style, the background stays still.';
}

/** La entrada de fal: la imagen en plano medio, la narración (marca la duración) y el prompt. */
export function entradaKling(modelo: ModeloKling, urls: { imagen: string; audio: string }, opciones: { verde?: boolean } = {}) {
  return { endpoint: ENDPOINT_KLING[modelo], entrada: { image_url: urls.imagen, audio_url: urls.audio, prompt: promptKling(opciones) } };
}

/**
 * El posproceso para el SCORM (§6, probado con ffmpeg 6.1): el video de Kling a 1280 × 720 (corrige el 1072 de Pro),
 * con la narración original normalizada a -16 LUFS en lugar del audio de Kling, `apad` + `-shortest` para conservar la
 * duración del video y `+faststart` para que empiece a verse antes de descargarse entero.
 */
export function argsPosprocesoClip(video: string, narracion: string, salida: string, opciones: { recortado?: boolean } = {}): string[] {
  return [
    '-y', '-i', video, '-i', narracion, '-map', '0:v', '-map', '1:a',
    '-vf', opciones.recortado ? FILTRO_RECORTE : 'scale=1280:720:flags=lanczos,setsar=1', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-maxrate', '450k', '-bufsize', '900k', '-pix_fmt', 'yuv420p',
    '-af', 'loudnorm=I=-16:TP=-1:LRA=11,apad', '-shortest', '-ar', '48000', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', salida,
  ];
}
