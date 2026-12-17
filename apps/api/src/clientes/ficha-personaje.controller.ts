import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { FichaPersonajeDto, FichaPersonajeRespuestaDto } from './ficha-personaje.dto.js';
import { FichaPersonajeService } from './ficha-personaje.service.js';

/** HU-2013 (ADR-025) · Ficha del personaje del cliente: 4 imágenes generadas que el equipo aprueba antes de usarlo. */
@ApiTags('Clientes y kits')
@ApiCookieAuth('sesion')
@Controller('clientes/:clienteId/kit/personaje-cliente/ficha')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR')
export class FichaPersonajeController {
  constructor(private readonly fichas: FichaPersonajeService) {}

  @Get()
  @ApiOkResponse({ type: FichaPersonajeRespuestaDto })
  ver(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<FichaPersonajeRespuestaDto> {
    return this.fichas.ver(u, clienteId);
  }

  @Post()
  @HttpCode(202)
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiAcceptedResponse({ type: FichaPersonajeDto, description: 'Encola las 4 imágenes en fal (Nano Banana Pro). Sin personaje, 409 SIN_PERSONAJE; con otra en curso, 409 FICHA_EN_CURSO' })
  generar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<FichaPersonajeDto> {
    return this.fichas.generar(u, clienteId);
  }

  @Post(':fichaId/toma-verde')
  @HttpCode(202)
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiAcceptedResponse({ type: FichaPersonajeDto, description: 'ADR-031 · Encola la toma sobre verde (una imagen) de la ficha APROBADA, para el clip «solo el personaje». Sin aprobar, 409 FICHA_NO_APROBADA; ya en curso, 409 FICHA_EN_CURSO' })
  tomaVerde(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('fichaId', ParseUUIDPipe) fichaId: string): Promise<FichaPersonajeDto> {
    return this.fichas.tomaVerde(u, clienteId, fichaId);
  }

  @Post(':fichaId/animacion')
  @HttpCode(202)
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiQuery({ name: 'soloFallidos', required: false, type: Boolean, description: 'Rehace solo los cuadros que no quedaron listos (con el cuadro base listo)' })
  @ApiAcceptedResponse({ type: FichaPersonajeDto, description: 'ADR-032 · Encola los 8 cuadros del personaje animado (base, bocas, parpadeo y gestos) sobre la ficha APROBADA. Sin aprobar, 409 FICHA_NO_APROBADA; ya en curso, 409 FICHA_EN_CURSO' })
  animacion(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('fichaId', ParseUUIDPipe) fichaId: string, @Query('soloFallidos') soloFallidos?: string): Promise<FichaPersonajeDto> {
    return this.fichas.animacion(u, clienteId, fichaId, soloFallidos === 'true');
  }

  @Post(':fichaId/aprobar')
  @HttpCode(200)
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL')
  @ApiOkResponse({ type: FichaPersonajeDto, description: 'Solo una ficha PROPUESTA; el personaje del kit queda con la ficha aprobada' })
  aprobar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('fichaId', ParseUUIDPipe) fichaId: string): Promise<FichaPersonajeDto> {
    return this.fichas.aprobar(u, clienteId, fichaId);
  }
}
