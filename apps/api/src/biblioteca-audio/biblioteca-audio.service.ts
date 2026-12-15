// HU-2010 (ADR-025) · Biblioteca de música y efectos de la organización. Administración genera piezas en fal, las
// escucha y las aprueba o descarta; los demás roles solo ven (y pueden elegir) las aprobadas. La generación la hace el
// worker en la cola `fal` (TAREA_FAL_PIEZA_AUDIO); la pieza nace en GENERANDO.
import { COLA_FAL, type DatosFalPiezaAudio, opcionesRedis, prefijoColas, TAREA_FAL_PIEZA_AUDIO } from '@aptio/colas';
import type { PiezaAudio } from '@aptio/db';
import { entradaPieza, erroresPedidoPieza, nombrePieza, type PedidoPiezaAudio, promptPieza } from '@aptio/schema/biblioteca-audio';
import { ConflictException, Injectable, NotFoundException, OnModuleDestroy, UnprocessableEntityException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import type { AprobarPiezaDto, DescartarPiezaDto, GenerarPiezaDto, PiezaAudioDto, PiezasAudioDto, PiezasConsultaDto } from './biblioteca-audio.dto.js';

@Injectable()
export class BibliotecaAudioService implements OnModuleDestroy {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly almacenes: AlmacenService,
  ) {}

  /** Encola la generación; las pruebas lo reemplazan por un doble. */
  encolar: (datos: DatosFalPiezaAudio) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosFalPiezaAudio>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    await this.cola.add(TAREA_FAL_PIEZA_AUDIO, datos, { jobId: `pieza-audio-${datos.piezaId}`, attempts: 3, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: { age: 24 * 3600 } });
  };
  private cola: Queue<DatosFalPiezaAudio> | undefined;

  async onModuleDestroy() {
    await this.cola?.close();
  }

  private get bd() {
    return this.baseDatos.cliente;
  }

  private async aDto(p: PiezaAudio, nombres: Map<string, string>): Promise<PiezaAudioDto> {
    const r = p.recursoId ? await this.bd.recurso.findFirst({ where: { id: p.recursoId, organizacionId: p.organizacionId }, select: { claveS3: true, nombre: true } }) : null;
    return {
      id: p.id, tipo: p.tipo, nombre: p.nombre, tono: p.tono, uso: p.uso, modelo: p.modelo, endpoint: p.endpoint, prompt: p.prompt, duracionSeg: p.duracionSeg,
      buclePerfecto: p.buclePerfecto, estado: p.estado, motivo: p.motivo, requestId: p.requestId, costoUsd: Number(p.costoUsd),
      url: r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null,
      aprobadaPor: p.aprobadaPorId ? nombres.get(p.aprobadaPorId) ?? null : null, aprobadaEn: p.aprobadaEn?.toISOString() ?? null, creadoEn: p.creadoEn.toISOString(),
    };
  }

  private async dtos(piezas: PiezaAudio[]): Promise<PiezaAudioDto[]> {
    const ids = [...new Set(piezas.map((p) => p.aprobadaPorId).filter((x): x is string => Boolean(x)))];
    const nombres = new Map((await this.bd.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } })).map((u) => [u.id, u.nombre]));
    return Promise.all(piezas.map((p) => this.aDto(p, nombres)));
  }

  /** Administración ve todas; los demás, solo las aprobadas (son las que se pueden elegir). */
  async listar(u: UsuarioSesion, q: PiezasConsultaDto): Promise<PiezasAudioDto> {
    const organizacionId = organizacionDe(u);
    const puedeAdministrar = u.rol === 'ADMINISTRADOR';
    const estado = puedeAdministrar ? q.estado : 'APROBADA';
    const piezas = await this.bd.piezaAudio.findMany({
      where: { organizacionId, ...(q.tipo ? { tipo: q.tipo } : {}), ...(estado ? { estado } : { estado: { not: 'DESCARTADA' } }) },
      orderBy: [{ tipo: 'asc' }, { creadoEn: 'desc' }],
    });
    return { piezas: await this.dtos(piezas), puedeAdministrar };
  }

  async generar(u: UsuarioSesion, dto: GenerarPiezaDto): Promise<PiezaAudioDto> {
    const organizacionId = organizacionDe(u);
    const pedido = dto as PedidoPiezaAudio;
    const errores = erroresPedidoPieza(pedido);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'PEDIDO_NO_VALIDO', mensaje: errores.join('; '), errores });
    const { endpoint, duracionSeg } = entradaPieza(pedido);
    const p = await this.bd.piezaAudio.create({
      data: {
        organizacionId, creadoPorId: u.id, tipo: dto.tipo, modelo: dto.modelo, tono: dto.tono ?? null, uso: dto.uso ?? null,
        nombre: nombrePieza(pedido), endpoint, prompt: promptPieza(pedido), duracionSeg,
      },
    });
    try {
      await this.encolar({ piezaId: p.id });
    } catch (e) {
      await this.bd.piezaAudio.update({ where: { id: p.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar la generación' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'PIEZA_AUDIO_GENERADA', entidad: 'PiezaAudio', entidadId: p.id, datos: { tipo: p.tipo, modelo: p.modelo, tono: p.tono, uso: p.uso } } });
    return (await this.dtos([p]))[0]!;
  }

  private async pieza(u: UsuarioSesion, id: string): Promise<PiezaAudio> {
    const p = await this.bd.piezaAudio.findFirst({ where: { id, organizacionId: organizacionDe(u) } });
    if (!p) throw new NotFoundException('Pieza no encontrada');
    return p;
  }

  /** Solo una pieza ya escuchada (PROPUESTA, con su audio) se aprueba; queda quién y cuándo. */
  async aprobar(u: UsuarioSesion, id: string, dto: AprobarPiezaDto): Promise<PiezaAudioDto> {
    const p = await this.pieza(u, id);
    if (p.estado !== 'PROPUESTA' || !p.recursoId) throw new ConflictException({ codigo: 'PIEZA_NO_PROPUESTA', mensaje: 'Solo se aprueba una pieza generada que todavía no se aprobó ni se descartó' });
    const hecha = await this.bd.piezaAudio.update({
      where: { id: p.id },
      data: { estado: 'APROBADA', aprobadaPorId: u.id, aprobadaEn: new Date(), ...(dto.buclePerfecto !== undefined ? { buclePerfecto: dto.buclePerfecto } : {}), ...(dto.nombre?.trim() ? { nombre: dto.nombre.trim() } : {}) },
    });
    await this.bd.auditoria.create({ data: { organizacionId: p.organizacionId, usuarioId: u.id, accion: 'PIEZA_AUDIO_APROBADA', entidad: 'PiezaAudio', entidadId: p.id, datos: { requestId: p.requestId, modelo: p.modelo } } });
    return (await this.dtos([hecha]))[0]!;
  }

  /** Se descarta una propuesta (por ejemplo, con voces o parecida a una canción conocida) o se retira una aprobada. */
  async descartar(u: UsuarioSesion, id: string, dto: DescartarPiezaDto): Promise<PiezaAudioDto> {
    const p = await this.pieza(u, id);
    if (p.estado !== 'PROPUESTA' && p.estado !== 'APROBADA' && p.estado !== 'ERROR') throw new ConflictException({ codigo: 'PIEZA_NO_DESCARTABLE', mensaje: 'La pieza todavía se está generando o ya se descartó' });
    const hecha = await this.bd.piezaAudio.update({ where: { id: p.id }, data: { estado: 'DESCARTADA', motivo: dto.motivo?.trim() || null } });
    await this.bd.auditoria.create({ data: { organizacionId: p.organizacionId, usuarioId: u.id, accion: 'PIEZA_AUDIO_DESCARTADA', entidad: 'PiezaAudio', entidadId: p.id, datos: { motivo: dto.motivo ?? null, estadoAnterior: p.estado } } });
    return (await this.dtos([hecha]))[0]!;
  }
}
