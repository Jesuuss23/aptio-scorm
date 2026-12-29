/**
 * SUP-365 · Usuarios de prueba. El superadmin invita un correo con cualquier rol de organización: en una transacción se
 * crean la organización de prueba, un cliente de ejemplo, el usuario invitado (el revisor queda ligado a ese cliente),
 * un proyecto LOTO listo para generar y la fila de la prueba. La invitación vale 72 horas (como la bienvenida de una
 * suscripción). La cuota, la solo lectura al vencer y el bloqueo de la descarga viven en `CuotasService`,
 * `GuardaSuspension` y `ExportacionesService`; los recordatorios y el paso a VENCIDA, en el worker.
 */
import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { estadoPrueba, nombreOrganizacionPrueba, pruebaVencida, diasRestantes, validarExtension, validarInvitacionPrueba, venceEnDesde } from '@aptio/schema/pruebas';
import { slugOrganizacion } from '@aptio/schema/suscripciones';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { AuthService } from '../auth/auth.service.js';
import { nuevoToken, VIGENCIA_BIENVENIDA_MS } from '../auth/tokens.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { RUTA_PLANES_PRUEBA } from '../comun/guarda-suspension.js';
import { CorreoService } from '../correo/correo.service.js';
import type { PruebaDto, PruebaOrgDto, PruebasDto } from './pruebas.dto.js';

const noValido = (errores: { campo: string; mensaje: string }[]) => new UnprocessableEntityException({ codigo: 'NO_VALIDO', mensaje: errores.map((e) => e.mensaje).join('. '), detalles: errores });

/** Los datos de ejemplo con que entra el invitado: un cliente y el proyecto del caso LOTO con su tema listo para generar. */
export const CLIENTE_PRUEBA = { nombre: 'Cliente de ejemplo · Minería', lmsHabitual: 'Moodle 4.5', notas: 'Cliente de ejemplo de la prueba: puedes cambiarlo o crear los tuyos.' } as const;
export const PROYECTO_PRUEBA = {
  nombre: 'Bloqueo y etiquetado (LOTO)', publico: 'Operarios y técnicos de mantenimiento', tono: 'Cercano y directo', pantallasObjetivo: 10,
  tema: 'Bloqueo y etiquetado de energías peligrosas (LOTO): por qué se aplica, quién está autorizado, los pasos para aislar y bloquear cada energía, cómo verificar la energía cero y cómo retirar los candados al terminar.',
} as const;

type FilaPrueba = Awaited<ReturnType<PruebasService['filas']>>[number];

@Injectable()
export class PruebasService {
  constructor(private readonly baseDatos: BaseDatosService, private readonly auth: AuthService, private readonly correo: CorreoService) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  private filas(where: { id?: string } = {}) {
    return this.bd.pruebaGratuita.findMany({
      where, orderBy: { creadoEn: 'desc' },
      include: { organizacion: { select: { nombre: true, _count: { select: { consumosCapsulas: true } }, usuarios: { select: { email: true, nombre: true, hashClave: true } } } } },
    });
  }

  private dto(p: FilaPrueba, ahora: Date): PruebaDto {
    const u = p.organizacion.usuarios.find((x) => x.email === p.correo);
    const estado = p.estado === 'ACTIVA' && pruebaVencida(p, ahora) ? 'VENCIDA' : p.estado;
    return {
      id: p.id, organizacionId: p.organizacionId, organizacion: p.organizacion.nombre, correo: p.correo, nombre: u?.nombre ?? '', rol: p.rol as PruebaDto['rol'], dias: p.dias,
      capsulas: p.capsulas, usadas: p.organizacion._count.consumosCapsulas, permiteDescarga: p.permiteDescarga, estado, diasRestantes: estado === 'ACTIVA' ? diasRestantes(p.venceEn, ahora) : 0,
      iniciaEn: p.iniciaEn.toISOString(), venceEn: p.venceEn.toISOString(), ingreso: !!u?.hashClave,
    };
  }

  /** `GET /ventas/pruebas`: las pruebas, la más nueva primero, con lo usado y si el invitado ya entró. */
  async listar(ahora = new Date()): Promise<PruebasDto> {
    return { pruebas: (await this.filas()).map((p) => this.dto(p, ahora)) };
  }

  /** `POST /ventas/pruebas`: crea la organización de prueba con sus datos de ejemplo y envía la invitación. */
  async invitar(u: UsuarioSesion, entrada: unknown, ahora = new Date()): Promise<PruebaDto> {
    const v = validarInvitacionPrueba(entrada);
    if (!v.ok) throw noValido(v.errores);
    const d = v.datos;
    if (await this.bd.usuario.findUnique({ where: { email: d.correo }, select: { id: true } })) {
      throw new ConflictException({ codigo: 'CORREO_EN_USO', mensaje: 'Ese correo ya tiene una cuenta en Aptio SCORM' });
    }
    const { token, hashToken } = nuevoToken();
    const id = await this.bd.$transaction(async (tx) => {
      const sufijo = Math.random().toString(36).slice(2, 10);
      const org = await tx.organizacion.create({ data: { nombre: nombreOrganizacionPrueba(d.empresa), slug: slugOrganizacion(`prueba ${d.empresa}`, sufijo) } });
      const cliente = await tx.cliente.create({ data: { organizacionId: org.id, nombre: CLIENTE_PRUEBA.nombre, lmsHabitual: CLIENTE_PRUEBA.lmsHabitual, idiomas: ['es'], notas: CLIENTE_PRUEBA.notas } });
      const usuario = await tx.usuario.create({
        data: { email: d.correo, nombre: d.nombre, rol: d.rol, organizacionId: org.id, clienteId: d.rol === 'REVISOR_CLIENTE' ? cliente.id : null },
      });
      await tx.tokenAcceso.create({ data: { usuarioId: usuario.id, tipo: 'INVITACION', hashToken, expira: new Date(ahora.getTime() + VIGENCIA_BIENVENIDA_MS) } });
      await tx.proyecto.create({
        data: {
          organizacionId: org.id, clienteId: cliente.id, creadoPorId: usuario.id, nombre: PROYECTO_PRUEBA.nombre, idiomas: ['es'], publico: PROYECTO_PRUEBA.publico, tono: PROYECTO_PRUEBA.tono,
          pantallasObjetivo: PROYECTO_PRUEBA.pantallasObjetivo, materiales: { create: { tipo: 'TEMA', tema: PROYECTO_PRUEBA.tema, estado: 'listo' } },
        },
      });
      const prueba = await tx.pruebaGratuita.create({
        data: { organizacionId: org.id, correo: d.correo, rol: d.rol, dias: d.dias, capsulas: d.capsulas, permiteDescarga: d.permiteDescarga, iniciaEn: ahora, venceEn: venceEnDesde(ahora, d.dias), invitadoPorId: u.id },
      });
      await tx.auditoria.create({ data: { organizacionId: org.id, usuarioId: u.id, accion: 'PRUEBA_CREADA', entidad: 'PruebaGratuita', entidadId: prueba.id, datos: { correo: d.correo, rol: d.rol, dias: d.dias, capsulas: d.capsulas, permiteDescarga: d.permiteDescarga } } });
      return prueba.id;
    });
    const cupo = d.capsulas === 0 ? 'para recorrer el ejemplo' : `con ${d.capsulas === 1 ? '1 cápsula propia' : `${d.capsulas} cápsulas propias`}`;
    const url = this.auth.enlace(token);
    await this.correo.enviar({
      para: d.correo,
      asunto: 'Tu prueba de Aptio SCORM está lista',
      texto: `Hola ${d.nombre}:\n\nTe invitamos a probar Aptio SCORM durante ${d.dias} ${d.dias === 1 ? 'día' : 'días'}, ${cupo}. Ya tienes un cliente y un proyecto de ejemplo listos para generar.\n\nCrea tu clave con este enlace (vale 72 horas y un solo uso):\n${url}\n\nSi te gusta, al suscribirte con este mismo correo sigues en tu cuenta con todo lo que hiciste.`,
      enlaces: [{ texto: 'Crear mi clave', url }],
    });
    return this.dto((await this.filas({ id }))[0]!, ahora);
  }

  /** `POST /ventas/pruebas/{id}/extender`: suma días (desde hoy si ya venció) y vuelve a habilitar los recordatorios. */
  async extender(u: UsuarioSesion, id: string, entrada: unknown, ahora = new Date()): Promise<PruebaDto> {
    const v = validarExtension(entrada);
    if (!v.ok) throw noValido(v.errores);
    const p = await this.bd.pruebaGratuita.findUnique({ where: { id } });
    if (!p) throw new NotFoundException({ codigo: 'NO_ENCONTRADO', mensaje: 'La prueba no existe' });
    if (p.estado === 'CONVERTIDA') throw new UnprocessableEntityException({ codigo: 'PRUEBA_CONVERTIDA', mensaje: 'Esa organización ya se suscribió: no hay prueba que extender' });
    const desde = Math.max(p.venceEn.getTime(), ahora.getTime());
    const venceEn = new Date(desde + v.dias * 86_400_000);
    await this.bd.$transaction([
      this.bd.pruebaGratuita.update({ where: { id }, data: { venceEn, dias: p.dias + v.dias, estado: 'ACTIVA', aviso3DiasEn: null, aviso1DiaEn: null } }),
      this.bd.auditoria.create({ data: { organizacionId: p.organizacionId, usuarioId: u.id, accion: 'PRUEBA_EXTENDIDA', entidad: 'PruebaGratuita', entidadId: id, datos: { dias: v.dias, venceEn: venceEn.toISOString() } } }),
    ]);
    return this.dto((await this.filas({ id }))[0]!, ahora);
  }

  /** `GET /organizacion/prueba`: el medidor de la prueba para el equipo; null si la organización no es de prueba o ya se suscribió. */
  async estadoOrg(u: UsuarioSesion, ahora = new Date()): Promise<PruebaOrgDto> {
    if (!u.organizacionId) return { prueba: null };
    const p = await this.bd.pruebaGratuita.findUnique({ where: { organizacionId: u.organizacionId } });
    if (!p || p.estado === 'CONVERTIDA') return { prueba: null };
    const usadas = await this.bd.consumoCapsula.count({ where: { organizacionId: u.organizacionId } });
    return { prueba: { ...estadoPrueba(p, usadas, ahora), planes: RUTA_PLANES_PRUEBA } };
  }
}
