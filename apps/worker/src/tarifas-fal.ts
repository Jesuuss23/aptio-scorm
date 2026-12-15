// HU-2003 (ADR-025) · Control de costo de fal (docs/ia-multimedia/03-integracion-fal.md, apartado 6):
//   1. Tarifas desde la API, no fijas en el código: una tarea diaria las lee y actualiza `TarifaIA`; si una cambia,
//      queda en la auditoría de plataforma y se avisa al superadmin.
//   2. El costo de cada petición usa las tarifas vigentes (unidades × precio, marcado como estimado).
//   3. Conciliación semanal: lo registrado en `PeticionIA` contra el uso que informa fal; sobre el 5 %, aviso.
//   4. Límite por curso y por video según el plan: antes de enviar, el costo previsto no puede pasar el tope.
import {
  consultarTarifasFal, consultarUsoFal, costoFal, diferenciaRelativa, type TarifaFal, type TarifaLeidaFal, TARIFAS_FAL_REFERENCIA, UMBRAL_CONCILIACION, type UnidadTarifa,
} from '@aptio/ai';
import type { PrismaClient } from '@aptio/db';
import { avisarSinBloquear, type EnviarCorreo } from './correo.js';

const PLATAFORMA = 'fal';
const UNIDADES: UnidadTarifa[] = ['imagen', 'mil_caracteres', 'segundo', 'minuto', 'generacion'];
const esUnidad = (u: string | null): u is UnidadTarifa => u !== null && (UNIDADES as string[]).includes(u);

/**
 * Las tarifas con que se calcula el costo: las de `TarifaIA` y, para los endpoints que aún no tienen fila, las de
 * referencia. Una fila con unidad desconocida no se usa (el costo de ese endpoint queda sin tarifa y se anota).
 */
export async function tarifasVigentesFal(bd: PrismaClient): Promise<TarifaFal[]> {
  const filas = await bd.tarifaIA.findMany({ where: { plataforma: PLATAFORMA } });
  const propias = new Set(filas.map((f) => f.endpoint));
  const leidas: TarifaFal[] = filas.flatMap((f) => (esUnidad(f.unidad)
    ? [{ endpoint: f.endpoint, unidad: f.unidad, precioUsd: Number(f.precioUsd), ...(f.factor4K ? { factor4K: Number(f.factor4K) } : {}) }]
    : []));
  return [...leidas, ...TARIFAS_FAL_REFERENCIA.filter((t) => !propias.has(t.endpoint))];
}

export interface CambioTarifa { endpoint: string; antes: { unidad: string | null; precioUsd: number } | null; despues: { unidad: string | null; unidadOrigen: string; precioUsd: number } }

export interface DependenciasTarifas {
  /** Lee las tarifas de fal para esos endpoints. Sin FAL_KEY no hay consulta: se dejan las de referencia. */
  consultar?: ((endpoints: string[]) => Promise<TarifaLeidaFal[]>) | undefined;
  /** Lee el costo por endpoint que informa fal entre dos fechas. */
  consultarUso?: ((desde: Date, hasta: Date) => Promise<Map<string, number>>) | undefined;
  /** Aviso por correo a los superadmins (HU-1403); sin él, solo el registro y la auditoría. */
  enviar?: EnviarCorreo | null | undefined;
  /** Los endpoints a consultar; por defecto, los de referencia y los que ya tienen fila. */
  endpoints?: string[];
  ahora?: () => Date;
}

/** Las dependencias reales: con FAL_KEY consulta la API de plataforma de fal. */
export function dependenciasTarifasDesdeEntorno(env: NodeJS.ProcessEnv, enviar: EnviarCorreo | null): DependenciasTarifas {
  const apiKey = env.FAL_KEY;
  return {
    enviar,
    ...(apiKey ? {
      consultar: (endpoints: string[]) => consultarTarifasFal({ apiKey, endpoints }),
      consultarUso: (desde: Date, hasta: Date) => consultarUsoFal({ apiKey, desde, hasta }),
    } : {}),
  };
}

async function avisarSuperadmins(bd: PrismaClient, enviar: EnviarCorreo | null | undefined, asunto: string, texto: string, motivo: string): Promise<void> {
  if (!enviar) return;
  const admins = await bd.usuario.findMany({ where: { rol: 'SUPERADMIN', activo: true }, select: { email: true } });
  await avisarSinBloquear(enviar, admins.map((a) => ({ para: a.email, asunto, texto })), motivo);
}

/** US$ con 2 a 4 decimales (las tarifas tienen fracciones de centavo). */
const usd = (n: number) => `US$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

/**
 * Tarea diaria. Sin consulta (sin FAL_KEY), deja las tarifas de referencia en la tabla para los endpoints que no la
 * tienen. Con consulta, guarda lo que informa fal y registra cada cambio de precio o de unidad (auditoría de plataforma
 * TARIFA_IA_CAMBIADA y aviso al superadmin). Un endpoint que fal no devuelve conserva su tarifa.
 */
export async function actualizarTarifasFal(bd: PrismaClient, deps: DependenciasTarifas): Promise<{ fuente: 'api' | 'referencia'; revisadas: number; cambios: CambioTarifa[]; unidadesDesconocidas: string[] }> {
  const ahora = deps.ahora?.() ?? new Date();
  const filas = await bd.tarifaIA.findMany({ where: { plataforma: PLATAFORMA } });
  const porEndpoint = new Map(filas.map((f) => [f.endpoint, f]));
  if (!deps.consultar) {
    const faltan = TARIFAS_FAL_REFERENCIA.filter((t) => !porEndpoint.has(t.endpoint));
    for (const t of faltan) {
      await bd.tarifaIA.upsert({
        where: { plataforma_endpoint: { plataforma: PLATAFORMA, endpoint: t.endpoint } }, update: {},
        create: { plataforma: PLATAFORMA, endpoint: t.endpoint, unidad: t.unidad, unidadOrigen: t.unidad, precioUsd: t.precioUsd, factor4K: t.factor4K ?? null, fuente: 'referencia', revisadaEn: ahora, actualizadaEn: ahora },
      });
    }
    return { fuente: 'referencia', revisadas: faltan.length, cambios: [], unidadesDesconocidas: [] };
  }
  const endpoints = deps.endpoints ?? [...new Set([...TARIFAS_FAL_REFERENCIA.map((t) => t.endpoint), ...porEndpoint.keys()])];
  const leidas = await deps.consultar(endpoints);
  const cambios: CambioTarifa[] = [];
  const unidadesDesconocidas: string[] = [];
  for (const t of leidas) {
    if (!endpoints.includes(t.endpoint)) continue;
    if (t.moneda !== 'USD') {
      console.warn(`[tarifas] ${t.endpoint} cobra en ${t.moneda}: no se guarda (los costos van en USD)`);
      continue;
    }
    if (t.unidad === null) unidadesDesconocidas.push(`${t.endpoint} (${t.unidadFal})`);
    const actual = porEndpoint.get(t.endpoint);
    // El factor 4K no lo informa fal: se conserva el que había o el de referencia.
    const factor4K = actual?.factor4K ?? TARIFAS_FAL_REFERENCIA.find((r) => r.endpoint === t.endpoint)?.factor4K ?? null;
    const cambio = !actual || Number(actual.precioUsd) !== t.precioUsd || actual.unidad !== t.unidad;
    await bd.tarifaIA.upsert({
      where: { plataforma_endpoint: { plataforma: PLATAFORMA, endpoint: t.endpoint } },
      update: { revisadaEn: ahora, fuente: 'api', ...(cambio ? { unidad: t.unidad, unidadOrigen: t.unidadFal, precioUsd: t.precioUsd, actualizadaEn: ahora } : {}) },
      create: { plataforma: PLATAFORMA, endpoint: t.endpoint, unidad: t.unidad, unidadOrigen: t.unidadFal, precioUsd: t.precioUsd, factor4K, fuente: 'api', revisadaEn: ahora, actualizadaEn: ahora },
    });
    if (cambio) cambios.push({ endpoint: t.endpoint, antes: actual ? { unidad: actual.unidad, precioUsd: Number(actual.precioUsd) } : null, despues: { unidad: t.unidad, unidadOrigen: t.unidadFal, precioUsd: t.precioUsd } });
  }
  // Solo es alerta lo que cambió una tarifa que ya teníamos; la primera lectura de un endpoint no avisa.
  const alertas = cambios.filter((c) => c.antes !== null);
  for (const c of alertas) {
    await bd.auditoria.create({ data: { organizacionId: null, accion: 'TARIFA_IA_CAMBIADA', entidad: 'TarifaIA', entidadId: `${PLATAFORMA}:${c.endpoint}`, datos: { ...c } as object } });
    console.warn(`[tarifas] ${c.endpoint}: ${usd(c.antes!.precioUsd)} por ${c.antes!.unidad ?? '?'} → ${usd(c.despues.precioUsd)} por ${c.despues.unidad ?? c.despues.unidadOrigen}`);
  }
  if (alertas.length || unidadesDesconocidas.length) {
    const lineas = [
      ...alertas.map((c) => `- ${c.endpoint}: ${usd(c.antes!.precioUsd)} por ${c.antes!.unidad ?? '?'} → ${usd(c.despues.precioUsd)} por ${c.despues.unidad ?? c.despues.unidadOrigen}`),
      ...unidadesDesconocidas.map((u) => `- ${u}: unidad de cobro que Aptio no reconoce; su costo queda en 0 hasta revisarla`),
    ];
    await avisarSuperadmins(bd, deps.enviar, 'Aptio SCORM · Cambiaron tarifas de fal', `Hola:\n\nLa revisión diaria de tarifas de fal encontró:\n\n${lineas.join('\n')}\n\nLos costos previstos y registrados ya usan las tarifas nuevas.`, 'el cambio de tarifas');
  }
  return { fuente: 'api', revisadas: leidas.length, cambios, unidadesDesconocidas };
}

export interface ResultadoConciliacion {
  desde: Date; hasta: Date; registradoUsd: number; informadoUsd: number; diferencia: number; alerta: boolean;
  porEndpoint: { endpoint: string; registradoUsd: number; informadoUsd: number }[];
}

/**
 * Tarea semanal: suma el costo de las peticiones a fal completadas en los últimos 7 días y lo compara con el uso que
 * informa fal. Sobre el 5 % de diferencia queda en la auditoría de plataforma (CONCILIACION_IA_DIFERENCIA) y se avisa al
 * superadmin. Sin consulta de uso (sin FAL_KEY) no concilia (null).
 */
export async function conciliarFal(bd: PrismaClient, deps: DependenciasTarifas): Promise<ResultadoConciliacion | null> {
  if (!deps.consultarUso) return null;
  const hasta = deps.ahora?.() ?? new Date();
  const desde = new Date(hasta.getTime() - 7 * 24 * 3600_000);
  const grupos = await bd.peticionIA.groupBy({ by: ['endpoint'], where: { plataforma: PLATAFORMA, estado: 'COMPLETADA', completadaEn: { gte: desde, lt: hasta } }, _sum: { costoUsd: true } });
  const informado = await deps.consultarUso(desde, hasta);
  const endpoints = [...new Set([...grupos.map((g) => g.endpoint), ...informado.keys()])].sort();
  const porEndpoint = endpoints.map((e) => ({ endpoint: e, registradoUsd: Number(grupos.find((g) => g.endpoint === e)?._sum.costoUsd ?? 0), informadoUsd: informado.get(e) ?? 0 }));
  const registradoUsd = porEndpoint.reduce((s, x) => s + x.registradoUsd, 0);
  const informadoUsd = porEndpoint.reduce((s, x) => s + x.informadoUsd, 0);
  const diferencia = diferenciaRelativa(registradoUsd, informadoUsd);
  const alerta = diferencia > UMBRAL_CONCILIACION;
  const r: ResultadoConciliacion = { desde, hasta, registradoUsd: Math.round(registradoUsd * 10_000) / 10_000, informadoUsd: Math.round(informadoUsd * 10_000) / 10_000, diferencia: Math.round(diferencia * 10_000) / 10_000, alerta, porEndpoint };
  if (alerta) {
    await bd.auditoria.create({ data: { organizacionId: null, accion: 'CONCILIACION_IA_DIFERENCIA', entidad: 'PeticionIA', entidadId: PLATAFORMA, datos: { ...r, desde: desde.toISOString(), hasta: hasta.toISOString() } as object } });
    const pct = (n: number) => `${(n * 100).toFixed(1)} %`;
    console.warn(`[tarifas] conciliación de fal: registrado ${usd(r.registradoUsd)}, fal informa ${usd(r.informadoUsd)} (${pct(diferencia)})`);
    await avisarSuperadmins(bd, deps.enviar, 'Aptio SCORM · El gasto en fal no cuadra',
      `Hola:\n\nEn los últimos 7 días Aptio registró ${usd(r.registradoUsd)} en fal y fal informa ${usd(r.informadoUsd)}: una diferencia de ${pct(diferencia)} (el umbral es ${pct(UMBRAL_CONCILIACION)}).\n\nPor endpoint:\n${porEndpoint.map((x) => `- ${x.endpoint}: ${usd(x.registradoUsd)} registrado, ${usd(x.informadoUsd)} en fal`).join('\n')}\n\nRevisa las tarifas y el panel de facturación de fal.`,
      'la conciliación de fal');
  }
  return r;
}

export class LimiteIaPlanSuperado extends Error {
  constructor(mensaje: string, readonly datos: { tipo: 'curso' | 'video'; limiteUsd: number; gastadoUsd: number; previstoUsd: number }) {
    super(mensaje);
  }
}

/**
 * Antes de enviar: el costo previsto de la petición no puede llevar el gasto del curso por encima del tope de IA del
 * plan, ni un clip de video por encima del tope por video. Sin suscripción o sin tope, no limita.
 */
export async function vigilarLimitePlanIa(bd: PrismaClient, c: { organizacionId: string; proyectoId?: string | null; esVideo?: boolean; previstoUsd: number }): Promise<void> {
  const s = await bd.suscripcion.findUnique({ where: { organizacionId: c.organizacionId }, select: { plan: { select: { nombre: true, limiteIaCursoUsd: true, limiteIaVideoUsd: true } } } });
  const plan = s?.plan;
  if (!plan) return;
  if (c.esVideo && plan.limiteIaVideoUsd !== null && c.previstoUsd > Number(plan.limiteIaVideoUsd)) {
    const limite = Number(plan.limiteIaVideoUsd);
    throw new LimiteIaPlanSuperado(`LIMITE_IA_PLAN: el clip de video costaría ${usd(c.previstoUsd)} y el plan ${plan.nombre} permite hasta ${usd(limite)} por video`, { tipo: 'video', limiteUsd: limite, gastadoUsd: 0, previstoUsd: c.previstoUsd });
  }
  if (c.proyectoId && plan.limiteIaCursoUsd !== null) {
    const limite = Number(plan.limiteIaCursoUsd);
    const r = await bd.peticionIA.aggregate({ where: { proyectoId: c.proyectoId, estado: { in: ['COMPLETADA', 'PROCESANDO'] } }, _sum: { costoUsd: true } });
    const gastado = Number(r._sum.costoUsd ?? 0);
    if (gastado + c.previstoUsd > limite) {
      throw new LimiteIaPlanSuperado(`LIMITE_IA_PLAN: el curso lleva ${usd(gastado)} en material generado con IA; con esta petición (${usd(c.previstoUsd)}) pasaría el tope de ${usd(limite)} del plan ${plan.nombre}`, { tipo: 'curso', limiteUsd: limite, gastadoUsd: gastado, previstoUsd: c.previstoUsd });
    }
  }
}

/** El costo previsto de una sola petición con las tarifas vigentes (0 si su endpoint no tiene tarifa). */
export function previstoPeticion(endpoint: string, entrada: Record<string, unknown>, tarifas: TarifaFal[]): number {
  return costoFal(endpoint, entrada, null, tarifas) ?? 0;
}

