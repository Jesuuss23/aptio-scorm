// HU-1901 · Videos cortos para redes (IA-24, ADR-023). Un video de 30 a 90 s que sale de un curso ya generado: la IA
// elige las pantallas que mejor cuentan el tema (con su voz, sus gestos y su animación), escribe el gancho del inicio, un
// rótulo corto por pantalla y el cierre. El diseñador lo revisa y lo ajusta antes de exportar; el worker lo graba con el
// mismo reproductor y el kit del cliente en 9:16, 1:1 o 16:9. No hay voz nueva: cada pantalla lleva la narración que ya
// tiene, así que no se paga voz y la boca sigue sincronizada. Reglas puras que usan el worker (validación extra de IA-24
// y el armado del video), la API (al exportar), la web (el editor del guion) y la API simulada de las pruebas.
import { type CursoDoc, type PantallaDoc, pantallasDe } from './revision.js';
import { duracionPantalla } from './tiempos.js';
import type { TonoMusica } from './biblioteca-audio.js';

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
export const TARJETA_S = { gancho: 2.5, cierre: 3, llamado: 3 } as const;
/** Cuántas pantallas puede tener el video. */
export const ESCENAS = { minimas: 2, maximas: 8 } as const;
/** Largo máximo de cada texto: se leen en un teléfono, en un par de segundos. */
export const LARGO = { titulo: 80, gancho: 80, rotulo: 50, cierre: 80, llamado: 60, enlace: 80, narracion: 400 } as const;

/**
 * ADR-027 (fase 4, entrega 2) · La voz del video: la del curso (cada pantalla con su narración, sin costo) o la historia
 * narrada con voz nueva (la IA reescribe la narración de cada pantalla como parte de la historia y el video la dice con
 * la misma voz de esa pantalla). La voz nueva se paga en cada exportación y el equipo confirma su costo antes.
 */
export const VOCES_CORTO = ['curso', 'historia'] as const;
export type VozCorto = (typeof VOCES_CORTO)[number];
export const NOMBRE_VOZ_CORTO: Record<VozCorto, string> = { curso: 'La voz del curso (sin costo)', historia: 'La historia narrada con voz nueva' };
/** Caracteres por segundo con que se estima lo que dura una narración nueva antes de decirla (español leído). */
export const CARACTERES_POR_SEGUNDO = 15;
/**
 * Lo que cuesta cada millón de caracteres de voz, por proveedor (las mismas tarifas que `costoVoz` de `@aptio/ai`; una
 * prueba las compara). Es un estimado: el costo real queda en el registro de consumo.
 */
export const TARIFA_VOZ_USD_MILLON = { 'eleven-v4': 80, elevenlabs: 200, google: { 'Chirp3-HD': 30, Neural2: 16, otra: 16 } } as const;

/** ADR-027 (fase 4) · Dónde va la tarjeta del llamado a la acción: después del gancho, en medio de las pantallas o al final. */
export const POSICIONES_LLAMADO = ['inicio', 'medio', 'final'] as const;
export type PosicionLlamado = (typeof POSICIONES_LLAMADO)[number];
export const NOMBRE_POSICION_LLAMADO: Record<PosicionLlamado, string> = { inicio: 'Al inicio, después del gancho', medio: 'En medio del video', final: 'Al final, después del cierre' };
/** El llamado a la acción: lo que se pide («Síguenos», «Inscríbete») y, si hay, el enlace o la cuenta. Lo escribe el equipo. */
export interface LlamadoCorto { texto: string; enlace?: string; posicion: PosicionLlamado }

/** Tipos de pantalla y de bloque que en un video no se pueden responder: no entran en el video corto. */
const TIPOS_SIN_VIDEO = new Set(['interactiva', 'evaluacion', 'video']);
const BLOQUES_SIN_VIDEO = new Set(['interaccion', 'video']);

/**
 * HU-1902 · Plantillas del video corto: la estructura que la IA sigue y que se comprueba al validar. «libre» es el guion
 * sin plantilla de HU-1901.
 */
export const PLANTILLAS = ['libre', 'dato-impactante', 'mito-realidad', 'paso-a-paso', 'pregunta', 'caso', 'historia'] as const;
export type PlantillaCorto = (typeof PLANTILLAS)[number];
export const NOMBRE_PLANTILLA: Record<PlantillaCorto, string> = {
  libre: 'Libre', 'dato-impactante': 'Dato impactante', 'mito-realidad': 'Mito o realidad', 'paso-a-paso': 'Paso a paso', pregunta: 'Pregunta al espectador', caso: 'Caso', historia: 'Historia',
};
/** Lo que hace cada plantilla, para la web y para el prompt. */
export const EXPLICA_PLANTILLA: Record<PlantillaCorto, string> = {
  libre: 'La IA elige la estructura que mejor cuenta el tema.',
  'dato-impactante': 'Abre con una cifra del curso que sorprende y la explica.',
  'mito-realidad': 'Desmiente una creencia común: cada pantalla es un mito o la realidad.',
  'paso-a-paso': 'Enseña un procedimiento en orden, un paso por pantalla.',
  pregunta: 'Abre con una pregunta al espectador y la responde al final.',
  caso: 'Cuenta un caso real del curso: qué pasó, por qué y qué aprender.',
  historia: 'Cuenta el tema como una historia: una persona con un problema, lo que pasa y cómo lo resuelve.',
};

/** HU-1902 · Las reglas de cada plantilla tal como van en el prompt de IA-24 v2 (las comprueba `erroresPlantilla`). */
export const REGLAS_PLANTILLA: Record<PlantillaCorto, string[]> = {
  libre: ['Elige tú la estructura que mejor cuente el tema.'],
  'dato-impactante': [
    'El gancho lleva una cifra que dice el curso, escrita en números (por ejemplo «6 tipos de energía…»).',
    'La primera pantalla es la que dice ese dato, con un rótulo que lo repite; las siguientes lo explican y llevan a la acción.',
  ],
  'mito-realidad': [
    'Cada rótulo empieza con «Mito:» o «Realidad:». La primera pantalla es un mito y después de cada mito viene su realidad.',
    'Los mitos son creencias que el curso desmiente; no inventes mitos que el curso no trate.',
  ],
  'paso-a-paso': [
    'Las pantallas van en el orden del curso y cada una lleva un rótulo con su paso (por ejemplo «Pasos 1 a 3: …»).',
    'El gancho dice cuántos pasos son y para qué sirven.',
  ],
  pregunta: [
    'El gancho es una pregunta al espectador (termina en «?») y el cierre la responde (no termina en «?»).',
    'Las pantallas llevan de la duda a la respuesta.',
  ],
  caso: [
    'Cuenta un caso que está en el curso: al menos 3 pantallas, cada una con un rótulo de su parte («El caso», «Por qué pasó», «La lección»…).',
    'El gancho resume el caso en una frase; el cierre es la lección.',
  ],
  historia: [
    'Cuenta el tema como una historia con una protagonista o un protagonista del puesto, sin nombre propio (por ejemplo «Una técnica de mantenimiento»), que tiene un problema y lo resuelve con lo que enseña el curso.',
    'El gancho presenta a esa persona y su problema en una frase.',
    'Al menos 3 pantallas, cada una con un rótulo de su parte de la historia, en este orden: el problema, lo que pasa y cómo lo resuelve (por ejemplo «El problema: …», «Lo que pasó: …», «Cómo lo resolvió: …»).',
    'El cierre es la lección de la historia.',
  ],
};

export interface EscenaCorto {
  pantallaId: string;
  /** Texto corto sobre la pantalla (arriba); null: sin rótulo. */
  rotulo: string | null;
  /** ADR-027 (fase 4, entrega 2) · La narración de la pantalla contada como historia (IA-24 v4, plantilla «Historia»). */
  narracion?: string;
}
/** El guion del video corto: lo que se exporta (después de revisarlo). */
export interface GuionCorto {
  /** HU-1902 · La plantilla con que se propuso; sin ella, «libre». */
  plantilla?: PlantillaCorto;
  /** HU-2011 · IA-24 v3 · El tono de la música que propone la IA; el equipo elige la pista aprobada en Entrega. */
  tonoMusica?: TonoMusica;
  titulo: string;
  gancho: string;
  escenas: EscenaCorto[];
  cierre: string;
  /** ADR-027 (fase 4) · El llamado a la acción, si el equipo lo agrega. */
  llamado?: LlamadoCorto;
  /** ADR-027 (fase 4, entrega 2) · La voz del video; sin ella, la del curso. */
  voz?: VozCorto;
}
/** Salida de IA-24 v1. */
export interface SalidaVideoCorto extends Omit<GuionCorto, 'escenas'> {
  resumen: string;
  escenas: (EscenaCorto & { motivo: string })[];
}
/** Lo que se guarda en `Propuesta.cambios`. */
export interface CambiosVideoCorto {
  duracionObjetivoS: number;
  /** HU-1902 · La plantilla pedida (también va en `guion.plantilla` si no es «libre»). */
  plantilla?: PlantillaCorto;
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
  // ADR-027 (fase 4, entrega 3) · El clip hablado del personaje del cliente no es un video que se mire: es la escena.
  const esClip = (b: { tipo: string }) => b.tipo === 'video' && (b as { narracionIncluida?: boolean }).narracionIncluida === true;
  if (TIPOS_SIN_VIDEO.has(p.tipo) || p.bloques.some((b) => BLOQUES_SIN_VIDEO.has(b.tipo) && !esClip(b))) return 'tiene una actividad o un video, que en un video no se responden';
  if (!p.narracion?.porIdioma?.[idioma]?.recursoAudioId) return `no tiene narración en ${idioma === 'en' ? 'inglés' : 'español'}`;
  return null;
}

/** ADR-027 (fase 4, entrega 3) · Lo que se ve en el video en lugar de la pantalla del curso. */
export type EscenaVideoCorto = 'clip' | 'ilustracion' | 'pantalla';
export const NOMBRE_ESCENA_CORTO: Record<EscenaVideoCorto, string> = { clip: 'Clip del personaje', ilustracion: 'Ilustración en grande', pantalla: 'Pantalla del curso' };

/**
 * ADR-027 (fase 4, entrega 3) · La escena de la pantalla en el video corto: su clip hablado del personaje del cliente
 * (salvo con la voz nueva de la historia: el clip dice la narración del curso), si no su primera ilustración no
 * decorativa y, si no, la pantalla del curso. El exportador además exige que el archivo esté (`escenaDe`).
 */
export function escenaCorto(p: PantallaDoc, vozNueva = false): EscenaVideoCorto {
  const bloques = p.bloques as { tipo: string; recursoId?: string; narracionIncluida?: boolean; decorativa?: boolean }[];
  if (!vozNueva && bloques.some((b) => b.tipo === 'video' && b.narracionIncluida === true && b.recursoId)) return 'clip';
  if (bloques.some((b) => b.tipo === 'imagen' && b.decorativa !== true && b.recursoId)) return 'ilustracion';
  return 'pantalla';
}

/** Las pantallas que pueden ir en el video corto, en el orden del curso. */
export const pantallasElegibles = (doc: CursoDoc, idioma: 'es' | 'en' = 'es') => pantallasDe(doc).filter((p) => !motivoNoElegible(p, idioma));

/** ADR-027 (fase 4, entrega 2) · Lo que se estima que dura una narración nueva antes de decirla, en milisegundos. */
export const duracionEstimadaMs = (texto: string) => Math.round((texto.trim().length / CARACTERES_POR_SEGUNDO) * 1000);

/** Lo que dura la pantalla en el video con la voz pedida: con la historia, su narración nueva estimada + 1 s. */
export function duracionEscenaCon(p: PantallaDoc, escena: Pick<EscenaCorto, 'narracion'>, voz: VozCorto | undefined, idioma: 'es' | 'en' = 'es'): number {
  if (voz !== 'historia') return duracionEscena(p, idioma);
  return duracionPantalla(duracionEstimadaMs(escena.narracion ?? ''), (p as PantallaConTiempos).ajustes ?? {});
}

/**
 * Lo que dura el video: el gancho, el cierre, el llamado a la acción si lo hay y cada pantalla elegida (con la voz
 * nueva, estimado por el largo de su narración; el video final usa lo que dura de verdad).
 */
export function duracionGuion(guion: Pick<GuionCorto, 'escenas' | 'llamado' | 'voz'>, doc: CursoDoc, idioma: 'es' | 'en' = 'es'): number {
  const porId = new Map(pantallasDe(doc).map((p) => [p.id, p]));
  const pantallas = guion.escenas.reduce((s, e) => { const p = porId.get(e.pantallaId); return s + (p ? duracionEscenaCon(p, e, guion.voz, idioma) : 0); }, 0);
  return Math.round((TARJETA_S.gancho + pantallas + TARJETA_S.cierre + (guion.llamado ? TARJETA_S.llamado : 0)) * 100) / 100;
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
  if (guion.llamado) {
    largo('el texto del llamado a la acción', guion.llamado.texto, LARGO.llamado, errores);
    largo('el enlace del llamado a la acción', guion.llamado.enlace, LARGO.enlace, errores, false);
    if (!(POSICIONES_LLAMADO as readonly string[]).includes(guion.llamado.posicion)) errores.push('El llamado a la acción va al inicio, en medio o al final');
  }
  if (guion.voz !== undefined && !(VOCES_CORTO as readonly string[]).includes(guion.voz)) errores.push('La voz del video es la del curso o la historia narrada');
  if (guion.voz === 'historia') {
    const sinTexto = escenas.filter((e) => !e.narracion?.trim()).map((e) => `«${e.pantallaId}»`);
    if (sinTexto.length) errores.push(`Con la voz nueva, cada pantalla lleva su narración (falta en ${sinTexto.join(', ')})`);
    for (const e of escenas) largo(`la narración de «${e.pantallaId}»`, e.narracion, LARGO.narracion, errores, false);
  }
  if (!errores.length) errores.push(...erroresPlantilla(guion, doc));
  if (!errores.length) {
    const d = duracionGuion(guion, doc, idioma);
    if (d < DURACION_CORTO.minima || d > DURACION_CORTO.maxima) errores.push(`El video dura ${formatoSegundos(d)}; debe durar de ${DURACION_CORTO.minima} a ${DURACION_CORTO.maxima} s`);
  }
  return errores;
}

const empiezaCon = (t: string | null, palabra: RegExp) => Boolean(t && palabra.test(t.trim()));
const MITO = /^mito\b/i;
const REALIDAD = /^realidad\b/i;

/** HU-1902 · Lo que pide cada plantilla, además de las reglas comunes. */
export function erroresPlantilla(guion: GuionCorto, doc: CursoDoc): string[] {
  const p = guion.plantilla ?? 'libre';
  const escenas = guion.escenas;
  const sinRotulo = escenas.filter((e) => !e.rotulo?.trim()).map((e) => `«${e.pantallaId}»`);
  const errores: string[] = [];
  if (p === 'dato-impactante') {
    if (!/\d/.test(guion.gancho)) errores.push('Dato impactante: el gancho lleva la cifra en números (por ejemplo «6 tipos de energía…»)');
    if (!escenas[0]?.rotulo?.trim()) errores.push('Dato impactante: la primera pantalla lleva un rótulo con el dato');
  } else if (p === 'mito-realidad') {
    if (!empiezaCon(escenas[0]?.rotulo ?? null, MITO)) errores.push('Mito o realidad: el rótulo de la primera pantalla empieza con «Mito»');
    if (!escenas.some((e) => empiezaCon(e.rotulo, REALIDAD))) errores.push('Mito o realidad: al menos un rótulo empieza con «Realidad»');
    const otras = escenas.filter((e) => !empiezaCon(e.rotulo, MITO) && !empiezaCon(e.rotulo, REALIDAD)).map((e) => `«${e.pantallaId}»`);
    if (otras.length) errores.push(`Mito o realidad: cada rótulo empieza con «Mito» o «Realidad» (no lo hacen ${otras.join(', ')})`);
  } else if (p === 'paso-a-paso') {
    const orden = new Map(pantallasDe(doc).map((x, i) => [x.id, i]));
    const posiciones = escenas.map((e) => orden.get(e.pantallaId) ?? -1);
    if (posiciones.some((x, i) => i > 0 && x < posiciones[i - 1]!)) errores.push('Paso a paso: las pantallas van en el orden del curso');
    if (sinRotulo.length) errores.push(`Paso a paso: cada pantalla lleva un rótulo con su paso (faltan en ${sinRotulo.join(', ')})`);
  } else if (p === 'pregunta') {
    if (!guion.gancho.trim().endsWith('?')) errores.push('Pregunta al espectador: el gancho es una pregunta (termina en «?»)');
    if (guion.cierre.trim().endsWith('?')) errores.push('Pregunta al espectador: el cierre responde la pregunta, no termina en «?»');
  } else if (p === 'caso') {
    if (escenas.length < 3) errores.push('Caso: lleva al menos 3 pantallas (qué pasó, por qué y qué aprender)');
    if (sinRotulo.length) errores.push(`Caso: cada pantalla lleva un rótulo con su parte del caso (faltan en ${sinRotulo.join(', ')})`);
  } else if (p === 'historia') {
    if (escenas.length < 3) errores.push('Historia: lleva al menos 3 pantallas (el problema, lo que pasa y cómo lo resuelve)');
    if (sinRotulo.length) errores.push(`Historia: cada pantalla lleva un rótulo con su parte de la historia (faltan en ${sinRotulo.join(', ')})`);
  }
  return errores;
}

type VozPantalla = { proveedor?: string; voz?: string };

/** Lo que cuesta decir tantos caracteres con esa voz, en US$ (estimado; ver `TARIFA_VOZ_USD_MILLON`). */
export function costoVozUsd(caracteres: number, voz: VozPantalla | undefined): number {
  const proveedor = voz?.proveedor ?? 'google';
  if (proveedor === 'simulado') return 0;
  const g = TARIFA_VOZ_USD_MILLON.google;
  const tarifa = proveedor === 'eleven-v4' ? TARIFA_VOZ_USD_MILLON['eleven-v4'] : proveedor === 'elevenlabs' ? TARIFA_VOZ_USD_MILLON.elevenlabs
    : (voz?.voz ?? '').includes('Chirp3-HD') ? g['Chirp3-HD'] : (voz?.voz ?? '').includes('Neural2') ? g.Neural2 : g.otra;
  return Math.round(caracteres * tarifa) / 1_000_000;
}

/**
 * ADR-027 (fase 4, entrega 2) · Lo que cuesta la voz nueva del guion: cada narración con la voz de su pantalla. Con la
 * voz del curso, 0. El equipo lo confirma antes de exportar y la API lo comprueba.
 */
export function costoNarracionHistoria(guion: Pick<GuionCorto, 'escenas' | 'voz'>, doc: CursoDoc, idioma: 'es' | 'en' = 'es'): { caracteres: number; usd: number } {
  if (guion.voz !== 'historia') return { caracteres: 0, usd: 0 };
  const porId = new Map(pantallasDe(doc).map((p) => [p.id, p]));
  let caracteres = 0;
  let usd = 0;
  for (const e of guion.escenas) {
    const n = (e.narracion ?? '').trim().length;
    const voz = (porId.get(e.pantallaId)?.narracion as { porIdioma?: Record<string, { voz?: VozPantalla } | undefined> } | undefined)?.porIdioma?.[idioma]?.voz;
    caracteres += n;
    usd += costoVozUsd(n, voz);
  }
  return { caracteres, usd: Math.round(usd * 1_000_000) / 1_000_000 };
}

/** 43.2 → «43 s»; 75 → «1:15 min». */
export function formatoSegundos(s: number): string {
  const r = Math.round(s);
  return r < 60 ? `${r} s` : `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')} min`;
}

/** La salida de IA-24 como guion (sin los motivos, que se guardan aparte para el diseñador). */
export function guionDe(s: SalidaVideoCorto, plantilla: PlantillaCorto = 'libre'): GuionCorto {
  return {
    ...(plantilla !== 'libre' ? { plantilla } : {}),
    ...(s.tonoMusica ? { tonoMusica: s.tonoMusica } : {}),
    titulo: s.titulo.trim(), gancho: s.gancho.trim(), cierre: s.cierre.trim(),
    escenas: s.escenas.map((e) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo?.trim() || null, ...(e.narracion?.trim() ? { narracion: e.narracion.trim() } : {}) })),
  };
}

/** `9:16` → `9x16` (para el nombre del archivo). */
export const relacionEnNombre = (r: Relacion) => r.replace(':', 'x');
