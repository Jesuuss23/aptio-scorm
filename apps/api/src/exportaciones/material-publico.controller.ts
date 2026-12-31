// HU-2024 · Lo que recibe quien abre un enlace público (/ver/{token}), sin sesión: el título y el paquete exportado, con
// una dirección firmada por 15 minutos. El token de 32 bytes es el único acceso. La web abre el paquete en el mismo visor
// aislado de «Probar SCORM», así que el material no puede leer nada de Aptio. No guarda nota ni datos de quien lo abre:
// solo suma una apertura. Va fuera de `/publico/*` (60 por minuto y por IP) porque un aula comparte la misma IP.
import { Controller, Get, Header, Ip, NotFoundException, Param } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { LimitadorService } from '../comun/limitador.js';
import { Publico } from '../comun/roles.js';
import { AlmacenService } from '../recursos/almacen.service.js';
import { MaterialPublicoDto } from './exportacion.dto.js';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** Aperturas por IP y por minuto: alcanza para varias aulas detrás de la misma conexión. */
export const LIMITE_APERTURAS_POR_MINUTO = 300;

@ApiTags('Entrega')
@Controller('material-publico')
@Publico()
export class MaterialPublicoController {
  constructor(private readonly baseDatos: BaseDatosService, private readonly almacenes: AlmacenService, private readonly limitador: LimitadorService) {}

  @Get(':token')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: MaterialPublicoDto })
  @ApiNotFoundResponse({ description: 'El enlace no existe o se desactivó' })
  async abrir(@Param('token') token: string, @Ip() ip: string): Promise<MaterialPublicoDto> {
    await this.limitador.exigir('materiales', ip, { envios: LIMITE_APERTURAS_POR_MINUTO, ventanaMs: 60_000 }, 'Hay muchas personas abriendo el material a la vez: espera un minuto e intenta de nuevo');
    const bd = this.baseDatos.cliente;
    const enlace = TOKEN.test(token)
      ? await bd.enlaceMaterial.findUnique({ where: { token }, include: { exportacion: { select: { estado: true, recursoId: true, organizacionId: true, curso: { select: { documento: true } } } } } })
      : null;
    const e = enlace?.exportacion;
    const r = e?.recursoId && e.estado === 'COMPLETADO' ? await bd.recurso.findFirst({ where: { id: e.recursoId, organizacionId: e.organizacionId }, select: { claveS3: true, nombre: true, bytes: true } }) : null;
    if (!enlace || !e || !r) throw new NotFoundException('Este enlace no existe o ya no está disponible');
    await bd.enlaceMaterial.updateMany({ where: { id: enlace.id }, data: { aperturas: { increment: 1 } } });
    const titulo = (e.curso.documento as { metadatos?: { titulo?: { es?: string; en?: string } } } | null)?.metadatos?.titulo;
    return { titulo: titulo?.es || titulo?.en || 'Material', bytes: Number(r.bytes), paqueteUrl: await this.almacenes.almacen.urlDescarga(r.claveS3, r.nombre) };
  }
}
