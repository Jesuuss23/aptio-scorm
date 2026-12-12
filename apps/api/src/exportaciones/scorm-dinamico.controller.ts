// HU-1815 (ADR-021) · Lo que trae el envoltorio del SCORM dinámico desde el LMS del cliente, sin sesión: el reproductor,
// los datos del curso publicado, las tipografías del kit y los recursos. El token de 32 bytes es el único acceso: quien
// lo tiene ve el curso publicado, igual que quien tiene el paquete autocontenido. No cuenta en el límite de
// `/publico/*` (60 por minuto y por IP): un aula detrás de una misma IP pide cientos de recursos a la vez (SUP-399).
// Todo responde con `Access-Control-Allow-Origin: *` y `Cross-Origin-Resource-Policy: cross-origin`, porque lo pide
// una página de otro dominio (el LMS).
import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { codigoReproductor, fuentesDelKit, RUTA_DINAMICO } from '@aptio/exporters';
import type { Response } from 'express';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { Publico } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ARCHIVO = /^[A-Za-z0-9._-]{1,120}$/;

const MIME_FUENTE: Record<string, string> = { '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

@ApiExcludeController()
@Controller(RUTA_DINAMICO)
@Publico()
export class ScormDinamicoController {
  constructor(private readonly baseDatos: BaseDatosService, private readonly almacenes: AlmacenService) {}

  /** La publicación activa del token; 404 si no existe o se desactivó (el envoltorio muestra «Reintentar»). */
  private async publicacion(token: string) {
    if (!TOKEN.test(token)) throw new NotFoundException('Curso no encontrado');
    const p = await this.baseDatos.cliente.publicacionDinamica.findUnique({ where: { token } });
    if (!p || !p.activa) throw new NotFoundException('Curso no encontrado');
    return p;
  }

  private comunes(res: Response, mime: string, cache: string): void {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', cache);
  }

  /** Los datos de la última versión publicada. Sin caché: una corrección publicada se ve en el siguiente lanzamiento. */
  @Get(':token/datos.js')
  async datos(@Param('token') token: string, @Res() res: Response): Promise<void> {
    const p = await this.publicacion(token);
    this.comunes(res, 'text/javascript; charset=utf-8', 'no-store');
    // `</` escapado: el JSON va dentro de un script y no debe poder cerrarlo.
    res.send(`window.APTIO_DATOS = ${JSON.stringify(p.datos).replace(/<\//g, '<\\/')};\n`);
  }

  /** El mismo reproductor de la vista previa y del paquete autocontenido. */
  @Get(':token/reproductor.js')
  async reproductor(@Param('token') token: string, @Res() res: Response): Promise<void> {
    await this.publicacion(token);
    this.comunes(res, 'text/javascript; charset=utf-8', 'public, max-age=300');
    res.send(await codigoReproductor());
  }

  /** Las tipografías del kit del curso publicado (las mismas que llevaría el paquete). */
  @Get(':token/fuentes/:archivo')
  async fuente(@Param('token') token: string, @Param('archivo') archivo: string, @Res() res: Response): Promise<void> {
    const p = await this.publicacion(token);
    const kit = (p.datos as { kit?: Parameters<typeof fuentesDelKit>[0] } | null)?.kit ?? null;
    const datos = ARCHIVO.test(archivo) ? fuentesDelKit(kit).archivos.get(`fuentes/${archivo}`) : undefined;
    if (datos === undefined) throw new NotFoundException('Archivo no encontrado');
    this.comunes(res, MIME_FUENTE[/\.[a-z0-9]+$/.exec(archivo)?.[0] ?? ''] ?? 'application/octet-stream', 'public, max-age=86400');
    res.send(typeof datos === 'string' ? datos : Buffer.from(datos));
  }

  /** Un recurso del curso publicado: redirige a la descarga firmada de 15 minutos. Solo los que publicó el curso. */
  @Get(':token/recursos/:archivo')
  async recurso(@Param('token') token: string, @Param('archivo') archivo: string, @Res() res: Response): Promise<void> {
    const p = await this.publicacion(token);
    const clave = ARCHIVO.test(archivo) ? (p.recursos as Record<string, string>)[`recursos/${archivo}`] : undefined;
    if (!clave) throw new NotFoundException('Recurso no encontrado');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(302, await this.almacenes.almacen.urlDescarga(clave, archivo));
  }
}
