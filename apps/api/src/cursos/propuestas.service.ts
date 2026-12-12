// HU-0504 · Propuestas de la IA (M05, RN-05-3, RN-05-4, SUP-39): pedir una propuesta encola IA-16 en la cola ia; el
// worker la guarda con su versión base. Aplicar cambia la pantalla y crea una versión; vence si la pantalla cambió.
// Deshacer restaura la versión anterior conservando la narración actual (su audio, boca y subtítulos).
// HU-1002 · El tipo `alineacion` es del curso entero (sin pantalla): encola IA-17, vence con cualquier versión nueva del
// curso (su patch usa posiciones) y solo lo piden, aplican y descartan administración y diseño instruccional.
// HU-1104 · El tipo `patron` (IA-14) también es del curso entero y de esos dos roles: recomienda un patrón del catálogo o
// crea un personalizado; al aplicarlo solo cambian `patron` y `patronPersonalizado` (RN-11-1), con motivo «navegación».
// HU-1819 · El tipo `animacion` (IA-22) es de una pantalla con voz: al aplicarlo cambian la entrada, el tiempo y el
// resalte de los elementos propuestos (sus demás retoques se conservan) y la transición de la pantalla.
// HU-1825 · El tipo `gestos` (IA-23) es de una pantalla con voz y personaje: al aplicarlo cambia la línea de gestos del
// personaje (lo demás de su ajuste se conserva).
// HU-1901 · El tipo `video-corto` (IA-24) es del curso entero: guarda el guion del video corto para redes. No se aplica
// al curso (422 NO_APLICABLE): el equipo lo ajusta y lo exporta en Entrega, donde se vuelve a validar.
import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { Prisma, Propuesta } from '@aptio/db';
import { aplicarCorreccion, type CambioCorreccion, informeAlineacion, type PantallaAfectada, TAREA_CORRECCION } from '@aptio/schema/alineacion';
import { aplicarPatron, type NavegacionPatron, type PropuestaPatron, TAREA_PATRON } from '@aptio/schema/navegacion';
import type { MarcadorVideo } from '@aptio/schema/marcadores';
import { aplicarPausas, type CambioTema, TAREA_PAUSAS } from '@aptio/schema/pausas';
import { aplicarGestos, type CambiosGestos, personajesDe, TAREA_GESTOS, TIPO_GESTOS } from '@aptio/schema/gestos';
import { aplicarAnimacion, type CambiosAnimacion, elementosAnimables, marcasDePantalla, type PantallaAnimable, TAREA_ANIMACION, TIPO_ANIMACION } from '@aptio/schema/animacion';
import type { OperacionPatch } from '@aptio/schema/patch';
import { aplicarEnPantalla, type CambiosPropuesta, huellaPantalla, patchDe, TAREA_PROPUESTA, TIPOS_PROPUESTA, type Variante } from '@aptio/schema/propuesta';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import { type CambiosVideoCorto, ESCENAS, pantallasElegibles, TAREA_VIDEO_CORTO, TIPO_VIDEO_CORTO } from '@aptio/schema/video-corto';
import { conservarRetoques } from '@aptio/schema/retoques';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { ColasService } from '../trabajos/colas.service.js';
import type { CambioResultadoDto } from './curso.dto.js';
import { CursosService } from './cursos.service.js';
import type { AplicarPropuestaDto, CursoRestauradoDto, FiltroPropuestasDto, PropuestaDto, PropuestaSolicitudDto, Trabajo202Dto } from './propuesta.dto.js';

type Guardado = CambiosPropuesta & { huella: string | null; correcciones?: CambioCorreccion[] };
/** HU-1104 · Lo que el worker guarda en una propuesta de tipo `patron`. */
type GuardadoPatron = { modo: string; navegacion: NavegacionPatron; recomendado: PropuestaPatron['recomendado']; alternativa: PropuestaPatron['alternativa']; descripcion: string | null; huella: null };
const VENCIDA = { codigo: 'PROPUESTA_VENCIDA', mensaje: 'La pantalla cambió desde que se calculó esta propuesta. Recalcular propuesta.' };
const VENCIDA_CURSO = { codigo: 'PROPUESTA_VENCIDA', mensaje: 'El curso cambió desde que se calculó esta propuesta. Recalcular propuesta.' };
/** HU-1002 · Propuestas del curso entero: la corrección de la alineación (IA-17). */
const ALINEACION = 'alineacion';
/** HU-1104 · Propuestas del curso entero: el patrón de navegación (IA-14). */
const PATRON = 'patron';
const DEL_CURSO = [ALINEACION, PATRON];
// HU-0903 · Pausas del video propuestas desde la transcripción (IA-09 v2): de una pantalla, vencen si la pantalla cambió.
const PAUSAS = 'pausas-video';
type GuardadoPausas = { bloqueId: string; duracionMs: number; cambiosTema: CambioTema[]; marcadores: MarcadorVideo[]; observaciones: string[]; huella: string | null };
type BloqueVideoDoc = { id: string; tipo: string; recursoId?: string; marcadores?: MarcadorVideo[] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Todos los `id` de texto del documento: los marcadores nuevos no deben repetir ninguno. */
function idsDe(valor: unknown, ids = new Set<string>()): Set<string> {
  if (Array.isArray(valor)) for (const v of valor) idsDe(v, ids);
  else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) {
      if (k === 'id' && typeof v === 'string') ids.add(v);
      else idsDe(v, ids);
    }
  }
  return ids;
}
/** HU-1002 · Quienes piden, aplican y descartan la corrección de la alineación (los mismos que cambian niveles, M14). */
const CORRIGEN_ALINEACION = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL'];
function exigirCorrector(u: UsuarioSesion) {
  if (!CORRIGEN_ALINEACION.includes(u.rol)) throw new ForbiddenException('Tu rol no permite esta acción');
}

/** Reemplaza la pantalla en el documento (lo modifica). */
function reemplazar(doc: CursoDoc, pantallaId: string, cambiar: (p: CursoDoc['modulos'][number]['capsulas'][number]['pantallas'][number]) => typeof p) {
  for (const m of doc.modulos) {
    for (const c of m.capsulas) {
      const i = c.pantallas.findIndex((p) => p.id === pantallaId);
      if (i >= 0) {
        c.pantallas[i] = cambiar(c.pantallas[i]!);
        return c.pantallas[i]!;
      }
    }
  }
  throw new NotFoundException('Pantalla no encontrada');
}

@Injectable()
export class PropuestasService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly cursos: CursosService,
    private readonly colas: ColasService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  async pedir(u: UsuarioSesion, cursoId: string, dto: PropuestaSolicitudDto): Promise<Trabajo202Dto> {
    if (dto.tipo === ALINEACION) return this.pedirCorreccion(u, cursoId);
    if (dto.tipo === PATRON) return this.pedirPatron(u, cursoId, dto);
    if (dto.tipo === PAUSAS) return this.pedirPausas(u, cursoId, dto);
    if (dto.tipo === TIPO_ANIMACION) return this.pedirAnimacion(u, cursoId, dto);
    if (dto.tipo === TIPO_GESTOS) return this.pedirGestos(u, cursoId, dto);
    if (dto.tipo === TIPO_VIDEO_CORTO) return this.pedirVideoCorto(u, cursoId, dto);
    const c = await this.cursos.buscar(u, cursoId);
    if (!(TIPOS_PROPUESTA as readonly string[]).includes(dto.tipo)) {
      throw new UnprocessableEntityException({
        codigo: 'TIPO_NO_DISPONIBLE',
        mensaje: dto.tipo === 'otra-ilustracion' ? 'Otra ilustración llega con las ilustraciones' : 'Este pedido todavía no está disponible',
      });
    }
    if (!dto.pantallaId) throw new UnprocessableEntityException({ codigo: 'PANTALLA_REQUERIDA', mensaje: 'Indica la pantalla' });
    if (!pantallasDe(c.documento as unknown as CursoDoc).some((p) => p.id === dto.pantallaId)) throw new NotFoundException('Pantalla no encontrada');
    if (dto.tipo === 'libre' && !dto.pedido) throw new UnprocessableEntityException({ codigo: 'PEDIDO_VACIO', mensaje: 'Escribe qué quieres cambiar' });
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_PROPUESTA, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', {
        trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_PROPUESTA, pantallaId: dto.pantallaId,
        propuesta: { cursoId: c.id, tipo: dto.tipo, ...(dto.pedido ? { texto: dto.pedido } : {}) },
      });
    } catch (e) {
      // Sin Redis no queda un trabajo EN_COLA que nadie va a procesar.
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /** HU-1002 · «✦ Proponer correcciones»: encola IA-17 sobre el curso entero si tiene alertas de alineación. */
  private async pedirCorreccion(u: UsuarioSesion, cursoId: string): Promise<Trabajo202Dto> {
    exigirCorrector(u);
    const c = await this.cursos.buscar(u, cursoId);
    if (!informeAlineacion(c.documento as unknown as CursoDoc).totalAlertas) {
      throw new UnprocessableEntityException({ codigo: 'SIN_ALERTAS', mensaje: 'El curso no tiene alertas de alineación que corregir' });
    }
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_CORRECCION, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', { trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_CORRECCION, propuesta: { cursoId: c.id, tipo: ALINEACION } });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /** HU-1104 · «✦ Recomendar» o «✦ Crear con IA»: encola IA-14 sobre el curso entero. */
  private async pedirPatron(u: UsuarioSesion, cursoId: string, dto: PropuestaSolicitudDto): Promise<Trabajo202Dto> {
    exigirCorrector(u);
    if (!dto.modo) throw new UnprocessableEntityException({ codigo: 'MODO_REQUERIDO', mensaje: 'Indica si se recomienda o se crea el patrón' });
    if (dto.modo === 'crear' && !dto.descripcion) throw new UnprocessableEntityException({ codigo: 'DESCRIPCION_VACIA', mensaje: 'Describe cómo quieres el patrón' });
    const c = await this.cursos.buscar(u, cursoId);
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_PATRON, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', {
        trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_PATRON,
        propuesta: { cursoId: c.id, tipo: PATRON, modo: dto.modo, ...(dto.modo === 'crear' && dto.descripcion ? { texto: dto.descripcion } : {}) },
      });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /**
   * HU-0903 · «✦ Proponer pausas desde la transcripción»: encola IA-09 v2 con la transcripción del video de la pantalla
   * (material del cliente del mismo recurso, HU-0305). Sin transcripción, 422 SIN_TRANSCRIPCION.
   */
  private async pedirPausas(u: UsuarioSesion, cursoId: string, dto: PropuestaSolicitudDto): Promise<Trabajo202Dto> {
    if (!dto.pantallaId) throw new UnprocessableEntityException({ codigo: 'PANTALLA_REQUERIDA', mensaje: 'Indica la pantalla del video' });
    const c = await this.cursos.buscar(u, cursoId);
    const pantalla = pantallasDe(c.documento as unknown as CursoDoc).find((p) => p.id === dto.pantallaId);
    if (!pantalla) throw new NotFoundException('Pantalla no encontrada');
    const video = (pantalla.bloques as unknown as BloqueVideoDoc[]).find((b) => b.tipo === 'video');
    if (!video) throw new UnprocessableEntityException({ codigo: 'BLOQUE_NO_EXISTE', mensaje: 'La pantalla no tiene video' });
    // Solo un recurso subido (id de la base) puede tener material con transcripción.
    const material = video.recursoId && UUID.test(video.recursoId)
      ? (await this.bd.materialFuente.findMany({ where: { proyectoId: c.proyectoId, recursoId: video.recursoId, estado: 'listo' }, orderBy: { actualizadoEn: 'desc' } }))
        .find((m) => Array.isArray(m.transcripcion) && m.transcripcion.length > 0)
      : undefined;
    if (!material) throw new UnprocessableEntityException({ codigo: 'SIN_TRANSCRIPCION', mensaje: 'Transcribe el video en Material del cliente' });
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_PAUSAS, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', {
        trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_PAUSAS, pantallaId: dto.pantallaId,
        propuesta: { cursoId: c.id, tipo: PAUSAS, bloqueId: video.id, materialId: material.id },
      });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /**
   * HU-1819 · «✦ Animar con intención»: encola IA-22 con la pantalla y su narración. Sin voz en español no hay palabras a
   * las que anclar: 422 SIN_VOZ.
   */
  private async pedirAnimacion(u: UsuarioSesion, cursoId: string, dto: PropuestaSolicitudDto): Promise<Trabajo202Dto> {
    if (!dto.pantallaId) throw new UnprocessableEntityException({ codigo: 'PANTALLA_REQUERIDA', mensaje: 'Indica la pantalla' });
    const c = await this.cursos.buscar(u, cursoId);
    const pantalla = pantallasDe(c.documento as unknown as CursoDoc).find((p) => p.id === dto.pantallaId);
    if (!pantalla) throw new NotFoundException('Pantalla no encontrada');
    if (!marcasDePantalla(pantalla as unknown as PantallaAnimable).length) {
      throw new UnprocessableEntityException({ codigo: 'SIN_VOZ', mensaje: 'Genera la narración de la pantalla primero: la animación se ancla a sus palabras' });
    }
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_ANIMACION, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', { trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_ANIMACION, pantallaId: dto.pantallaId, propuesta: { cursoId: c.id, tipo: TIPO_ANIMACION } });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }
  /**
   * HU-1825 · «✦ Gestos según la narración»: encola IA-23 con la pantalla, su personaje y su narración. Sin personaje no
   * hay quién haga los gestos (422 SIN_PERSONAJE); sin voz en español no hay palabras a las que anclarlos (422 SIN_VOZ).
   */
  private async pedirGestos(u: UsuarioSesion, cursoId: string, dto: PropuestaSolicitudDto): Promise<Trabajo202Dto> {
    if (!dto.pantallaId) throw new UnprocessableEntityException({ codigo: 'PANTALLA_REQUERIDA', mensaje: 'Indica la pantalla' });
    const c = await this.cursos.buscar(u, cursoId);
    const pantalla = pantallasDe(c.documento as unknown as CursoDoc).find((p) => p.id === dto.pantallaId);
    if (!pantalla) throw new NotFoundException('Pantalla no encontrada');
    if (!personajesDe(pantalla as unknown as Parameters<typeof personajesDe>[0]).length) {
      throw new UnprocessableEntityException({ codigo: 'SIN_PERSONAJE', mensaje: 'La pantalla no tiene personaje: agrégalo para proponerle gestos' });
    }
    if (!marcasDePantalla(pantalla as unknown as PantallaAnimable).length) {
      throw new UnprocessableEntityException({ codigo: 'SIN_VOZ', mensaje: 'Genera la narración de la pantalla primero: los gestos se anclan a sus palabras' });
    }
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_GESTOS, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', { trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_GESTOS, pantallaId: dto.pantallaId, propuesta: { cursoId: c.id, tipo: TIPO_GESTOS } });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }


  /**
   * HU-1901 · «✦ Proponer guion» del video corto: encola IA-24 con el curso y la duración pedida (45 s si no se dice).
   * HU-1902: también con la plantilla elegida («libre» si no se dice). Sin
   * al menos 2 pantallas con voz y sin actividades no hay video que armar (422 SIN_PANTALLAS_VIDEO).
   */
  private async pedirVideoCorto(u: UsuarioSesion, cursoId: string, dto: PropuestaSolicitudDto): Promise<Trabajo202Dto> {
    const c = await this.cursos.buscar(u, cursoId);
    if (pantallasElegibles(c.documento as unknown as CursoDoc).length < ESCENAS.minimas) {
      throw new UnprocessableEntityException({ codigo: 'SIN_PANTALLAS_VIDEO', mensaje: 'El curso necesita al menos 2 pantallas con narración y sin actividades: genera la voz primero' });
    }
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_VIDEO_CORTO, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', { trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_VIDEO_CORTO, propuesta: { cursoId: c.id, tipo: TIPO_VIDEO_CORTO, duracionObjetivoS: dto.duracionObjetivoS ?? 45, plantilla: dto.plantilla ?? 'libre' } });
    } catch (e) {
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /** RN-05-4: al listar, una pendiente cuya pantalla cambió pasa a VENCIDA. */
  async listar(u: UsuarioSesion, cursoId: string, f: FiltroPropuestasDto): Promise<PropuestaDto[]> {
    const c = await this.cursos.buscar(u, cursoId);
    const doc = c.documento as unknown as CursoDoc;
    const filas = await this.bd.propuesta.findMany({
      where: { cursoId, ...(f.pantallaId ? { pantallaId: f.pantallaId } : {}) },
      include: { trabajoIA: { select: { costoUsd: true } } },
      orderBy: { creadoEn: 'desc' },
    });
    const vencidas = filas.filter((p) => p.estado === 'PENDIENTE' && (DEL_CURSO.includes(p.tipo)
      ? p.versionBase !== c.version
      : p.pantallaId && huellaPantalla(doc, p.pantallaId) !== (p.cambios as unknown as Guardado).huella));
    if (vencidas.length) await this.bd.propuesta.updateMany({ where: { id: { in: vencidas.map((p) => p.id) }, estado: 'PENDIENTE' }, data: { estado: 'VENCIDA' } });
    for (const p of vencidas) p.estado = 'VENCIDA';
    return filas.filter((p) => !f.estado || p.estado === f.estado).map((p) => PropuestasService.aDto(p, Number(p.trabajoIA?.costoUsd ?? 0)));
  }

  private static aDto(p: Propuesta, costoUsd: number): PropuestaDto {
    if (p.tipo === PATRON) {
      const g = p.cambios as unknown as GuardadoPatron;
      return {
        id: p.id, tipo: p.tipo, pantallaId: null, titulo: p.titulo, descripcion: p.descripcion, cambios: [],
        patron: { modo: g.modo, navegacion: g.navegacion, recomendado: g.recomendado, alternativa: g.alternativa, descripcion: g.descripcion },
        versionBase: p.versionBase, estado: p.estado, costoUsd, creadoEn: p.creadoEn.toISOString(),
      };
    }
    if (p.tipo === PAUSAS) {
      const g = p.cambios as unknown as GuardadoPausas;
      return {
        id: p.id, tipo: p.tipo, pantallaId: p.pantallaId, titulo: p.titulo, descripcion: p.descripcion, cambios: [],
        pausas: { bloqueId: g.bloqueId, duracionMs: g.duracionMs, cambiosTema: g.cambiosTema, marcadores: g.marcadores, observaciones: g.observaciones },
        versionBase: p.versionBase, estado: p.estado, costoUsd, creadoEn: p.creadoEn.toISOString(),
      };
    }
    if (p.tipo === TIPO_ANIMACION) {
      const g = p.cambios as unknown as CambiosAnimacion;
      return {
        id: p.id, tipo: p.tipo, pantallaId: p.pantallaId, titulo: p.titulo, descripcion: p.descripcion, cambios: [],
        animacion: { transicion: g.transicion, elementos: g.elementos, ajustes: g.ajustes },
        versionBase: p.versionBase, estado: p.estado, costoUsd, creadoEn: p.creadoEn.toISOString(),
      };
    }
    if (p.tipo === TIPO_GESTOS) {
      const g = p.cambios as unknown as CambiosGestos;
      return {
        id: p.id, tipo: p.tipo, pantallaId: p.pantallaId, titulo: p.titulo, descripcion: p.descripcion, cambios: [],
        gestos: { personajeId: g.personajeId, gestos: g.gestos, linea: g.linea },
        versionBase: p.versionBase, estado: p.estado, costoUsd, creadoEn: p.creadoEn.toISOString(),
      };
    }
    if (p.tipo === TIPO_VIDEO_CORTO) {
      const g = p.cambios as unknown as CambiosVideoCorto;
      return {
        id: p.id, tipo: p.tipo, pantallaId: null, titulo: p.titulo, descripcion: p.descripcion, cambios: [],
        videoCorto: { duracionObjetivoS: g.duracionObjetivoS, plantilla: g.plantilla ?? g.guion.plantilla ?? 'libre', duracionS: g.duracionS, guion: g.guion, motivos: g.motivos },
        versionBase: p.versionBase, estado: p.estado, costoUsd, creadoEn: p.creadoEn.toISOString(),
      };
    }
    const cambios = p.cambios as unknown as Guardado;
    return {
      id: p.id, tipo: p.tipo, pantallaId: p.pantallaId, titulo: p.titulo, descripcion: p.descripcion,
      cambios: 'patch' in cambios ? cambios.patch : [], ...('variantes' in cambios ? { vistaPrevia: cambios.variantes as Variante[] } : {}),
      ...(cambios.correcciones ? { correcciones: cambios.correcciones } : {}),
      versionBase: p.versionBase, estado: p.estado, costoUsd, creadoEn: p.creadoEn.toISOString(),
    };
  }

  /** La propuesta, si es de un curso de la organización. */
  private async buscar(u: UsuarioSesion, propuestaId: string) {
    const p = await this.bd.propuesta.findFirst({ where: { id: propuestaId, curso: { organizacionId: organizacionDe(u) } } });
    if (!p) throw new NotFoundException('Propuesta no encontrada');
    return p;
  }

  /** CP-052 y CP-053: aplica el patch (o la variante) si la pantalla no cambió; crea una versión y vuelve a borrador. */
  async aplicar(u: UsuarioSesion, propuestaId: string, dto: AplicarPropuestaDto): Promise<CambioResultadoDto> {
    const p = await this.buscar(u, propuestaId);
    if (p.tipo === ALINEACION) return this.aplicarCorreccion(u, p);
    if (p.tipo === PATRON) return this.aplicarPatronPropuesto(u, p);
    if (p.tipo === TIPO_VIDEO_CORTO) throw new UnprocessableEntityException({ codigo: 'NO_APLICABLE', mensaje: 'El guion del video corto no cambia el curso: ajústalo y expórtalo en Entrega' });
    if (p.estado === 'VENCIDA') throw new ConflictException(VENCIDA);
    if (p.tipo === PAUSAS && p.estado === 'PENDIENTE') return this.aplicarPausasPropuestas(u, p, dto.marcadorIds ?? []);
    if (p.tipo === TIPO_ANIMACION && p.estado === 'PENDIENTE') return this.aplicarAnimacionPropuesta(u, p);
    if (p.tipo === TIPO_GESTOS && p.estado === 'PENDIENTE') return this.aplicarGestosPropuestos(u, p);
    if (p.estado !== 'PENDIENTE') throw new ConflictException({ codigo: 'PROPUESTA_RESUELTA', mensaje: p.estado === 'APLICADA' ? 'Esta propuesta ya se aplicó' : 'Esta propuesta se descartó' });
    const guardado = p.cambios as unknown as Guardado;
    let patch: OperacionPatch[];
    try {
      patch = patchDe(guardado, dto.varianteIndice);
    } catch {
      throw new UnprocessableEntityException({ codigo: 'VARIANTE_REQUERIDA', mensaje: 'Elige una de las 3 variantes' });
    }
    let vencida = false;
    try {
      const r = await this.cursos.guardar(u, p.cursoId, null, 'propuesta', (doc) => {
        // Se compara dentro del guardado, con el documento que se va a cambiar: nada se cuela entre la revisión y el cambio.
        if (huellaPantalla(doc, p.pantallaId!) !== guardado.huella) {
          vencida = true;
          throw new ConflictException(VENCIDA);
        }
        const nueva = reemplazar(doc, p.pantallaId!, (pantalla) => {
          try {
            return aplicarEnPantalla(pantalla, patch);
          } catch (e) {
            throw new UnprocessableEntityException({ codigo: 'PROPUESTA_NO_APLICA', mensaje: `La propuesta no se puede aplicar: ${(e as Error).message}` });
          }
        });
        nueva.estado = 'borrador';
        return { regenerando: [] as string[], estado: nueva.estado };
      });
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'APLICADA', resueltoPorId: u.id, resueltoEn: new Date() } });
      return r;
    } catch (e) {
      if (vencida) await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'VENCIDA' } });
      throw e;
    }
  }

  /**
   * HU-0903 · Suma al video los marcadores elegidos (`marcadorIds`) si la pantalla no cambió desde la propuesta: ids
   * nuevos, sin reemplazar los que ya tiene, y los que quedan a menos de 2 s de otro del mismo tipo se omiten y se dice
   * por qué (`observaciones`). Versión nueva con motivo «propuesta»; se deshace como cualquier cambio del video.
   */
  private async aplicarPausasPropuestas(u: UsuarioSesion, p: Propuesta, marcadorIds: string[]): Promise<CambioResultadoDto> {
    const g = p.cambios as unknown as GuardadoPausas;
    if (!marcadorIds.length) throw new UnprocessableEntityException({ codigo: 'MARCADORES_REQUERIDOS', mensaje: 'Elige al menos un marcador para aplicar' });
    let vencida = false;
    let resultado: ReturnType<typeof aplicarPausas> | undefined;
    try {
      const r = await this.cursos.guardar(u, p.cursoId, null, 'propuesta', (doc) => {
        if (huellaPantalla(doc, p.pantallaId!) !== g.huella) {
          vencida = true;
          throw new ConflictException(VENCIDA);
        }
        const recursos = (doc as unknown as { recursos?: { id: string; duracionMs?: number }[] }).recursos ?? [];
        const ids = idsDe(doc);
        const nueva = reemplazar(doc, p.pantallaId!, (pantalla) => {
          const video = (pantalla.bloques as unknown as BloqueVideoDoc[]).find((b) => b.id === g.bloqueId && b.tipo === 'video');
          if (!video) throw new UnprocessableEntityException({ codigo: 'PROPUESTA_NO_APLICA', mensaje: 'La propuesta no se puede aplicar: el video ya no está en la pantalla' });
          try {
            resultado = aplicarPausas(video.marcadores ?? [], g, marcadorIds, {
              pantallaId: pantalla.id, ruta: `${pantalla.id}/${video.id}`, duracionMs: recursos.find((x) => x.id === video.recursoId)?.duracionMs, idsCurso: ids,
            });
          } catch (e) {
            throw new UnprocessableEntityException({ codigo: 'PROPUESTA_NO_APLICA', mensaje: `La propuesta no se puede aplicar: ${(e as Error).message}` });
          }
          video.marcadores = resultado.marcadores;
          return pantalla;
        });
        nueva.estado = 'borrador';
        return { regenerando: [] as string[], estado: nueva.estado };
      });
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'APLICADA', resueltoPorId: u.id, resueltoEn: new Date() } });
      return { ...r, agregados: resultado!.agregados, observaciones: resultado!.observaciones };
    } catch (e) {
      if (vencida) await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'VENCIDA' } });
      throw e;
    }
  }

  /**
   * HU-1819 · Aplica la animación si la pantalla no cambió: entrada, tiempo y resalte de cada elemento propuesto (lo demás
   * de su ajuste se conserva) y la transición. Es un retoque de diseño: el estado de la pantalla no cambia. Versión nueva
   * con motivo «propuesta»; se deshace como cualquier cambio. Un elemento que ya no está se omite y se dice.
   */
  private async aplicarAnimacionPropuesta(u: UsuarioSesion, p: Propuesta): Promise<CambioResultadoDto> {
    const g = p.cambios as unknown as CambiosAnimacion;
    let vencida = false;
    let omitidos: string[] = [];
    try {
      const r = await this.cursos.guardar(u, p.cursoId, null, 'propuesta', (doc) => {
        if (huellaPantalla(doc, p.pantallaId!) !== g.huella) {
          vencida = true;
          throw new ConflictException(VENCIDA);
        }
        const nueva = reemplazar(doc, p.pantallaId!, (pantalla) => {
          const ids = new Set(elementosAnimables(pantalla as unknown as PantallaAnimable).map((e) => e.id));
          const conAjustes = pantalla as typeof pantalla & { ajustes?: Record<string, Record<string, unknown>>; transicion?: string };
          const r2 = aplicarAnimacion(conAjustes.ajustes, g.ajustes, ids);
          omitidos = r2.omitidos;
          conAjustes.ajustes = r2.ajustes;
          conAjustes.transicion = g.transicion;
          return pantalla;
        });
        return { regenerando: [] as string[], estado: nueva.estado };
      });
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'APLICADA', resueltoPorId: u.id, resueltoEn: new Date() } });
      return { ...r, ...(omitidos.length ? { observaciones: omitidos.map((id) => `«${id}» ya no está en la pantalla: se omitió`) } : {}) };
    } catch (e) {
      if (vencida) await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'VENCIDA' } });
      throw e;
    }
  }
  /**
   * HU-1825 · Aplica la línea de gestos si la pantalla no cambió: reemplaza la del personaje y conserva lo demás de su
   * ajuste. Es un retoque de diseño: el estado de la pantalla no cambia. Versión nueva con motivo «propuesta»; se deshace
   * como cualquier cambio. Si el personaje ya no está, no cambia nada y se dice.
   */
  private async aplicarGestosPropuestos(u: UsuarioSesion, p: Propuesta): Promise<CambioResultadoDto> {
    const g = p.cambios as unknown as CambiosGestos;
    let vencida = false;
    let omitido = false;
    try {
      const r = await this.cursos.guardar(u, p.cursoId, null, 'propuesta', (doc) => {
        if (huellaPantalla(doc, p.pantallaId!) !== g.huella) {
          vencida = true;
          throw new ConflictException(VENCIDA);
        }
        const nueva = reemplazar(doc, p.pantallaId!, (pantalla) => {
          const conAjustes = pantalla as typeof pantalla & { ajustes?: Record<string, Record<string, unknown>> };
          const r2 = aplicarGestos(conAjustes.ajustes, g.personajeId, g.linea, personajesDe(pantalla as unknown as Parameters<typeof personajesDe>[0]));
          omitido = r2.omitido;
          conAjustes.ajustes = r2.ajustes;
          return pantalla;
        });
        return { regenerando: [] as string[], estado: nueva.estado };
      });
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'APLICADA', resueltoPorId: u.id, resueltoEn: new Date() } });
      return { ...r, ...(omitido ? { observaciones: [`«${g.personajeId}» ya no está en la pantalla: no se cambiaron gestos`] } : {}) };
    } catch (e) {
      if (vencida) await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'VENCIDA' } });
      throw e;
    }
  }


  /**
   * HU-1002 · CP-084: aplica la corrección si el curso sigue en la versión base; crea una versión con motivo «alineación»
   * (se deshace con la restauración) y devuelve las pantallas nuevas o cambiadas, que quedan en borrador por revisar.
   */
  private async aplicarCorreccion(u: UsuarioSesion, p: Propuesta): Promise<CambioResultadoDto> {
    exigirCorrector(u);
    const vencer = async () => {
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'VENCIDA' } });
      return new ConflictException(VENCIDA_CURSO);
    };
    if (p.estado === 'VENCIDA') throw new ConflictException(VENCIDA_CURSO);
    if (p.estado !== 'PENDIENTE') throw new ConflictException({ codigo: 'PROPUESTA_RESUELTA', mensaje: p.estado === 'APLICADA' ? 'Esta propuesta ya se aplicó' : 'Esta propuesta se descartó' });
    const c = await this.cursos.buscar(u, p.cursoId);
    if (c.version !== p.versionBase) throw await vencer();
    const guardado = p.cambios as unknown as Guardado & { patch: OperacionPatch[] };
    let afectadas: PantallaAfectada[] = [];
    try {
      // Con la versión base como versión leída: si otra persona guarda en medio, 409 y la propuesta vence.
      const r = await this.cursos.guardar(u, p.cursoId, p.versionBase, 'alineación', (doc) => {
        let resultado: ReturnType<typeof aplicarCorreccion>;
        try {
          resultado = aplicarCorreccion(doc, { resumen: p.descripcion, cambios: guardado.correcciones ?? [], patch: guardado.patch });
        } catch (e) {
          throw new UnprocessableEntityException({ codigo: 'PROPUESTA_NO_APLICA', mensaje: `La propuesta no se puede aplicar: ${(e as Error).message}` });
        }
        // `guardar` valida y guarda el documento que recibe: se reemplaza su contenido por el corregido.
        for (const k of Object.keys(doc)) delete (doc as unknown as Record<string, unknown>)[k];
        Object.assign(doc, resultado.documento);
        afectadas = resultado.afectadas;
        return { regenerando: [] as string[] };
      });
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'APLICADA', resueltoPorId: u.id, resueltoEn: new Date() } });
      return { ...r, pantallasPorRevisar: afectadas };
    } catch (e) {
      if (e instanceof ConflictException && (e.getResponse() as { codigo?: string }).codigo === 'VERSION_CAMBIO') throw await vencer();
      throw e;
    }
  }

  /**
   * HU-1104 · CP-088: aplica el patrón si el curso sigue en la versión base. Solo cambian `patron` y `patronPersonalizado`
   * (las reglas y los elementos visibles quedan, RN-11-1); versión nueva con motivo «navegación»; 409 si venció.
   */
  private async aplicarPatronPropuesto(u: UsuarioSesion, p: Propuesta): Promise<CambioResultadoDto> {
    exigirCorrector(u);
    const vencer = async () => {
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'VENCIDA' } });
      return new ConflictException(VENCIDA_CURSO);
    };
    if (p.estado === 'VENCIDA') throw new ConflictException(VENCIDA_CURSO);
    if (p.estado !== 'PENDIENTE') throw new ConflictException({ codigo: 'PROPUESTA_RESUELTA', mensaje: p.estado === 'APLICADA' ? 'Esta propuesta ya se aplicó' : 'Esta propuesta se descartó' });
    const c = await this.cursos.buscar(u, p.cursoId);
    if (c.version !== p.versionBase) throw await vencer();
    const g = p.cambios as unknown as GuardadoPatron;
    try {
      const r = await this.cursos.guardar(u, p.cursoId, p.versionBase, 'navegación', (doc) => {
        aplicarPatron(doc, g.navegacion);
        return { regenerando: [] as string[] };
      });
      await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'APLICADA', resueltoPorId: u.id, resueltoEn: new Date() } });
      return r;
    } catch (e) {
      if (e instanceof ConflictException && (e.getResponse() as { codigo?: string }).codigo === 'VERSION_CAMBIO') throw await vencer();
      throw e;
    }
  }

  async descartar(u: UsuarioSesion, propuestaId: string): Promise<void> {
    const p = await this.buscar(u, propuestaId);
    if (DEL_CURSO.includes(p.tipo)) exigirCorrector(u);
    if (p.estado === 'APLICADA') throw new ConflictException({ codigo: 'PROPUESTA_RESUELTA', mensaje: 'Esta propuesta ya se aplicó' });
    await this.bd.propuesta.update({ where: { id: p.id }, data: { estado: 'DESCARTADA', resueltoPorId: u.id, resueltoEn: new Date() } });
  }

  /**
   * Deshacer (RN-05-3): crea una versión nueva con el documento de `version`. La narración de cada pantalla y los
   * recursos se conservan como están ahora, para no desligar los audios, las bocas y los subtítulos (SUP-39); los retoques
   * (ajustes y extras) también, porque son del editor y no del contenido (HU-0604).
   */
  async restaurar(u: UsuarioSesion, cursoId: string, version: number): Promise<CursoRestauradoDto> {
    const c = await this.cursos.buscar(u, cursoId);
    if (version >= c.version) throw new UnprocessableEntityException({ codigo: 'VERSION_NO_ANTERIOR', mensaje: 'Solo se restaura una versión anterior' });
    const vieja = await this.bd.cursoVersion.findFirst({ where: { cursoId, version } });
    if (!vieja) throw new NotFoundException('Versión no encontrada');
    const r = await this.cursos.guardar(u, cursoId, c.version, 'restauración', (doc) => {
      const restaurado = structuredClone(vieja.documento) as unknown as CursoDoc & Record<string, unknown>;
      const actuales = new Map(pantallasDe(doc).map((p) => [p.id, p]));
      for (const p of pantallasDe(restaurado) as { id: string; narracion?: unknown }[]) {
        const actual = actuales.get(p.id) as { narracion?: unknown } | undefined;
        if (actual?.narracion) p.narracion = actual.narracion;
        // HU-0604 · Deshacer revierte el contenido; los retoques de diseño quedan como están ahora (SUP-43).
        if (actual) conservarRetoques(actual, p);
      }
      if ('recursos' in doc) restaurado.recursos = doc.recursos;
      for (const k of Object.keys(doc)) delete (doc as Record<string, unknown>)[k];
      Object.assign(doc, restaurado);
      return {};
    });
    const nuevo = await this.bd.curso.findUniqueOrThrow({ where: { id: cursoId } });
    return {
      id: nuevo.id, proyectoId: nuevo.proyectoId, versionEsquema: nuevo.versionEsquema, version: r.version,
      documento: nuevo.documento as Prisma.JsonObject, actualizadoEn: nuevo.actualizadoEn.toISOString(),
    };
  }
}
