import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { CambioResultadoDto } from './curso.dto.js';
import { MovimientoDto, MovimientoEntradaDto, MovimientosDto } from './movimiento.dto.js';
import { MovimientoService } from './movimiento.service.js';

/** HU-2025 (ADR-037) · «Dar movimiento» a las ilustraciones que elija el equipo, desde el editor. */
@ApiTags('Curso')
@ApiCookieAuth('sesion')
@Controller('cursos/:cursoId/movimientos')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR')
export class MovimientoController {
  constructor(private readonly movimientos: MovimientoService) {}

  @Get()
  @ApiOkResponse({ type: MovimientosDto })
  listar(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) cursoId: string): Promise<MovimientosDto> {
    return this.movimientos.listar(u, cursoId);
  }

  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({ type: MovimientoDto, description: 'Encola el clip en Gemini Omni. 409 CONFIRMAR_COSTO o MOVIMIENTO_EN_CURSO; 422 IMAGEN_SIN_ARCHIVO o LIMITE_GASTO; 503 SIN_LLAVE' })
  crear(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) cursoId: string, @Body() dto: MovimientoEntradaDto): Promise<MovimientoDto> {
    return this.movimientos.crear(u, cursoId, dto);
  }

  @Delete(':pantallaId/:bloqueId')
  @ApiOkResponse({ type: CambioResultadoDto, description: 'La imagen queda fija; crea una versión del curso' })
  quitar(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) cursoId: string, @Param('pantallaId') pantallaId: string, @Param('bloqueId') bloqueId: string): Promise<CambioResultadoDto> {
    return this.movimientos.quitar(u, cursoId, pantallaId, bloqueId);
  }
}
