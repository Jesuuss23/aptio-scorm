// HU-2016 (ADR-025) · Voces diseñadas desde una descripción con el diseñador de voces de ElevenLabs en fal. La API crea
// la voz y encola su diseño en la cola `fal` (TAREA_FAL_VOZ_DISENADA); el worker la prueba en Eleven v4 antes de dejarla
// LISTA. Elegirla como voz del kit lo hace KitService.usarVozDisenada.
import { COLA_FAL, type DatosFalVozDisenada, opcionesRedis, prefijoColas, TAREA_FAL_VOZ_DISENADA } from '@aptio/colas';
import type { VozDisenada } from '@aptio/db';
import type { VozKit } from '@aptio/schema/voz';
import { costoVozDisenadaUsd, erroresVozDisenada } from '@aptio/schema/voz-disenada';
import { ConflictException, Injectable, NotFoundException, OnModuleDestroy, UnprocessableEntityException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import type { VozDisenadaDto, VozDisenadaEntradaDto } from './voz-disenada.dto.js';

@Injectable()
export class VozDisenadaService implements OnModuleDestroy {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly almacenes: AlmacenService,
  ) {}

  /** Encola el diseño; las pruebas lo reemplazan por un doble. */
  encolar: (datos: DatosFalVozDisenada) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosFalVozDisenada>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    await this.cola.add(TAREA_FAL_VOZ_DISENADA, datos, { jobId: `voz-disenada-${datos.vozId}`, attempts: 3, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: { age: 24 * 3600 } });
  };
  private cola: Queue<DatosFalVozDisenada> | undefined;

  async onModuleDestroy() {
    await this.cola?.close();
  }

  private get bd() {
    return this.baseDatos.cliente;
  }

  /** Las voces diseñadas del cliente, de la más nueva a la más antigua. */
  async listar(u: UsuarioSesion, clienteId: string): Promise<VozDisenadaDto[]> {
    await this.cliente(u, clienteId);
    const [voces, kit] = await Promise.all([
      this.bd.vozDisenada.findMany({ where: { clienteId }, orderBy: { creadoEn: 'desc' }, take: 50 }),
      this.bd.kitMarca.findUnique({ where: { clienteId }, select: { voces: true } }),
    ]);
    const enUso = new Set(Object.values((kit?.voces ?? {}) as unknown as Record<string, VozKit>).filter((v) => v?.proveedor === 'eleven-v4').map((v) => v.voz));
    return Promise.all(voces.map((v) => this.aDto(v, enUso)));
  }

  /** Crea la voz y encola su diseño. Con otra voz del cliente en curso, 409 VOZ_EN_CURSO. */
  async disenar(u: UsuarioSesion, clienteId: string, dto: VozDisenadaEntradaDto): Promise<VozDisenadaDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const errores = erroresVozDisenada(dto);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'VOZ_NO_VALIDA', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { id: true } });
    if (!kit) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de diseñar una voz' });
    const enCurso = await this.bd.vozDisenada.count({ where: { clienteId, estado: { in: ['GENERANDO', 'COMPROBANDO'] } } });
    if (enCurso) throw new ConflictException({ codigo: 'VOZ_EN_CURSO', mensaje: 'Ya se está diseñando una voz para este cliente: espera a que termine' });
    const datos = { nombre: dto.nombre.trim(), descripcion: dto.descripcion.trim(), texto: dto.texto.trim() };
    const costoEstimadoUsd = costoVozDisenadaUsd(datos.texto);
    const voz = await this.bd.vozDisenada.create({ data: { organizacionId, clienteId, ...datos, costoEstimadoUsd, creadoPorId: u.id } });
    try {
      await this.encolar({ vozId: voz.id });
    } catch (e) {
      await this.bd.vozDisenada.update({ where: { id: voz.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar el diseño' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'VOZ_DISENADA_PEDIDA', entidad: 'VozDisenada', entidadId: voz.id, datos: { clienteId, nombre: datos.nombre, costoEstimadoUsd } } });
    return this.aDto(voz, new Set());
  }

  private async aDto(v: VozDisenada, enUso: Set<string>): Promise<VozDisenadaDto> {
    const ids = [v.muestraRecursoId, v.pruebaRecursoId].filter((x): x is string => Boolean(x));
    const recursos = ids.length ? await this.bd.recurso.findMany({ where: { id: { in: ids }, clienteId: v.clienteId }, select: { id: true, claveS3: true, nombre: true } }) : [];
    const url = async (id: string | null) => {
      const r = recursos.find((x) => x.id === id);
      return r ? this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null;
    };
    return {
      id: v.id, nombre: v.nombre, descripcion: v.descripcion, texto: v.texto, estado: v.estado, voiceId: v.voiceId, motivo: v.motivo,
      muestraUrl: await url(v.muestraRecursoId), pruebaUrl: await url(v.pruebaRecursoId),
      costoEstimadoUsd: Number(v.costoEstimadoUsd), costoUsd: Number(v.costoUsd), enUso: Boolean(v.voiceId && enUso.has(v.voiceId)), creadoEn: v.creadoEn.toISOString(),
    };
  }

  /** Organización del cliente; 404 si es de otra organización. */
  private async cliente(u: UsuarioSesion, clienteId: string): Promise<string> {
    const organizacionId = organizacionDe(u);
    const c = await this.bd.cliente.findFirst({ where: { id: clienteId, organizacionId }, select: { id: true } });
    if (!c) throw new NotFoundException('Cliente no encontrado');
    return organizacionId;
  }
}
