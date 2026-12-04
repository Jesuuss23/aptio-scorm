// ADR-017 · Fase 2 (IA-21): después de rehacer una etapa con indicaciones, la IA revisora compara la propuesta anterior
// con la nueva y dice, por cada indicación, si se cumplió; además las contradicciones y qué se podría mejorar. Informa:
// no cambia la propuesta ni bloquea la revisión. El texto de cada indicación sale de lo que escribió la persona.
import { neutralizar } from '@aptio/ai';
import {
  type EstadoCumplimiento, type EstructuraCurso, type Etapa, type IndicacionesEtapa, indicacionesNumeradasParaPrompt, type IndicacionNumerada,
  NOMBRE_ETAPA, numerarIndicaciones, type RecomendacionVerificacion, type ResumenMaterial, type TipoContradiccion, type VerificacionEtapa,
} from '@aptio/schema/generacion';
import type { ContextoEtapa } from '../generar.js';

export const TAREA_VERIFICACION = 'IA-21';
export const VERSION_PROMPT_VERIFICACION = 'v1';

interface SalidaIa {
  resumen: string;
  recomendacion: RecomendacionVerificacion;
  indicaciones: { numero: number; estado: Exclude<EstadoCumplimiento, 'sin_dato'>; explicacion: string }[];
  contradicciones: { tipo: TipoContradiccion; descripcion: string; numero?: number }[];
  mejoras: { descripcion: string; ref?: string }[];
}

/** Con un proveedor real: un veredicto por cada número enviado y ninguno de más. */
export function revisarVerificacion(lista: IndicacionNumerada[]) {
  return (datos: unknown): string[] => {
    const s = datos as SalidaIa;
    const errores: string[] = [];
    const vistos = new Map<number, number>();
    for (const x of s.indicaciones ?? []) vistos.set(x.numero, (vistos.get(x.numero) ?? 0) + 1);
    for (const x of lista) if (!vistos.has(x.numero)) errores.push(`Falta el veredicto de la indicación ${x.numero}`);
    for (const [n, veces] of vistos) {
      if (!lista.some((x) => x.numero === n)) errores.push(`La indicación ${n} no existe: hay ${lista.length}`);
      else if (veces > 1) errores.push(`La indicación ${n} tiene ${veces} veredictos: deja uno`);
    }
    for (const c of s.contradicciones ?? []) {
      if (c.numero !== undefined && !lista.some((x) => x.numero === c.numero)) errores.push(`La contradicción cita la indicación ${c.numero}, que no existe`);
    }
    return errores;
  };
}

/** Lo ya aprobado que sirve para detectar contradicciones: objetivos del curso e ideas clave con su página. */
function contexto(ctx: Pick<ContextoEtapa, 'anteriores'>, etapa: Etapa, nueva: unknown) {
  const resumen = ctx.anteriores.RESUMEN_MATERIAL as ResumenMaterial | undefined;
  const estructura = (etapa === 'OBJETIVOS_ESTRUCTURA' ? nueva : ctx.anteriores.OBJETIVOS_ESTRUCTURA) as EstructuraCurso | undefined;
  return {
    objetivos: (estructura?.objetivos ?? []).map((o) => ({ id: o.id, texto: o.texto, nivelBloom: o.nivelBloom })),
    ideas: etapa === 'RESUMEN_MATERIAL' ? [] : (resumen?.ideas ?? []).map((i) => ({ id: i.id, temaId: i.temaId, texto: i.texto, paginas: i.paginas })),
  };
}

/** Lo que la IA revisora necesita ver de cada etapa: sin los modelos del kit ni las huellas de Pantallas (pesan y no se revisan). */
export function paraVerificar(etapa: Etapa, datos: unknown): unknown {
  if (etapa !== 'PANTALLAS' || !datos || typeof datos !== 'object') return datos;
  const d = datos as { pantallas?: unknown[]; advertencias?: unknown };
  return { pantallas: d.pantallas ?? [], advertencias: d.advertencias ?? [] };
}

/**
 * Corre IA-21 sobre la propuesta rehecha. Si la IA falla tras sus reintentos devuelve el error (la ronda lo guarda y la
 * persona revisa igual); una cancelación de la generación sí se propaga.
 */
export async function verificarIndicaciones(
  ctx: Pick<ContextoEtapa, 'ia' | 'anteriores' | 'proveedor'>,
  etapa: Etapa,
  indicaciones: IndicacionesEtapa,
  anterior: unknown,
  nueva: unknown,
  esCancelacion: (err: unknown) => boolean,
): Promise<VerificacionEtapa> {
  const lista = numerarIndicaciones(indicaciones);
  try {
    const r = await ctx.ia<SalidaIa>(TAREA_VERIFICACION, {
      etapa: NOMBRE_ETAPA[etapa],
      indicaciones: neutralizar(indicacionesNumeradasParaPrompt(lista)),
      propuestaAnterior: anterior === undefined ? '(ninguna)' : neutralizar(JSON.stringify(paraVerificar(etapa, anterior))),
      propuestaNueva: neutralizar(JSON.stringify(paraVerificar(etapa, nueva) ?? null)),
      contexto: neutralizar(JSON.stringify(contexto(ctx, etapa, nueva))),
    }, { version: VERSION_PROMPT_VERIFICACION, ...(ctx.proveedor !== 'simulado' ? { validarExtra: revisarVerificacion(lista) } : {}) });
    const s = r.datos;
    return {
      estado: 'lista',
      resumen: s.resumen,
      recomendacion: s.recomendacion,
      // El modo simulado responde una salida grabada: lo que no trae veredicto queda «sin revisar».
      indicaciones: lista.map((x) => {
        const v = s.indicaciones.find((y) => y.numero === x.numero);
        return { ...x, estado: v?.estado ?? 'sin_dato', explicacion: v?.explicacion ?? 'La IA revisora no dio un veredicto para esta indicación.' };
      }),
      contradicciones: s.contradicciones.filter((c) => c.numero === undefined || lista.some((x) => x.numero === c.numero)),
      mejoras: s.mejoras,
      costoUsd: r.costoUsd,
    };
  } catch (err) {
    if (esCancelacion(err)) throw err;
    const costo = (err as { registro?: { costoUsd?: number } }).registro?.costoUsd ?? 0;
    return { estado: 'error', mensaje: `La IA revisora no pudo verificar tus indicaciones: ${(err instanceof Error ? err.message : String(err)).slice(0, 300)}`, costoUsd: costo };
  }
}
