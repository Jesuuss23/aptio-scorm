// HU-2011 · Mezcla del video (ADR-025, M4). Lo que no necesita ffmpeg: cuándo habla la voz en el plan, la curva de volumen
// de la música (baja mientras se habla y sube en las pausas), cuándo suena cada efecto según la plantilla y los argumentos
// de ffmpeg para medir y aplicar la mezcla en dos pasadas a -14 LUFS con los picos en -1 dB (el volumen de las redes). El worker corre
// ffmpeg con estos argumentos sobre el MP4 ya unido: el video y los subtítulos se copian sin volver a codificar.
import type { UsoEfecto } from '@aptio/schema/biblioteca-audio';
import type { PlantillaCorto } from '@aptio/schema/video-corto';
import { IDIOMA_PISTA, type PlanVideo, VIDEO } from './video.ts';
import type { Idioma } from '@aptio/player';

/**
 * Los valores de la mezcla: el volumen final, el de la música de fondo, cuánto baja mientras se habla, la rampa de bajada
 * y subida, el volumen de los efectos y el fundido de salida de la música.
 */
export const MEZCLA = { lufs: -14, picoDbtp: -1, lra: 11, musicaDb: -18, duckingDb: 12, rampaS: 0.3, efectoDb: -6, finMusicaS: 2 } as const;

/** Los efectos de cada video: al pasar de una pantalla a otra y al entrar una tarjeta (gancho, cierre o llamado). */
export const EFECTOS_VIDEO: Record<'curso' | PlantillaCorto, { transicion: UsoEfecto | null; tarjeta: UsoEfecto | null }> = {
  // El video del curso es largo: un efecto en cada una de sus pantallas cansa. Va sin efectos.
  curso: { transicion: null, tarjeta: null },
  libre: { transicion: 'whoosh', tarjeta: 'pop' },
  'dato-impactante': { transicion: 'whoosh', tarjeta: 'campana' },
  'mito-realidad': { transicion: 'whoosh', tarjeta: 'alerta' },
  'paso-a-paso': { transicion: 'clic', tarjeta: 'pop' },
  pregunta: { transicion: 'whoosh', tarjeta: 'pop' },
  caso: { transicion: 'whoosh', tarjeta: 'campana' },
  historia: { transicion: 'whoosh', tarjeta: 'pop' },
};

/** Un tramo en que habla la voz, en segundos del video. */
export interface TramoVoz { desdeS: number; hastaS: number }

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const n = (x: number) => String(r3(x));

/**
 * Cuándo habla la voz: desde que empieza cada pantalla con narración hasta que termina su voz (no la pausa de 1 s que la
 * sigue). Dos tramos casi pegados (la música no alcanzaría a subir y bajar) se juntan en uno.
 */
export function tramosVoz(plan: Pick<PlanVideo, 'segmentos'>, rampaS: number = MEZCLA.rampaS): TramoVoz[] {
  const tramos: TramoVoz[] = [];
  for (const s of plan.segmentos) {
    if (!s.audio || !s.vozS || s.vozS <= 0) continue;
    const t = { desdeS: r3(s.inicioS), hastaS: r3(s.inicioS + Math.min(s.vozS, s.duracionS)) };
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && t.desdeS - ultimo.hastaS < 2 * rampaS) ultimo.hastaS = Math.max(ultimo.hastaS, t.hastaS);
    else tramos.push(t);
  }
  return tramos;
}

/**
 * La curva de volumen de la música para el filtro `volume` de ffmpeg (con `eval=frame`): `musicaDb` en las pausas y
 * `duckingDb` menos mientras se habla, con una rampa de `rampaS` antes y después de cada tramo para que no se note el salto.
 */
export function expresionMusica(tramos: TramoVoz[], { musicaDb = MEZCLA.musicaDb, duckingDb = MEZCLA.duckingDb, rampaS = MEZCLA.rampaS } = {}): string {
  const base = 10 ** (musicaDb / 20);
  if (!tramos.length) return base.toFixed(5);
  const baja = 1 - 10 ** (-duckingDb / 20);
  const r = n(rampaS);
  // Cada tramo es un trapecio: sube de 0 a 1 en la rampa antes de que empiece la voz y baja de 1 a 0 después de que termina.
  const trapecios = tramos.map((t) => `clip((t-${n(t.desdeS - rampaS)})/${r},0,1)*clip((${n(t.hastaS + rampaS)}-t)/${r},0,1)`);
  return `${base.toFixed(5)}*(1-${baja.toFixed(5)}*min(1,${trapecios.join('+')}))`;
}

/** Un efecto que suena en el video. */
export interface MomentoEfecto { tipo: 'transicion' | 'tarjeta'; enS: number }

/** Cuándo suena cada efecto: al empezar cada pantalla (menos la primera) y al entrar cada tarjeta. */
export function momentosEfectos(plan: Pick<PlanVideo, 'segmentos'>, efectos: { transicion: boolean; tarjeta: boolean }): MomentoEfecto[] {
  const momentos: MomentoEfecto[] = [];
  for (const s of plan.segmentos) {
    if (s.tarjeta) { if (efectos.tarjeta) momentos.push({ tipo: 'tarjeta', enS: r3(s.inicioS) }); }
    else if (efectos.transicion && s.numero > 1) momentos.push({ tipo: 'transicion', enS: r3(s.inicioS) });
  }
  return momentos;
}

/** Lo que entra a la mezcla. Las rutas son archivos en la carpeta de trabajo del worker. */
export interface EntradaMezcla {
  /** El MP4 ya unido, con la voz. */
  video: string;
  /** La pista de música (se repite en bucle hasta el final); null: sin música. */
  musica: string | null;
  efectos: { archivo: string; enS: number }[];
  duracionS: number;
  tramos: TramoVoz[];
  idioma: Idioma;
}

/** La medición de la primera pasada de `loudnorm`. */
export interface MedicionLoudnorm { input_i: string; input_tp: string; input_lra: string; input_thresh: string; target_offset: string }

const FORMATO = `aformat=sample_fmts=fltp:sample_rates=${VIDEO.audioHz}:channel_layouts=stereo`;

/** El grafo de ffmpeg que junta voz, música y efectos en `[mez]`. Entradas: 0 el video, 1 la música (si hay) y luego los efectos. */
export function grafoMezcla(e: Pick<EntradaMezcla, 'musica' | 'efectos' | 'duracionS' | 'tramos'>): string {
  const partes = [`[0:a]${FORMATO}[voz]`];
  const etiquetas = ['[voz]'];
  let i = 1;
  if (e.musica) {
    const fin = Math.max(0, e.duracionS - MEZCLA.finMusicaS);
    partes.push(`[${i}:a]${FORMATO},atrim=0:${n(e.duracionS)},asetpts=PTS-STARTPTS,volume='${expresionMusica(e.tramos)}':eval=frame,afade=t=out:st=${n(fin)}:d=${n(Math.min(MEZCLA.finMusicaS, e.duracionS))}[mus]`);
    etiquetas.push('[mus]');
    i++;
  }
  e.efectos.forEach((ef, k) => {
    const ms = Math.round(ef.enS * 1000);
    partes.push(`[${i}:a]${FORMATO},volume=${MEZCLA.efectoDb}dB,adelay=${ms}|${ms}[e${k}]`);
    etiquetas.push(`[e${k}]`);
    i++;
  });
  if (etiquetas.length === 1) partes.push('[voz]anull[mez]');
  else partes.push(`${etiquetas.join('')}amix=inputs=${etiquetas.length}:duration=first:dropout_transition=0:normalize=0[mez]`);
  return partes.join(';');
}

const entradas = (e: EntradaMezcla): string[] => [
  '-i', e.video,
  ...(e.musica ? ['-stream_loop', '-1', '-i', e.musica] : []),
  ...e.efectos.flatMap((ef) => ['-i', ef.archivo]),
];

const objetivo = `I=${MEZCLA.lufs}:TP=${MEZCLA.picoDbtp}:LRA=${MEZCLA.lra}`;

/** Primera pasada: mide la mezcla (el JSON de `loudnorm` queda al final de stderr). */
export function argsMedirMezcla(e: EntradaMezcla): string[] {
  return ['-hide_banner', '-nostats', ...entradas(e), '-filter_complex', `${grafoMezcla(e)};[mez]loudnorm=${objetivo}:print_format=json[a]`, '-map', '[a]', '-f', 'null', '-'];
}

/**
 * La ganancia que lleva la mezcla al volumen de las redes: lo que falta de lo medido a -14 LUFS. Se aplica igual en todo
 * el video (no como `loudnorm` dinámico, que aplastaría la bajada de la música) y un limitador deja los picos en -1 dB.
 */
export const gananciaMezcla = (m: MedicionLoudnorm): number => r3(MEZCLA.lufs - Number.parseFloat(m.input_i));

/**
 * Segunda pasada: aplica la mezcla con la ganancia medida y el limitador, y copia el video y los subtítulos sin volver a
 * codificar. Sin medición (silencio), la mezcla va tal cual, sin normalizar.
 */
export function argsAplicarMezcla(e: EntradaMezcla, m: MedicionLoudnorm | null, salida: string): string[] {
  const limite = (10 ** (MEZCLA.picoDbtp / 20)).toFixed(4);
  const normalizar = m
    ? `;[mez]volume=${n(gananciaMezcla(m))}dB,alimiter=limit=${limite}:level=false:attack=5:release=50,aresample=${VIDEO.audioHz}[a]`
    : ';[mez]anull[a]';
  return [
    '-y', '-v', 'error', ...entradas(e),
    '-filter_complex', `${grafoMezcla(e)}${normalizar}`,
    '-map', '0:v', '-map', '[a]', '-map', '0:s?',
    '-c:v', 'copy', '-c:s', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', String(VIDEO.audioHz), '-ac', '2',
    '-metadata:s:a:0', `language=${IDIOMA_PISTA[e.idioma]}`,
    '-t', n(e.duracionS), '-movflags', '+faststart',
    salida,
  ];
}
