// HU-1827 (ADR-024, SUP-411) · Personajes propuestos desde el kit (IA-25). El worker pasa a la IA el estilo y los
// colores del kit, la descripción del equipo (dentro de <material_cliente>) y las piezas del catálogo; valida con Ajv y
// con `erroresPropuestas` (3 intentos en total) y guarda las 3 propuestas en `TrabajoIA.resultado`. El kit no cambia:
// el diseñador elige una, cambia piezas si quiere y la usa desde el kit. Cola ia, tarea IA-25.
import { neutralizar, type ProveedorTexto, SalidaNoValida } from '@aptio/ai';
import { type EventoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import {
  ACCESORIOS, CABEZAS, COLORES_PIEZA, erroresPropuestas, NOMBRE_ACCESORIO, NOMBRE_CABEZA, NOMBRE_COLOR, NOMBRE_PIEL, PIELES, type Piel,
  type ResultadoPersonajes, type SalidaPersonajes, TAREA_PERSONAJE,
} from '@aptio/schema/personaje-ia';
import type { Redis } from 'ioredis';
import { tareaRegistrada } from './ia.js';
import type { TrabajoEnCola } from './procesar.js';

export const VERSION_PROMPT = 'v1';

const lista = <T extends string>(ids: readonly T[], nombre: Record<T, string>) => ids.map((id) => `- ${id}: ${nombre[id]}`).join('\n');

/** Las piezas del catálogo como las lee la IA (`id: nombre`, una por línea). */
export function piezasComoTexto() {
  return {
    pieles: lista(Object.keys(PIELES) as Piel[], NOMBRE_PIEL),
    cabezas: lista(CABEZAS, NOMBRE_CABEZA),
    colores: lista(COLORES_PIEZA, NOMBRE_COLOR),
    accesorios: lista(ACCESORIOS, NOMBRE_ACCESORIO),
  };
}

/** Los errores de la salida, más el estilo pedido si se pidió uno. */
export function erroresSalida(s: SalidaPersonajes, estilo: string | null): string[] {
  const e = erroresPropuestas(s);
  if (!e.length && estilo) s.propuestas.forEach((p, i) => { if (p.estilo !== estilo) e.push(`El personaje ${i + 1}: el estilo pedido es ${estilo}`); });
  return e;
}

export function crearPersonajes({ bd, redis, proveedor }: { bd: PrismaClient; redis: Redis; proveedor: ProveedorTexto }) {
  return async function proponerPersonajes(trabajo: TrabajoEnCola): Promise<{ trabajoId: string }> {
    const { trabajoId, organizacionId, tarea, personaje } = trabajo.data;
    const emitir = (estado: EventoTrabajo['estado'], progreso: number, mensaje?: string) =>
      publicarEvento(redis, { tipo: 'estado', trabajoId, organizacionId, cola: 'ia', tarea, estado, progreso, ...(mensaje ? { mensaje } : {}), en: new Date().toISOString() });
    const t = await bd.trabajoIA.findFirst({ where: { id: trabajoId, organizacionId }, select: { resultado: true } });
    const previo = (t?.resultado ?? {}) as unknown as ResultadoPersonajes;
    const guardarResultado = async (extra: Partial<ResultadoPersonajes>) => {
      await bd.trabajoIA.updateMany({ where: { id: trabajoId, organizacionId }, data: { resultado: { ...previo, ...extra } as unknown as Prisma.InputJsonValue } });
    };
    try {
      if (!personaje) throw new Error('El trabajo no trae el cliente');
      // El cliente y su kit se buscan con la organización del trabajo.
      const cliente = await bd.cliente.findFirst({ where: { id: personaje.clienteId, organizacionId }, include: { kit: true } });
      if (!cliente?.kit) throw new Error('El cliente no existe en la organización o no tiene kit');
      await bd.trabajoIA.updateMany({ where: { id: trabajoId, organizacionId }, data: { estado: 'EN_CURSO' } });
      await emitir('EN_CURSO', 10, 'Proponiendo personajes');
      const paleta = cliente.kit.paleta as Record<string, string>;
      const r = await tareaRegistrada<SalidaPersonajes>(
        bd, { organizacionId, trabajoId }, proveedor, TAREA_PERSONAJE,
        {
          cliente: { nombre: neutralizar(cliente.nombre) },
          estiloKit: neutralizar(cliente.kit.estilo),
          paleta: ['primario', 'secundario', 'acento'].map((rol) => `${rol} · ${neutralizar(paleta[rol] ?? '')}`).join('\n'),
          descripcion: neutralizar(previo.descripcion?.trim() || 'Sin descripción: propone personajes que representen al personal del cliente.'),
          estilo: previo.estilo ?? 'cualquiera',
          ...piezasComoTexto(),
        },
        { version: VERSION_PROMPT, validarExtra: (d) => erroresSalida(d as SalidaPersonajes, previo.estilo ?? null) },
      );
      await guardarResultado({ propuestas: r.datos.propuestas.map((p) => ({ ...p, nombre: p.nombre.trim(), papel: p.papel.trim(), motivo: p.motivo.trim() })) });
      await trabajo.updateProgress(100);
      await emitir('COMPLETADO', 100);
      return { trabajoId };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      if (e instanceof SalidaNoValida) await guardarResultado({ error: { codigo: 'PROPUESTA_NO_VALIDA', mensaje: 'La IA no logró personajes válidos; vuelve a intentarlo' } });
      await bd.trabajoIA.updateMany({ where: { id: trabajoId, organizacionId, estado: { not: 'ERROR' } }, data: { estado: 'ERROR', error: mensaje } });
      await emitir('ERROR', 0, mensaje);
      throw e;
    }
  };
}
