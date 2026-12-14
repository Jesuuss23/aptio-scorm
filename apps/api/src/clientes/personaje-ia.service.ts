import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, TrabajoIA } from '@aptio/db';
import { type ResultadoPersonajes, TAREA_PERSONAJE } from '@aptio/schema/personaje-ia';
import type { EstiloPersonaje } from '@aptio/schema/personajes-base';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import type { Trabajo202Dto } from '../cursos/propuesta.dto.js';
import { ColasService } from '../trabajos/colas.service.js';
import type { GenerarPersonajesEntradaDto, PropuestaPersonajesDto } from './personaje-ia.dto.js';

/**
 * HU-1827 (ADR-024, SUP-411) · Personajes propuestos desde el kit (IA-25). Se guardan en `TrabajoIA.resultado` como la
 * propuesta del kit (HU-0206); el kit no cambia hasta que el diseñador usa uno con PUT /kit/personaje y `diseno`.
 */
@Injectable()
export class PersonajeIaService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly colas: ColasService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  private async cliente(u: UsuarioSesion, clienteId: string): Promise<{ organizacionId: string; tieneKit: boolean }> {
    const organizacionId = organizacionDe(u);
    const c = await this.bd.cliente.findFirst({ where: { id: clienteId, organizacionId }, select: { id: true, kit: { select: { id: true } } } });
    if (!c) throw new NotFoundException('Cliente no encontrado');
    return { organizacionId, tieneKit: Boolean(c.kit) };
  }

  async generar(u: UsuarioSesion, clienteId: string, dto: GenerarPersonajesEntradaDto): Promise<Trabajo202Dto> {
    const { organizacionId, tieneKit } = await this.cliente(u, clienteId);
    if (!tieneKit) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de generar el personaje: la IA usa sus colores y su estilo' });
    const resultado: ResultadoPersonajes = { tipo: 'personaje', clienteId, descripcion: dto.descripcion ?? '', estilo: (dto.estilo as EstiloPersonaje | undefined) ?? null };
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId, tarea: TAREA_PERSONAJE, tipo: 'TEXTO', proveedor: '-', modelo: '-', resultado: resultado as unknown as Prisma.InputJsonValue },
    });
    try {
      await this.colas.encolar('ia', { trabajoId: t.id, organizacionId, tarea: TAREA_PERSONAJE, personaje: { clienteId } });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /** El último pedido del cliente; si se descartó, ninguno. */
  private async ultima(organizacionId: string, clienteId: string): Promise<TrabajoIA | null> {
    const t = await this.bd.trabajoIA.findFirst({
      where: { organizacionId, tarea: TAREA_PERSONAJE, AND: [{ resultado: { path: ['tipo'], equals: 'personaje' } }, { resultado: { path: ['clienteId'], equals: clienteId } }] },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
    });
    return t && !(t.resultado as unknown as ResultadoPersonajes).descartadaEn ? t : null;
  }

  async propuesta(u: UsuarioSesion, clienteId: string): Promise<PropuestaPersonajesDto> {
    const { organizacionId } = await this.cliente(u, clienteId);
    const t = await this.ultima(organizacionId, clienteId);
    if (!t) throw new NotFoundException('El cliente no tiene personajes propuestos');
    return aDto(t);
  }

  async descartar(u: UsuarioSesion, clienteId: string): Promise<void> {
    const { organizacionId } = await this.cliente(u, clienteId);
    const t = await this.ultima(organizacionId, clienteId);
    if (!t) throw new NotFoundException('El cliente no tiene personajes propuestos');
    const resultado = { ...(t.resultado as object), descartadaEn: new Date().toISOString() } as Prisma.InputJsonValue;
    await this.bd.trabajoIA.update({ where: { id: t.id }, data: { resultado } });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'PERSONAJES_DESCARTADOS', entidad: 'Cliente', entidadId: clienteId, datos: { trabajoId: t.id } },
    });
  }
}

function aDto(t: TrabajoIA): PropuestaPersonajesDto {
  const r = t.resultado as unknown as ResultadoPersonajes;
  const estado = r.propuestas && t.estado === 'COMPLETADO' ? 'lista' : t.estado === 'ERROR' ? 'error' : 'procesando';
  return {
    trabajoId: t.id, estado, descripcion: r.descripcion, estilo: r.estilo, creadoEn: t.creadoEn.toISOString(),
    ...(r.propuestas && estado === 'lista' ? { propuestas: r.propuestas } : {}),
    ...(estado === 'error' ? { error: r.error ?? { codigo: 'ERROR', mensaje: 'No se pudieron proponer los personajes; vuelve a intentarlo' } } : {}),
  } as PropuestaPersonajesDto;
}
