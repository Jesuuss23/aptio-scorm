import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { type ContenidoCorreo, correoHtml } from '@aptio/schema/correo';

/** HU-2022 · `enlaces`: los del sistema que van en el texto; el primero sale como botón. */
export interface Correo extends ContenidoCorreo {
  para: string;
}

/**
 * Envío de correos (invitaciones y cambio de clave). En local usa Mailpit (SMTP_URL); sin SMTP_URL
 * escribe el correo en el registro para no bloquear el desarrollo. HU-1801 · SMTP_URL se lee en cada envío: la llave
 * guardada en Configuración › Llaves vale desde el siguiente correo, sin reiniciar.
 */
@Injectable()
export class CorreoService {
  private readonly log = new Logger('Correo');
  private conexion?: { url: string; transporte: Transporter };
  private readonly remitente: string;

  constructor(config: ConfigService) {
    this.remitente = config.get<string>('CORREO_REMITENTE') ?? 'no-responder@aptio.test';
  }

  private get transporte(): Transporter | undefined {
    const url = process.env.SMTP_URL;
    if (!url) return undefined;
    if (this.conexion?.url !== url) this.conexion = { url, transporte: nodemailer.createTransport(url) };
    return this.conexion.transporte;
  }

  async enviar(correo: Correo): Promise<void> {
    const transporte = this.transporte;
    if (!transporte) {
      // En producción no se escribe el cuerpo: lleva enlaces de un solo uso.
      if (process.env.NODE_ENV === 'production') throw new Error('SMTP_URL no definido: no se puede enviar correo');
      this.log.warn(`SMTP_URL no definido. Correo para ${correo.para}: ${correo.asunto}\n${correo.texto}`);
      return;
    }
    await transporte.sendMail({ from: this.remitente, to: correo.para, subject: correo.asunto, text: correo.texto, html: correoHtml(correo) });
  }
}
