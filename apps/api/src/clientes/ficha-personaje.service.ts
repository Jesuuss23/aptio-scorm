// HU-2013 (ADR-025) · Ficha del personaje del cliente: 4 imágenes (frente, plano medio, perfil y en su escenario) que
// Nano Banana Pro genera desde las referencias del kit. El worker las hace en la cola `fal` (TAREA_FAL_FICHA_PERSONAJE).
// Mientras la ficha no esté aprobada, el personaje no se usa en las pantallas (puedeUsarPersonaje). Guardar el personaje
// reemplaza las fichas anteriores (KitService.guardarPersonajeCliente).
import { COLA_FAL, type DatosFalFichaPersonaje, opcionesRedis, prefijoColas, TAREA_FAL_FICHA_PERSONAJE } from '@aptio/colas';
import { type FichaPersonaje, type FichaPersonajeToma, Prisma } from '@aptio/db';
import { COSTO_FICHA_USD, COSTO_TOMA_USD, NOMBRE_TOMA, ordenToma, promptToma, TOMA_VERDE, type TomaFicha, TOMAS_FICHA } from '@aptio/schema/ficha-personaje';
import { COSTO_ANIMACION_USD, CUADROS_ANIMACION, cuadroDeToma, esTomaAnimacion, estadoAnimacion, NOMBRE_CUADRO, promptCuadro, tomaDeCuadro } from '@aptio/schema/personaje-animado';
import type { PersonajeKit } from '@aptio/schema/personaje-kit';
import { ConflictException, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import type { FichaPersonajeDto, FichaPersonajeRespuestaDto } from './ficha-personaje.dto.js';

type FichaConTomas = FichaPersonaje & { tomas: FichaPersonajeToma[] };

@Injectable()
export class FichaPersonajeService implements OnModuleDestroy {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly almacenes: AlmacenService,
  ) {}

  /** Encola la generación; las pruebas lo reemplazan por un doble. */
  encolar: (datos: DatosFalFichaPersonaje) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosFalFichaPersonaje>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    // La toma sobre verde (ADR-031) va con su propio id de tarea: la de la ficha puede seguir guardada como completada.
    await this.cola.add(TAREA_FAL_FICHA_PERSONAJE, datos, { jobId: datos.tomaId ? `ficha-toma-${datos.tomaId}-${Date.now()}` : `ficha-personaje-${datos.fichaId}`, attempts: 3, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: { age: 24 * 3600 } });
  };
  private cola: Queue<DatosFalFichaPersonaje> | undefined;

  async onModuleDestroy() {
    await this.cola?.close();
  }

  private get bd() {
    return this.baseDatos.cliente;
  }

  async ver(u: UsuarioSesion, clienteId: string): Promise<FichaPersonajeRespuestaDto> {
    await this.cliente(u, clienteId);
    const ficha = await this.bd.fichaPersonaje.findFirst({ where: { clienteId, estado: { not: 'REEMPLAZADA' } }, orderBy: { creadoEn: 'desc' }, include: { tomas: true } });
    return { ficha: ficha ? await this.aDto(ficha) : null };
  }

  /** Crea la ficha con sus 4 tomas y la encola. Las fichas sin aprobar que hubiera quedan reemplazadas. */
  async generar(u: UsuarioSesion, clienteId: string): Promise<FichaPersonajeDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true, personajeCliente: true } });
    if (!kit) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de generar la ficha del personaje' });
    const personaje = kit.personajeCliente as PersonajeKit | null;
    if (!personaje) throw new ConflictException({ codigo: 'SIN_PERSONAJE', mensaje: 'Guarda primero el personaje del cliente con sus imágenes' });
    const enCurso = await this.bd.fichaPersonaje.count({ where: { clienteId, estado: 'GENERANDO' } });
    if (enCurso) throw new ConflictException({ codigo: 'FICHA_EN_CURSO', mensaje: 'Ya se está generando una ficha de este personaje' });
    const conEscenario = Boolean(personaje.escenarioRecursoId);
    const ficha = await this.bd.$transaction(async (tx) => {
      await tx.fichaPersonaje.updateMany({ where: { clienteId, estado: { in: ['PROPUESTA', 'ERROR'] } }, data: { estado: 'REEMPLAZADA' } });
      return tx.fichaPersonaje.create({
        data: {
          organizacionId, clienteId, versionKit: kit.version, creadoPorId: u.id,
          tomas: { create: TOMAS_FICHA.map((toma) => ({ toma, prompt: promptToma(toma, personaje, conEscenario && (toma === 'plano_medio' || toma === 'escenario')) })) },
        },
        include: { tomas: true },
      });
    });
    try {
      await this.encolar({ fichaId: ficha.id });
    } catch (e) {
      await this.bd.fichaPersonaje.update({ where: { id: ficha.id }, data: { estado: 'ERROR' } });
      await this.bd.fichaPersonajeToma.updateMany({ where: { fichaId: ficha.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar la generación' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'FICHA_PERSONAJE_GENERADA', entidad: 'FichaPersonaje', entidadId: ficha.id, datos: { clienteId, versionKit: kit.version, costoEstimadoUsd: COSTO_FICHA_USD } } });
    return this.aDto(ficha);
  }

  /**
   * Aprueba la ficha PROPUESTA (las 4 imágenes listas): el personaje del kit queda con `fichaAprobada` y desde ahí se
   * puede usar en las pantallas. La ficha aprobada anterior, si la había, queda reemplazada.
   */
  async aprobar(u: UsuarioSesion, clienteId: string, fichaId: string): Promise<FichaPersonajeDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const ficha = await this.bd.fichaPersonaje.findFirst({ where: { id: fichaId, clienteId } });
    if (!ficha) throw new NotFoundException('Ficha no encontrada');
    if (ficha.estado !== 'PROPUESTA') throw new ConflictException({ codigo: 'FICHA_NO_PROPUESTA', mensaje: 'Solo se aprueba una ficha con sus 4 imágenes listas, sin aprobar ni reemplazar' });
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { personajeCliente: true } });
    const personaje = kit?.personajeCliente as PersonajeKit | null | undefined;
    if (!personaje) throw new ConflictException({ codigo: 'SIN_PERSONAJE', mensaje: 'El kit ya no tiene el personaje del cliente' });
    const hecha = await this.bd.$transaction(async (tx) => {
      const { count } = await tx.fichaPersonaje.updateMany({ where: { id: fichaId, estado: 'PROPUESTA' }, data: { estado: 'APROBADA', aprobadaPorId: u.id, aprobadaEn: new Date() } });
      if (!count) throw new ConflictException({ codigo: 'FICHA_NO_PROPUESTA', mensaje: 'La ficha cambió mientras la aprobabas' });
      await tx.fichaPersonaje.updateMany({ where: { clienteId, estado: 'APROBADA', id: { not: fichaId } }, data: { estado: 'REEMPLAZADA' } });
      await tx.kitMarca.update({ where: { clienteId }, data: { personajeCliente: { ...personaje, fichaAprobada: true } as unknown as Prisma.InputJsonValue, version: { increment: 1 } } });
      return tx.fichaPersonaje.findUniqueOrThrow({ where: { id: fichaId }, include: { tomas: true } });
    });
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'FICHA_PERSONAJE_APROBADA', entidad: 'FichaPersonaje', entidadId: fichaId, datos: { clienteId, nombre: personaje.nombre } } });
    return this.aDto(hecha);
  }

  /**
   * ADR-031 · Pide (o rehace) la toma sobre verde de la ficha APROBADA: es la imagen que Kling anima en el clip «solo el
   * personaje». Una sola imagen más; no cambia la aprobación de la ficha.
   */
  async tomaVerde(u: UsuarioSesion, clienteId: string, fichaId: string): Promise<FichaPersonajeDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const ficha = await this.bd.fichaPersonaje.findFirst({ where: { id: fichaId, clienteId }, include: { tomas: true } });
    if (!ficha) throw new NotFoundException('Ficha no encontrada');
    if (ficha.estado !== 'APROBADA') throw new ConflictException({ codigo: 'FICHA_NO_APROBADA', mensaje: 'Aprueba la ficha antes de pedir la toma sobre verde' });
    const actual = ficha.tomas.find((t) => t.toma === TOMA_VERDE);
    if (actual?.estado === 'GENERANDO') throw new ConflictException({ codigo: 'FICHA_EN_CURSO', mensaje: 'La toma sobre verde ya se está generando' });
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { personajeCliente: true } });
    const personaje = kit?.personajeCliente as PersonajeKit | null | undefined;
    if (!personaje) throw new ConflictException({ codigo: 'SIN_PERSONAJE', mensaje: 'El kit ya no tiene el personaje del cliente' });
    const datos = { estado: 'GENERANDO', prompt: promptToma(TOMA_VERDE, personaje, false), motivo: null, peticionId: null, requestId: null, recursoId: null, costoUsd: 0 };
    const toma = await this.bd.fichaPersonajeToma.upsert({ where: { fichaId_toma: { fichaId, toma: TOMA_VERDE } }, create: { fichaId, toma: TOMA_VERDE, ...datos }, update: datos });
    try {
      await this.encolar({ fichaId, tomaId: toma.id });
    } catch (e) {
      await this.bd.fichaPersonajeToma.update({ where: { id: toma.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar la generación' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'FICHA_TOMA_VERDE_PEDIDA', entidad: 'FichaPersonaje', entidadId: fichaId, datos: { clienteId, costoEstimadoUsd: COSTO_TOMA_USD } } });
    return this.aDto(await this.bd.fichaPersonaje.findUniqueOrThrow({ where: { id: fichaId }, include: { tomas: true } }));
  }

  /**
   * ADR-032 · Genera (o rehace) la animación del personaje sobre la ficha APROBADA: 8 cuadros de cuerpo entero sobre
   * verde (base, tres bocas, parpadeo y tres gestos) que el worker recorta. Con ellos el personaje se anima dentro del
   * curso, sin video. `soloFallidos`: rehace solo los que quedaron en error (si el base está listo).
   */
  async animacion(u: UsuarioSesion, clienteId: string, fichaId: string, soloFallidos = false): Promise<FichaPersonajeDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const ficha = await this.bd.fichaPersonaje.findFirst({ where: { id: fichaId, clienteId }, include: { tomas: true } });
    if (!ficha) throw new NotFoundException('Ficha no encontrada');
    if (ficha.estado !== 'APROBADA') throw new ConflictException({ codigo: 'FICHA_NO_APROBADA', mensaje: 'Aprueba la ficha antes de generar la animación del personaje' });
    const actuales = ficha.tomas.filter((t) => esTomaAnimacion(t.toma));
    if (actuales.some((t) => t.estado === 'GENERANDO')) throw new ConflictException({ codigo: 'FICHA_EN_CURSO', mensaje: 'La animación del personaje ya se está generando' });
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { personajeCliente: true } });
    const personaje = kit?.personajeCliente as PersonajeKit | null | undefined;
    if (!personaje) throw new ConflictException({ codigo: 'SIN_PERSONAJE', mensaje: 'El kit ya no tiene el personaje del cliente' });
    const baseLista = actuales.some((t) => t.toma === tomaDeCuadro('neutral') && t.estado === 'LISTA' && t.recursoId);
    const cuadros = soloFallidos && baseLista ? CUADROS_ANIMACION.filter((c) => actuales.find((t) => t.toma === tomaDeCuadro(c))?.estado !== 'LISTA') : [...CUADROS_ANIMACION];
    if (!cuadros.length) return this.aDto(ficha);
    await this.bd.$transaction(cuadros.map((c) => {
      const datos = { estado: 'GENERANDO', prompt: promptCuadro(c, personaje), motivo: null, peticionId: null, requestId: null, recursoId: null, costoUsd: 0 };
      return this.bd.fichaPersonajeToma.upsert({ where: { fichaId_toma: { fichaId, toma: tomaDeCuadro(c) } }, create: { fichaId, toma: tomaDeCuadro(c), ...datos }, update: datos });
    }));
    const primera = await this.bd.fichaPersonajeToma.findUniqueOrThrow({ where: { fichaId_toma: { fichaId, toma: tomaDeCuadro(cuadros[0]!) } } });
    try {
      await this.encolar({ fichaId, tomaId: primera.id });
    } catch (e) {
      await this.bd.fichaPersonajeToma.updateMany({ where: { fichaId, toma: { in: cuadros.map(tomaDeCuadro) } }, data: { estado: 'ERROR', motivo: 'No se pudo encolar la generación' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'FICHA_ANIMACION_PEDIDA', entidad: 'FichaPersonaje', entidadId: fichaId, datos: { clienteId, cuadros, costoEstimadoUsd: Math.round(cuadros.length * COSTO_TOMA_USD * 100) / 100 } } });
    return this.aDto(await this.bd.fichaPersonaje.findUniqueOrThrow({ where: { id: fichaId }, include: { tomas: true } }));
  }

  private async aDto(f: FichaConTomas): Promise<FichaPersonajeDto> {
    const ids = f.tomas.map((t) => t.recursoId).filter((x): x is string => Boolean(x));
    const recursos = ids.length ? await this.bd.recurso.findMany({ where: { id: { in: ids }, clienteId: f.clienteId }, select: { id: true, claveS3: true, nombre: true } }) : [];
    const aprobadaPor = f.aprobadaPorId ? (await this.bd.usuario.findUnique({ where: { id: f.aprobadaPorId }, select: { nombre: true } }))?.nombre ?? null : null;
    return {
      id: f.id, estado: f.estado, costoEstimadoUsd: COSTO_FICHA_USD, aprobadaPor, aprobadaEn: f.aprobadaEn?.toISOString() ?? null, creadoEn: f.creadoEn.toISOString(),
      // ADR-032 · Los cuadros de la animación van aparte: no son parte de la ficha que se aprueba.
      animacion: {
        estado: estadoAnimacion(f.tomas), costoEstimadoUsd: COSTO_ANIMACION_USD,
        cuadros: await Promise.all(f.tomas.filter((t) => esTomaAnimacion(t.toma)).sort((a, b) => CUADROS_ANIMACION.indexOf(cuadroDeToma(a.toma)!) - CUADROS_ANIMACION.indexOf(cuadroDeToma(b.toma)!)).map(async (t) => {
          const r = recursos.find((x) => x.id === t.recursoId);
          return {
            cuadro: cuadroDeToma(t.toma)!, nombre: NOMBRE_CUADRO[cuadroDeToma(t.toma)!], estado: t.estado, motivo: t.motivo, recursoId: t.recursoId,
            url: r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null, costoUsd: Number(t.costoUsd),
          };
        })),
      },
      tomas: await Promise.all(f.tomas.filter((t) => !esTomaAnimacion(t.toma)).sort((a, b) => ordenToma(a.toma) - ordenToma(b.toma)).map(async (t) => {
        const r = recursos.find((x) => x.id === t.recursoId);
        return {
          toma: t.toma, nombre: NOMBRE_TOMA[t.toma as TomaFicha] ?? t.toma, estado: t.estado, motivo: t.motivo, recursoId: t.recursoId,
          url: r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null, costoUsd: Number(t.costoUsd),
        };
      })),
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
