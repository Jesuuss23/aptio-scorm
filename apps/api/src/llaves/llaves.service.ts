/**
 * HU-1801 (ADR-013) · Configuración › Llaves. El superadmin guarda cada llave una vez: queda cifrada en la bóveda y
 * nunca vuelve a mostrarse; solo se prueba o se elimina (para cambiarla, se elimina y se guarda la nueva). La bóveda
 * manda sobre el entorno: al guardar, la llave entra a `process.env` de esta API al instante; el worker y las otras
 * réplicas la toman en su próxima lectura (cada minuto). Al eliminarla vuelve la del `.env`, si había.
 * Cada cambio queda en la auditoría (sin el valor) y se avisa por correo a los superadmins.
 */
import { ConflictException, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { MODELO_POR_DEFECTO, probarAnthropic, probarGemini, probarOpenAI } from '@aptio/ai';
import { type Boveda, bovedaDesdeEnv, CapaLlaves } from '@aptio/almacen';
import { probarCrm } from '@aptio/schema/crm-envio';
import { SECCIONES_LLAVES, servicioDeVariable, servicioPorCodigo, validarLlave, VARIABLES_LLAVES } from '@aptio/schema/llaves';
import nodemailer from 'nodemailer';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { CorreoService } from '../correo/correo.service.js';
import type { LlavesDto, ResultadoPruebaLlavesDto } from './llaves.dto.js';

/** Cada cuánto esta API vuelve a leer la bóveda (cambios hechos desde otra réplica). */
export const CADA_RECARGA_LLAVES_MS = 60_000;
const modo = () => ((process.env.PROVEEDORES_MODO ?? 'simulado') === 'simulado' ? 'simulado' : 'real');
const estado = (r: Response, quien: string) => `${quien} respondió ${r.status}`;

@Injectable()
export class LlavesService implements OnModuleInit, OnModuleDestroy {
  private readonly registro = new Logger('Llaves');
  private readonly capa = new CapaLlaves(process.env, (m) => this.registro.warn(m));
  private reloj?: ReturnType<typeof setInterval>;
  /** La bóveda de este entorno (null: producción sin KMS ni clave maestra). Se reemplaza en las pruebas. */
  boveda: Boveda | null = bovedaDesdeEnv(process.env);
  /** Se reemplazan en las pruebas para no salir a la red. */
  pedir: typeof fetch = (...a) => fetch(...a);
  verificarSmtp: (url: string) => Promise<unknown> = (url) => nodemailer.createTransport(url).verify();

  constructor(private readonly baseDatos: BaseDatosService, private readonly correo: CorreoService) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  async onModuleInit(): Promise<void> {
    if (!this.bd?.llave) return;
    await this.recargar();
    this.reloj = setInterval(() => void this.recargar(), CADA_RECARGA_LLAVES_MS);
    this.reloj.unref?.();
  }

  onModuleDestroy(): void {
    if (this.reloj) clearInterval(this.reloj);
  }

  /** Lee la bóveda y la pone sobre el entorno; un fallo de lectura no tumba la API (queda lo que había). */
  async recargar(): Promise<void> {
    try {
      await this.capa.aplicar(await this.bd.llave.findMany({ select: { variable: true, cifrado: true, guardadaEn: true } }), this.boveda);
    } catch (e) {
      this.registro.warn(`[llaves] no se pudo leer la bóveda: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** `GET /configuracion/llaves`: las secciones con el estado de cada llave, nunca su valor. */
  async listar(): Promise<LlavesDto> {
    await this.recargar();
    const filas = await this.bd.llave.findMany({ select: { variable: true, guardadaEn: true, guardadaPorId: true, pruebaEn: true, pruebaOk: true, pruebaMensaje: true } });
    const porVariable = new Map(filas.map((f) => [f.variable, f]));
    const ids = [...new Set(filas.flatMap((f) => (f.guardadaPorId ? [f.guardadaPorId] : [])))];
    const nombres = new Map((ids.length ? await this.bd.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } }) : []).map((u) => [u.id, u.nombre]));
    return {
      boveda: { disponible: !!this.boveda, modo: this.boveda?.modo ?? null },
      secciones: SECCIONES_LLAVES.map((s) => ({
        codigo: s.codigo, nombre: s.nombre,
        servicios: s.servicios.map((x) => ({
          codigo: x.codigo, nombre: x.nombre, enlace: x.enlace, probar: x.probar,
          llaves: x.llaves.map((l) => {
            const f = porVariable.get(l.variable);
            // Una fila que no descifra (otra clave maestra, otro modo) no manda: se muestra de dónde sale de verdad.
            const origen = this.capa.origen(l.variable);
            return {
              variable: l.variable, etiqueta: l.etiqueta, ...(l.formato ? { formato: l.formato } : {}), origen,
              guardadaEn: f ? f.guardadaEn.toISOString() : null, guardadaPor: f?.guardadaPorId ? (nombres.get(f.guardadaPorId) ?? null) : null,
              prueba: f?.pruebaEn && f.pruebaOk !== null ? { en: f.pruebaEn.toISOString(), ok: f.pruebaOk, mensaje: f.pruebaMensaje ?? '' } : null,
            };
          }),
        })),
      })),
    };
  }

  /** `PUT /configuracion/llaves/{variable}`: guarda la llave cifrada. Si ya hay una guardada, primero se elimina. */
  async guardar(u: UsuarioSesion, variable: string, entrada: unknown, ahora = new Date()): Promise<void> {
    if (!VARIABLES_LLAVES.includes(variable)) throw new NotFoundException({ codigo: 'NO_ENCONTRADO', mensaje: 'Esa llave no está en el catálogo' });
    const v = validarLlave(variable, entrada);
    if (!v.ok) throw new UnprocessableEntityException({ codigo: 'NO_VALIDO', mensaje: v.errores.map((e) => e.mensaje).join('. '), detalles: v.errores });
    if (!this.boveda) {
      throw new ServiceUnavailableException({ codigo: 'BOVEDA_NO_DISPONIBLE', mensaje: 'La bóveda no está disponible en este servidor: define BOVEDA_CLAVE_MAESTRA (o BOVEDA_KMS_ID en la nube) y reinicia' });
    }
    if (await this.bd.llave.findUnique({ where: { variable }, select: { id: true } })) {
      throw new ConflictException({ codigo: 'LLAVE_GUARDADA', mensaje: 'Esa llave ya está guardada: para cambiarla, elimínala y guarda la nueva' });
    }
    const cifrado = await this.boveda.cifrar(variable, v.valor);
    const servicio = servicioDeVariable(variable)!;
    try {
      await this.bd.$transaction([
        this.bd.llave.create({ data: { variable, cifrado, guardadaPorId: u.id, guardadaEn: ahora } }),
        this.bd.auditoria.create({ data: { usuarioId: u.id, accion: 'LLAVE_GUARDADA', entidad: 'Llave', entidadId: variable, datos: { seccion: servicio.seccion, servicio: servicio.codigo } } }),
      ]);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException({ codigo: 'LLAVE_GUARDADA', mensaje: 'Esa llave ya está guardada: para cambiarla, elimínala y guarda la nueva' });
      throw e;
    }
    this.capa.poner(variable, v.valor, ahora);
    await this.avisar(u, `Se guardó la llave ${variable} (${servicio.nombre})`, ahora);
  }

  /** `DELETE /configuracion/llaves/{variable}`: borra la llave de la bóveda; vuelve a mandar la del entorno, si hay. */
  async eliminar(u: UsuarioSesion, variable: string, ahora = new Date()): Promise<void> {
    const servicio = servicioDeVariable(variable);
    if (!servicio) throw new NotFoundException({ codigo: 'NO_ENCONTRADO', mensaje: 'Esa llave no está en el catálogo' });
    const borradas = await this.bd.$transaction(async (tx) => {
      const r = await tx.llave.deleteMany({ where: { variable } });
      if (r.count) await tx.auditoria.create({ data: { usuarioId: u.id, accion: 'LLAVE_ELIMINADA', entidad: 'Llave', entidadId: variable, datos: { seccion: servicio.seccion, servicio: servicio.codigo } } });
      return r.count;
    });
    if (!borradas) throw new NotFoundException({ codigo: 'NO_ENCONTRADO', mensaje: 'Esa llave no está guardada en la bóveda' });
    this.capa.quitar(variable);
    await this.avisar(u, `Se eliminó la llave ${variable} (${servicio.nombre})`, ahora);
  }

  /** `POST /configuracion/llaves/servicios/{servicio}/probar`: una llamada mínima con la llave que manda hoy. */
  async probar(codigo: string, ahora = new Date()): Promise<ResultadoPruebaLlavesDto> {
    const servicio = servicioPorCodigo(codigo);
    if (!servicio) throw new NotFoundException({ codigo: 'NO_ENCONTRADO', mensaje: 'Ese servicio no está en el catálogo' });
    await this.recargar();
    const faltan = servicio.llaves.filter((l) => !process.env[l.variable]?.trim()).map((l) => l.variable);
    let r: ResultadoPruebaLlavesDto;
    if (!servicio.probar) r = { ok: true, modo: 'real', mensaje: `${servicio.nombre} no tiene una prueba automática: la verás funcionar al usarla` };
    else if (codigo !== 'stripe' && faltan.length) r = { ok: false, modo: 'real', mensaje: `Falta ${faltan.join(', ')}: guárdala en esta sección o en el .env del servidor` };
    else if (modo() === 'simulado') r = { ok: true, modo: 'simulado', mensaje: 'Modo simulado: no se llamó al proveedor' };
    else r = { ...(await this.llamar(codigo)), modo: 'real' };
    if (servicio.probar) {
      await this.bd.llave.updateMany({ where: { variable: { in: servicio.llaves.map((l) => l.variable) } }, data: { pruebaEn: ahora, pruebaOk: r.ok, pruebaMensaje: r.mensaje } });
    }
    return r;
  }

  /** La llamada de prueba de cada proveedor. Los mensajes llevan solo el estado HTTP, nunca la llave. */
  private async llamar(codigo: string): Promise<{ ok: boolean; mensaje: string }> {
    const env = process.env;
    try {
      if (codigo === 'anthropic') {
        const r = await probarAnthropic({ apiKey: env.ANTHROPIC_API_KEY!, modelo: env.ANTHROPIC_MODEL_RAPIDO || MODELO_POR_DEFECTO });
        return { ok: true, mensaje: `Claude respondió con ${r.modelo}` };
      }
      if (codigo === 'openai') {
        await probarOpenAI({ apiKey: env.OPENAI_API_KEY! });
        return { ok: true, mensaje: 'OpenAI aceptó la llave' };
      }
      if (codigo === 'gemini') {
        await probarGemini({ apiKey: env.GEMINI_API_KEY! });
        return { ok: true, mensaje: 'Gemini aceptó la llave' };
      }
      if (codigo === 'google-tts') {
        const r = await this.pedir('https://texttospeech.googleapis.com/v1/voices?languageCode=es-US', { headers: { 'x-goog-api-key': env.GOOGLE_TTS_API_KEY! } });
        return { ok: r.ok, mensaje: r.ok ? 'Google Text-to-Speech aceptó la llave' : estado(r, 'Google Text-to-Speech') };
      }
      if (codigo === 'elevenlabs') {
        const r = await this.pedir('https://api.elevenlabs.io/v1/user', { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY! } });
        return { ok: r.ok, mensaje: r.ok ? 'ElevenLabs aceptó la llave' : estado(r, 'ElevenLabs') };
      }
      if (codigo === 'stripe') {
        const modos = (['PRUEBAS', 'PRODUCCION'] as const).filter((m) => env[`STRIPE_LLAVE_SECRETA_${m}`]?.trim());
        if (!modos.length) return { ok: false, mensaje: 'Falta la llave secreta de Stripe (de pruebas o de producción)' };
        const partes: string[] = [];
        let ok = true;
        for (const m of modos) {
          const r = await this.pedir('https://api.stripe.com/v1/balance', { headers: { authorization: `Bearer ${env[`STRIPE_LLAVE_SECRETA_${m}`]}` } });
          ok &&= r.ok;
          partes.push(r.ok ? `Stripe aceptó la llave de ${m === 'PRUEBAS' ? 'pruebas' : 'producción'}` : `${estado(r, 'Stripe')} con la llave de ${m === 'PRUEBAS' ? 'pruebas' : 'producción'}`);
        }
        return { ok, mensaje: partes.join('. ') };
      }
      if (codigo === 'hubspot' || codigo === 'pipedrive' || codigo === 'zoho') {
        const r = await probarCrm({ tipo: codigo }, { obtener: (url, init) => this.pedir(url, init), entorno: env });
        return r.ok ? { ok: true, mensaje: r.detalle } : { ok: false, mensaje: r.motivo };
      }
      if (codigo === 'smtp') {
        await this.verificarSmtp(env.SMTP_URL!);
        return { ok: true, mensaje: 'El servidor SMTP aceptó la conexión y el usuario' };
      }
      return { ok: true, mensaje: 'Sin prueba automática para este servicio' };
    } catch (e) {
      const mensaje = e instanceof Error && /respondió \d+|no respondió/.test(e.message) ? e.message : 'El proveedor no respondió o rechazó la llave';
      return { ok: false, mensaje };
    }
  }

  /** Aviso a todos los superadmins activos; un fallo de correo no deshace el cambio. */
  private async avisar(u: UsuarioSesion, asunto: string, ahora: Date): Promise<void> {
    const supers = await this.bd.usuario.findMany({ where: { rol: 'SUPERADMIN', activo: true }, select: { email: true } });
    const quien = (await this.bd.usuario.findUnique({ where: { id: u.id }, select: { nombre: true, email: true } })) ?? { nombre: 'un superadmin', email: '' };
    const cuando = ahora.toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'long', timeStyle: 'short' });
    await Promise.all(supers.map((s) => this.correo.enviar({
      para: s.email,
      asunto: `Aptio SCORM · ${asunto}`,
      texto: `${asunto} desde Configuración › Llaves.\n\nQuién: ${quien.nombre}${quien.email ? ` (${quien.email})` : ''}\nCuándo: ${cuando} (hora de Lima)\n\nEl valor nunca se muestra ni se envía. Si no reconoces este cambio, entra al panel, elimina la llave y cámbiala en el proveedor.`,
    }).catch((e: unknown) => this.registro.warn(`[llaves] no se pudo avisar a ${s.email}: ${e instanceof Error ? e.message : String(e)}`))));
  }
}
