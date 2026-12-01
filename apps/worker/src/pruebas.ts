/**
 * SUP-365 · Revisión horaria de las pruebas gratuitas: marca VENCIDA la que pasó su fecha sin suscribirse (la API ya la
 * trata como vencida por la fecha; esto deja el estado al día para el panel y la auditoría) y envía los recordatorios
 * a 3 días y a 1 día del vencimiento, cada uno una sola vez. Un correo que falla no frena a los demás.
 */
import type { PrismaClient } from '@aptio/db';
import { avisoPendiente, textoAvisoPrueba } from '@aptio/schema/pruebas';
import type { EnviarCorreo } from './correo.js';

export const TAREA_PRUEBAS = 'pruebas-revisar';
export const CADA_PRUEBAS_MS = 60 * 60 * 1000;

export interface ResultadoPruebas { vencidas: number; avisos: number; errores: string[] }

export async function revisarPruebas(bd: PrismaClient, enviar: EnviarCorreo, ahora = new Date(), enlacePlanes = `${process.env.SITIO_URL ?? process.env.WEB_URL ?? 'http://localhost:5173'}/s/precios`,
  organizaciones?: string[], // solo las pruebas: limita la revisión a esas organizaciones
): Promise<ResultadoPruebas> {
  const r: ResultadoPruebas = { vencidas: 0, avisos: 0, errores: [] };
  const deOrg = organizaciones ? { organizacionId: { in: organizaciones } } : {};
  const vencidas = await bd.pruebaGratuita.findMany({ where: { ...deOrg, estado: 'ACTIVA', venceEn: { lte: ahora } }, select: { id: true, organizacionId: true } });
  for (const p of vencidas) {
    const n = await bd.pruebaGratuita.updateMany({ where: { id: p.id, estado: 'ACTIVA' }, data: { estado: 'VENCIDA' } });
    if (!n.count) continue;
    await bd.auditoria.create({ data: { organizacionId: p.organizacionId, usuarioId: null, accion: 'PRUEBA_VENCIDA', entidad: 'PruebaGratuita', entidadId: p.id, datos: {} } });
    r.vencidas++;
  }
  const activas = await bd.pruebaGratuita.findMany({
    where: { ...deOrg, estado: 'ACTIVA', venceEn: { gt: ahora, lte: new Date(ahora.getTime() + 3 * 86_400_000) } },
    include: { organizacion: { select: { usuarios: { select: { email: true, nombre: true, activo: true } } } } },
  });
  for (const p of activas) {
    const dias = avisoPendiente(p, ahora);
    if (!dias) continue;
    const u = p.organizacion.usuarios.find((x) => x.email === p.correo && x.activo);
    if (!u) continue;
    // Se marca antes de enviar: si el correo falla, no se reintenta en cada vuelta (queda en el registro del worker).
    const campo = dias === 1 ? { aviso1DiaEn: ahora } : { aviso3DiasEn: ahora };
    const n = await bd.pruebaGratuita.updateMany({ where: { id: p.id, ...(dias === 1 ? { aviso1DiaEn: null } : { aviso3DiasEn: null }) }, data: campo });
    if (!n.count) continue;
    try {
      await enviar({ para: u.email, ...textoAvisoPrueba(u.nombre, dias, enlacePlanes) });
      r.avisos++;
    } catch (e) {
      r.errores.push(`${p.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return r;
}
