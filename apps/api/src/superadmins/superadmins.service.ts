import { ConflictException, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Prisma, Rol } from '@aptio/db';
import { AuthService } from '../auth/auth.service.js';
import { TokensService } from '../auth/tokens.service.js';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { CorreoService } from '../correo/correo.service.js';
import { aSuperadminDto, type SuperadminCambioDto, type SuperadminDto, type SuperadminEntradaDto } from './superadmins.dto.js';

/**
 * SUP-367 · Configuración › Superadmins: un superadmin invita a otros (sin organización), los desactiva o los reactiva.
 * El invitado crea su clave con el enlace del correo y configura el segundo factor en su primer ingreso (HU-1515).
 * Cada cambio queda en la auditoría y se avisa por correo a los demás superadmins activos.
 */
@Injectable()
export class SuperadminsService {
  private readonly registro = new Logger('Superadmins');

  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly tokens: TokensService,
    private readonly correo: CorreoService,
    private readonly auth: AuthService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  async listar(u: UsuarioSesion): Promise<SuperadminDto[]> {
    const lista = await this.bd.usuario.findMany({ where: { rol: Rol.SUPERADMIN }, orderBy: [{ activo: 'desc' }, { nombre: 'asc' }] });
    return lista.map((s) => aSuperadminDto(s, u.id));
  }

  async invitar(u: UsuarioSesion, dto: SuperadminEntradaDto): Promise<SuperadminDto> {
    const email = dto.email.trim().toLowerCase();
    let nuevo;
    try {
      nuevo = await this.bd.usuario.create({ data: { email, nombre: dto.nombre.trim(), rol: Rol.SUPERADMIN, organizacionId: null } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({ codigo: 'CORREO_EN_USO', mensaje: 'Ya existe un usuario con ese correo' });
      }
      throw e;
    }
    await this.enviarInvitacion(nuevo);
    await this.auth.auditar(u.id, null, 'SUPERADMIN_INVITADO', { usuarioId: nuevo.id });
    await this.avisar(u, nuevo.id, `${nuevo.nombre} (${nuevo.email}) fue invitado como superadmin`);
    return aSuperadminDto(nuevo, u.id);
  }

  /** Vuelve a enviar la invitación a quien todavía no creó su clave (el enlace vale 60 minutos). */
  async reenviar(u: UsuarioSesion, id: string): Promise<void> {
    const s = await this.buscar(id);
    if (s.hashClave || s.googleSub) throw new ConflictException({ codigo: 'CLAVE_CREADA', mensaje: 'Ya creó su clave: si la olvidó, que use «¿Olvidaste tu clave?»' });
    if (!s.activo) throw new UnprocessableEntityException({ codigo: 'NO_VALIDO', mensaje: 'Está desactivado: reactívalo primero' });
    await this.enviarInvitacion(s);
    await this.auth.auditar(u.id, null, 'INVITACION_REENVIADA', { usuarioId: s.id });
  }

  async actualizar(u: UsuarioSesion, id: string, dto: SuperadminCambioDto): Promise<SuperadminDto> {
    const s = await this.buscar(id);
    if (id === u.id && !dto.activo) throw new UnprocessableEntityException({ codigo: 'NO_VALIDO', mensaje: 'No puedes desactivarte a ti mismo' });
    if (s.activo === dto.activo) return aSuperadminDto(s, u.id);
    const cambiado = await this.bd.usuario.update({
      where: { id },
      data: { activo: dto.activo, ...(dto.activo ? {} : { versionSesion: { increment: 1 } }) },
    });
    await this.auth.auditar(u.id, null, dto.activo ? 'SUPERADMIN_REACTIVADO' : 'SUPERADMIN_DESACTIVADO', { usuarioId: id });
    await this.avisar(u, null, `${s.nombre} (${s.email}) fue ${dto.activo ? 'reactivado' : 'desactivado'} como superadmin`);
    return aSuperadminDto(cambiado, u.id);
  }

  private async buscar(id: string) {
    const s = await this.bd.usuario.findFirst({ where: { id, rol: Rol.SUPERADMIN } });
    if (!s) throw new NotFoundException({ codigo: 'NO_ENCONTRADO', mensaje: 'Superadmin no encontrado' });
    return s;
  }

  private async enviarInvitacion(s: { id: string; email: string; nombre: string }) {
    const token = await this.tokens.crear(s.id, 'INVITACION');
    const url = this.auth.enlace(token);
    await this.correo.enviar({
      para: s.email,
      asunto: 'Te invitaron como superadmin de Aptio SCORM',
      texto:
        `Hola ${s.nombre}:\n\nTe invitaron como superadmin de Aptio SCORM. Crea tu clave con este enlace (vale 60 minutos y un solo uso):\n${url}\n\n` +
        'En tu primer ingreso configurarás una aplicación de autenticación (Google Authenticator, Microsoft Authenticator u otra): la necesitarás cada vez que ingreses.',
      enlaces: [{ texto: 'Crear mi clave', url }],
    });
  }

  /** Aviso a los demás superadmins activos (no a quien hizo el cambio ni al invitado); un fallo de correo no deshace el cambio. */
  private async avisar(u: UsuarioSesion, excepto: string | null, texto: string): Promise<void> {
    const autor = await this.bd.usuario.findUnique({ where: { id: u.id }, select: { nombre: true } });
    const destinos = await this.bd.usuario.findMany({
      where: { rol: Rol.SUPERADMIN, activo: true, id: { notIn: [u.id, ...(excepto ? [excepto] : [])] } },
      select: { email: true, nombre: true },
    });
    await Promise.all(destinos.map((d) => this.correo.enviar({
      para: d.email,
      asunto: 'Aptio SCORM · Cambio en los superadmins',
      texto: `Hola ${d.nombre}:\n\n${texto} por ${autor?.nombre ?? 'otro superadmin'}.\n\nSi no lo reconoces, revisa Configuración › Superadmins.`,
    }).catch((e: unknown) => this.registro.warn(`[superadmins] no se pudo avisar a ${d.email}: ${e instanceof Error ? e.message : String(e)}`))));
  }
}
