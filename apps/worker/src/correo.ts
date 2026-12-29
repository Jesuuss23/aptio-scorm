// HU-1403 · Correo del worker (avisos que no esperan a nadie): SMTP_URL como la API (Mailpit en local). Sin SMTP_URL
// se escribe en el registro, salvo en producción, donde falla para que se note. Un aviso nunca detiene el trabajo.
import nodemailer from 'nodemailer';
import { type ContenidoCorreo, correoHtml } from '@aptio/schema/correo';

/** HU-2022 · `enlaces`: los del sistema que van en el texto; el primero sale como botón. */
export interface Correo extends ContenidoCorreo {
  para: string;
  /** HU-1605 · Copia visible (el asesor de una cita). */
  copia?: string;
  /** HU-1605 · Una invitación iCalendar (RFC 5545): va como `text/calendar` con su método y como adjunto `.ics`. */
  calendario?: { metodo: 'REQUEST' | 'CANCEL'; contenido: string; archivo: string };
  /** HU-1707 · Archivos adjuntos (el PDF y el XML del comprobante). */
  adjuntos?: { archivo: string; contenido: Uint8Array | string; mime: string }[];
}
export type EnviarCorreo = (correo: Correo) => Promise<void>;

/** HU-1801 · SMTP_URL se lee en cada envío: la llave guardada en Configuración › Llaves vale sin reiniciar el worker. */
export function correoDesdeEntorno(env: NodeJS.ProcessEnv = process.env): EnviarCorreo {
  let conexion: { url: string; transporte: ReturnType<typeof nodemailer.createTransport> } | undefined;
  return async (c) => {
    const remitente = env.CORREO_REMITENTE ?? 'no-responder@aptio.test';
    const url = env.SMTP_URL;
    if (!url) {
      if (env.NODE_ENV === 'production') throw new Error('SMTP_URL no definido: no se puede enviar correo');
      console.warn(`SMTP_URL no definido. Correo para ${c.para}: ${c.asunto}\n${c.texto}`);
      return;
    }
    if (conexion?.url !== url) conexion = { url, transporte: nodemailer.createTransport(url) };
    await conexion.transporte.sendMail({
      from: remitente, to: c.para, subject: c.asunto, text: c.texto, html: correoHtml(c), ...(c.copia ? { cc: c.copia } : {}),
      ...(c.calendario ? { icalEvent: { method: c.calendario.metodo, filename: c.calendario.archivo, content: c.calendario.contenido } } : {}),
      ...(c.adjuntos?.length ? { attachments: c.adjuntos.map((a) => ({ filename: a.archivo, content: typeof a.contenido === 'string' ? a.contenido : Buffer.from(a.contenido), contentType: a.mime })) } : {}),
    });
  };
}

/** Envía a cada destinatario sin esperar ni lanzar: un fallo se registra y el flujo sigue. Devuelve la promesa para las pruebas. */
export function avisarSinBloquear(enviar: EnviarCorreo, correos: Correo[], motivo: string): Promise<void> {
  return Promise.all(correos.map((c) => enviar(c).catch((e: unknown) => {
    console.error(`[correo] no se pudo avisar ${motivo} a ${c.para}: ${e instanceof Error ? e.message : String(e)}`);
  }))).then(() => undefined);
}
