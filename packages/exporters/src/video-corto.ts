// HU-1901 · Videos cortos para redes (IA-24, ADR-023). El plan del video corto: la tarjeta del gancho, las pantallas
// del guion en su orden (cada una con su voz, su animación, su rótulo y sus subtítulos dibujados en el video, porque en
// redes casi todos miran sin sonido) y la tarjeta del cierre. Se graba con el mismo reproductor, el mismo kit y la misma
// página de captura que el video narrado (HU-1828), en una ventana del formato pedido: 9:16, 1:1 o 16:9.
import { aplanar, duracionDe, leerVtt } from '@aptio/player';
import type { GuionCorto, Relacion } from '@aptio/schema/video-corto';
import { NOMBRE_PLANTILLA, TARJETA_S } from '@aptio/schema/video-corto';
import { aCuadros, type DatosVideo, type FraseVideo, type PlanVideo, type SegmentoVideo, TASA_ESTIMADA_BPS, VIDEO, vozDe } from './video.ts';

/** El tamaño del video y la ventana donde se dibuja el reproductor (el celular primero: 9:16 usa la vista de teléfono). */
export const FORMATOS_CORTO: Record<Relacion, { video: { ancho: number; alto: number; fps: number }; ventana: { ancho: number; alto: number } }> = {
  '9:16': { video: { ancho: 1080, alto: 1920, fps: VIDEO.fps }, ventana: { ancho: 540, alto: 960 } },
  '1:1': { video: { ancho: 1080, alto: 1080, fps: VIDEO.fps }, ventana: { ancho: 720, alto: 720 } },
  '16:9': { video: { ancho: 1920, alto: 1080, fps: VIDEO.fps }, ventana: { ancho: 1280, alto: 720 } },
};

const textoDe = (t: Partial<Record<string, string>> | undefined, idioma: string): string => t?.[idioma] ?? Object.values(t ?? {}).find(Boolean) ?? '';

/** HU-1902 · El pie del gancho nombra la plantilla («Mito o realidad · Bloqueo y etiquetado»); sin plantilla, solo el título. */
export const piePlantilla = (guion: GuionCorto, titulo: string): string =>
  (guion.plantilla && guion.plantilla !== 'libre' ? [NOMBRE_PLANTILLA[guion.plantilla], titulo].filter(Boolean).join(' · ') : titulo);

type BloqueEscena = { tipo: string; recursoId?: string; narracionIncluida?: boolean; decorativa?: boolean };

/**
 * ADR-027 (fase 4, entrega 3) · La escena de una pantalla en el video corto: primero el clip hablado del personaje del
 * cliente (salvo con la voz nueva de la historia, que el clip no dice), después su primera ilustración no decorativa y,
 * sin ninguna, nada (se graba la pantalla del curso). Solo cuenta un archivo que viene en el paquete.
 */
export function escenaDe(p: { bloques: unknown[] }, rutas: Record<string, string>, vozNueva = false): SegmentoVideo['escena'] | null {
  const bloques = p.bloques as BloqueEscena[];
  const clip = vozNueva ? undefined : bloques.find((b) => b.tipo === 'video' && b.narracionIncluida === true && b.recursoId && rutas[b.recursoId]);
  if (clip) return { tipo: 'clip', ruta: rutas[clip.recursoId!]! };
  const imagen = bloques.find((b) => b.tipo === 'imagen' && b.decorativa !== true && b.recursoId && rutas[b.recursoId]);
  return imagen ? { tipo: 'ilustracion', ruta: rutas[imagen.recursoId!]! } : null;
}

/**
 * HU-1901 · El plan del video corto. Una pantalla que no está en el curso es un error (el guion se validó antes con
 * `erroresGuionCorto`, así que solo pasa si el curso cambió entre la validación y la exportación).
 */
export function planVideoCorto(datos: DatosVideo, guion: GuionCorto): PlanVideo {
  const { curso, idioma } = datos;
  const porId = new Map(aplanar(curso).map(({ pantalla }) => [pantalla.id, pantalla]));
  const pie = textoDe(curso.metadatos.titulo, idioma);
  const segmentos: SegmentoVideo[] = [];
  const advertencias: string[] = [];
  let inicioS = 0;
  const agregar = (s: Omit<SegmentoVideo, 'numero' | 'inicioS'>) => {
    segmentos.push({ ...s, numero: segmentos.length + 1, inicioS });
    inicioS = Math.round((inicioS + s.duracionS) * 1000) / 1000;
  };
  agregar({ pantallaId: '', titulo: 'Gancho', duracionS: aCuadros(TARJETA_S.gancho), audio: null, fundido: true, tarjeta: { tipo: 'gancho', texto: guion.gancho, pie: piePlantilla(guion, pie) } });
  // ADR-027 fase 4 · El llamado a la acción es una tarjeta más: después del gancho, en medio de las pantallas o al final.
  const { llamado } = guion;
  const tarjetaLlamado = () => {
    if (llamado) agregar({ pantallaId: '', titulo: 'Llamado a la acción', duracionS: aCuadros(TARJETA_S.llamado), audio: null, fundido: true, tarjeta: { tipo: 'llamado', texto: llamado.texto, pie: llamado.enlace ?? '' } });
  };
  const mitad = Math.floor(guion.escenas.length / 2);
  if (llamado?.posicion === 'inicio') tarjetaLlamado();
  for (const [i, e] of guion.escenas.entries()) {
    if (llamado?.posicion === 'medio' && i === mitad) tarjetaLlamado();
    const p = porId.get(e.pantallaId);
    if (!p) throw new Error(`El curso ya no tiene la pantalla «${e.pantallaId}»: vuelve a proponer el guion`);
    const voz = p.narracion?.porIdioma?.[idioma];
    const duracionS = aCuadros(duracionDe(p, idioma));
    const ruta = voz?.recursoAudioId ? datos.rutas[voz.recursoAudioId] ?? null : null;
    if (!ruta) advertencias.push(`Falta el audio de la narración de «${textoDe(p.titulo, idioma) || p.id}»: en el video queda en silencio.`);
    const vtt = voz?.subtitulosId ? datos.subtitulos[voz.subtitulosId] : undefined;
    const frases: FraseVideo[] = (vtt ? leerVtt(vtt) : [])
      .map((c) => ({ desdeS: c.inicioMs / 1000, hastaS: Math.min(c.finMs / 1000, duracionS), texto: c.texto }))
      .filter((f) => f.hastaS > f.desdeS);
    const escena = escenaDe(p, datos.rutas, guion.voz === 'historia');
    agregar({ pantallaId: p.id, titulo: textoDe(p.titulo, idioma) || p.id, duracionS, audio: ruta, ...vozDe(ruta, voz?.duracionMs), fundido: true, ...(escena ? { escena } : {}), rotulo: e.rotulo, frases });
  }
  agregar({ pantallaId: '', titulo: 'Cierre', duracionS: aCuadros(TARJETA_S.cierre), audio: null, fundido: true, tarjeta: { tipo: 'cierre', texto: guion.cierre, pie } });
  if (llamado?.posicion === 'final') tarjetaLlamado();
  // Los subtítulos van dibujados en el video: no hace falta una pista aparte.
  return { segmentos, duracionS: inicioS, subtitulos: 'WEBVTT\n\n', advertencias };
}

/** HU-1901 · Lo que pesaría el video corto (la misma tasa que el video narrado; el tamaño no cambia mucho el peso). */
export const pesoEstimadoCorto = (duracionS: number) => Math.round((duracionS * TASA_ESTIMADA_BPS) / 8);
