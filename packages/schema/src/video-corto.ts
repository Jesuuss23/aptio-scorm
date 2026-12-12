// HU-1901 · Videos cortos para redes (IA-24, ADR-023). Un video de 30 a 90 s que sale de un curso ya generado: la IA
// elige las pantallas que mejor cuentan el tema (con su voz, sus gestos y su animación), escribe el gancho del inicio, un
// rótulo corto por pantalla y el cierre. El diseñador lo revisa y lo ajusta antes de exportar; el worker lo graba con el
// mismo reproductor y el kit del cliente en 9:16, 1:1 o 16:9. No hay voz nueva: cada pantalla lleva la narración que ya
// tiene, así que no se paga voz y la boca sigue sincronizada. Reglas puras que usan el worker (validación extra de IA-24
// y el armado del video), la API (al exportar), la web (el editor del guion) y la API simulada de las pruebas.
import { type CursoDoc, type PantallaDoc, pantallasDe } from './revision.js';
import { duracionPantalla } from './tiempos.js';

type Tiempo = { retardoS?: number; finS?: number };

export const TAREA_VIDEO_CORTO = 'IA-24';
/** Tipo de la `Propuesta` que guarda el guion propuesto (del curso entero). */
export const TIPO_VIDEO_CORTO = 'video-corto';

/** Formatos del video corto: vertical (historias y reels), cuadrado (muro) y horizontal. */
export const RELACIONES = ['9:16', '1:1', '16:9'] as const;
export type Relacion = (typeof RELACIONES)[number];
export const NOMBRE_RELACION: Record<Relacion, string> = { '9:16': 'Vertical 9:16', '1:1': 'Cuadrado 1:1', '16:9': 'Horizontal 16:9' };

/** Lo que dura un video corto, en segundos. */
export const DURACION_CORTO = { minima: 30, maxima: 90, porDefecto: 45 } as const;
/** Las duraciones que se pueden pedir a la IA. */
export const DURACIONES_OBJETIVO = [30, 45, 60, 90] as const;
/** La tarjeta del gancho (al inicio) y la del cierre (al final), sin voz. */
export const TARJETA_S = { gancho: 2.5, cierre: 3 } as const;
/** Cuántas pantallas puede tener el video. */
export const ESCENAS = { minimas: 2, maximas: 8 } as const;
/** Largo máximo de cada texto: se leen en un teléfono, en un par de segundos. */
export const LARGO = { titulo: 80, gancho: 80, rotulo: 50, cierre: 80 } as const;

/** Tipos de pantalla y de bloque que en un video no se pueden responder: no entran en el video corto. */
const TIPOS_SIN_VIDEO = new Set(['interactiva', 'evaluacion', 'video']);
const BLOQUES_SIN_VIDEO = new Set(['interaccion', 'video']);

export interface EscenaCorto {
  pantallaId: string;
  /** Texto corto sobre la pantalla (arriba); null: sin rótulo. */
  rotulo: string | null;
}
/** El guion del video corto: lo que se exporta (después de revisarlo). */
export interface GuionCorto {
  titulo: string;
  gancho: string;
  escenas: EscenaCorto[];
  cierre: string;
}
/** Salida de IA-24 v1. */
export interface SalidaVideoCorto extends Omit<GuionCorto, 'escenas'> {
  resumen: string;
  escenas: (EscenaCorto & { motivo: string })[];
}
/** Lo que se guarda en `Propuesta.cambios`. */
export interface CambiosVideoCorto {
  duracionObjetivoS: number;
  guion: GuionCorto;
  motivos: Record<string, string>;
  duracionS: number;
  huella: null;
}

type PantallaConTiempos = PantallaDoc & { ajustes?: Record<string, Tiempo | undefined>; narracion?: PantallaDoc['narracion'] & { porIdioma?: { es?: { duracionMs?: number }; en?: { duracionMs?: number } } } };

/** Lo que dura la pantalla en el video (su voz + 1 s, o lo que tarde su último elemento). */
export function duracionEscena(p: PantallaDoc, idioma: 'es' | 'en' = 'es'): number {
  const c = p as PantallaConTiempos;
  return duracionPantalla(c.narracion?.porIdioma?.[idioma]?.duracionMs, c.ajustes ?? {});
}

/** Por qué una pantalla no puede ir en el video corto; null si puede. */
export function motivoNoElegible(p: PantallaDoc, idioma: 'es' | 'en' = 'es'): string | null {
  if (TIPOS_SIN_VIDEO.has(p.tipo) || p.bloques.some((b) => BLOQUES_SIN_VIDEO.has(b.tipo))) return 'tiene una actividad o un video, que en un video no se responden';
  if (!p.narracion?.porIdioma?.[idioma]?.recursoAudioId) return `no tiene narración en ${idioma === 'en' ? 'inglés' : 'español'}`;
  return null;
}

/** Las pantallas que pueden ir en el video corto, en el orden del curso. */
export const pantallasElegibles = (doc: CursoDoc, idioma: 'es' | 'en' = 'es') => pantallasDe(doc).filter((p) => !motivoNoElegible(p, idioma));

/** Lo que dura el video: las dos tarjetas más cada pantalla elegida. */
export function duracionGuion(guion: Pick<GuionCorto, 'escenas'>, doc: CursoDoc, idioma: 'es' | 'en' = 'es'): number {
  const porId = new Map(pantallasDe(doc).map((p) => [p.id, p]));
  const pantallas = guion.escenas.reduce((s, e) => { const p = porId.get(e.pantallaId); return s + (p ? duracionEscena(p, idioma) : 0); }, 0);
  return Math.round((TARJETA_S.gancho + pantallas + TARJETA_S.cierre) * 100) / 100;
}

const largo = (campo: string, texto: string | null | undefined, max: number, errores: string[], obligatorio = true) => {
  const t = (texto ?? '').trim();
  if (obligatorio && !t) errores.push(`Falta ${campo}`);
  else if (t.length > max) errores.push(`${campo[0]!.toUpperCase()}${campo.slice(1)} tiene ${t.length} caracteres; el máximo es ${max}`);
};

/**
 * Lo que debe cumplir un guion para exportarse (y la salida de IA-24): textos cortos, de 2 a 8 pantallas del curso sin
 * repetir, sin actividades ni videos, con narración en el idioma, y un video de 30 a 90 s.
 */
export function erroresGuionCorto(guion: GuionCorto, doc: CursoDoc, idioma: 'es' | 'en' = 'es'): string[] {
  const errores: string[] = [];
  largo('el título', guion.titulo, LARGO.titulo, errores);
  largo('el gancho', guion.gancho, LARGO.gancho, errores);
  largo('el cierre', guion.cierre, LARGO.cierre, errores);
  const escenas = guion.escenas ?? [];
  if (escenas.length < ESCENAS.minimas || escenas.length > ESCENAS.maximas) errores.push(`El video lleva de ${ESCENAS.minimas} a ${ESCENAS.maximas} pantallas; tiene ${escenas.length}`);
  const porId = new Map(pantallasDe(doc).map((p) => [p.id, p]));
  const vistas = new Set<string>();
  for (const e of escenas) {
    const p = porId.get(e.pantallaId);
    if (!p) { errores.push(`La pantalla «${e.pantallaId}» no existe en el curso`); continue; }
    if (vistas.has(e.pantallaId)) errores.push(`La pantalla «${e.pantallaId}» está repetida`);
    vistas.add(e.pantallaId);
    const motivo = motivoNoElegible(p, idioma);
    if (motivo) errores.push(`La pantalla «${e.pantallaId}» no puede ir en el video: ${motivo}`);
    largo(`el rótulo de «${e.pantallaId}»`, e.rotulo, LARGO.rotulo, errores, false);
  }
  if (!errores.length) {
    const d = duracionGuion(guion, doc, idioma);
    if (d < DURACION_CORTO.minima || d > DURACION_CORTO.maxima) errores.push(`El video dura ${formatoSegundos(d)}; debe durar de ${DURACION_CORTO.minima} a ${DURACION_CORTO.maxima} s`);
  }
  return errores;
}

/** 43.2 → «43 s»; 75 → «1:15 min». */
export function formatoSegundos(s: number): string {
  const r = Math.round(s);
  return r < 60 ? `${r} s` : `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')} min`;
}

/** La salida de IA-24 como guion (sin los motivos, que se guardan aparte para el diseñador). */
export function guionDe(s: SalidaVideoCorto): GuionCorto {
  return {
    titulo: s.titulo.trim(), gancho: s.gancho.trim(), cierre: s.cierre.trim(),
    escenas: s.escenas.map((e) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo?.trim() || null })),
  };
}

/** `9:16` → `9x16` (para el nombre del archivo). */
export const relacionEnNombre = (r: Relacion) => r.replace(':', 'x');
