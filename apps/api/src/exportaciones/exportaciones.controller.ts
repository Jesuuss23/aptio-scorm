// HU-1202 · Rutas de la entrega (M12): exportar, historial y descarga. HU-1201: validar antes de exportar.
import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { EQUIPO } from '../comun/organizacion.js';
import { PermitidoSuspendida, Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { EnlaceMaterialDto, ExportacionDto, ExportacionEntradaDto, PublicacionCambioDto, PublicacionDinamicaDto, ValidacionDto } from './exportacion.dto.js';
import { ExportacionesService } from './exportaciones.service.js';

/** Exportan administración, diseño instruccional y producción; el revisor del cliente no (403). */
const EXPORTAN = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'PRODUCTOR'] as const;

@ApiTags('Entrega')
@ApiCookieAuth('sesion')
@Controller()
// HU-1708 · Sigue disponible con la cuenta suspendida (solo lectura).
@PermitidoSuspendida()
@Roles(...EQUIPO)
export class ExportacionesController {
  constructor(private readonly exportaciones: ExportacionesService) {}

  @Post('cursos/:cursoId/validar')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: ValidacionDto, description: 'Nunca bloquea por tamaño (RN-12-2). Los errores de esquema vienen en `errores`. 422 FORMATO_NO_DISPONIBLE o IDIOMA_NO_DISPONIBLE' })
  validar(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) id: string, @Body() dto: ExportacionEntradaDto): Promise<ValidacionDto> {
    return this.exportaciones.validar(u, id, dto);
  }

  @Post('cursos/:cursoId/exportaciones')
  @Roles(...EXPORTAN)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: ExportacionDto, description: 'En cola, ligada a la versión actual del curso. 422 ESQUEMA_NO_VALIDO, FORMATO_NO_DISPONIBLE o IDIOMA_NO_DISPONIBLE' })
  exportar(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) id: string, @Body() dto: ExportacionEntradaDto): Promise<ExportacionDto> {
    return this.exportaciones.exportar(u, id, dto);
  }

  @Get('cursos/:cursoId/exportaciones')
  @ApiOkResponse({ type: ExportacionDto, isArray: true, description: 'Historial, de la más nueva a la más antigua (50 como máximo)' })
  listar(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) id: string): Promise<ExportacionDto[]> {
    return this.exportaciones.listar(u, id);
  }

  /** HU-2024 · Un zip abierto a mano se reconoce por su huella: el archivo no se sube. */
  @Get('exportaciones')
  @Roles(...EXPORTAN)
  @ApiOkResponse({ type: ExportacionDto, description: 'La exportación de la organización que tiene ese archivo. 404 SIN_EXPORTACION' })
  porHuella(@UsuarioActual() u: UsuarioSesion, @Query('huella') huella?: string): Promise<ExportacionDto> {
    if (!huella || !/^[0-9a-f]{64}$/i.test(huella)) throw new BadRequestException('La huella no es un SHA-256');
    return this.exportaciones.porHuella(u, huella);
  }

  /** HU-2024 · Enlace público: cualquiera que lo tenga ve el material, sin cuenta. */
  @Post('exportaciones/:exportacionId/enlace')
  @Roles(...EXPORTAN)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: EnlaceMaterialDto, description: 'El enlace nuevo o el que ya tenía. 422 FORMATO_SIN_ENLACE o PAQUETE_SIN_TERMINAR' })
  compartir(@UsuarioActual() u: UsuarioSesion, @Param('exportacionId', ParseUUIDPipe) id: string): Promise<EnlaceMaterialDto> {
    return this.exportaciones.compartir(u, id);
  }

  @Delete('exportaciones/:exportacionId/enlace')
  @Roles(...EXPORTAN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'La dirección deja de abrir' })
  dejarDeCompartir(@UsuarioActual() u: UsuarioSesion, @Param('exportacionId', ParseUUIDPipe) id: string): Promise<void> {
    return this.exportaciones.dejarDeCompartir(u, id);
  }

  @Get('exportaciones/:exportacionId')
  @ApiOkResponse({ type: ExportacionDto, description: 'descargaUrl firmada por 15 minutos, solo en COMPLETADO' })
  ver(@UsuarioActual() u: UsuarioSesion, @Param('exportacionId', ParseUUIDPipe) id: string): Promise<ExportacionDto> {
    return this.exportaciones.ver(u, id);
  }

  /** HU-1815 · Publicaciones del SCORM dinámico del curso. */
  @Get('cursos/:cursoId/publicaciones')
  @ApiOkResponse({ type: PublicacionDinamicaDto, isArray: true, description: 'Una por modo de idioma; vacío si el curso nunca se exportó como SCORM dinámico' })
  publicaciones(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) id: string): Promise<PublicacionDinamicaDto[]> {
    return this.exportaciones.publicaciones(u, id);
  }

  /** HU-1815 · Desactivar o volver a activar el SCORM dinámico (los que exportan). */
  @Patch('publicaciones/:publicacionId')
  @Roles(...EXPORTAN)
  @ApiOkResponse({ type: PublicacionDinamicaDto, description: 'Desactivada, el envoltorio en el LMS dice que el curso no está disponible' })
  cambiarPublicacion(@UsuarioActual() u: UsuarioSesion, @Param('publicacionId', ParseUUIDPipe) id: string, @Body() dto: PublicacionCambioDto): Promise<PublicacionDinamicaDto> {
    return this.exportaciones.cambiarPublicacion(u, id, dto);
  }
}
