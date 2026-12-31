// HU-1202 · Exportar SCORM 1.2 (M12). La API valida el curso y el pedido, crea la Exportacion ligada a la versión actual
// del curso (RN-12-4) y encola EXPORTAR en la cola `export`; el worker arma el ZIP. Exportar dos veces crea dos
// exportaciones: la anterior no cambia. Se exporta aunque haya pantallas sin aprobar (SUP-51); la web pide confirmación.
// HU-1201 · `validar` estima el peso contra el límite del destino y avisa sin bloquear (RN-12-2, CP-090).
// HU-1203 · También HTML autocontenido: sin LMS, sin límite de subida ni modo diagnóstico, y perfil siempre «generico».
// HU-0804 · `modoIdioma: 'mismo-paquete'` arma el paquete con español e inglés; sin todo el inglés escrito no se exporta
// (TRADUCCION_INCOMPLETA). Los paquetes separados por idioma siguen en 422 IDIOMA_NO_DISPONIBLE.
// HU-1205 · KIT_GAMIFICACION: insignias, plan y guía del LMS de `perfilLms`; sin él, el LMS del cliente que dicen los datos
// técnicos del proyecto (SUP-164). No se valida antes: `validar` sigue siendo de SCORM 1.2 y HTML. Con `mismo-paquete`
// los nombres van en los dos idiomas y lo que no tenga inglés queda en español con una advertencia (no bloquea).
// HU-1815 · SCORM12_DINAMICO: el envoltorio que se sube una vez al LMS; cada exportación publica la versión actual en el
// servidor con el mismo token (PublicacionDinamica). Se valida como SCORM 1.2, sin límite de peso, con el aviso de ADR-021.
// HU-1816 · VIDEO: el MP4 narrado (ADR-023). Se valida como HTML (sin LMS), con la duración y el peso estimados y lo que se
// ve distinto en el video; se arma en un solo idioma (con `mismo-paquete`, 422 IDIOMA_NO_DISPONIBLE).
// HU-1901 · VIDEO_CORTO: el video para redes desde el guion revisado (`videoCorto`), en un solo idioma y solo al exportar.
// El guion se valida contra el curso actual (GUION_NO_VALIDO) y se guarda en `opciones` para el worker.
import { ForbiddenException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { TAREA_EXPORTAR } from '@aptio/colas';
import type { EnlaceMaterial, Exportacion, PublicacionDinamica } from '@aptio/db';
import { armarCreditos, codigoReproductor, cursoBilingue, estimarVideo, MB, planVideo, urlServidorDinamico, type ModoIdioma, textosEnIngles, validarExportacion } from '@aptio/exporters';
import { erroresCurso } from '@aptio/schema';
import { escenasDe } from '@aptio/schema/escenas-kit';
import { perfilPropuesto } from '@aptio/schema/proyecto';
import type { CursoDoc } from '@aptio/schema/revision';
import { costoNarracionHistoria, erroresGuionCorto } from '@aptio/schema/video-corto';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import { ColasService } from '../trabajos/colas.service.js';
import type { EnlaceMaterialDto, ExportacionDto, ExportacionEntradaDto, InformeExportacionDto, PublicacionCambioDto, PublicacionDinamicaDto, ValidacionDto } from './exportacion.dto.js';

/** Límite de subida que se usa para advertir cuando el cliente no tiene ficha de compatibilidad (configurable). */
export const LIMITE_REFERENCIA_MB = 100;
/** HU-1815 · Lo que pesa el envoltorio del SCORM dinámico (manifiesto, index.html y el arranque): unos 5 KB. */
const PESO_ENVOLTORIO = 5_000;
/** HU-1815 (ADR-021) · Lo que hay que decir al elegir el SCORM dinámico. */
export const AVISO_DINAMICO = 'El curso se carga desde el servidor de Aptio en cada lanzamiento: si el servidor no está disponible, los participantes no pueden abrirlo.';
/** HU-1816 (ADR-023) · Lo que hay que saber al elegir el video narrado. */
export const AVISO_VIDEO = 'El video muestra cada pantalla en movimiento con su narración y sus subtítulos, en orden: las actividades y la evaluación no se responden y no hay seguimiento ni nota.';
/** Peso del reproductor si no se pudo empaquetar para medirlo (hoy pesa menos que esto). */
const REPRODUCTOR_ESTIMADO = 200_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Piloto LOTO · Lo que pesa una imagen grande ya reducida a WebP de 1920 px (estimado; la real suele pesar menos). */
export const IMAGEN_REDUCIDA_BYTES = 350 * 1024;
const RASTER = new Set(['image/png', 'image/jpeg', 'image/webp']);
/** El peso de un recurso dentro del paquete: una imagen grande cuenta como su copia reducida. */
export const bytesEnPaquete = (mime: string, bytes: number) => (RASTER.has(mime) && bytes > 400 * 1024 ? IMAGEN_REDUCIDA_BYTES : bytes);

let pesoReproductor: Promise<number> | null = null;
/** El reproductor se empaqueta una vez por proceso para medir su peso. */
const medirReproductor = () => (pesoReproductor ??= codigoReproductor().then((c) => Buffer.byteLength(c), () => REPRODUCTOR_ESTIMADO));

@Injectable()
export class ExportacionesService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly almacenes: AlmacenService,
    private readonly colas: ColasService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  private async curso(u: UsuarioSesion, cursoId: string) {
    const c = await this.bd.curso.findFirst({ where: { id: cursoId, organizacionId: organizacionDe(u) } });
    if (!c) throw new NotFoundException('Curso no encontrado');
    return c;
  }

  /** `alExportar`: el kit de gamificación y el video corto no se validan antes, solo se exportan. */
  private formatoDisponible(dto: ExportacionEntradaDto, alExportar = false): { formato: 'SCORM12' | 'SCORM12_DINAMICO' | 'HTML' | 'VIDEO' | 'VIDEO_CORTO' | 'KIT_GAMIFICACION'; modoIdioma: ModoIdioma } {
    if (dto.formato !== 'SCORM12' && dto.formato !== 'SCORM12_DINAMICO' && dto.formato !== 'HTML' && dto.formato !== 'VIDEO' && !(alExportar && (dto.formato === 'KIT_GAMIFICACION' || dto.formato === 'VIDEO_CORTO'))) {
      throw new UnprocessableEntityException({ codigo: 'FORMATO_NO_DISPONIBLE', mensaje: `El formato ${dto.formato} todavía no está disponible: por ahora se exporta SCORM 1.2 (autocontenido o dinámico), HTML, video narrado, video corto o el kit de gamificación` });
    }
    const modoIdioma = dto.modoIdioma ?? 'unico';
    if ((dto.formato === 'VIDEO' || dto.formato === 'VIDEO_CORTO') && modoIdioma !== 'unico') {
      throw new UnprocessableEntityException({ codigo: 'IDIOMA_NO_DISPONIBLE', mensaje: `El ${dto.formato === 'VIDEO' ? 'video narrado' : 'video corto'} se arma en un solo idioma: elige el idioma del curso` });
    }
    if (modoIdioma === 'separados') {
      throw new UnprocessableEntityException({ codigo: 'IDIOMA_NO_DISPONIBLE', mensaje: 'Los paquetes separados por idioma todavía no están disponibles: exporta un idioma o los dos en el mismo paquete' });
    }
    return { formato: dto.formato, modoIdioma };
  }

  /** HU-1201 · Valida el curso actual para el formato pedido. Responde 200 aunque haya errores: la web los lista. */
  async validar(u: UsuarioSesion, cursoId: string, dto: ExportacionEntradaDto): Promise<ValidacionDto> {
    const c = await this.curso(u, cursoId);
    // Sin kit: el formato es SCORM12, SCORM12_DINAMICO, HTML o VIDEO. El dinámico se valida como SCORM 1.2 (mismo reproductor y
    // mismo seguimiento), pero lo que se sube al LMS es el envoltorio: el peso del curso no cuenta para el límite. El video
    // se valida como HTML: los mismos archivos, sin LMS.
    const pedido = this.formatoDisponible(dto) as { formato: 'SCORM12' | 'SCORM12_DINAMICO' | 'HTML' | 'VIDEO'; modoIdioma: ModoIdioma };
    const dinamico = pedido.formato === 'SCORM12_DINAMICO';
    const esVideo = pedido.formato === 'VIDEO';
    const formato = (dinamico ? 'SCORM12' : esVideo ? 'HTML' : pedido.formato) as 'SCORM12' | 'HTML';
    const { modoIdioma } = pedido;
    const doc = c.documento as { recursos?: { id?: unknown; tipo?: unknown; idioma?: unknown }[]; idiomas?: unknown[] } | null;
    const ids = (Array.isArray(doc?.recursos) ? doc.recursos : []).map((r) => r?.id).filter((id): id is string => typeof id === 'string' && UUID.test(id));
    const [filas, proyecto, organizacion] = await Promise.all([
      ids.length ? this.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId: c.organizacionId }, select: { id: true, nombre: true, bytes: true, mime: true, tipo: true, proveedor: true, modelo: true, licencia: true } }) : [],
      this.bd.proyecto.findFirst({ where: { id: c.proyectoId }, select: { clienteId: true, cliente: { select: { kit: { select: { tipografias: true, escenas: true } } } } } }),
      this.bd.organizacion.findUnique({ where: { id: c.organizacionId }, select: { nombre: true } }),
    ]);
    const ficha = proyecto && formato === 'SCORM12'
      ? await this.bd.fichaCompatibilidad.findFirst({ where: { clienteId: proyecto.clienteId, limiteSubidaMb: { not: null } }, orderBy: { actualizadoEn: 'desc' }, select: { limiteSubidaMb: true } })
      : null;
    const referencia = Number(process.env.LIMITE_SUBIDA_REFERENCIA_MB);
    const limiteMb = ficha?.limiteSubidaMb ?? (Number.isFinite(referencia) && referencia > 0 ? referencia : LIMITE_REFERENCIA_MB);
    const origenLimite = ficha?.limiteSubidaMb ? 'ficha' : 'referencia';
    // Piloto LOTO · Las imágenes grandes van en WebP de hasta 1920 px (el worker las reduce al exportar), y las escenas
    // del kit también van en el paquete: las dos cosas cuentan en el peso.
    const pesos = filas.map((r) => ({ id: r.id, nombre: r.nombre, bytes: bytesEnPaquete(r.mime, Number(r.bytes)) }));
    const idsEscenas = escenasDe(proyecto?.cliente.kit?.escenas).map((x) => x.recursoId).filter((id) => UUID.test(id) && !ids.includes(id));
    const escenas = idsEscenas.length
      ? (await this.bd.recurso.findMany({ where: { id: { in: idsEscenas }, organizacionId: c.organizacionId }, select: { id: true, nombre: true, bytes: true, mime: true } }))
        .map((r) => ({ id: r.id, nombre: r.nombre, bytes: bytesEnPaquete(r.mime, Number(r.bytes)) }))
      : [];
    const bilingue = modoIdioma === 'mismo-paquete';
    const desbordes = bilingue ? await this.bd.traduccion.count({ where: { cursoId: c.id, idioma: 'en', estado: 'DESBORDE' } }) : 0;
    // HU-2017 · Los nombres de los otros proyectos del cliente, para buscar restos de esos cursos en este.
    const otrosCursos = proyecto
      ? (await this.bd.proyecto.findMany({ where: { clienteId: proyecto.clienteId, organizacionId: c.organizacionId, id: { not: c.proyectoId } }, select: { nombre: true }, take: 200 })).map((x) => x.nombre)
      : [];
    const v = validarExportacion(formato, c.documento, pesos, await medirReproductor(), limiteMb, { origenLimite, modoIdioma, desbordes, otrosCursos, extras: escenas, kit: (proyecto?.cliente.kit ?? null) as { tipografias?: { titulos?: string; textos?: string } } | null });
    // HU-1406 · Los créditos con las mismas reglas que el worker: recursos de los idiomas del paquete, sin documentos del
    // cliente. En el bilingüe van en español, el idioma con que abre (HU-0804).
    const idioma = bilingue ? 'es' : doc?.idiomas?.[0] === 'en' ? 'en' : 'es';
    const idiomas: unknown[] = bilingue ? ['es', 'en'] : [idioma];
    const delPaquete = new Set((Array.isArray(doc?.recursos) ? doc.recursos : [])
      .filter((r) => r?.tipo !== 'documento' && (!r?.idioma || idiomas.includes(r.idioma))).map((r) => r?.id));
    const creditos = armarCreditos(filas.filter((f) => delPaquete.has(f.id)), organizacion?.nombre ?? '', idioma);
    if (dinamico) {
      return {
        ...v, formato: 'SCORM12_DINAMICO', origenLimite, creditos, superaLimite: false, alternativas: [], pesoEstimadoBytes: PESO_ENVOLTORIO, pesoEstimadoMb: Math.round((PESO_ENVOLTORIO / MB) * 100) / 100,
        advertencias: [AVISO_DINAMICO, ...v.advertencias.filter((a) => !/límite de subida|supera el límite/i.test(a))],
      };
    }
    if (esVideo && !v.errores.length) {
      // HU-1816 · La duración y el peso del MP4 (estimado), y lo que el video no muestra igual que el SCORM. Los archivos que
      // faltan ya los dice la validación del HTML.
      const curso = c.documento as unknown as Parameters<typeof estimarVideo>[0];
      const est = estimarVideo(curso, idioma);
      const todas = Object.fromEntries((Array.isArray(doc?.recursos) ? doc.recursos : []).map((r) => [String(r?.id), 'x']));
      const plan = planVideo({ curso, idioma, rutas: todas, subtitulos: {} });
      return {
        ...v, formato: 'VIDEO', origenLimite: null, creditos, duracionS: est.duracionS, pesoEstimadoBytes: est.bytes, pesoEstimadoMb: Math.round((est.bytes / MB) * 100) / 100,
        advertencias: [AVISO_VIDEO, ...plan.advertencias, ...v.advertencias],
      };
    }
    if (esVideo) return { ...v, formato: 'VIDEO', origenLimite: null, creditos, duracionS: null };
    return { ...v, origenLimite: formato === 'HTML' ? null : origenLimite, creditos };
  }

  /** SUP-365 · Una prueba sin descarga ve la cápsula en la vista previa, pero no exporta el paquete. */
  private async sinDescarga(organizacionId: string): Promise<boolean> {
    const p = await this.bd.pruebaGratuita.findUnique({ where: { organizacionId }, select: { estado: true, permiteDescarga: true } });
    return !!p && p.estado !== 'CONVERTIDA' && !p.permiteDescarga;
  }

  async exportar(u: UsuarioSesion, cursoId: string, dto: ExportacionEntradaDto): Promise<ExportacionDto> {
    const c = await this.curso(u, cursoId);
    if (await this.sinDescarga(c.organizacionId)) {
      throw new ForbiddenException({ codigo: 'PRUEBA_SIN_DESCARGA', mensaje: 'En tu prueba puedes ver la cápsula en la vista previa; para descargar el paquete, suscríbete con este mismo correo.' });
    }
    const { formato, modoIdioma } = this.formatoDisponible(dto, true);
    const html = formato === 'HTML';
    const kit = formato === 'KIT_GAMIFICACION';
    const corto = formato === 'VIDEO_CORTO';
    const sinLms = html || formato === 'VIDEO' || corto;
    const errores = erroresCurso(c.documento);
    if (errores.length) {
      throw new UnprocessableEntityException({ codigo: 'ESQUEMA_NO_VALIDO', mensaje: 'El curso no cumple el esquema: corrígelo antes de exportar', detalles: errores.slice(0, 10).map((e) => ({ mensaje: e })) });
    }
    if (corto) {
      if (!dto.videoCorto) throw new UnprocessableEntityException({ codigo: 'GUION_REQUERIDO', mensaje: 'Propón o escribe el guion del video corto antes de exportarlo' });
      const idioma = (c.documento as { idiomas?: string[] }).idiomas?.[0] === 'en' ? 'en' : 'es';
      const enGuion = erroresGuionCorto(dto.videoCorto.guion, c.documento as unknown as CursoDoc, idioma);
      if (enGuion.length) {
        throw new UnprocessableEntityException({ codigo: 'GUION_NO_VALIDO', mensaje: enGuion[0], detalles: enGuion.slice(0, 10).map((e) => ({ mensaje: e })) });
      }
      // ADR-027 (fase 4, entrega 2) · La voz nueva se paga: el equipo confirma el costo que ve antes de exportar (ADR-026).
      const { usd } = costoNarracionHistoria(dto.videoCorto.guion, c.documento as unknown as CursoDoc, idioma);
      if (dto.videoCorto.guion.voz === 'historia' && (dto.videoCorto.confirmaCostoUsd === undefined || Math.abs(dto.videoCorto.confirmaCostoUsd - usd) > 0.0001)) {
        throw new UnprocessableEntityException({ codigo: 'COSTO_SIN_CONFIRMAR', mensaje: `Confirma el costo de la voz nueva de la historia: US$ ${usd.toFixed(4)}`, costoUsd: usd });
      }
    }
    if (modoIdioma === 'mismo-paquete' && !kit) {
      const { traducidos, total } = textosEnIngles(c.documento);
      if (traducidos < total) {
        throw new UnprocessableEntityException({ codigo: 'TRADUCCION_INCOMPLETA', mensaje: `Faltan ${total - traducidos} textos en inglés: tradúcelos en Idiomas` });
      }
      const bilingues = erroresCurso(cursoBilingue(c.documento as unknown as Parameters<typeof cursoBilingue>[0]));
      if (bilingues.length) {
        throw new UnprocessableEntityException({ codigo: 'ESQUEMA_NO_VALIDO', mensaje: 'El curso bilingüe no cumple el esquema: corrígelo antes de exportar', detalles: bilingues.slice(0, 10).map((e) => ({ mensaje: e })) });
      }
    }
    // HU-2011 · La música del video: solo una pista de música aprobada de la organización.
    const piezaId = dto.musica?.piezaId ?? null;
    if (dto.musica && formato !== 'VIDEO' && !corto) throw new UnprocessableEntityException({ codigo: 'PIEZA_NO_APROBADA', mensaje: 'La música solo va en el video del curso y en el video corto' });
    if (piezaId && !(await this.bd.piezaAudio.findFirst({ where: { id: piezaId, organizacionId: c.organizacionId, tipo: 'MUSICA', estado: 'APROBADA' }, select: { id: true } }))) {
      throw new UnprocessableEntityException({ codigo: 'PIEZA_NO_APROBADA', mensaje: 'Elige una pista de música aprobada en Música y efectos' });
    }
    const musica = dto.musica ? { musica: { piezaId } } : {};
    let perfilLms: string = sinLms ? 'generico' : (dto.perfilLms ?? 'generico');
    if (kit && !dto.perfilLms) {
      const p = await this.bd.proyecto.findFirst({ where: { id: c.proyectoId }, select: { datosTecnicos: true } });
      perfilLms = perfilPropuesto(p?.datosTecnicos as Parameters<typeof perfilPropuesto>[0]).toLowerCase();
    }
    const exp = await this.bd.exportacion.create({
      data: {
        organizacionId: c.organizacionId, cursoId: c.id, versionCurso: c.version, formato, perfilLms, modoIdioma, incluirDiagnostico: sinLms || kit ? false : (dto.incluirDiagnostico ?? true), creadoPorId: u.id,
        ...(formato === 'VIDEO' && dto.musica ? { opciones: musica } : {}),
        ...(corto && dto.videoCorto ? { opciones: { ...musica, relacion: dto.videoCorto.relacion, guion: { ...(dto.videoCorto.guion.plantilla && dto.videoCorto.guion.plantilla !== 'libre' ? { plantilla: dto.videoCorto.guion.plantilla } : {}), ...(dto.videoCorto.guion.tonoMusica ? { tonoMusica: dto.videoCorto.guion.tonoMusica } : {}), titulo: dto.videoCorto.guion.titulo.trim(), gancho: dto.videoCorto.guion.gancho.trim(), cierre: dto.videoCorto.guion.cierre.trim(), escenas: dto.videoCorto.guion.escenas.map((e) => ({ pantallaId: e.pantallaId, rotulo: e.rotulo?.trim() || null, ...(e.narracion?.trim() ? { narracion: e.narracion.trim() } : {}) })), ...(dto.videoCorto.guion.voz === 'historia' ? { voz: 'historia' as const } : {}), ...(dto.videoCorto.guion.llamado ? { llamado: { texto: dto.videoCorto.guion.llamado.texto.trim(), ...(dto.videoCorto.guion.llamado.enlace?.trim() ? { enlace: dto.videoCorto.guion.llamado.enlace.trim() } : {}), posicion: dto.videoCorto.guion.llamado.posicion } } : {}) } } } : {}),
      },
    });
    await this.colas.encolar('export', { trabajoId: exp.id, organizacionId: c.organizacionId, tarea: TAREA_EXPORTAR });
    return this.dto(exp, null, null);
  }

  async listar(u: UsuarioSesion, cursoId: string): Promise<ExportacionDto[]> {
    await this.curso(u, cursoId);
    const lista = await this.bd.exportacion.findMany({ where: { cursoId }, orderBy: { creadoEn: 'desc' }, take: 50, include: { enlace: true } });
    const nombres = await this.nombres(lista);
    return lista.map((e) => this.dto(e, nombres.get(e.recursoId ?? '') ?? null, null));
  }

  async ver(u: UsuarioSesion, id: string): Promise<ExportacionDto> {
    const e = await this.bd.exportacion.findFirst({ where: { id, organizacionId: organizacionDe(u) }, include: { enlace: true } });
    if (!e) throw new NotFoundException('Exportación no encontrada');
    const r = e.estado === 'COMPLETADO' && e.recursoId
      ? await this.bd.recurso.findFirst({ where: { id: e.recursoId, organizacionId: e.organizacionId }, select: { claveS3: true, nombre: true } })
      : null;
    return this.dto(e, r?.nombre ?? null, r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : null);
  }

  private enlaceDto(x: EnlaceMaterial): EnlaceMaterialDto {
    return { token: x.token, aperturas: x.aperturas, creadoEn: x.creadoEn.toISOString() };
  }

  /** HU-2024 · La exportación de la organización que tiene exactamente ese archivo (SHA-256), para compartir un zip abierto a mano. */
  async porHuella(u: UsuarioSesion, huella: string): Promise<ExportacionDto> {
    const organizacionId = organizacionDe(u);
    const recursos = await this.bd.recurso.findMany({ where: { organizacionId, hash: huella.toLowerCase() }, select: { id: true }, take: 50 });
    const e = await this.bd.exportacion.findFirst({ where: { organizacionId, estado: 'COMPLETADO', recursoId: { in: recursos.map((r) => r.id) } }, orderBy: { creadoEn: 'desc' }, select: { id: true } });
    if (!e) throw new NotFoundException({ codigo: 'SIN_EXPORTACION', mensaje: 'Este zip no está en el historial de tu organización: expórtalo de nuevo desde Entrega y comparte ese.' });
    return this.ver(u, e.id);
  }

  /** HU-2024 · Crea el enlace público del paquete (o devuelve el que ya tiene). Queda en auditoría. */
  async compartir(u: UsuarioSesion, id: string): Promise<EnlaceMaterialDto> {
    const e = await this.bd.exportacion.findFirst({ where: { id, organizacionId: organizacionDe(u) }, include: { enlace: true } });
    if (!e) throw new NotFoundException('Exportación no encontrada');
    if (e.enlace) return this.enlaceDto(e.enlace);
    if (e.formato !== 'SCORM12' && e.formato !== 'HTML') throw new UnprocessableEntityException({ codigo: 'FORMATO_SIN_ENLACE', mensaje: 'Solo se comparten los paquetes SCORM 1.2 y HTML' });
    if (e.estado !== 'COMPLETADO' || !e.recursoId) throw new UnprocessableEntityException({ codigo: 'PAQUETE_SIN_TERMINAR', mensaje: 'El paquete todavía no está listo' });
    // SUP-365 · La prueba sin descarga tampoco reparte el paquete por un enlace.
    if (await this.sinDescarga(e.organizacionId)) throw new ForbiddenException({ codigo: 'PRUEBA_SIN_DESCARGA', mensaje: 'En tu prueba puedes ver la cápsula en la vista previa; para compartirla, suscríbete con este mismo correo.' });
    // Dos clics a la vez: gana el primero y los dos reciben el mismo enlace.
    await this.bd.enlaceMaterial.createMany({ data: [{ organizacionId: e.organizacionId, exportacionId: e.id, token: randomBytes(32).toString('base64url'), creadoPorId: u.id }], skipDuplicates: true });
    const enlace = await this.bd.enlaceMaterial.findUniqueOrThrow({ where: { exportacionId: e.id } });
    await this.bd.auditoria.create({ data: { organizacionId: e.organizacionId, usuarioId: u.id, accion: 'ENLACE_MATERIAL_CREADO', entidad: 'Exportacion', entidadId: e.id, datos: { cursoId: e.cursoId } } });
    return this.enlaceDto(enlace);
  }

  /** HU-2024 · Desactiva el enlace: la dirección deja de abrir para siempre; compartir otra vez crea una distinta. */
  async dejarDeCompartir(u: UsuarioSesion, id: string): Promise<void> {
    const e = await this.bd.exportacion.findFirst({ where: { id, organizacionId: organizacionDe(u) } });
    if (!e) throw new NotFoundException('Exportación no encontrada');
    const { count } = await this.bd.enlaceMaterial.deleteMany({ where: { exportacionId: id } });
    if (count) await this.bd.auditoria.create({ data: { organizacionId: e.organizacionId, usuarioId: u.id, accion: 'ENLACE_MATERIAL_BORRADO', entidad: 'Exportacion', entidadId: e.id, datos: { cursoId: e.cursoId } } });
  }

  /** HU-1815 · Las publicaciones del SCORM dinámico del curso (una por modo de idioma). */
  async publicaciones(u: UsuarioSesion, cursoId: string): Promise<PublicacionDinamicaDto[]> {
    await this.curso(u, cursoId);
    const lista = await this.bd.publicacionDinamica.findMany({ where: { cursoId }, orderBy: { creadoEn: 'asc' } });
    return lista.map((p) => this.publicacionDto(p));
  }

  /** HU-1815 · Desactiva o vuelve a activar una publicación; el envoltorio en el LMS no cambia. Queda en auditoría. */
  async cambiarPublicacion(u: UsuarioSesion, id: string, dto: PublicacionCambioDto): Promise<PublicacionDinamicaDto> {
    const p = await this.bd.publicacionDinamica.findFirst({ where: { id, organizacionId: organizacionDe(u) } });
    if (!p) throw new NotFoundException('Publicación no encontrada');
    const nueva = await this.bd.publicacionDinamica.update({ where: { id }, data: { activa: dto.activa } });
    await this.bd.auditoria.create({
      data: { organizacionId: p.organizacionId, usuarioId: u.id, accion: dto.activa ? 'PUBLICACION_ACTIVADA' : 'PUBLICACION_DESACTIVADA', entidad: 'Curso', entidadId: p.cursoId, datos: { publicacionId: id, modoIdioma: p.modoIdioma, versionCurso: p.versionCurso } },
    });
    return this.publicacionDto(nueva);
  }

  private publicacionDto(p: PublicacionDinamica): PublicacionDinamicaDto {
    return { id: p.id, modoIdioma: p.modoIdioma, versionCurso: p.versionCurso, activa: p.activa, servidor: urlServidorDinamico(p.token), actualizadoEn: p.actualizadoEn.toISOString() };
  }

  private async nombres(lista: Exportacion[]): Promise<Map<string, string>> {
    const ids = lista.map((e) => e.recursoId).filter((x): x is string => Boolean(x));
    if (!ids.length) return new Map();
    const filas = await this.bd.recurso.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } });
    return new Map(filas.map((r) => [r.id, r.nombre]));
  }

  private dto(e: Exportacion & { enlace?: EnlaceMaterial | null }, nombreArchivo: string | null, descargaUrl: string | null): ExportacionDto {
    return {
      id: e.id, cursoId: e.cursoId, formato: e.formato, perfilLms: e.perfilLms, modoIdioma: e.modoIdioma, versionCurso: e.versionCurso, estado: e.estado,
      bytes: e.bytes === null ? null : Number(e.bytes), informe: (e.informe as InformeExportacionDto | null) ?? null, motivo: e.motivo,
      nombreArchivo, descargaUrl, creadoEn: e.creadoEn.toISOString(), enlace: e.enlace ? this.enlaceDto(e.enlace) : null,
      ...(e.formato === 'VIDEO_CORTO' && (e.opciones as { relacion?: string } | null)?.relacion ? { relacion: (e.opciones as { relacion: string }).relacion } : {}),
    };
  }
}
