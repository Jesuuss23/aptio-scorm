import { HttpException, HttpStatus, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { hashearClave, verificarClave, type Prisma, type Usuario } from '@aptio/db';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { CorreoService } from '../correo/correo.service.js';
import { aUsuarioDto, type UsuarioDto } from '../usuarios/usuario.dto.js';
import { ConfigSesion } from './config-sesion.js';
import { firmarSesion } from './sesion.js';
import { TokensService } from './tokens.service.js';

export const cuentaBloqueada = () =>
  new HttpException(
    { codigo: 'CUENTA_BLOQUEADA', mensaje: 'Cuenta bloqueada por intentos fallidos. Intenta de nuevo en 15 minutos.' },
    HttpStatus.UNAUTHORIZED,
  );

export const INTENTOS_MAXIMOS = 5; // RN-01-1
export const BLOQUEO_MS = 15 * 60 * 1000;
export const PEDIDOS_CLAVE_POR_HORA = 3;
/** HU-1515 · Tiempo para escribir el código del segundo factor después de la clave (o de Google). */
export const DESAFIO_MS = 5 * 60 * 1000;

export type Ingreso = { token: string; expira: Date; usuario: UsuarioDto };
/** HU-1515 · El superadmin no recibe sesión con la clave: recibe un desafío y luego escribe su código. */
export type Desafio = { segundoFactor: 'verificar' | 'configurar'; token: string; expira: Date };
export type ResultadoIngreso = ({ tipo: 'sesion' } & Ingreso) | ({ tipo: 'desafio' } & Desafio);

// Hash de relleno: se verifica cuando el correo no existe para que la respuesta tarde lo mismo.
const HASH_RELLENO = hashearClave('clave-de-relleno-que-nunca-coincide');

@Injectable()
export class AuthService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly tokens: TokensService,
    private readonly correo: CorreoService,
    private readonly config: ConfigSesion,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  /** CP-004 / CP-005. Devuelve la sesión firmada y el usuario, o el desafío del segundo factor (CP-160). */
  async ingresar(emailBruto: string, clave: string): Promise<ResultadoIngreso> {
    const email = emailBruto.trim().toLowerCase();
    const u = await this.bd.usuario.findUnique({ where: { email } });
    const ahora = new Date();

    if (u?.bloqueadoHasta && u.bloqueadoHasta > ahora) {
      throw cuentaBloqueada();
    }
    const correcta = await verificarClave(u?.hashClave ?? (await HASH_RELLENO), clave);
    if (!u || !u.activo || !u.hashClave || !correcta) {
      if (u) await this.registrarFallo(u.id, u.intentosFallidos);
      throw new HttpException({ codigo: 'CREDENCIALES', mensaje: 'Correo o clave incorrectos' }, HttpStatus.UNAUTHORIZED);
    }

    return this.continuarIngreso(u, 'clave');
  }

  /**
   * HU-1515 · Tras la clave o Google: el superadmin pasa por el segundo factor (configurarlo si aún no lo tiene);
   * los demás roles reciben la sesión. El contador de fallos no se reinicia hasta pasar el segundo factor.
   */
  async continuarIngreso(u: Usuario, metodo: 'clave' | 'google'): Promise<ResultadoIngreso> {
    if (u.rol !== 'SUPERADMIN') return { tipo: 'sesion', ...(await this.abrirSesion(u, metodo)) };
    const expira = new Date(Date.now() + DESAFIO_MS);
    const token = firmarSesion({ u: u.id, v: u.versionSesion, exp: expira.getTime() }, this.config.secretoDesafio);
    await this.auditar(u.id, u.organizacionId, 'SEGUNDO_FACTOR_PEDIDO', { metodo });
    return { tipo: 'desafio', segundoFactor: u.totpSecretoCifrado ? 'verificar' : 'configurar', token, expira };
  }

  /** Firma la sesión de un usuario ya autenticado (con clave o con Google) y registra el ingreso. */
  async abrirSesion(u: Usuario, metodo: 'clave' | 'google' | 'segundo_factor'): Promise<Ingreso> {
    const ahora = new Date();
    await this.bd.usuario.update({
      where: { id: u.id },
      data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoIngreso: ahora },
    });
    await this.auditar(u.id, u.organizacionId, 'INGRESO', metodo === 'clave' ? undefined : { metodo });
    const expira = new Date(ahora.getTime() + this.config.ttlMs);
    const token = firmarSesion({ u: u.id, v: u.versionSesion, exp: expira.getTime() }, this.config.secreto);
    return { token, expira, usuario: aUsuarioDto(u) };
  }

  async registrarFallo(usuarioId: string, intentosPrevios: number): Promise<void> {
    const intentos = intentosPrevios + 1;
    const bloquear = intentos >= INTENTOS_MAXIMOS;
    await this.bd.usuario.update({
      where: { id: usuarioId },
      data: bloquear
        ? { intentosFallidos: 0, bloqueadoHasta: new Date(Date.now() + BLOQUEO_MS) }
        : { intentosFallidos: intentos },
    });
    if (bloquear) await this.auditar(usuarioId, null, 'CUENTA_BLOQUEADA');
  }

  /** CP-011: responde igual exista o no el correo. Máximo 3 pedidos por hora. */
  async pedirCambioClave(emailBruto: string): Promise<void> {
    const email = emailBruto.trim().toLowerCase();
    const u = await this.bd.usuario.findUnique({ where: { email } });
    if (!u || !u.activo) return;
    if ((await this.tokens.contarRecientes(u.id, 'RESTABLECER_CLAVE')) >= PEDIDOS_CLAVE_POR_HORA) return;
    const token = await this.tokens.crear(u.id, 'RESTABLECER_CLAVE');
    const url = this.enlace(token);
    await this.correo.enviar({
      para: u.email,
      asunto: 'Cambia tu clave de Aptio SCORM',
      texto: `Hola ${u.nombre}:\n\nPara crear una clave nueva abre este enlace (vale 60 minutos y un solo uso):\n${url}\n\nSi no lo pediste, ignora este correo.`,
      enlaces: [{ texto: 'Crear clave nueva', url }],
    });
  }

  /**
   * Crea la clave desde una invitación o la restablece (CP-010, CP-011, CP-012).
   * Cierra las demás sesiones del usuario al subir su versión de sesión.
   */
  async restablecerClave(token: string, clave: string): Promise<void> {
    const t = await this.tokens.consumir(token);
    if (!t) {
      throw new UnprocessableEntityException({
        codigo: 'ENLACE_NO_VALIDO',
        mensaje: 'Enlace no válido o vencido. Pide uno nuevo.',
      });
    }
    const u = await this.bd.usuario.update({
      where: { id: t.usuarioId },
      data: {
        hashClave: await hashearClave(clave),
        emailVerificado: true,
        intentosFallidos: 0,
        bloqueadoHasta: null,
        versionSesion: { increment: 1 },
      },
    });
    await this.auditar(u.id, u.organizacionId, t.tipo === 'INVITACION' ? 'INVITACION_ACEPTADA' : 'CLAVE_RESTABLECIDA');
  }

  enlace(token: string): string {
    return `${this.config.urlWeb}/clave?token=${encodeURIComponent(token)}`;
  }

  async auditar(usuarioId: string | null, organizacionId: string | null, accion: string, datos?: object) {
    await this.bd.auditoria.create({
      data: { usuarioId, organizacionId, accion, entidad: 'Usuario', entidadId: usuarioId, ...(datos ? { datos: datos as Prisma.InputJsonValue } : {}) },
    });
  }
}
