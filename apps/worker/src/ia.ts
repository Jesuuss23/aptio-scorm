// HU-1301 · Toda tarea de IA queda en TrabajoIA con proveedor, modelo, versión del prompt, consumo, intentos y costo,
// también cuando falla (el consumo de los intentos fallidos se paga igual).
// HU-1304 · Antes de llamar lee la conexión de la organización para el tipo de la tarea (texto, pantallas, traducción
// o calidad): su proveedor (Claude, ChatGPT o Gemini, ADR-014 y ADR-015) y su modelo reemplazan a los del entorno, y su límite de gasto
// puede detener el trabajo (LIMITE_GASTO).
import { ejecutarTarea, type ProveedorTexto, type ResultadoTarea, SalidaNoValida, TARIFAS, modeloVigente } from '@aptio/ai';
import type { PrismaClient } from '@aptio/db';
import { tipoDeTareaIA } from '@aptio/schema/conexiones';
import { CATALOGO_CALIDAD, esNivelCalidad, type NivelCalidad, nivelEfectivo } from '@aptio/schema/nivel-calidad';
import { vigilarLimite } from './conexiones.js';

export interface ContextoTrabajo {
  organizacionId: string;
  proyectoId?: string;
  generacionId?: string;
  /** HU-0504 · El TrabajoIA que ya creó la API al encolar; si falta, se crea uno. */
  trabajoId?: string;
  /** HU-2001 (ADR-026) · Nivel de calidad ya resuelto; si falta, se lee del curso y del kit de su cliente. */
  nivelCalidad?: NivelCalidad;
}

/**
 * HU-2001 (ADR-026) · El nivel con el que corre la tarea: el del contexto; si no, el del curso (proyecto o generación)
 * o el del kit de su cliente; sin curso, el estándar.
 */
export async function nivelDelContexto(bd: PrismaClient, contexto: ContextoTrabajo): Promise<NivelCalidad> {
  if (esNivelCalidad(contexto.nivelCalidad)) return contexto.nivelCalidad;
  let proyectoId = contexto.proyectoId;
  if (!proyectoId && contexto.generacionId) {
    proyectoId = (await bd.generacion.findUnique({ where: { id: contexto.generacionId }, select: { proyectoId: true } }))?.proyectoId;
  }
  if (!proyectoId) return nivelEfectivo(null, null);
  const p = await bd.proyecto.findUnique({ where: { id: proyectoId }, select: { nivelCalidad: true, cliente: { select: { kit: { select: { nivelCalidad: true } } } } } });
  return nivelEfectivo(p?.nivelCalidad, p?.cliente.kit?.nivelCalidad);
}

export async function tareaRegistrada<T = unknown>(
  bd: PrismaClient,
  contexto: ContextoTrabajo,
  proveedor: ProveedorTexto,
  tarea: string,
  variables: Record<string, unknown>,
  opciones: Parameters<typeof ejecutarTarea>[3] = {},
): Promise<ResultadoTarea<T> & { trabajoId: string }> {
  const tipo = tipoDeTareaIA(tarea);
  const nivelCalidad = await nivelDelContexto(bd, contexto);
  const trabajo = contexto.trabajoId
    ? await bd.trabajoIA.update({ where: { id: contexto.trabajoId, organizacionId: contexto.organizacionId }, data: { proveedor: proveedor.nombre, tipo, estado: 'EN_CURSO', nivelCalidad } })
    : await bd.trabajoIA.create({
      data: {
        organizacionId: contexto.organizacionId,
        ...(contexto.proyectoId ? { proyectoId: contexto.proyectoId } : {}),
        ...(contexto.generacionId ? { generacionId: contexto.generacionId } : {}),
        tarea, tipo, proveedor: proveedor.nombre, modelo: '-', estado: 'EN_CURSO', nivelCalidad,
      },
    });
  const guardar = (r: Omit<ResultadoTarea, 'datos'>, estado: 'COMPLETADO' | 'ERROR', error: string | null) =>
    bd.trabajoIA.update({
      where: { id: trabajo.id },
      data: {
        estado, error, proveedor: r.proveedor, modelo: r.modelo, versionPrompt: r.versionPrompt, intentos: r.intentos,
        tokensEntrada: r.consumo.tokensEntrada + r.consumo.tokensCacheLeidos + r.consumo.tokensCacheEscritos,
        tokensSalida: r.consumo.tokensSalida, costoUsd: r.costoUsd, duracionMs: r.duracionMs,
      },
    });
  try {
    const conexion = await vigilarLimite(bd, contexto.organizacionId, tipo, contexto);
    const elegido = proveedorDe(proveedor, conexion?.proveedor);
    const calidad = { nivel: nivelCalidad, ...CATALOGO_CALIDAD[nivelCalidad].texto };
    const r = await ejecutarTarea<T>(conModeloDe(elegido, conexion?.proveedor === elegido.nombre ? conexion.modelo : null), tarea, variables, { calidad, ...opciones });
    await guardar(r, 'COMPLETADO', null);
    return { ...r, trabajoId: trabajo.id };
  } catch (e) {
    if (e instanceof SalidaNoValida) await guardar(e.registro, 'ERROR', e.message);
    else await bd.trabajoIA.update({ where: { id: trabajo.id }, data: { estado: 'ERROR', error: e instanceof Error ? e.message : String(e) } });
    throw e;
  }
}

/**
 * ADR-014 · El proveedor que eligió la organización en Conexiones IA (Claude, ChatGPT o Gemini); sin conexión, el del entorno.
 * El modo simulado no cambia: no llama a nadie.
 */
export function proveedorDe(proveedor: ProveedorTexto, elegido: string | null | undefined): ProveedorTexto {
  if (!elegido || proveedor.nombre === 'simulado' || elegido === proveedor.nombre) return proveedor;
  const otro = proveedor.con?.(elegido);
  if (!otro) throw new Error(`El proveedor ${elegido} no está disponible: revisa Empresa › Conexiones IA`);
  return otro;
}

/**
 * El proveedor con el modelo de la conexión en lugar del de la variable del prompt. El modo simulado no cambia: no
 * llama a nadie. Un modelo sin tarifa registrada se rechaza antes de gastar (el costo no se podría calcular).
 */
export function conModeloDe(proveedor: ProveedorTexto, guardado: string | null | undefined): ProveedorTexto {
  if (!guardado || proveedor.nombre === 'simulado') return proveedor;
  // SUP-433 · Un modelo que el proveedor retiró se cambia por su reemplazo.
  const modelo = modeloVigente(guardado);
  if (!TARIFAS[modelo]) throw new Error(`No hay tarifa registrada para el modelo ${modelo}: elige otro en Empresa › Conexiones IA`);
  return { ...proveedor, modeloPara: () => modelo };
}
