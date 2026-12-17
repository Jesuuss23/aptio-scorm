import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { type KitMarca, Prisma } from '@aptio/db';
import { avisosPersonajeKit, erroresPersonajeKit, normalizarPersonaje, type PersonajeKit, recursosPersonaje } from '@aptio/schema/personaje-kit';
import { type DireccionArte, direccionDesdeKit, erroresDireccion, erroresReferencias, normalizarDireccion, type ReferenciaEstilo } from '@aptio/schema/ilustraciones';
import { type Paleta, revisarPaleta, revisarPersonaje } from '@aptio/schema/marca';
import { createHash, randomUUID } from 'node:crypto';
import { sanearSvg } from '@aptio/almacen';
import { type DisenoPersonaje, disenoDe, erroresDiseno, svgPersonajeDiseno, TAREA_PERSONAJE } from '@aptio/schema/personaje-ia';
import { personajeBase, svgPersonajeBase } from '@aptio/schema/personajes-base';
import { VOCES_APTIO, type VozKit } from '@aptio/schema/voz';
import { erroresModoPersonaje, modoPersonajeDe, modoPersonajeEfectivo } from '@aptio/schema/modo-personaje';
import { animacionLista, type CuadrosPersonaje, cuadrosDeTomas } from '@aptio/schema/personaje-animado';
import { puedeUsarPersonaje } from '@aptio/schema/ficha-personaje';
import { type EscenaKit, erroresEscenas, escenasDe } from '@aptio/schema/escenas-kit';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import type { DireccionArteEntradaDto, EscenasKitEntradaDto, KitDto, KitEntradaDto, ModoPersonajeEntradaDto, NivelCalidadEntradaDto, PersonajeAnimadoDto, PersonajeClienteEntradaDto, PersonajeDto, PersonajeEntradaDto, ReferenciasEstiloEntradaDto } from './kit.dto.js';

/** Kit de marca del cliente (HU-0202). Cambiar la paleta no regenera contenido: el reproductor la aplica al mostrar (RN-02-1). */
@Injectable()
export class KitService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly almacenes: AlmacenService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  async ver(u: UsuarioSesion, clienteId: string): Promise<KitDto> {
    await this.cliente(u, clienteId);
    const kit = await this.bd.kitMarca.findUnique({ where: { clienteId } });
    if (!kit) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'El cliente todavía no tiene kit' });
    return this.aDto(kit);
  }

  async guardar(u: UsuarioSesion, clienteId: string, dto: KitEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    if (dto.logoRecursoId) await this.logoValido(organizacionId, clienteId, dto.logoRecursoId);
    const datos = {
      estilo: dto.estilo,
      paleta: { ...dto.paleta } as Prisma.InputJsonValue,
      tipografias: { ...dto.tipografias } as Prisma.InputJsonValue,
      logoRecursoId: dto.logoRecursoId ?? null,
      voces: JSON.parse(JSON.stringify(dto.voces)) as Prisma.InputJsonValue,
    };

    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true } });
    let kit: KitMarca;
    if (!actual) {
      if (dto.version !== 0) throw this.conflicto(0);
      try {
        kit = await this.bd.kitMarca.create({ data: { clienteId, ...datos } });
      } catch (e) {
        // Otra persona creó el kit al mismo tiempo.
        if ((e as { code?: string }).code === 'P2002') throw this.conflicto(1);
        throw e;
      }
    } else {
      // Bloqueo optimista (RN-02-3, CP-022): solo guarda si nadie cambió el kit desde que se leyó.
      const { count } = await this.bd.kitMarca.updateMany({
        where: { clienteId, version: dto.version },
        data: { ...datos, version: { increment: 1 } },
      });
      if (count === 0) throw this.conflicto(actual.version);
      kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    }
    const resultado = await this.aDto(kit);
    await this.bd.auditoria.create({
      data: {
        organizacionId, usuarioId: u.id, accion: 'KIT_GUARDADO', entidad: 'KitMarca', entidadId: kit.id,
        datos: { clienteId, version: kit.version, advertencias: resultado.advertencias.map((a) => a.codigo) },
      },
    });
    return resultado;
  }

  /**
   * Personaje del kit (HU-0203): revisa las capas del SVG ya saneado y guarda qué bocas tiene, cuáles faltan
   * y con cuál se reemplazan (CP-023). Sin las capas obligatorias no se puede usar. HU-1826 · Con `baseId` usa un
   * personaje del catálogo de Aptio: se guarda una copia saneada como recurso del cliente y pasa la misma revisión.
   */
  async guardarPersonaje(u: UsuarioSesion, clienteId: string, dto: PersonajeEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    if ([dto.recursoId, dto.baseId, dto.diseno].filter(Boolean).length !== 1) {
      throw new UnprocessableEntityException({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'Indica el SVG subido, un personaje base o un personaje armado con piezas, uno de los tres' });
    }
    // HU-1827 · El diseño con piezas: las mismas reglas que valida la IA; el pedido de IA-25, si viene, es de este cliente.
    let diseno: DisenoPersonaje | undefined;
    let generadoConIa = false;
    if (dto.diseno) {
      const errores = erroresDiseno(dto.diseno as unknown as DisenoPersonaje);
      if (errores.length) throw new UnprocessableEntityException({ codigo: 'DISENO_NO_VALIDO', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
      diseno = disenoDe(dto.diseno as unknown as DisenoPersonaje);
      if (dto.trabajoId) {
        const t = await this.bd.trabajoIA.findFirst({
          where: { id: dto.trabajoId, organizacionId, tarea: TAREA_PERSONAJE, AND: [{ resultado: { path: ['tipo'], equals: 'personaje' } }, { resultado: { path: ['clienteId'], equals: clienteId } }] },
          select: { id: true },
        });
        if (!t) throw new UnprocessableEntityException({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'El pedido de personajes no es de este cliente' });
        generadoConIa = true;
      }
    }
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de subir el personaje' });
    if (actual.version !== dto.version) throw this.conflicto(actual.version);
    const base = dto.baseId ? personajeBase(dto.baseId) : undefined;
    const recursoId = base
      ? await this.recursoPersonaje(u, organizacionId, clienteId, svgPersonajeBase(base.id)!, `${base.id}.svg`, { personajeBase: base.id })
      : diseno
        ? await this.recursoPersonaje(u, organizacionId, clienteId, svgPersonajeDiseno(diseno), 'personaje-ia.svg', { personajeDiseno: diseno as unknown as Prisma.InputJsonValue, ...(generadoConIa ? { generadoConIa: true, trabajoIAId: dto.trabajoId! } : {}) })
        : dto.recursoId!;
    const recurso = await this.bd.recurso.findFirst({ where: { id: recursoId, organizacionId, clienteId } });
    const svg = (recurso?.metadatos as { svg?: { ids: string[]; viewBox: string | null; eliminados: string[] } } | null)?.svg;
    if (!recurso || recurso.tipo !== 'SVG' || !svg) {
      throw new UnprocessableEntityException({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'El personaje debe ser un SVG subido para este cliente' });
    }
    const revision = revisarPersonaje({ ids: svg.ids, viewBox: svg.viewBox, bytes: Number(recurso.bytes) });
    if (revision.errores.length) {
      throw new UnprocessableEntityException({
        codigo: 'PERSONAJE_INCOMPLETO',
        mensaje: 'Al personaje le faltan capas obligatorias. Revísalo con docs/diseno/personaje/validar-personaje.mjs',
        detalles: revision.errores.map((error) => ({ error })),
      });
    }
    const personaje: Omit<PersonajeDto, 'url'> = {
      recursoId: recurso.id,
      nombre: dto.nombre.trim() || base?.nombre || diseno?.nombre || 'Personaje',
      ...(base ? { baseId: base.id } : {}),
      ...(diseno ? { diseno: diseno as unknown as NonNullable<PersonajeDto['diseno']>, ...(generadoConIa ? { generadoConIa: true } : {}) } : {}),
      bocasDisponibles: revision.bocasDisponibles,
      bocasFaltantes: revision.bocasFaltantes,
      reemplazos: revision.reemplazos as Record<string, string>,
      poses: revision.poses,
      articulado: revision.articulado,
      avisos: revision.avisos,
      eliminadosAlSanear: svg.eliminados,
    };
    const { count } = await this.bd.kitMarca.updateMany({
      where: { clienteId, version: dto.version },
      data: { personaje: personaje as unknown as Prisma.InputJsonValue, version: { increment: 1 } },
    });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: {
        organizacionId, usuarioId: u.id, accion: 'PERSONAJE_GUARDADO', entidad: 'KitMarca', entidadId: kit.id,
        datos: { clienteId, recursoId: recurso.id, bocasFaltantes: revision.bocasFaltantes, eliminadosAlSanear: svg.eliminados, ...(base ? { baseId: base.id } : {}), ...(diseno ? { diseno: true, generadoConIa, ...(dto.trabajoId ? { trabajoId: dto.trabajoId } : {}) } : {}) },
      },
    });
    return this.aDto(kit);
  }

  /**
   * HU-1808 (ADR-018, SUP-379) · Guarda la dirección de arte del cliente; la heredan sus cursos siguientes. null la
   * borra y los cursos vuelven a la derivada del estilo. No cambia las imágenes ya hechas: un curso que quiera la nueva
   * dirección rehace sus ilustraciones (ADR-018).
   */
  async guardarDireccion(u: UsuarioSesion, clienteId: string, dto: DireccionArteEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de guardar la dirección de arte' });
    let direccion: DireccionArte | null = null;
    if (dto.direccion) {
      const errores = erroresDireccion(dto.direccion);
      if (errores.length) throw new UnprocessableEntityException({ codigo: 'DIRECCION_NO_VALIDA', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
      direccion = normalizarDireccion(dto.direccion as DireccionArte);
    }
    const { count } = await this.bd.kitMarca.updateMany({
      where: { clienteId, version: dto.version },
      data: { direccionArte: direccion ? (direccion as unknown as Prisma.InputJsonValue) : Prisma.DbNull, version: { increment: 1 } },
    });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'DIRECCION_ARTE_GUARDADA', entidad: 'KitMarca', entidadId: kit.id, datos: { clienteId, version: kit.version, borrada: !direccion } },
    });
    return this.aDto(kit);
  }

  /**
   * HU-2001 (ADR-026) · Guarda el nivel de calidad del cliente; lo heredan sus cursos que no tienen uno propio. No
   * cambia lo ya generado: aplica a las tareas que se encolen después.
   */
  async guardarNivelCalidad(u: UsuarioSesion, clienteId: string, dto: NivelCalidadEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true, nivelCalidad: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de elegir el nivel de calidad' });
    const { count } = await this.bd.kitMarca.updateMany({ where: { clienteId, version: dto.version }, data: { nivelCalidad: dto.nivel, version: { increment: 1 } } });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'NIVEL_CALIDAD_GUARDADO', entidad: 'KitMarca', entidadId: kit.id, datos: { clienteId, anterior: actual.nivelCalidad, nivel: dto.nivel, version: kit.version } },
    });
    return this.aDto(kit);
  }

  /**
   * ADR-027 · Guarda el modo del personaje: narrador animado o el personaje del cliente en video a pantalla completa, y
   * dónde va el contenido sobre el clip. El personaje del cliente pide su ficha aprobada (HU-2013).
   */
  async guardarModoPersonaje(u: UsuarioSesion, clienteId: string, dto: ModoPersonajeEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true, modoPersonaje: true, personajeCliente: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de elegir el modo del personaje' });
    const pc = actual.personajeCliente as PersonajeKit | null;
    // ADR-031 · Sin `fondo`, se conserva el guardado (o el de por defecto: solo el personaje).
    const modo = { modo: dto.modo, zona: dto.zona, fondo: dto.fondo ?? modoPersonajeDe(actual.modoPersonaje).fondo };
    const aprobada = Boolean(pc && puedeUsarPersonaje(pc));
    const lista = aprobada && modo.modo === 'animado' ? animacionLista(await this.cuadrosAnimados(clienteId)) : false;
    const errores = erroresModoPersonaje(modo, aprobada, lista);
    if (errores.length) throw new ConflictException({ codigo: aprobada && modo.modo === 'animado' ? 'SIN_ANIMACION' : 'SIN_FICHA_APROBADA', mensaje: errores[0], detalles: errores.map((error) => ({ error })) });
    const { count } = await this.bd.kitMarca.updateMany({ where: { clienteId, version: dto.version }, data: { modoPersonaje: modo, version: { increment: 1 } } });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'MODO_PERSONAJE_GUARDADO', entidad: 'KitMarca', entidadId: kit.id, datos: { clienteId, anterior: modoPersonajeDe(actual.modoPersonaje), ...modo, version: kit.version } },
    });
    return this.aDto(kit);
  }

  /**
   * ADR-028 · Guarda las escenas del kit: hasta 3 imágenes de la biblioteca del cliente que van de fondo en las
   * pantallas, alternándose, con la zona del contenido y el lado del narrador. No cambia los paquetes ya exportados.
   */
  async guardarEscenas(u: UsuarioSesion, clienteId: string, dto: EscenasKitEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de guardar las escenas' });
    const escenas: EscenaKit[] = dto.escenas.map((e) => ({ id: e.id, nombre: e.nombre.trim(), recursoId: e.recursoId, zona: { x: e.zona.x, y: e.zona.y, ancho: e.zona.ancho, alto: e.zona.alto }, personaje: e.personaje, licencia: e.licencia.trim() }));
    const errores = erroresEscenas(escenas);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'ESCENAS_NO_VALIDAS', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
    const ids = escenas.map((e) => e.recursoId);
    const imagenes = ids.length ? await this.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId, clienteId, tipo: 'IMAGEN' }, select: { id: true } }) : [];
    if (imagenes.length !== ids.length) {
      throw new UnprocessableEntityException({ codigo: 'ESCENAS_NO_VALIDAS', mensaje: 'Cada escena debe ser una imagen de la biblioteca de este cliente' });
    }
    const { count } = await this.bd.kitMarca.updateMany({ where: { clienteId, version: dto.version }, data: { escenas: escenas as unknown as Prisma.InputJsonValue, version: { increment: 1 } } });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'ESCENAS_KIT_GUARDADAS', entidad: 'KitMarca', entidadId: kit.id, datos: { clienteId, total: escenas.length, version: kit.version } },
    });
    return this.aDto(kit);
  }

  /**
   * HU-2004 (ADR-025) · Guarda las referencias de estilo que Nano Banana Pro recibe con cada ilustración: imágenes de la
   * biblioteca del cliente, cada una con su licencia (ADR-010), y hasta 3 activas. No cambia lo ya generado.
   */
  async guardarReferencias(u: UsuarioSesion, clienteId: string, dto: ReferenciasEstiloEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de guardar las referencias de estilo' });
    const errores = erroresReferencias(dto.referencias);
    if (errores.length) throw new UnprocessableEntityException({ codigo: 'REFERENCIAS_NO_VALIDAS', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
    const ids = dto.referencias.map((r) => r.recursoId);
    const imagenes = ids.length ? await this.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId, clienteId, tipo: 'IMAGEN' }, select: { id: true } }) : [];
    if (imagenes.length !== new Set(ids).size) {
      throw new UnprocessableEntityException({ codigo: 'REFERENCIAS_NO_VALIDAS', mensaje: 'Cada referencia debe ser una imagen de la biblioteca de este cliente' });
    }
    const referencias: ReferenciaEstilo[] = dto.referencias.map((r) => ({ recursoId: r.recursoId, origen: r.origen, licencia: r.licencia.trim(), activa: r.activa }));
    const { count } = await this.bd.kitMarca.updateMany({
      where: { clienteId, version: dto.version },
      data: { referenciasEstilo: referencias as unknown as Prisma.InputJsonValue, version: { increment: 1 } },
    });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'REFERENCIAS_ESTILO_GUARDADAS', entidad: 'KitMarca', entidadId: kit.id, datos: { clienteId, total: referencias.length, activas: referencias.filter((r) => r.activa).length, version: kit.version } },
    });
    return this.aDto(kit);
  }

  /**
   * HU-2012 (ADR-025) · Guarda el personaje propio del cliente (o lo quita con null). Sin titular y licencia, o basado en
   * una persona real sin su consentimiento, responde 422 PERSONAJE_NO_VALIDO; las imágenes y los documentos deben ser de
   * la biblioteca de este cliente. Al guardar, la ficha vuelve a no aprobada (HU-2013). Con licencia de stock, avisa.
   */
  async guardarPersonajeCliente(u: UsuarioSesion, clienteId: string, dto: PersonajeClienteEntradaDto): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de guardar el personaje del cliente' });
    let personaje: PersonajeKit | null = null;
    if (dto.personaje) {
      const errores = erroresPersonajeKit(dto.personaje);
      if (errores.length) throw new UnprocessableEntityException({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: errores[0], detalles: errores.map((mensaje) => ({ mensaje })) });
      personaje = normalizarPersonaje(dto.personaje as unknown as PersonajeKit);
      const { imagenes, documentos } = recursosPersonaje(personaje);
      const ids = [...new Set([...imagenes, ...documentos])];
      const propios = await this.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId, clienteId }, select: { id: true, tipo: true } });
      const tipo = new Map(propios.map((r) => [r.id, r.tipo]));
      if (imagenes.some((id) => tipo.get(id) !== 'IMAGEN') || documentos.some((id) => !tipo.has(id))) {
        throw new UnprocessableEntityException({ codigo: 'PERSONAJE_NO_VALIDO', mensaje: 'Las imágenes y los documentos del personaje deben estar en la biblioteca de este cliente' });
      }
    }
    const { count } = await this.bd.kitMarca.updateMany({
      where: { clienteId, version: dto.version },
      data: { personajeCliente: personaje ? (personaje as unknown as Prisma.InputJsonValue) : Prisma.DbNull, version: { increment: 1 } },
    });
    if (count === 0) throw this.conflicto(actual.version);
    // HU-2013 · El personaje cambió: sus fichas anteriores ya no valen y hay que generar y aprobar otra.
    await this.bd.fichaPersonaje.updateMany({ where: { clienteId, estado: { not: 'REEMPLAZADA' } }, data: { estado: 'REEMPLAZADA' } });
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({
      data: {
        organizacionId, usuarioId: u.id, accion: personaje ? 'PERSONAJE_CLIENTE_GUARDADO' : 'PERSONAJE_CLIENTE_QUITADO', entidad: 'KitMarca', entidadId: kit.id,
        datos: { clienteId, version: kit.version, ...(personaje ? { nombre: personaje.nombre, licencia: personaje.derechos.licencia, personaReal: personaje.derechos.basadoEnPersonaReal, imagenes: personaje.referencias.length } : {}) },
      },
    });
    return this.aDto(kit);
  }

  /** El personaje del cliente con las URL de sus imágenes. */
  private async personajeClienteDto(v: unknown): Promise<KitDto['personajeCliente']> {
    if (!v || typeof v !== 'object') return null;
    const p = v as PersonajeKit;
    const ids = [...p.referencias.map((r) => r.recursoId), ...(p.escenarioRecursoId ? [p.escenarioRecursoId] : [])];
    const recursos = await this.bd.recurso.findMany({ where: { id: { in: ids } }, select: { id: true, claveS3: true, nombre: true } });
    const url = async (id: string) => { const r = recursos.find((x) => x.id === id); return r ? await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) : undefined; };
    const escenarioUrl = p.escenarioRecursoId ? await url(p.escenarioRecursoId) : undefined;
    return {
      ...p,
      referencias: await Promise.all(p.referencias.map(async (r) => { const u = await url(r.recursoId); return u ? { ...r, url: u } : r; })),
      ...(escenarioUrl ? { escenarioUrl } : {}),
      avisos: avisosPersonajeKit(p),
    } as KitDto['personajeCliente'];
  }

  /**
   * HU-2016 (ADR-025) · Pone una voz diseñada LISTA (ya probada en Eleven v4) como voz principal del idioma en el kit. Si
   * el idioma ya usaba Eleven v4 conserva su respaldo, su último recurso y sus velocidades; si no, toma los de Aptio.
   */
  async usarVozDisenada(u: UsuarioSesion, clienteId: string, vozId: string, idioma: 'es' | 'en', version: number): Promise<KitDto> {
    const organizacionId = await this.cliente(u, clienteId);
    const voz = await this.bd.vozDisenada.findFirst({ where: { id: vozId, clienteId } });
    if (!voz) throw new NotFoundException('Voz no encontrada');
    if (voz.estado !== 'LISTA' || !voz.voiceId) throw new ConflictException({ codigo: 'VOZ_NO_LISTA', mensaje: 'Solo se usa una voz diseñada que ya pasó la prueba en Eleven v4' });
    const actual = await this.bd.kitMarca.findUnique({ where: { clienteId }, select: { version: true, voces: true } });
    if (!actual) throw new NotFoundException({ codigo: 'SIN_KIT', mensaje: 'Crea el kit antes de elegir la voz' });
    const voces = { ...((actual.voces ?? {}) as unknown as Record<string, VozKit>) };
    const previa = voces[idioma];
    const base = previa?.proveedor === 'eleven-v4'
      ? previa
      : { respaldo: VOCES_APTIO.respaldo.id, ultimoRecurso: VOCES_APTIO.ultimoRecurso.id, velocidad: VOCES_APTIO.velocidadCursos, velocidadVideos: VOCES_APTIO.velocidadVideos };
    voces[idioma] = { ...base, proveedor: 'eleven-v4', voz: voz.voiceId, nombre: voz.nombre };
    const { count } = await this.bd.kitMarca.updateMany({ where: { clienteId, version }, data: { voces: voces as unknown as Prisma.InputJsonValue, version: { increment: 1 } } });
    if (count === 0) throw this.conflicto(actual.version);
    const kit = await this.bd.kitMarca.findUniqueOrThrow({ where: { clienteId } });
    await this.bd.auditoria.create({ data: { organizacionId, usuarioId: u.id, accion: 'VOZ_DISENADA_USADA', entidad: 'KitMarca', entidadId: kit.id, datos: { clienteId, vozDisenadaId: voz.id, idioma, voz: voz.voiceId, nombre: voz.nombre, version: kit.version } } });
    return this.aDto(kit);
  }

  private conflicto(versionActual: number) {
    return new ConflictException({
      codigo: 'KIT_DESACTUALIZADO',
      mensaje: 'Otra persona guardó el kit mientras lo editabas. Recarga para ver sus cambios.',
      detalles: [{ versionActual }],
    });
  }

  /** Organización del cliente; 404 si es de otra organización. */
  private async cliente(u: UsuarioSesion, clienteId: string): Promise<string> {
    const organizacionId = organizacionDe(u);
    const c = await this.bd.cliente.findFirst({ where: { id: clienteId, organizacionId }, select: { id: true } });
    if (!c) throw new NotFoundException('Cliente no encontrado');
    return organizacionId;
  }

  /**
   * HU-1826 · Copia saneada del personaje base como recurso del cliente (el mismo camino que un SVG subido). HU-1827:
   * también el armado con piezas. El dibujo son piezas propias de Aptio (BIBLIOTECA); si las eligió la IA, los
   * metadatos lo marcan (`generadoConIa`, `trabajoIAId`) para la trazabilidad.
   */
  private async recursoPersonaje(u: UsuarioSesion, organizacionId: string, clienteId: string, svgOriginal: string, nombre: string, extra: Record<string, Prisma.InputJsonValue>): Promise<string> {
    const saneado = sanearSvg(svgOriginal);
    const id = randomUUID();
    const claveS3 = `org/${organizacionId}/${clienteId}/${id}`;
    await this.almacenes.almacen.subir(claveS3, saneado.svg, 'image/svg+xml');
    const r = await this.bd.recurso.create({
      data: {
        id, organizacionId, clienteId, tipo: 'SVG', origen: 'BIBLIOTECA', claveS3, mime: 'image/svg+xml',
        bytes: BigInt(Buffer.byteLength(saneado.svg)), hash: createHash('sha256').update(saneado.svg).digest('hex'), nombre,
        metadatos: { svg: { eliminados: saneado.eliminados, ids: saneado.ids, viewBox: saneado.viewBox }, ...extra },
      },
    });
    await this.bd.auditoria.create({
      data: { organizacionId, usuarioId: u.id, accion: 'RECURSO_SUBIDO', entidad: 'Recurso', entidadId: r.id, datos: { nombre: r.nombre, mime: r.mime, origen: r.origen } },
    });
    return r.id;
  }

  private async logoValido(organizacionId: string, clienteId: string, recursoId: string): Promise<void> {
    const r = await this.bd.recurso.findFirst({ where: { id: recursoId, organizacionId, clienteId }, select: { tipo: true } });
    if (!r || r.tipo !== 'IMAGEN') {
      throw new UnprocessableEntityException({ codigo: 'LOGO_NO_VALIDO', mensaje: 'El logo debe ser una imagen subida para este cliente' });
    }
  }

  private async personajeDto(p: Omit<PersonajeDto, 'url'> | null): Promise<PersonajeDto | null> {
    if (!p?.recursoId) return null;
    const svg = await this.bd.recurso.findUnique({ where: { id: p.recursoId }, select: { claveS3: true, nombre: true } });
    return svg ? { ...p, url: await this.almacenes.almacen.urlDescarga(svg.claveS3, svg.nombre) } : p;
  }

  /** ADR-028 · Escenas con la URL de su imagen, para el kit y el reproductor de la vista previa. */
  private async escenasDto(v: unknown): Promise<KitDto['escenas']> {
    const escenas = escenasDe(v);
    if (!escenas.length) return [];
    const recursos = await this.bd.recurso.findMany({ where: { id: { in: escenas.map((e) => e.recursoId) } }, select: { id: true, claveS3: true, nombre: true } });
    const porId = new Map(recursos.map((r) => [r.id, r]));
    return Promise.all(escenas.map(async (e) => {
      const rec = porId.get(e.recursoId);
      return rec ? { ...e, url: await this.almacenes.almacen.urlDescarga(rec.claveS3, rec.nombre) } : e;
    }));
  }

  /** Referencias con la URL de su imagen para la vista previa del kit. */
  private async referenciasDto(v: unknown): Promise<KitDto['referenciasEstilo']> {
    const refs = Array.isArray(v) ? (v as ReferenciaEstilo[]) : [];
    if (!refs.length) return [];
    const recursos = await this.bd.recurso.findMany({ where: { id: { in: refs.map((r) => r.recursoId) } }, select: { id: true, claveS3: true, nombre: true } });
    const porId = new Map(recursos.map((r) => [r.id, r]));
    return Promise.all(refs.map(async (r) => {
      const rec = porId.get(r.recursoId);
      return rec ? { ...r, nombre: rec.nombre, url: await this.almacenes.almacen.urlDescarga(rec.claveS3, rec.nombre) } : r;
    }));
  }

  /** ADR-032 · Los cuadros listos (su recurso) del personaje animado: tomas `anim_*` de la ficha aprobada del cliente. */
  private async cuadrosAnimados(clienteId: string): Promise<CuadrosPersonaje> {
    return cuadrosDeTomas(await this.bd.fichaPersonajeToma.findMany({ where: { ficha: { clienteId, estado: 'APROBADA' }, toma: { startsWith: 'anim_' } }, select: { toma: true, estado: true, recursoId: true } }));
  }

  private async personajeAnimadoDto(clienteId: string, cuadros: CuadrosPersonaje): Promise<PersonajeAnimadoDto | null> {
    const ids = Object.values(cuadros);
    if (!ids.length) return null;
    const recursos = await this.bd.recurso.findMany({ where: { id: { in: ids }, clienteId }, select: { id: true, claveS3: true, nombre: true } });
    const porId = new Map(recursos.map((r) => [r.id, r]));
    return {
      lista: animacionLista(cuadros),
      cuadros: await Promise.all(Object.entries(cuadros).map(async ([cuadro, recursoId]) => {
        const rec = porId.get(recursoId);
        return { cuadro, recursoId, ...(rec ? { url: await this.almacenes.almacen.urlDescarga(rec.claveS3, rec.nombre) } : {}) };
      })),
    };
  }

  private async aDto(k: KitMarca): Promise<KitDto> {
    const paleta = k.paleta as unknown as Paleta;
    const { textoFondo, cumpleAA, advertencias } = revisarPaleta(paleta);
    let logoUrl: string | undefined;
    if (k.logoRecursoId) {
      const logo = await this.bd.recurso.findUnique({ where: { id: k.logoRecursoId }, select: { claveS3: true, nombre: true } });
      if (logo) logoUrl = await this.almacenes.almacen.urlDescarga(logo.claveS3, logo.nombre);
    }
    const aprobada = puedeUsarPersonaje(k.personajeCliente as PersonajeKit | null);
    const cuadros = aprobada ? await this.cuadrosAnimados(k.clienteId) : {};
    return {
      id: k.id,
      clienteId: k.clienteId,
      estilo: k.estilo,
      paleta,
      tipografias: k.tipografias as unknown as KitDto['tipografias'],
      logoRecursoId: k.logoRecursoId,
      ...(logoUrl ? { logoUrl } : {}),
      personaje: await this.personajeDto(k.personaje as Omit<PersonajeDto, 'url'> | null),
      voces: k.voces as unknown as KitDto['voces'],
      direccionArte: (k.direccionArte as unknown as KitDto['direccionArte']) ?? null,
      direccionSugerida: direccionDesdeKit(k),
      nivelCalidad: k.nivelCalidad,
      referenciasEstilo: await this.referenciasDto(k.referenciasEstilo),
      personajeCliente: await this.personajeClienteDto(k.personajeCliente),
      modoPersonaje: modoPersonajeEfectivo(k.modoPersonaje, aprobada, animacionLista(cuadros)),
      personajeAnimado: await this.personajeAnimadoDto(k.clienteId, cuadros),
      escenas: await this.escenasDto(k.escenas),
      version: k.version,
      actualizadoEn: k.actualizadoEn.toISOString(),
      contraste: { textoFondo, cumpleAA },
      advertencias,
    };
  }
}

