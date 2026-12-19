// HU-0401 y HU-0408 · Lanzar, ver, cancelar y continuar la generación de un proyecto. Las etapas corren en el worker
// (apps/worker/src/generar.ts); aquí solo se crean, se encolan y se marcan.
// ADR-017 · Cada etapa termina EN_REVISION: una persona la aprueba (sigue la siguiente) o pide rehacerla con indicaciones.
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, recalcularReglas } from '@aptio/db';
import { erroresCurso } from '@aptio/schema';
import {
  ACTIVOS, aplicarEdiciones, avanceGeneracion, bloqueDeCampoPantalla, contradiccionesIndicaciones, DETALLE_RETOMA, erroresIndicaciones, type Etapa, ETAPAS, ETAPAS_CON_EDICION, ETAPAS_CON_INDICACIONES,
  type IndicacionesEtapa, MAX_RONDAS_REHACER, type PantallasCurso, NOMBRE_ETAPA, normalizarIndicaciones, TAREA_GENERAR, type VerificacionEtapa,
} from '@aptio/schema/generacion';
import { COSTO_IMAGEN_ESTIMADO_USD, erroresDecisiones, type DecisionesImagenes, type IlustracionesCurso } from '@aptio/schema/ilustraciones';
import { inicioMesLima } from '@aptio/schema/conexiones';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { ColasService } from '../trabajos/colas.service.js';
import { CuotasService } from '../ventas/cuotas.service.js';
import { ClipAvatarService } from '../cursos/clip-avatar.service.js';
import type {
  AprobarEtapaDto, ClipsPersonajeDto, DecisionesImagenesDto, EdicionEtapaDto, GastoImagenesDto, EtapaResultadoDto, GeneracionDto, GeneracionEntradaDto, NarracionSolicitudDto, RegeneracionDto, RehacerEtapaDto, RevisionEtapaDto,
} from './generacion.dto.js';

const NINGUNO = '00000000-0000-0000-0000-000000000000';
const conEtapas = { etapas: { orderBy: { orden: 'asc' }, include: { _count: { select: { revisiones: true } } } } } as const;
type GeneracionCompleta = Prisma.GeneracionGetPayload<{ include: typeof conEtapas }>;
const rechazo = (codigo: string, mensaje: string) => new UnprocessableEntityException({ codigo, mensaje });

/** HU-0804 · Pantallas cuya narración ya tiene su inglés. */
function narracionesTraducidas(documento: unknown): string[] {
  type P = { id: string; narracion?: { texto?: { es?: string; en?: string } } };
  const d = documento as { modulos?: { capsulas?: { pantallas?: P[] }[] }[] } | null;
  return (d?.modulos ?? []).flatMap((m) => (m.capsulas ?? []).flatMap((c) => c.pantallas ?? []))
    .filter((p) => p.narracion?.texto?.es?.trim() && p.narracion.texto.en?.trim()).map((p) => p.id);
}

/** Las acciones auditadas que vuelven a encolar la generación (cada una da un id de trabajo nuevo). */
export const ACCIONES_QUE_ENCOLAN = ['GENERACION_CONTINUADA', 'NARRACIONES_REGENERADAS', 'ETAPA_APROBADA', 'ETAPA_REHECHA', 'MUESTRA_APROBADA', 'IMAGENES_DECIDIDAS'];

export function aDto(g: GeneracionCompleta): GeneracionDto {
  return {
    id: g.id, proyectoId: g.proyectoId, estado: g.estado, avance: avanceGeneracion(g.etapas), costoUsd: Number(g.costoUsd),
    parametros: g.parametros as Record<string, unknown>,
    etapas: g.etapas.map((e) => ({
      etapa: e.etapa, orden: e.orden, estado: e.estado, detalle: (e.detalle as { texto?: string } | null)?.texto ?? null,
      inicio: e.inicio?.toISOString() ?? null, fin: e.fin?.toISOString() ?? null, costoUsd: Number(e.costoUsd), rondas: e._count.revisiones,
    })),
    creadoEn: g.creadoEn.toISOString(), terminadoEn: g.terminadoEn?.toISOString() ?? null,
  };
}

@Injectable()
export class GeneracionesService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly colas: ColasService,
    private readonly cuotas: CuotasService,
    private readonly clips: ClipAvatarService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  private alcanceProyecto(u: UsuarioSesion): Prisma.ProyectoWhereInput {
    const organizacionId = organizacionDe(u);
    return u.rol === 'REVISOR_CLIENTE' ? { organizacionId, clienteId: u.clienteId ?? NINGUNO } : { organizacionId };
  }

  async listar(u: UsuarioSesion, proyectoId: string): Promise<GeneracionDto[]> {
    await this.proyecto(u, proyectoId);
    const lista = (await this.bd.generacion.findMany({ where: { proyectoId }, include: conEtapas, orderBy: { creadoEn: 'desc' }, take: 10 })).map(aDto);
    return lista[0] ? [await this.conPersonaje(u, lista[0]), ...lista.slice(1)] : lista;
  }

  async ver(u: UsuarioSesion, id: string): Promise<GeneracionDto> {
    return this.conPersonaje(u, aDto(await this.generacion(u, id)));
  }

  /**
   * ADR-033 · El paso «Personaje hablado»: con el kit en «personaje del cliente en video», cómo van los clips en español
   * (por pantalla, el último intento). Sin ese modo o sin curso, la generación va sin el paso.
   */
  private async conPersonaje(u: UsuarioSesion, g: GeneracionDto): Promise<GeneracionDto> {
    const curso = await this.bd.curso.findUnique({ where: { proyectoId: g.proyectoId }, select: { id: true } });
    const c = curso ? await this.clips.listar(u, curso.id, 'es').catch(() => null) : null;
    if (!c || c.modoPersonaje !== 'cliente') return g;
    const viejos = new Set(c.desactualizados.filter((x) => x.idioma === 'es').map((x) => x.pantallaId));
    // Los clips llegan del más nuevo al más antiguo: el primero de cada pantalla es su último intento.
    const ultimo = (pantallaId: string) => c.clips.find((x) => x.idioma === 'es' && x.pantallaId === pantallaId)?.estado;
    const ids = c.pantallas.map((p) => p.pantallaId);
    return {
      ...g,
      personajeHablado: {
        disponible: c.disponible, motivo: c.motivo, pantallas: ids.length,
        listos: ids.filter((id) => !c.pendientes.includes(id) && !viejos.has(id) && ultimo(id) === 'LISTO').length,
        enCurso: ids.filter((id) => ultimo(id) === 'GENERANDO').length,
        conError: ids.filter((id) => ultimo(id) === 'ERROR').length,
        porRegenerar: viejos.size,
        pendientes: c.pendientes.length, costoPendientesUsd: c.costoPendientesUsd,
      },
    };
  }

  /**
   * Resultado completo de una etapa terminada (CP-038: ideas clave con página y acta de omitidos). Una etapa en curso
   * devuelve su avance si lo guarda (CP-043: las pantallas listas de la etapa 4).
   */
  async etapa(u: UsuarioSesion, id: string, etapa: string): Promise<EtapaResultadoDto> {
    const g = await this.generacion(u, id);
    const e = g.etapas.find((x) => x.etapa === etapa);
    if (!e) throw new NotFoundException('Etapa no encontrada');
    const dto = aDto({ ...g, etapas: [e] }).etapas[0]!;
    const visibles = ['COMPLETADO', 'EN_CURSO', 'EN_REVISION'];
    const filas = await this.bd.revisionEtapa.findMany({ where: { etapaId: e.id }, orderBy: { ronda: 'asc' } });
    const nombres = new Map(
      (await this.bd.usuario.findMany({ where: { id: { in: [...new Set(filas.map((r) => r.autorId))] } }, select: { id: true, nombre: true } })).map((x) => [x.id, x.nombre]),
    );
    const revisiones: RevisionEtapaDto[] = filas.map((r) => ({
      ronda: r.ronda, decision: r.decision, indicaciones: (r.indicaciones as RehacerEtapaDto | null) ?? null, autorId: r.autorId,
      autor: nombres.get(r.autorId) ?? null, creadoEn: r.creadoEn.toISOString(), verificacion: (r.verificacion as VerificacionEtapa | null) ?? null,
      ediciones: (r.ediciones as EdicionEtapaDto[] | null) ?? null,
    }));
    return {
      ...dto, datos: visibles.includes(e.estado) ? ((e.detalle as { datos?: unknown } | null)?.datos ?? null) : null, revisiones,
      admiteIndicaciones: ETAPAS_CON_INDICACIONES.includes(e.etapa as Etapa),
      admiteEdicion: ETAPAS_CON_EDICION.includes(e.etapa as Etapa),
      ...(e.etapa === 'ILUSTRACIONES' ? { gastoImagenes: await this.gastoImagenes(g.organizacionId) } : {}),
      ...(e.etapa === 'VOZ_ES' ? { clipsPersonaje: (await this.clipsPersonaje(u, g.proyectoId))?.previsto ?? null } : {}),
    };
  }

  /**
   * ADR-027 · Con el kit en «personaje del cliente en video» y la ficha aprobada, los clips que faltan en el curso y su
   * costo; null en cualquier otro caso (narrador animado, sin curso o sin ficha).
   */
  private async clipsPersonaje(u: UsuarioSesion, proyectoId: string): Promise<{ cursoId: string; previsto: ClipsPersonajeDto } | null> {
    const curso = await this.bd.curso.findUnique({ where: { proyectoId }, select: { id: true } });
    if (!curso) return null;
    const c = await this.clips.listar(u, curso.id, 'es').catch(() => null);
    if (!c) return null;
    if (c.modoPersonaje !== 'cliente' || !c.disponible || !c.pendientes.length) return null;
    return { cursoId: curso.id, previsto: { pendientes: c.pendientes.length, costoEstimadoUsd: c.costoPendientesUsd, modelo: c.modelo } };
  }

  /** HU-1812 · Gasto del mes en imágenes y el límite de su conexión, para el gasto previsto (no bloquea: avisa). */
  private async gastoImagenes(organizacionId: string): Promise<GastoImagenesDto> {
    const [suma, conexion] = await Promise.all([
      this.bd.trabajoIA.aggregate({ where: { organizacionId, tipo: 'IMAGEN', creadoEn: { gte: inicioMesLima(new Date()) } }, _sum: { costoUsd: true } }),
      this.bd.configProveedor.findFirst({ where: { organizacionId, tarea: 'IMAGEN', activo: true }, select: { limiteGastoMensualUsd: true } }),
    ]);
    return {
      gastoMesUsd: Math.round(Number(suma._sum.costoUsd ?? 0) * 100) / 100,
      limiteGastoMensualUsd: conexion?.limiteGastoMensualUsd == null ? null : Number(conexion.limiteGastoMensualUsd),
      costoImagenUsd: COSTO_IMAGEN_ESTIMADO_USD,
    };
  }

  /**
   * HU-1807 y HU-1806 (ADR-019) · Decisiones por imagen sobre el lote de ilustraciones que espera revisión: rehacer una
   * imagen con su indicación (con variantes), cambiarla por una de la biblioteca del cliente o elegir otra variante. La
   * etapa vuelve a la cola con las decisiones y el worker solo llama al proveedor por las que se rehacen. Un recurso de
   * otro cliente u organización responde 404 y queda en la auditoría (SUP-383). No es una ronda «rehacer» de la etapa.
   */
  async decidirImagenes(u: UsuarioSesion, id: string, dto: DecisionesImagenesDto): Promise<GeneracionDto> {
    const { g, e } = await this.enRevision(u, id, 'ILUSTRACIONES');
    const datos = (e.detalle as { datos?: IlustracionesCurso } | null)?.datos ?? null;
    const decisiones: DecisionesImagenes = {
      ...(dto.rehacer?.length ? { rehacer: dto.rehacer.map((r) => ({ pedidoId: r.pedidoId, indicacion: r.indicacion.trim(), ...(r.variantes ? { variantes: r.variantes } : {}) })) } : {}),
      ...(dto.reemplazar?.length ? { reemplazar: dto.reemplazar.map((r) => ({ pedidoId: r.pedidoId, recursoId: r.recursoId })) } : {}),
      ...(dto.elegir?.length ? { elegir: dto.elegir.map((r) => ({ pedidoId: r.pedidoId, recursoId: r.recursoId })) } : {}),
    };
    const errores = erroresDecisiones(datos, decisiones);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'DECISIONES_NO_VALIDAS', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
    if (decisiones.reemplazar?.length) {
      const proyecto = await this.bd.proyecto.findUniqueOrThrow({ where: { id: g.proyectoId }, select: { clienteId: true } });
      const ids = decisiones.reemplazar.map((r) => r.recursoId);
      const encontrados = await this.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId: g.organizacionId, clienteId: proyecto.clienteId, tipo: { in: ['IMAGEN', 'SVG'] } }, select: { id: true } });
      const ajenos = ids.filter((x) => !encontrados.some((r) => r.id === x));
      if (ajenos.length) {
        await this.bd.auditoria.create({
          data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'RECURSO_AJENO_RECHAZADO', entidad: 'Generacion', entidadId: g.id, datos: { etapa: 'ILUSTRACIONES', recursoIds: ajenos } },
        });
        throw new NotFoundException({ codigo: 'RECURSO_NO_ENCONTRADO', mensaje: 'Esa imagen no está en la biblioteca de este cliente' });
      }
    }
    const rehacer = decisiones.rehacer ?? [];
    const imagenes = rehacer.reduce((n, r) => n + (r.variantes ?? 1), 0);
    await this.bd.$transaction(async (tx) => {
      const partes = [
        rehacer.length ? `${rehacer.length} por rehacer` : '', decisiones.reemplazar?.length ? `${decisiones.reemplazar.length} de la biblioteca` : '',
        decisiones.elegir?.length ? `${decisiones.elegir.length} con otra variante` : '',
      ].filter(Boolean);
      const detalle = { texto: `Cambios en las imágenes: ${partes.join(', ')}`, datos: { ...datos!, pendientes: decisiones } };
      const marcada = await tx.generacionEtapa.updateMany({
        where: { id: e.id, estado: 'EN_REVISION' }, data: { estado: 'EN_COLA', inicio: null, fin: null, detalle: detalle as unknown as Prisma.InputJsonValue },
      });
      if (!marcada.count) throw new ConflictException({ codigo: 'ETAPA_SIN_REVISION', mensaje: 'Esta etapa ya no espera revisión' });
      await tx.generacion.update({ where: { id: g.id }, data: { estado: 'EN_COLA' } });
      await tx.auditoria.create({
        data: {
          organizacionId: g.organizacionId, usuarioId: u.id, accion: 'IMAGENES_DECIDIDAS', entidad: 'Generacion', entidadId: g.id,
          datos: { etapa: 'ILUSTRACIONES', rehacer: rehacer.map((r) => r.pedidoId), reemplazar: (decisiones.reemplazar ?? []).map((r) => r.pedidoId), elegir: (decisiones.elegir ?? []).map((r) => r.pedidoId), imagenes },
        },
      });
    });
    return this.reencolar(u, g.id);
  }

  /**
   * ADR-017 · Aprobar el resultado de la etapa que espera revisión: queda terminada y la generación sigue con la siguiente.
   * Fase 3: en las etapas 1 a 3 se pueden corregir a mano sus textos; la propuesta corregida es la que reciben las
   * siguientes etapas. HU-1823: en Pantallas también, y como el curso ya existe, sus bloques de texto cambian con ella.
   */
  async aprobar(u: UsuarioSesion, id: string, etapa: string, dto: AprobarEtapaDto = {}): Promise<GeneracionDto> {
    const { g, e } = await this.enRevision(u, id, etapa);
    // HU-1805 · Aprobar la muestra de ilustraciones no termina la etapa: la vuelve a encolar para dibujar el lote.
    const ilustraciones = etapa === 'ILUSTRACIONES' ? ((e.detalle as { datos?: IlustracionesCurso } | null)?.datos ?? null) : null;
    if (ilustraciones?.fase === 'muestra') {
      if (dto.ediciones?.length) throw rechazo('EDICION_NO_DISPONIBLE', 'En «Ilustraciones» no se corrigen textos al aprobar: hazlo en su vista o en el editor');
      return this.aprobarMuestra(u, g, e, ilustraciones);
    }
    let detalle: Prisma.InputJsonValue | undefined;
    let ediciones: EdicionEtapaDto[] = [];
    if (dto.ediciones?.length) {
      if (!ETAPAS_CON_EDICION.includes(etapa as Etapa)) {
        throw rechazo('EDICION_NO_DISPONIBLE', `En «${NOMBRE_ETAPA[etapa as Etapa]}» no se corrigen textos al aprobar: hazlo en su vista o en el editor`);
      }
      const actual = (e.detalle as { datos?: unknown } | null) ?? {};
      const r = aplicarEdiciones(etapa as Etapa, actual.datos, dto.ediciones);
      if (r.errores.length) throw new UnprocessableEntityException({ codigo: 'EDICIONES_NO_VALIDAS', mensaje: r.errores[0], detalles: r.errores.map((mensaje) => ({ mensaje })) });
      ediciones = r.aplicadas;
      if (ediciones.length) detalle = { ...actual, datos: r.datos } as Prisma.InputJsonValue;
    }
    await this.bd.$transaction(async (tx) => {
      if (etapa === 'PANTALLAS' && ediciones.length && detalle) {
        const datos = (detalle as unknown as { datos: PantallasCurso }).datos;
        const version = await this.corregirCurso(tx, u, g.proyectoId, datos, ediciones);
        if (version !== null && datos.curso) datos.curso = { ...datos.curso, version };
      }
      const marcada = await tx.generacionEtapa.updateMany({ where: { id: e.id, estado: 'EN_REVISION' }, data: { estado: 'COMPLETADO', ...(detalle ? { detalle } : {}) } });
      if (!marcada.count) throw new ConflictException({ codigo: 'ETAPA_SIN_REVISION', mensaje: 'Esta etapa ya no espera revisión' });
      await tx.revisionEtapa.create({
        data: { etapaId: e.id, ronda: e._count.revisiones + 1, decision: 'APROBADA', autorId: u.id, ...(ediciones.length ? { ediciones: ediciones as unknown as Prisma.InputJsonValue } : {}) },
      });
      await tx.generacion.update({ where: { id }, data: { estado: 'EN_COLA' } });
      await tx.auditoria.create({
        data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'ETAPA_APROBADA', entidad: 'Generacion', entidadId: id, datos: { etapa, ...(ediciones.length ? { ediciones: ediciones.length } : {}) } },
      });
    });
    // ADR-027 · Con la voz aprobada (ya no cambia), se piden los clips del personaje del cliente; el costo se mostró en
    // la revisión. Si no se pueden pedir, la generación sigue igual y se piden después desde Personaje y voz.
    const clipsPersonaje = etapa === 'VOZ_ES' ? await this.pedirClips(u, g.proyectoId) : undefined;
    const resultado = await this.reencolar(u, id);
    return clipsPersonaje ? { ...resultado, clipsPersonaje } : resultado;
  }

  private async pedirClips(u: UsuarioSesion, proyectoId: string): Promise<ClipsPersonajeDto | undefined> {
    try {
      const info = await this.clipsPersonaje(u, proyectoId);
      if (!info) return undefined;
      const r = await this.clips.crearTodas(u, info.cursoId, { idioma: 'es', confirmarCosto: true });
      return { ...info.previsto, pedidos: r.pedidos, costoEstimadoUsd: r.costoEstimadoUsd };
    } catch {
      return undefined;
    }
  }

  /**
   * HU-1805 · La muestra aprobada: la etapa vuelve a la cola con `muestraAprobada` y el worker dibuja el resto con la
   * misma dirección, conservando las de la muestra. HU-1808: si el kit del cliente todavía no tiene dirección de arte,
   * guarda la aprobada (la heredan los cursos siguientes); una dirección propia del curso no cambia el kit (SUP-379).
   */
  private async aprobarMuestra(u: UsuarioSesion, g: GeneracionCompleta, e: GeneracionCompleta['etapas'][number], datos: IlustracionesCurso): Promise<GeneracionDto> {
    const total = datos.total;
    await this.bd.$transaction(async (tx) => {
      const detalle = { texto: `Muestra aprobada: se dibujan las ${total} ilustraciones`, datos: { ...datos, muestraAprobada: true } };
      const marcada = await tx.generacionEtapa.updateMany({
        where: { id: e.id, estado: 'EN_REVISION' }, data: { estado: 'EN_COLA', inicio: null, fin: null, detalle: detalle as unknown as Prisma.InputJsonValue },
      });
      if (!marcada.count) throw new ConflictException({ codigo: 'ETAPA_SIN_REVISION', mensaje: 'Esta etapa ya no espera revisión' });
      await tx.revisionEtapa.create({ data: { etapaId: e.id, ronda: e._count.revisiones + 1, decision: 'APROBADA', autorId: u.id } });
      await tx.generacion.update({ where: { id: g.id }, data: { estado: 'EN_COLA' } });
      let guardadaEnKit = false;
      if (datos.origenDireccion === 'derivada') {
        const proyecto = await tx.proyecto.findUniqueOrThrow({ where: { id: g.proyectoId }, select: { clienteId: true } });
        const r = await tx.kitMarca.updateMany({
          where: { clienteId: proyecto.clienteId, direccionArte: { equals: Prisma.AnyNull } },
          data: { direccionArte: datos.direccion as unknown as Prisma.InputJsonValue, version: { increment: 1 } },
        });
        guardadaEnKit = r.count > 0;
      }
      await tx.auditoria.create({
        data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'MUESTRA_APROBADA', entidad: 'Generacion', entidadId: g.id, datos: { etapa: 'ILUSTRACIONES', imagenes: datos.imagenes.length, guardadaEnKit } },
      });
    });
    return this.reencolar(u, g.id);
  }

  /**
   * ADR-017 · Rehacer la etapa con indicaciones (conservar, quitar, agregar, contenido adicional y comentario). Las
   * contradicciones exactas se rechazan antes de gastar en IA (422 INDICACIONES_CONTRADICTORIAS).
   */
  async rehacer(u: UsuarioSesion, id: string, etapa: string, dto: RehacerEtapaDto): Promise<GeneracionDto> {
    const { g, e } = await this.enRevision(u, id, etapa);
    if (!ETAPAS_CON_INDICACIONES.includes(etapa as Etapa)) {
      throw rechazo('REHACER_NO_DISPONIBLE', `En «${NOMBRE_ETAPA[etapa as Etapa]}» todavía no se puede rehacer con indicaciones: apruébala o corrígela en su vista`);
    }
    const indicaciones: IndicacionesEtapa = normalizarIndicaciones(dto);
    const errores = erroresIndicaciones(indicaciones);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'INDICACIONES_NO_VALIDAS', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
    const contradicciones = contradiccionesIndicaciones(indicaciones);
    if (contradicciones.length) {
      throw new UnprocessableEntityException({ codigo: 'INDICACIONES_CONTRADICTORIAS', mensaje: contradicciones[0], detalles: contradicciones.map((mensaje) => ({ mensaje })) });
    }
    const rehechas = await this.bd.revisionEtapa.count({ where: { etapaId: e.id, decision: 'REHACER' } });
    if (rehechas >= MAX_RONDAS_REHACER) {
      throw new ConflictException({ codigo: 'REHECHOS_AGOTADOS', mensaje: `Ya se rehízo ${MAX_RONDAS_REHACER} veces: aprueba la etapa o corrígela en su vista` });
    }
    await this.bd.$transaction(async (tx) => {
      // El resultado actual queda en detalle.datos: el worker lo pasa como «propuesta anterior».
      const marcada = await tx.generacionEtapa.updateMany({ where: { id: e.id, estado: 'EN_REVISION' }, data: { estado: 'EN_COLA', inicio: null, fin: null } });
      if (!marcada.count) throw new ConflictException({ codigo: 'ETAPA_SIN_REVISION', mensaje: 'Esta etapa ya no espera revisión' });
      await tx.revisionEtapa.create({ data: { etapaId: e.id, ronda: e._count.revisiones + 1, decision: 'REHACER', indicaciones: indicaciones as Prisma.InputJsonValue, autorId: u.id } });
      await tx.generacion.update({ where: { id }, data: { estado: 'EN_COLA' } });
      await tx.auditoria.create({ data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'ETAPA_REHECHA', entidad: 'Generacion', entidadId: id, datos: { etapa, ronda: e._count.revisiones + 1 } } });
    });
    return this.reencolar(u, id);
  }

  /**
   * HU-1823 · Lleva al curso los textos corregidos de la etapa Pantallas: cambia el `contenido.es` de cada bloque de texto
   * citado (ids `<pantalla>-<sufijo>`), lo marca como revisado y guarda una versión nueva con las observaciones por reglas
   * recalculadas. Un bloque que ya no está (la pantalla se quitó en el editor) se salta. Devuelve la versión nueva, o
   * null si el proyecto todavía no tiene curso.
   */
  private async corregirCurso(tx: Prisma.TransactionClient, u: UsuarioSesion, proyectoId: string, datos: PantallasCurso, ediciones: EdicionEtapaDto[]): Promise<number | null> {
    const curso = await tx.curso.findUnique({ where: { proyectoId } });
    if (!curso) return null;
    type Bloque = { id: string; tipo: string; contenido?: { es?: string; en?: string }; origen?: { revisado?: boolean } };
    type Doc = { modulos: { capsulas: { pantallas: { id: string; bloques: Bloque[] }[] }[] }[] };
    const doc = structuredClone(curso.documento) as unknown as Doc;
    const bloques = new Map(doc.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas.flatMap((p) => p.bloques))).map((b) => [b.id, b]));
    const pantallas = new Map(datos.pantallas.map((p) => [p.id, p]));
    let cambios = 0;
    for (const ed of ediciones) {
      const p = pantallas.get(ed.id);
      const destino = p ? bloqueDeCampoPantalla(p, ed.campo) : null;
      const b = destino ? bloques.get(destino.bloqueId) : undefined;
      if (!destino || !b || b.tipo !== 'texto') continue;
      b.contenido = { ...b.contenido, es: destino.texto };
      if (b.origen) b.origen = { ...b.origen, revisado: true };
      cambios++;
    }
    if (!cambios) return curso.version;
    const errores = erroresCurso(doc);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'EDICIONES_NO_VALIDAS', mensaje: 'La corrección deja el curso inválido', detalles: errores.slice(0, 10).map((mensaje) => ({ mensaje })) });
    const version = curso.version + 1;
    const r = await tx.curso.updateMany({ where: { id: curso.id, version: curso.version }, data: { documento: doc as unknown as Prisma.InputJsonValue, version, actualizadoPorId: u.id } });
    if (!r.count) throw new ConflictException({ codigo: 'VERSION_CAMBIO', mensaje: 'Otra persona guardó cambios en el curso. Recarga para ver la última versión.' });
    await tx.cursoVersion.create({ data: { cursoId: curso.id, version, documento: doc as unknown as Prisma.InputJsonValue, motivo: 'corrección al aprobar Pantallas', creadoPorId: u.id } });
    await recalcularReglas(tx, curso.id, doc);
    return version;
  }

  private async enRevision(u: UsuarioSesion, id: string, etapa: string) {
    const g = await this.generacion(u, id);
    const e = g.etapas.find((x) => x.etapa === etapa);
    if (!e) throw new NotFoundException('Etapa no encontrada');
    if (g.estado !== 'EN_REVISION' || e.estado !== 'EN_REVISION') throw new ConflictException({ codigo: 'ETAPA_SIN_REVISION', mensaje: 'Esta etapa no espera revisión' });
    return { g, e };
  }

  private async reencolar(u: UsuarioSesion, id: string): Promise<GeneracionDto> {
    const intento = await this.intento(id);
    const actual = await this.generacion(u, id);
    await this.encolar(actual, intento);
    return aDto(actual);
  }

  /** Comprueba el acceso; lo usa el flujo de eventos antes de suscribirse. */
  async acceso(u: UsuarioSesion, id: string): Promise<void> {
    await this.generacion(u, id);
  }

  /** CP-036 y CP-037: crea las 11 etapas y encola la generación; solo una activa por proyecto (RN-04-3). */
  async lanzar(u: UsuarioSesion, proyectoId: string, dto: GeneracionEntradaDto): Promise<GeneracionDto> {
    const p = await this.proyecto(u, proyectoId);
    if (p.estado === 'ARCHIVADO') throw rechazo('PROYECTO_ARCHIVADO', 'El proyecto está archivado');
    const materiales = await this.bd.materialFuente.findMany({ where: { proyectoId }, select: { estado: true } });
    if (!materiales.length) throw rechazo('SIN_MATERIAL', 'Agrega el material del cliente o el tema antes de generar');
    if (materiales.some((m) => m.estado === 'pendiente' || m.estado === 'procesando')) {
      throw rechazo('MATERIAL_EN_PROCESO', 'Espera a que termine la lectura del material');
    }
    if (!materiales.some((m) => m.estado === 'listo')) throw rechazo('SIN_MATERIAL', 'Ningún material se pudo leer; revisa los archivos');

    const parametros = {
      pantallas: dto.pantallas ?? p.pantallasObjetivo, idiomas: dto.idiomas ?? p.idiomas, publico: dto.publico ?? p.publico,
      tono: dto.tono ?? p.tono, porcentajeActividades: dto.porcentajeActividades ?? p.porcentajeActividades ?? 40,
      // SUP-461 · Solo se guarda lo que se pidió: sin esto, las etapas 9 y 11 siguen haciéndose aparte.
      // ADR-033 · Solo si se pidió: el guion trae lo que el personaje dice además de la pantalla.
      ...(dto.informacionAdicional ? { informacionAdicional: true } : {}),
      ...(dto.automatico?.ingles || dto.automatico?.paquete ? { automatico: { ...(dto.automatico.ingles ? { ingles: true } : {}), ...(dto.automatico.paquete ? { paquete: true } : {}) } } : {}),
    };
    const g = await this.bd.$transaction(async (tx) => {
      // Cerrojo por proyecto: dos clics simultáneos no crean dos generaciones (CP-037).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${proyectoId}))`;
      const activa = await tx.generacion.findFirst({ where: { proyectoId, estado: { in: [...ACTIVOS] } }, select: { id: true } });
      if (activa) throw new ConflictException({ codigo: 'GENERACION_ACTIVA', mensaje: 'Ya hay una generación en curso para este proyecto', detalles: [{ generacionId: activa.id }] });
      // HU-1705 · La primera generación del proyecto consume una cápsula (402 CUOTA_AGOTADA sin cuota); las siguientes no.
      const capsula = await this.cuotas.consumir(tx, u, p.organizacionId, proyectoId);
      const nueva = await tx.generacion.create({
        data: {
          organizacionId: p.organizacionId, proyectoId, iniciadoPorId: u.id, parametros: parametros as Prisma.InputJsonValue,
          etapas: { create: ETAPAS.map((etapa, i) => ({ etapa, orden: i + 1 })) },
        },
        include: conEtapas,
      });
      await tx.proyecto.update({ where: { id: proyectoId }, data: { estado: 'GENERANDO' } });
      await tx.auditoria.create({
        data: { organizacionId: p.organizacionId, usuarioId: u.id, accion: 'GENERACION_LANZADA', entidad: 'Generacion', entidadId: nueva.id, datos: { ...parametros, capsula } as Prisma.InputJsonValue },
      });
      return nueva;
    });
    await this.encolar(g, 1);
    return aDto(g);
  }

  /**
   * CP-045: se conserva lo terminado; lo que estaba en cola o en curso queda cancelado y se puede continuar. Una etapa
   * que espera revisión conserva su resultado y sigue esperando al continuar (ADR-017).
   */
  async cancelar(u: UsuarioSesion, id: string): Promise<GeneracionDto> {
    const g = await this.generacion(u, id);
    if (!ACTIVOS.includes(g.estado)) throw new ConflictException({ codigo: 'GENERACION_TERMINADA', mensaje: 'La generación ya terminó' });
    await this.bd.$transaction([
      this.bd.generacion.update({ where: { id }, data: { estado: 'CANCELADO', terminadoEn: new Date() } }),
      this.bd.generacionEtapa.updateMany({ where: { generacionId: id, estado: { in: ['EN_COLA', 'EN_CURSO'] } }, data: { estado: 'CANCELADO' } }),
      this.bd.proyecto.update({ where: { id: g.proyectoId }, data: { estado: 'BORRADOR' } }),
      this.bd.auditoria.create({ data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'GENERACION_CANCELADA', entidad: 'Generacion', entidadId: id } }),
    ]);
    return aDto(await this.generacion(u, id));
  }

  /** HU-0408: retoma desde la etapa con error o cancelada; las etapas terminadas no se repiten. */
  async continuar(u: UsuarioSesion, id: string): Promise<GeneracionDto> {
    const g = await this.generacion(u, id);
    if (g.estado !== 'ERROR' && g.estado !== 'CANCELADO') throw new ConflictException({ codigo: 'GENERACION_NO_RETOMABLE', mensaje: 'Solo se continúa una generación cancelada o con error' });
    // ADR-017 · Si la cancelaron mientras una etapa esperaba revisión, vuelve a esperarla (sin rehacer ni gastar).
    const esperando = g.etapas.some((x) => x.estado === 'EN_REVISION');
    await this.bd.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${g.proyectoId}))`;
      const otra = await tx.generacion.findFirst({ where: { proyectoId: g.proyectoId, estado: { in: [...ACTIVOS] } }, select: { id: true } });
      if (otra) throw new ConflictException({ codigo: 'GENERACION_ACTIVA', mensaje: 'Ya hay una generación en curso para este proyecto' });
      // Lo que la etapa ya había avanzado se conserva para que el worker lo reutilice (la etapa 4 no vuelve a pedir ni a
      // pagar las pantallas ya compuestas); el texto del error o de la cancelación se borra.
      const retomadas = await tx.generacionEtapa.findMany({ where: { generacionId: id, estado: { in: ['ERROR', 'CANCELADO'] } }, select: { id: true, detalle: true } });
      for (const e of retomadas) {
        const datos = (e.detalle as { datos?: unknown } | null)?.datos;
        await tx.generacionEtapa.update({
          where: { id: e.id },
          data: { estado: 'EN_COLA', inicio: null, fin: null, detalle: datos === undefined ? Prisma.DbNull : ({ texto: DETALLE_RETOMA, datos } as Prisma.InputJsonValue) },
        });
      }
      await tx.generacion.update({ where: { id }, data: { estado: esperando ? 'EN_REVISION' : 'EN_COLA', terminadoEn: null } });
      await tx.proyecto.update({ where: { id: g.proyectoId }, data: { estado: 'GENERANDO' } });
      await tx.auditoria.create({ data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'GENERACION_CONTINUADA', entidad: 'Generacion', entidadId: id } });
    });
    if (esperando) return aDto(await this.generacion(u, id));
    const intento = await this.intento(id);
    const actual = await this.generacion(u, id);
    await this.encolar(actual, intento);
    return aDto(actual);
  }

  /**
   * HU-0703 · Regenerar narraciones: continúa la última generación del curso reabriendo las etapas 6 (voz) y 7 (boca).
   * El worker decide por el hash (RN-07-1): solo paga lo que cambió, o una toma nueva si se pide forzar.
   * HU-0804 · Con `idiomas: ['en']` reabre las mismas etapas para la voz, la boca y los subtítulos en inglés de las
   * pantallas narradas que ya tienen su inglés (el español no se toca).
   */
  async regenerarNarraciones(u: UsuarioSesion, cursoId: string, dto: NarracionSolicitudDto): Promise<RegeneracionDto> {
    const idiomas = [...new Set(dto.idiomas ?? ['es'])];
    if (idiomas.length > 1) throw rechazo('IDIOMA_NO_DISPONIBLE', 'Regenera un idioma a la vez: primero el español y después el inglés');
    const idioma = idiomas[0] ?? 'es';
    if (dto.soloDesactualizadas === false && !dto.pantallaIds?.length) throw rechazo('PANTALLAS_REQUERIDAS', 'Para pedir una toma nueva, indica las pantallas');
    const curso = await this.bd.curso.findFirst({ where: { id: cursoId, proyecto: this.alcanceProyecto(u) }, select: { id: true, proyectoId: true, organizacionId: true, documento: true } });
    if (!curso) throw new NotFoundException('Curso no encontrado');
    const g = await this.bd.generacion.findFirst({ where: { proyectoId: curso.proyectoId }, orderBy: { creadoEn: 'desc' }, include: conEtapas });
    const conAudio = await this.bd.narracion.count({ where: { cursoId, audioRecursoId: { not: null } } });
    if (!g || !conAudio) {
      throw rechazo('SIN_VOZ', 'El curso todavía no tiene voz: genera el SCORM hasta la etapa «Voz en español»');
    }
    const enPantallas = dto.pantallaIds?.length ? { pantallaId: { in: dto.pantallaIds } } : {};
    let pendientes = await this.bd.narracion.count({ where: { cursoId, idioma, estado: { in: ['DESACTUALIZADA', 'ERROR'] }, ...enPantallas } });
    if (idioma === 'en') {
      const traducidas = narracionesTraducidas(curso.documento).filter((id) => !dto.pantallaIds?.length || dto.pantallaIds.includes(id));
      if (!narracionesTraducidas(curso.documento).length) throw rechazo('SIN_TRADUCCION', 'Ninguna narración tiene su inglés todavía: tradúcelas en Idiomas');
      const conVoz = await this.bd.narracion.count({ where: { cursoId, idioma: 'en', pantallaId: { in: traducidas }, audioRecursoId: { not: null } } });
      pendientes += traducidas.length - conVoz;
    }
    await this.bd.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${g.proyectoId}))`;
      const otra = await tx.generacion.findFirst({ where: { proyectoId: g.proyectoId, estado: { in: [...ACTIVOS] } }, select: { id: true } });
      if (otra) throw new ConflictException({ codigo: 'GENERACION_ACTIVA', mensaje: 'Ya hay una generación en curso para este proyecto', detalles: [{ generacionId: otra.id }] });
      const regenerarVoz = { ...(dto.pantallaIds?.length ? { pantallaIds: dto.pantallaIds } : {}), forzar: dto.soloDesactualizadas === false, ...(idioma === 'en' ? { idioma } : {}) };
      await tx.generacionEtapa.updateMany({ where: { generacionId: g.id, etapa: { in: ['VOZ_ES', 'BOCA', 'SUBTITULOS'] } }, data: { estado: 'EN_COLA', detalle: Prisma.DbNull, inicio: null, fin: null } });
      await tx.generacion.update({ where: { id: g.id }, data: { estado: 'EN_COLA', terminadoEn: null, parametros: { ...(g.parametros as Prisma.JsonObject), regenerarVoz } } });
      await tx.proyecto.update({ where: { id: g.proyectoId }, data: { estado: 'GENERANDO' } });
      await tx.auditoria.create({ data: { organizacionId: g.organizacionId, usuarioId: u.id, accion: 'NARRACIONES_REGENERADAS', entidad: 'Generacion', entidadId: g.id, datos: { cursoId, pendientes, ...regenerarVoz } } });
    });
    const intento = await this.intento(g.id);
    const actual = await this.generacion(u, g.id);
    await this.encolar(actual, intento);
    return { id: g.id, estado: actual.estado, eventos: `/api/v1/generaciones/${g.id}/eventos`, pendientes };
  }

  /** Número del próximo encolado de una generación (continuar o regenerar): el id del trabajo en la cola no se repite. */
  private async intento(generacionId: string): Promise<number> {
    // SUP-435 · Cuenta toda acción que vuelve a encolar: si falta una (la muestra aprobada, las imágenes decididas), el id
    // del trabajo repite el de uno ya terminado, BullMQ lo descarta y la etapa se queda «En espera» para siempre.
    return (await this.bd.auditoria.count({ where: { entidadId: generacionId, accion: { in: ACCIONES_QUE_ENCOLAN } } })) + 1;
  }

  private async encolar(g: GeneracionCompleta, intento: number) {
    // BullMQ no acepta «:» en un id propio.
    try {
      await this.colas.encolar('ia', { trabajoId: g.id, organizacionId: g.organizacionId, tarea: TAREA_GENERAR }, `${g.id}-${intento}`);
    } catch (e) {
      // Sin cola nadie la procesaría: queda en error y se puede continuar luego.
      await this.bd.generacion.update({ where: { id: g.id }, data: { estado: 'ERROR', terminadoEn: new Date() } });
      await this.bd.proyecto.update({ where: { id: g.proyectoId }, data: { estado: 'BORRADOR' } });
      throw e;
    }
  }

  private async proyecto(u: UsuarioSesion, id: string) {
    const p = await this.bd.proyecto.findFirst({ where: { id, ...this.alcanceProyecto(u) } });
    if (!p) throw new NotFoundException('Proyecto no encontrado');
    return p;
  }

  private async generacion(u: UsuarioSesion, id: string): Promise<GeneracionCompleta> {
    const g = await this.bd.generacion.findFirst({ where: { id, proyecto: this.alcanceProyecto(u) }, include: conEtapas });
    if (!g) throw new NotFoundException('Generación no encontrada');
    return g;
  }
}
