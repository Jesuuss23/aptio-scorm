// ADR-027 (fase 4, entrega 2) · La historia narrada con voz nueva en el video corto. Con `guion.voz: 'historia'`, antes
// de grabar, cada pantalla del guion se dice con su narración de historia (IA-24 v4, revisada por el equipo) y con la
// misma voz de esa pantalla en el curso (proveedor, voz y velocidad), con el diccionario de pronunciación del cliente.
// Cada audio nuevo trae su boca (Rhubarb o simulada) y sus subtítulos, y reemplaza en la copia del curso que se graba la
// pista de esa pantalla: el reproductor la dice, mueve la boca y muestra los subtítulos como con la voz del curso. El
// curso guardado no cambia. Cada síntesis respeta el límite de gasto de la conexión de voz y queda en el registro de
// consumo (TrabajoIA y, con fal, PeticionIA); el equipo confirmó su costo al exportar.
import { randomUUID } from 'node:crypto';
import { aVtt, type CalculadorBocas, costoVoz, duracionAudio, type Sintetizador, subtitulosDeNarracion, textoHablado } from '@aptio/ai';
import type { Prisma, PrismaClient } from '@aptio/db';
import type { CursoReproductor } from '@aptio/player';
import type { RecursoPaquete } from '@aptio/exporters';
import { aplicarPronunciacion, type TerminoPronunciacion } from '@aptio/schema/voz';
import type { GuionCorto } from '@aptio/schema/video-corto';
import { vigilarLimite } from './conexiones.js';

export interface DependenciasHistoria {
  sintetizar: Sintetizador;
  calcularBocas: CalculadorBocas;
}

type VozPista = { proveedor?: string; voz: string; velocidad?: number };
type Pista = { recursoAudioId?: string; duracionMs?: number; bocas?: unknown; subtitulosId?: string; voz?: VozPista; estado?: string };
type PantallaH = { id: string; narracion?: { texto: Record<string, string | undefined>; porIdioma?: Record<string, Pista | undefined> } };

export interface NarracionHistoria {
  curso: CursoReproductor;
  recursos: RecursoPaquete[];
  costoUsd: number;
  caracteres: number;
}

const extension = (mime: string) => (mime === 'audio/wav' || mime === 'audio/x-wav' ? 'wav' : mime === 'audio/ogg' ? 'ogg' : 'mp3');
const finDeTiempos = (tiempos: unknown[] | undefined): number | null => {
  const fines = (tiempos ?? []).flatMap((b) => ((b as { character_end_times_seconds?: number[] }).character_end_times_seconds ?? []));
  return fines.length ? Math.round(Math.max(...fines) * 1000) : null;
};

/**
 * Dice la historia y devuelve la copia del curso con las pistas nuevas y sus archivos (audio y WebVTT) para el video.
 * Una pantalla sin voz en el curso o una voz que falla detienen la exportación con el motivo: nunca se graba a medias.
 */
export async function narrarHistoria(
  bd: PrismaClient, deps: DependenciasHistoria,
  e: { organizacionId: string; proyectoId: string; curso: CursoReproductor; guion: GuionCorto; idioma: 'es' | 'en'; diccionario: TerminoPronunciacion[] },
): Promise<NarracionHistoria> {
  const curso = structuredClone(e.curso);
  const pantallas = new Map(curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)).map((p) => [p.id, p as unknown as PantallaH]));
  const recursos: RecursoPaquete[] = [];
  let costoUsd = 0;
  let caracteres = 0;
  for (const escena of e.guion.escenas) {
    const p = pantallas.get(escena.pantallaId);
    const texto = escena.narracion?.trim() ?? '';
    const pista = p?.narracion?.porIdioma?.[e.idioma];
    if (!p || !pista?.voz?.voz || !texto) throw new Error(`La pantalla «${escena.pantallaId}» no tiene voz ni narración para la historia`);
    await vigilarLimite(bd, e.organizacionId, 'VOZ', { proyectoId: e.proyectoId });
    const { ssml } = aplicarPronunciacion(texto, e.diccionario, e.idioma);
    const voz = pista.voz;
    const inicio = Date.now();
    const audio = await deps.sintetizar({ ssml, idioma: e.idioma, voz: voz.voz, velocidad: voz.velocidad ?? 1, proveedor: voz.proveedor ?? 'google' });
    const costo = audio.simulada ? 0 : costoVoz(audio.caracteres, audio.modelo, audio.proveedor);
    const duracionMs = duracionAudio(audio.audio, audio.mime) ?? finDeTiempos(audio.tiempos);
    if (!duracionMs) throw new Error(`El audio de la historia en «${p.id}» no tiene un formato reconocible (${audio.mime})`);
    const trabajoId = randomUUID();
    await bd.trabajoIA.create({
      data: {
        id: trabajoId, organizacionId: e.organizacionId, proyectoId: e.proyectoId, tarea: 'VOZ', tipo: 'VOZ', proveedor: audio.proveedor, modelo: audio.modelo,
        caracteres: audio.caracteres, costoUsd: costo, estado: 'COMPLETADO', intentos: 1, duracionMs: Date.now() - inicio,
      },
    });
    if (audio.fal) {
      await bd.peticionIA.create({
        data: {
          plataforma: 'fal', etapa: 'voz-historia', endpoint: audio.fal.endpoint, requestId: audio.fal.requestId, estado: 'COMPLETADA', organizacionId: e.organizacionId,
          proyectoId: e.proyectoId, trabajoIAId: trabajoId, entrada: { ...audio.fal.entrada, text: `${audio.caracteres} caracteres` } as Prisma.InputJsonValue,
          referencia: { pantallaId: p.id, idioma: e.idioma, video: 'historia' } as Prisma.InputJsonValue, costoUsd: costo, costoEsEstimado: true, enviadaEn: new Date(), completadaEn: new Date(),
        },
      });
    }
    costoUsd += costo;
    caracteres += audio.caracteres;
    const { bocas } = await deps.calcularBocas({ audio: audio.audio, mime: audio.mime, texto: textoHablado(ssml), duracionMs });
    const audioId = `historia-${p.id}-${e.idioma}-audio`;
    const vttId = `historia-${p.id}-${e.idioma}-vtt`;
    recursos.push({ id: audioId, nombre: `${audioId}.${extension(audio.mime)}`, datos: audio.audio });
    recursos.push({ id: vttId, nombre: `${vttId}.vtt`, datos: aVtt(subtitulosDeNarracion(texto, duracionMs)) });
    curso.recursos.push({ id: audioId, tipo: 'audio', origen: 'generado', nombre: `${audioId}.${extension(audio.mime)}`, mime: audio.mime, idioma: e.idioma } as CursoReproductor['recursos'][number]);
    curso.recursos.push({ id: vttId, tipo: 'subtitulos', origen: 'generado', nombre: `${vttId}.vtt`, mime: 'text/vtt', idioma: e.idioma } as CursoReproductor['recursos'][number]);
    p.narracion!.texto = { ...p.narracion!.texto, [e.idioma]: texto };
    p.narracion!.porIdioma![e.idioma] = { ...pista, recursoAudioId: audioId, duracionMs, bocas, subtitulosId: vttId };
  }
  return { curso, recursos, costoUsd: Math.round(costoUsd * 1_000_000) / 1_000_000, caracteres };
}
