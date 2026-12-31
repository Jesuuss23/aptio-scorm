// HU-2025 (ADR-037) · «Dar movimiento» a una ilustración: el equipo elige la imagen, ve el costo y lo acepta; el worker
// hace el clip con Gemini Omni (TAREA_MOVIMIENTO). El gasto cuenta en el límite mensual de «Ilustraciones».
import { COLA_FAL, type DatosMovimiento, opcionesRedis, prefijoColas, TAREA_MOVIMIENTO } from '@aptio/colas';
import type { MovimientoImagen } from '@aptio/db';
import { CODIGO_LIMITE_GASTO, inicioMesLima } from '@aptio/schema/conexiones';
import { bloqueImagen, cambiarMovimiento, costoMovimientoUsd, DURACION_MOVIMIENTO_S, MODELO_MOVIMIENTO } from '@aptio/schema/movimiento';
import { ConflictException, Injectable, NotFoundException, OnModuleDestroy, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import type { CambioResultadoDto } from './curso.dto.js';
import { CursosService } from './cursos.service.js';
import type { MovimientoDto, MovimientoEntradaDto, MovimientosDto } from './movimiento.dto.js';

type Doc = Parameters<typeof bloqueImagen>[0];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Un pedido sin respuesta después de esto se dio por perdido (el worker se reinició): se puede pedir otro. */
const PERDIDO_MS = 20 * 60_000;

@Injectable()
export class MovimientoService implements OnModuleDestroy {
  constructor(private readonly baseDatos: BaseDatosService, private readonly cursos: CursosService) {}

  /** Encola el clip; las pruebas lo reemplazan por un doble. Un solo intento: cada llamada se cobra. */
  encolar: (datos: DatosMovimiento) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosMovimiento>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    await this.cola.add(TAREA_MOVIMIENTO, datos, { jobId: `movimiento-${datos.movimientoId}`, attempts: 1, removeOnComplete: { age: 24 * 3600 } });
  };
  private cola: Queue<DatosMovimiento> | undefined;
  async onModuleDestroy() {
    await this.cola?.close();
  }

  private get bd() {
    return this.baseDatos.cliente;
  }

  private falta(): string | null {
    return (process.env.PROVEEDORES_MODO ?? 'simulado') === 'simulado' || process.env.GEMINI_API_KEY ? null : 'Falta la llave de Google (GEMINI_API_KEY): la carga el superadministrador en Configuración › Llaves.';
  }

  private dto(m: MovimientoImagen): MovimientoDto {
    const perdido = m.estado === 'GENERANDO' && Date.now() - m.creadoEn.getTime() > PERDIDO_MS;
    return {
      id: m.id, pantallaId: m.pantallaId, bloqueId: m.bloqueId, estado: perdido ? 'ERROR' : m.estado, indicacion: m.indicacion, costoEstimadoUsd: Number(m.costoEstimadoUsd), costoUsd: Number(m.costoUsd),
      motivo: perdido ? 'El pedido no terminó a tiempo: vuelve a pedirlo' : m.motivo, bytes: m.bytes, creadoEn: m.creadoEn.toISOString(),
    };
  }

  async listar(u: UsuarioSesion, cursoId: string): Promise<MovimientosDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const filas = await this.bd.movimientoImagen.findMany({ where: { cursoId: c.id }, orderBy: { creadoEn: 'desc' }, take: 500 });
    const vistos = new Set<string>();
    const ultimos = filas.filter((m) => { const k = `${m.pantallaId}|${m.bloqueId}`; return vistos.has(k) ? false : (vistos.add(k), true); });
    const motivo = this.falta();
    return { disponible: !motivo, motivo, modelo: MODELO_MOVIMIENTO, duracionS: DURACION_MOVIMIENTO_S, costoEstimadoUsd: costoMovimientoUsd(), movimientos: ultimos.map((m) => this.dto(m)) };
  }

  /** El límite mensual de «Ilustraciones» se revisa antes de pedir, con los clips que se están haciendo. */
  private async vigilarLimite(organizacionId: string, nuevoUsd: number): Promise<void> {
    const conexion = await this.bd.configProveedor.findFirst({ where: { organizacionId, tarea: 'IMAGEN', activo: true }, select: { limiteGastoMensualUsd: true } });
    if (conexion?.limiteGastoMensualUsd == null) return;
    const limite = Number(conexion.limiteGastoMensualUsd);
    const [gastado, enCurso] = await Promise.all([
      this.bd.trabajoIA.aggregate({ where: { organizacionId, tipo: 'IMAGEN', creadoEn: { gte: inicioMesLima(new Date()) } }, _sum: { costoUsd: true } }),
      this.bd.movimientoImagen.aggregate({ where: { organizacionId, estado: 'GENERANDO', costoUsd: 0, creadoEn: { gte: new Date(Date.now() - PERDIDO_MS) } }, _sum: { costoEstimadoUsd: true } }),
    ]);
    const comprometido = Number(gastado._sum.costoUsd ?? 0) + Number(enCurso._sum.costoEstimadoUsd ?? 0);
    if (comprometido + nuevoUsd <= limite) return;
    throw new UnprocessableEntityException({ codigo: CODIGO_LIMITE_GASTO, mensaje: `Este movimiento costaría unos US$ ${nuevoUsd.toFixed(2)} y «Ilustraciones» ya lleva US$ ${comprometido.toFixed(2)} de su límite mensual de US$ ${limite.toFixed(2)}. Sube el límite en Empresa › Conexiones IA para pedirlo.` });
  }

  async crear(u: UsuarioSesion, cursoId: string, dto: MovimientoEntradaDto): Promise<MovimientoDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const b = bloqueImagen(c.documento as unknown as Doc, dto.pantallaId, dto.bloqueId);
    if (!b) throw new NotFoundException('La pantalla no tiene esa imagen');
    const falta = this.falta();
    if (falta) throw new ServiceUnavailableException({ codigo: 'SIN_LLAVE', mensaje: falta });
    const recurso = UUID.test(b.recursoId) ? await this.bd.recurso.findFirst({ where: { id: b.recursoId, organizacionId: c.organizacionId }, select: { id: true } }) : null;
    if (!recurso) throw new UnprocessableEntityException({ codigo: 'IMAGEN_SIN_ARCHIVO', mensaje: 'Esa imagen todavía no tiene archivo: súbela o genérala primero' });
    const costoEstimadoUsd = costoMovimientoUsd();
    if (!dto.confirmarCosto) throw new ConflictException({ codigo: 'CONFIRMAR_COSTO', mensaje: `Costaría unos US$ ${costoEstimadoUsd.toFixed(2)}: confírmalo para seguir`, detalles: [{ costoEstimadoUsd }] });
    await this.vigilarLimite(c.organizacionId, costoEstimadoUsd);
    const enCurso = await this.bd.movimientoImagen.count({ where: { cursoId: c.id, pantallaId: dto.pantallaId, bloqueId: dto.bloqueId, estado: 'GENERANDO', creadoEn: { gte: new Date(Date.now() - PERDIDO_MS) } } });
    if (enCurso) throw new ConflictException({ codigo: 'MOVIMIENTO_EN_CURSO', mensaje: 'Ya se está dando movimiento a esta imagen' });
    const m = await this.bd.movimientoImagen.create({
      data: { organizacionId: c.organizacionId, cursoId: c.id, pantallaId: dto.pantallaId, bloqueId: dto.bloqueId, modelo: MODELO_MOVIMIENTO, duracionS: DURACION_MOVIMIENTO_S, indicacion: dto.indicacion?.trim() || null, costoEstimadoUsd, imagenRecursoId: b.recursoId, creadoPorId: u.id },
    });
    try {
      await this.encolar({ movimientoId: m.id });
    } catch (e) {
      await this.bd.movimientoImagen.update({ where: { id: m.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar el pedido' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId: c.organizacionId, usuarioId: u.id, accion: 'MOVIMIENTO_PEDIDO', entidad: 'MovimientoImagen', entidadId: m.id, datos: { cursoId: c.id, pantallaId: dto.pantallaId, bloqueId: dto.bloqueId, costoEstimadoUsd } } });
    return this.dto(m);
  }

  /** Quita el movimiento y deja la imagen fija; crea una versión del curso. */
  async quitar(u: UsuarioSesion, cursoId: string, pantallaId: string, bloqueId: string): Promise<CambioResultadoDto> {
    const c = await this.cursos.buscar(u, cursoId);
    if (!(bloqueImagen(c.documento as unknown as Doc, pantallaId, bloqueId) as { movimiento?: unknown } | null)?.movimiento) throw new NotFoundException('Esa imagen no tiene movimiento');
    return this.cursos.guardar(u, cursoId, null, 'movimiento quitado', (doc) => {
      cambiarMovimiento(doc as unknown as Doc, pantallaId, bloqueId, null);
      return { regenerando: [] };
    });
  }
}
