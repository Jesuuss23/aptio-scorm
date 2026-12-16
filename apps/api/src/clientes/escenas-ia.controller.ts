import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { LadoPersonajeEscena } from '@aptio/schema/escenas-kit';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { EscenaIaDto, EscenasIaRespuestaDto, PedidoEscenaIaDto } from './escenas-ia.dto.js';
import { EscenasIaService } from './escenas-ia.service.js';

/** ADR-028 (entrega 2) · Escenas del kit generadas con IA desde la dirección de arte, como propuestas que el equipo revisa. */
@ApiTags('Clientes y kits')
@ApiCookieAuth('sesion')
@Controller('clientes/:clienteId/kit/escenas-ia')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
export class EscenasIaController {
  constructor(private readonly escenas: EscenasIaService) {}

  @Get()
  @ApiOkResponse({ type: EscenasIaRespuestaDto })
  listar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<EscenasIaRespuestaDto> {
    return this.escenas.listar(u, clienteId);
  }

  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({ type: EscenaIaDto, description: 'Encola la escena en fal (Nano Banana Pro). Pedido no válido, 422 ESCENA_NO_VALIDA; con 3 en curso, 409 ESCENAS_EN_CURSO' })
  generar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Body() dto: PedidoEscenaIaDto): Promise<EscenaIaDto> {
    return this.escenas.generar(u, clienteId, { descripcion: dto.descripcion, zona: dto.zona, personaje: dto.personaje as LadoPersonajeEscena });
  }

  @Delete(':escenaId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'La saca de las propuestas; la imagen sigue en la biblioteca. En curso, 409 ESCENA_EN_CURSO' })
  descartar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('escenaId', ParseUUIDPipe) escenaId: string): Promise<void> {
    return this.escenas.descartar(u, clienteId, escenaId);
  }
}
