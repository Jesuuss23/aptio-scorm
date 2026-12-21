// HU-2015 (ADR-025) · Clips hablados del personaje del cliente en Personaje y voz: el equipo elige la pantalla (por
// ejemplo la bienvenida o el cierre) y el clip se hace con Kling AI Avatar v2 desde la imagen en plano medio de la
// ficha aprobada y la narración de esa pantalla. El modelo sale del nivel de calidad; más de 30 s pide confirmar el
// costo. El worker lo hace en la cola `fal` (TAREA_FAL_CLIP_AVATAR) y lo pone en la pantalla como bloque de video.
import { COLA_FAL, type DatosFalClipAvatar, opcionesRedis, prefijoColas, TAREA_FAL_CLIP_AVATAR } from '@aptio/colas';
import type { ClipAvatar } from '@aptio/db';
import { costoClipsCursoUsd, modoPersonajeDe } from '@aptio/schema/modo-personaje';
import { clipDesactualizado, COSTO_SEG_KLING, costoClipUsd, MAX_SEG_SIN_CONFIRMAR, type ModeloKling, modeloKlingDe, type MotivoClipViejo } from '@aptio/schema/avatar-hablado';
import { CODIGO_LIMITE_GASTO, inicioMesLima, TAREA_AVATAR } from '@aptio/schema/conexiones';
import { puedeUsarPersonaje, TOMA_VERDE } from '@aptio/schema/ficha-personaje';
import { nivelEfectivo } from '@aptio/schema/nivel-calidad';
import type { PersonajeKit } from '@aptio/schema/personaje-kit';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import { ConflictException, Injectable, NotFoundException, OnModuleDestroy, UnprocessableEntityException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import type { ClipAvatarDto, ClipAvatarEntradaDto, ClipsAvatarDto, ClipsTodasDto, ClipsTodasEntradaDto } from './clip-avatar.dto.js';
import { CursosService } from './cursos.service.js';

type Curso = Awaited<ReturnType<CursosService['buscar']>>;
const texto = (v: unknown, idioma: string) => (v && typeof v === 'object' ? String((v as Record<string, unknown>)[idioma] ?? (v as Record<string, unknown>).es ?? '') : '');

@Injectable()
export class ClipAvatarService implements OnModuleDestroy {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly cursos: CursosService,
    private readonly almacenes: AlmacenService,
  ) {}

  /** Encola el clip; las pruebas lo reemplazan por un doble. */
  encolar: (datos: DatosFalClipAvatar) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosFalClipAvatar>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    await this.cola.add(TAREA_FAL_CLIP_AVATAR, datos, { jobId: `clip-avatar-${datos.clipId}`, attempts: 3, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: { age: 24 * 3600 } });
  };
  private cola: Queue<DatosFalClipAvatar> | undefined;

  async onModuleDestroy() {
    await this.cola?.close();
  }

  private get bd() {
    return this.baseDatos.cliente;
  }

  /**
   * El personaje con su ficha aprobada y la imagen que anima Kling; o por qué no se puede. Con el modo «personaje del
   * cliente» y el fondo «solo el personaje» (ADR-031), la imagen es la toma sobre verde; si no, el plano medio.
   */
  private async personaje(c: Curso): Promise<{ imagenRecursoId: string | null; motivo: string | null; pista: string; modelo: ModeloKling; modoPersonaje: 'narrador' | 'animado' | 'cliente' }> {
    const pista = 'apruébala en Clientes › Kit de marca';
    const p = await this.bd.proyecto.findUniqueOrThrow({ where: { id: c.proyectoId }, select: { clienteId: true, nivelCalidad: true, cliente: { select: { kit: { select: { nivelCalidad: true, personajeCliente: true, modoPersonaje: true } } } } } });
    const modelo = modeloKlingDe(nivelEfectivo(p.nivelCalidad, p.cliente.kit?.nivelCalidad));
    const pk = p.cliente.kit?.personajeCliente as PersonajeKit | null | undefined;
    if (!pk) return { imagenRecursoId: null, motivo: 'El kit del cliente no tiene personaje propio', pista, modelo, modoPersonaje: 'narrador' };
    if (!puedeUsarPersonaje(pk)) return { imagenRecursoId: null, motivo: 'La ficha del personaje del cliente no está aprobada', pista, modelo, modoPersonaje: 'narrador' };
    const { modo: modoPersonaje, fondo } = modoPersonajeDe(p.cliente.kit?.modoPersonaje);
    const ficha = await this.bd.fichaPersonaje.findFirst({ where: { clienteId: p.clienteId, estado: 'APROBADA' }, orderBy: { aprobadaEn: 'desc' }, include: { tomas: true } });
    if (modoPersonaje === 'cliente' && fondo === 'recortado') {
      const verde = ficha?.tomas.find((t) => t.toma === TOMA_VERDE && t.estado === 'LISTA')?.recursoId ?? null;
      return {
        imagenRecursoId: verde, motivo: verde ? null : 'Falta la toma sobre verde del personaje', modelo, modoPersonaje,
        pista: 'genérala en Clientes › Kit de marca › Ficha del personaje, o elige «a pantalla completa» en el modo del personaje',
      };
    }
    const plano = ficha?.tomas.find((t) => t.toma === 'plano_medio' && t.estado === 'LISTA')?.recursoId ?? null;
    return { imagenRecursoId: plano, motivo: plano ? null : 'La ficha aprobada no tiene la imagen en plano medio', pista, modelo, modoPersonaje };
  }

  /**
   * ADR-027 · Las pantallas narradas sin clip en curso ni listo en ese idioma. ADR-033 · Un clip listo hecho con otra
   * voz (la narración se generó de nuevo) no cuenta: la pantalla vuelve a estar pendiente.
   */
  private async pendientes(c: Curso, idioma: string) {
    const clips = await this.bd.clipAvatar.findMany({ where: { cursoId: c.id, idioma, estado: { in: ['GENERANDO', 'LISTO'] } }, select: { pantallaId: true, estado: true, audioRecursoId: true } });
    return (await this.pantallas(c, idioma)).filter((p) => !clips.some((x) => x.pantallaId === p.pantallaId && (x.estado === 'GENERANDO' || x.audioRecursoId === p.audioRecursoId)));
  }

  /**
   * ADR-033 · Los clips vigentes (el último listo de cada pantalla e idioma, sin otro haciéndose) que ya no corresponden
   * a la narración de su pantalla, con el motivo.
   */
  private async desactualizados(c: Curso, clips: ClipAvatar[]): Promise<Map<string, MotivoClipViejo>> {
    const salida = new Map<string, MotivoClipViejo>();
    const narraciones = await this.bd.narracion.findMany({ where: { cursoId: c.id }, select: { pantallaId: true, idioma: true, estado: true, audioRecursoId: true } });
    const existen = new Set(pantallasDe(c.documento as unknown as CursoDoc).map((p) => p.id));
    const vistos = new Set<string>();
    for (const x of [...clips].sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime())) {
      const clave = `${x.pantallaId}|${x.idioma}`;
      if (x.estado === 'ERROR' || vistos.has(clave)) continue;
      vistos.add(clave);
      if (x.estado !== 'LISTO' || !existen.has(x.pantallaId)) continue;
      const motivo = clipDesactualizado(x, narraciones.find((n) => n.pantallaId === x.pantallaId && n.idioma === x.idioma));
      if (motivo) salida.set(x.id, motivo);
    }
    return salida;
  }

  /** Pantallas con la narración lista en el idioma: su duración es la del clip. */
  private async pantallas(c: Curso, idioma: string) {
    const doc = c.documento as unknown as CursoDoc;
    const narraciones = await this.bd.narracion.findMany({ where: { cursoId: c.id, idioma, estado: 'ACTUALIZADA', audioRecursoId: { not: null } } });
    return pantallasDe(doc).flatMap((p) => {
      const n = narraciones.find((x) => x.pantallaId === p.id);
      const pista = (p as { narracion?: { porIdioma?: Record<string, { duracionMs?: number }> } }).narracion?.porIdioma?.[idioma];
      if (!n || !pista?.duracionMs) return [];
      return [{ pantallaId: p.id, titulo: texto((p as { titulo?: unknown }).titulo, idioma), duracionS: Math.round(pista.duracionMs / 100) / 10, audioRecursoId: n.audioRecursoId!, subtitulosRecursoId: n.subtituloRecursoId }];
    });
  }

  private async aDto(x: ClipAvatar, desactualizado: MotivoClipViejo | null = null): Promise<ClipAvatarDto> {
    const ids = [x.videoRecursoId, x.posterRecursoId].filter((v): v is string => Boolean(v));
    const recursos = ids.length ? await this.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId: x.organizacionId }, select: { id: true, claveS3: true, nombre: true } }) : [];
    const url = async (id: string | null) => { const r = recursos.find((y) => y.id === id); return r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null; };
    return {
      id: x.id, pantallaId: x.pantallaId, idioma: x.idioma, estado: x.estado, modelo: x.modelo, respaldo: x.respaldo, motivoRespaldo: x.motivoRespaldo, duracionS: x.duracionS,
      costoEstimadoUsd: Number(x.costoEstimadoUsd), costoUsd: Number(x.costoUsd), motivo: x.motivo, url: await url(x.videoRecursoId), posterUrl: await url(x.posterRecursoId),
      bytes: x.bytes, creadoEn: x.creadoEn.toISOString(), desactualizado,
    };
  }

  async listar(u: UsuarioSesion, cursoId: string, idioma: 'es' | 'en' = 'es'): Promise<ClipsAvatarDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const { imagenRecursoId, motivo, modelo, modoPersonaje } = await this.personaje(c);
    const pantallas = (await this.pantallas(c, idioma)).map(({ pantallaId, titulo, duracionS }) => ({ pantallaId, titulo, duracionS, costoEstimadoUsd: costoClipUsd(duracionS, modelo) }));
    const clips = await this.bd.clipAvatar.findMany({ where: { cursoId: c.id }, orderBy: { creadoEn: 'desc' } });
    const pendientes = await this.pendientes(c, idioma);
    const viejos = await this.desactualizados(c, clips);
    return {
      disponible: Boolean(imagenRecursoId), motivo, modelo, costoSegUsd: COSTO_SEG_KLING[modelo], pantallas, clips: await Promise.all(clips.map((x) => this.aDto(x, viejos.get(x.id) ?? null))),
      desactualizados: clips.filter((x) => viejos.has(x.id)).map((x) => ({ clipId: x.id, pantallaId: x.pantallaId, idioma: x.idioma, motivo: viejos.get(x.id)! })).sort((a, b) => a.pantallaId.localeCompare(b.pantallaId)),
      modoPersonaje, pendientes: pendientes.map((p) => p.pantallaId), costoPendientesUsd: costoClipsCursoUsd(pendientes.map((p) => p.duracionS), modelo),
    };
  }

  /**
   * SUP-468 · El límite mensual de «Personaje hablado» (Empresa › Conexiones IA) se revisa antes de pedir clips, con lo
   * que costarían: lo gastado en el mes, más los clips que se están haciendo, más los nuevos no puede pasar el límite.
   * Sin límite cargado no frena nada.
   */
  private async vigilarLimite(organizacionId: string, costoNuevoUsd: number): Promise<void> {
    const conexion = await this.bd.configProveedor.findFirst({ where: { organizacionId, tarea: TAREA_AVATAR, activo: true }, select: { limiteGastoMensualUsd: true } });
    if (conexion?.limiteGastoMensualUsd == null) return;
    const limite = Number(conexion.limiteGastoMensualUsd);
    const [gastado, enCurso] = await Promise.all([
      this.bd.trabajoIA.aggregate({ where: { organizacionId, tipo: TAREA_AVATAR, creadoEn: { gte: inicioMesLima(new Date()) } }, _sum: { costoUsd: true } }),
      this.bd.clipAvatar.aggregate({ where: { organizacionId, estado: 'GENERANDO' }, _sum: { costoEstimadoUsd: true } }),
    ]);
    const comprometido = Number(gastado._sum.costoUsd ?? 0) + Number(enCurso._sum.costoEstimadoUsd ?? 0);
    if (comprometido + costoNuevoUsd <= limite) return;
    throw new UnprocessableEntityException({
      codigo: CODIGO_LIMITE_GASTO,
      mensaje: `Estos clips costarían unos US$ ${costoNuevoUsd.toFixed(2)} y «Personaje hablado» ya lleva US$ ${comprometido.toFixed(2)} de su límite mensual de US$ ${limite.toFixed(2)}. Sube el límite en Empresa › Conexiones IA para pedirlos.`,
      detalles: [{ limiteUsd: limite, comprometidoUsd: Math.round(comprometido * 100) / 100, costoEstimadoUsd: costoNuevoUsd }],
    });
  }

  async crear(u: UsuarioSesion, cursoId: string, dto: ClipAvatarEntradaDto): Promise<ClipAvatarDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const idioma = dto.idioma ?? 'es';
    const { imagenRecursoId, motivo, pista, modelo } = await this.personaje(c);
    if (!imagenRecursoId) throw new ConflictException({ codigo: 'SIN_FICHA_APROBADA', mensaje: `${motivo}: ${pista}` });
    const pantalla = (await this.pantallas(c, idioma)).find((p) => p.pantallaId === dto.pantallaId);
    if (!pantalla) {
      if (!pantallasDe(c.documento as unknown as CursoDoc).some((p) => p.id === dto.pantallaId)) throw new NotFoundException('Pantalla no encontrada');
      throw new UnprocessableEntityException({ codigo: 'SIN_NARRACION', mensaje: 'La pantalla no tiene su narración lista en ese idioma: genérala primero' });
    }
    const costoEstimadoUsd = costoClipUsd(pantalla.duracionS, modelo);
    await this.vigilarLimite(c.organizacionId, costoEstimadoUsd);
    if (pantalla.duracionS > MAX_SEG_SIN_CONFIRMAR && !dto.confirmarCosto) {
      throw new ConflictException({ codigo: 'CONFIRMAR_COSTO', mensaje: `El clip dura ${pantalla.duracionS} s (más de ${MAX_SEG_SIN_CONFIRMAR} s) y costaría unos US$ ${costoEstimadoUsd.toFixed(2)}: confírmalo para seguir`, detalles: [{ duracionS: pantalla.duracionS, costoEstimadoUsd }] });
    }
    if (await this.bd.clipAvatar.count({ where: { cursoId: c.id, pantallaId: dto.pantallaId, estado: 'GENERANDO' } })) {
      throw new ConflictException({ codigo: 'CLIP_EN_CURSO', mensaje: 'Ya se está haciendo un clip de esta pantalla' });
    }
    const clip = await this.bd.clipAvatar.create({
      data: {
        organizacionId: c.organizacionId, cursoId: c.id, pantallaId: dto.pantallaId, idioma, modelo, duracionS: pantalla.duracionS, costoEstimadoUsd,
        imagenRecursoId, audioRecursoId: pantalla.audioRecursoId, subtitulosRecursoId: pantalla.subtitulosRecursoId, creadoPorId: u.id,
      },
    });
    try {
      await this.encolar({ clipId: clip.id });
    } catch (e) {
      await this.bd.clipAvatar.update({ where: { id: clip.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar el clip' } });
      throw e;
    }
    await this.bd.auditoria.create({ data: { organizacionId: c.organizacionId, usuarioId: u.id, accion: 'CLIP_AVATAR_PEDIDO', entidad: 'ClipAvatar', entidadId: clip.id, datos: { cursoId: c.id, pantallaId: dto.pantallaId, idioma, modelo, duracionS: pantalla.duracionS, costoEstimadoUsd } } });
    return this.aDto(clip);
  }

  /**
   * ADR-027 · Los clips de todas las pantallas narradas que no tienen uno, para el modo «personaje del cliente». Pide
   * confirmar el costo total siempre: sin confirmar, 409 CONFIRMAR_COSTO con el total y cuántos son.
   */
  async crearTodas(u: UsuarioSesion, cursoId: string, dto: ClipsTodasEntradaDto): Promise<ClipsTodasDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const idioma = dto.idioma ?? 'es';
    const { imagenRecursoId, motivo, pista, modelo } = await this.personaje(c);
    if (!imagenRecursoId) throw new ConflictException({ codigo: 'SIN_FICHA_APROBADA', mensaje: `${motivo}: ${pista}` });
    const pendientes = await this.pendientes(c, idioma);
    if (!pendientes.length) throw new UnprocessableEntityException({ codigo: 'SIN_PENDIENTES', mensaje: 'Todas las pantallas narradas ya tienen su clip o se está haciendo' });
    const costoEstimadoUsd = costoClipsCursoUsd(pendientes.map((p) => p.duracionS), modelo);
    await this.vigilarLimite(c.organizacionId, costoEstimadoUsd);
    if (!dto.confirmarCosto) {
      throw new ConflictException({ codigo: 'CONFIRMAR_COSTO', mensaje: `Son ${pendientes.length} clips y costarían unos US$ ${costoEstimadoUsd.toFixed(2)}: confírmalo para seguir`, detalles: [{ pedidos: pendientes.length, costoEstimadoUsd }] });
    }
    const clips: ClipAvatar[] = [];
    for (const p of pendientes) {
      const clip = await this.bd.clipAvatar.create({
        data: {
          organizacionId: c.organizacionId, cursoId: c.id, pantallaId: p.pantallaId, idioma, modelo, duracionS: p.duracionS, costoEstimadoUsd: costoClipUsd(p.duracionS, modelo),
          imagenRecursoId, audioRecursoId: p.audioRecursoId, subtitulosRecursoId: p.subtitulosRecursoId, creadoPorId: u.id,
        },
      });
      try {
        await this.encolar({ clipId: clip.id });
        clips.push(clip);
      } catch {
        clips.push(await this.bd.clipAvatar.update({ where: { id: clip.id }, data: { estado: 'ERROR', motivo: 'No se pudo encolar el clip' } }));
      }
    }
    await this.bd.auditoria.create({ data: { organizacionId: c.organizacionId, usuarioId: u.id, accion: 'CLIPS_AVATAR_PEDIDOS', entidad: 'Curso', entidadId: c.id, datos: { idioma, modelo, pedidos: clips.length, pantallas: pendientes.map((p) => p.pantallaId), costoEstimadoUsd } } });
    return { pedidos: clips.length, costoEstimadoUsd, clips: await Promise.all(clips.map((x) => this.aDto(x))) };
  }
}
