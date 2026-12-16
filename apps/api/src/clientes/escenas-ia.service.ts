// ADR-028 (entrega 2) · Escenas del kit generadas con IA. La API guarda el pedido con su prompt (lo escribe el código
// desde la dirección de arte y la paleta del kit) y lo encola en la cola `fal`; el worker lo envía a Nano Banana Pro
// (TAREA_FAL_ESCENA_IA). La escena lista queda como propuesta: el equipo la agrega a las escenas del kit con
// PUT /clientes/{id}/kit/escenas o la descarta.
import { COLA_FAL, type DatosFalEscenaIa, opcionesRedis, prefijoColas, TAREA_FAL_ESCENA_IA } from '@aptio/colas';
import type { EscenaIa } from '@aptio/db';
import { costoEscenaIa, erroresPedidoEscena, LICENCIA_ESCENA_IA, MAX_ESCENAS_IA_EN_CURSO, type PedidoEscenaIa, promptEscena } from '@aptio/schema/escenas-ia';
import type { ZonaEscena } from '@aptio/schema/escenas-kit';
import { type DireccionArte, direccionDesdeKit, referenciasActivas } from '@aptio/schema/ilustraciones';
import type { Paleta } from '@aptio/schema/marca';
import { CATALOGO_CALIDAD, type NivelCalidad } from '@aptio/schema/nivel-calidad';
import { ConflictException, Injectable, NotFoundException, OnModuleDestroy, UnprocessableEntityException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import type { EscenaIaDto, EscenasIaRespuestaDto } from './escenas-ia.dto.js';

/** Escenas que muestra la lista (las más recientes). */
const RECIENTES = 12;

type KitEscenas = { estilo: string; paleta: unknown; direccionArte: unknown; referenciasEstilo: unknown; nivelCalidad: string };

@Injectable()
export class EscenasIaService implements OnModuleDestroy {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly almacenes: AlmacenService,
  ) {}

  /** Encola la generación; las pruebas lo reemplazan por un doble. */
  encolar: (datos: DatosFalEscenaIa) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosFalEscenaIa>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    await this.cola.add(TAREA_FAL_ESCENA_IA, datos, { jobId: `escena-ia-${datos.escenaId}`, attempts: 3, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: { age: 24 * 3600 } });
  };
  private cola: Queue<DatosFalEscenaIa> | undefined;

  async onModuleDestroy() {
    await this.cola?.close();
  }

  private get bd() {
    return this.baseDatos.cliente;
  }

  async listar(u: UsuarioSesion, clienteId: string): Promise<EscenasIaRespuestaDto> {
    await this.cliente(u, clienteId);
    const kit = await this.kit(clienteId);
    const escenas = await this.bd.escenaIa.findMany({ where: { clienteId, estado: { not: 'DESCARTADA' } }, orderBy: { creadoEn: 'desc' }, take: RECIENTES });
    const resolucion = this.resolucion(kit);
    return {
      costoEscenaUsd: costoEscenaIa(resolucion), resolucion, conReferencias: referenciasActivas(kit.referenciasEstilo).length > 0,
      descripcionSugerida: this.direccion(kit).escenario, escenas: await this.aDtos(escenas),
    };
  }

  /** Guarda el pedido con su prompt y lo encola. 422 si el pedido no sirve; 409 si ya hay 3 en curso. */
  async generar(u: UsuarioSesion, clienteId: string, pedido: PedidoEscenaIa): Promise<EscenaIaDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const kit = await this.kit(clienteId);
    const errores = erroresPedidoEscena(pedido);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'ESCENA_NO_VALIDA', mensaje: errores[0], errores });
    const enCurso = await this.bd.escenaIa.count({ where: { clienteId, estado: 'GENERANDO' } });
    if (enCurso >= MAX_ESCENAS_IA_EN_CURSO) throw new ConflictException({ codigo: 'ESCENAS_EN_CURSO', mensaje: `Ya se están generando ${MAX_ESCENAS_IA_EN_CURSO} escenas de este cliente: espera a que terminen` });
    const resolucion = this.resolucion(kit);
    const zona: ZonaEscena = { x: pedido.zona.x, y: pedido.zona.y, ancho: pedido.zona.ancho, alto: pedido.zona.alto };
    const limpio: PedidoEscenaIa = { descripcion: pedido.descripcion.trim(), zona, personaje: pedido.personaje };
    const prompt = promptEscena(limpio, this.direccion(kit), kit.paleta as Paleta, referenciasActivas(kit.referenciasEstilo).length > 0);
    const escena = await this.bd.escenaIa.create({
      data: { organizacionId, clienteId, descripcion: limpio.descripcion, zona, personaje: limpio.personaje, prompt, resolucion, creadoPorId: u.id },
    });
    try {
      await this.encolar({ escenaId: escena.id });
    } catch (e) {
      await this.bd.escenaIa.update({ where: { id: escena.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar la generación' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'ESCENA_IA_GENERADA', entidad: 'EscenaIa', entidadId: escena.id, datos: { clienteId, resolucion, costoEstimadoUsd: costoEscenaIa(resolucion) } } });
    return (await this.aDtos([escena]))[0]!;
  }

  /** Saca la escena de la lista de propuestas. La imagen sigue en la biblioteca (y en el kit, si ya se agregó). */
  async descartar(u: UsuarioSesion, clienteId: string, escenaId: string): Promise<void> {
    await this.cliente(u, clienteId);
    const { count } = await this.bd.escenaIa.updateMany({ where: { id: escenaId, clienteId, estado: { in: ['LISTA', 'ERROR'] } }, data: { estado: 'DESCARTADA' } });
    if (!count) {
      const existe = await this.bd.escenaIa.findFirst({ where: { id: escenaId, clienteId }, select: { estado: true } });
      if (!existe) throw new NotFoundException('Escena no encontrada');
      if (existe.estado === 'GENERANDO') throw new ConflictException({ codigo: 'ESCENA_EN_CURSO', mensaje: 'La escena todavía se está generando' });
    }
  }

  private async aDtos(escenas: EscenaIa[]): Promise<EscenaIaDto[]> {
    const ids = escenas.map((e) => e.recursoId).filter((x): x is string => Boolean(x));
    const recursos = ids.length ? await this.bd.recurso.findMany({ where: { id: { in: ids } }, select: { id: true, claveS3: true, nombre: true } }) : [];
    return Promise.all(escenas.map(async (e) => {
      const r = recursos.find((x) => x.id === e.recursoId);
      return {
        id: e.id, descripcion: e.descripcion, zona: e.zona as unknown as ZonaEscena, personaje: e.personaje, estado: e.estado, motivo: e.motivo, recursoId: e.recursoId,
        url: r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null, licencia: LICENCIA_ESCENA_IA,
        costoUsd: Number(e.costoUsd) || costoEscenaIa(e.resolucion === '4K' ? '4K' : '2K'), creadoEn: e.creadoEn.toISOString(),
      };
    }));
  }

  private resolucion(kit: KitEscenas): '2K' | '4K' {
    return CATALOGO_CALIDAD[kit.nivelCalidad as NivelCalidad]?.ilustraciones.resolucion ?? '2K';
  }

  private direccion(kit: KitEscenas): DireccionArte {
    return (kit.direccionArte as DireccionArte | null) ?? direccionDesdeKit(kit);
  }

  private async kit(clienteId: string): Promise<KitEscenas> {
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { estilo: true, paleta: true, direccionArte: true, referenciasEstilo: true, nivelCalidad: true } });
    if (!kit) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de generar escenas' });
    return kit;
  }

  /** Organización del cliente; 404 si es de otra organización. */
  private async cliente(u: UsuarioSesion, clienteId: string): Promise<string> {
    const organizacionId = organizacionDe(u);
    const c = await this.bd.cliente.findFirst({ where: { id: clienteId, organizacionId }, select: { id: true } });
    if (!c) throw new NotFoundException('Cliente no encontrado');
    return organizacionId;
  }
}
