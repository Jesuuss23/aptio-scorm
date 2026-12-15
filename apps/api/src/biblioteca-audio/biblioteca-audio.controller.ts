import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { AprobarPiezaDto, DescartarPiezaDto, GenerarPiezaDto, PiezaAudioDto, PiezasAudioDto, PiezasConsultaDto } from './biblioteca-audio.dto.js';
import { BibliotecaAudioService } from './biblioteca-audio.service.js';

/** HU-2010 (ADR-025) · Biblioteca de música y efectos. Administración la arma; diseño y producción eligen de las aprobadas. */
@ApiTags('Biblioteca de audio')
@ApiCookieAuth('sesion')
@Controller('biblioteca-audio')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR')
export class BibliotecaAudioController {
  constructor(private readonly biblioteca: BibliotecaAudioService) {}

  @Get()
  @ApiOkResponse({ type: PiezasAudioDto })
  listar(@UsuarioActual() u: UsuarioSesion, @Query() q: PiezasConsultaDto): Promise<PiezasAudioDto> {
    return this.biblioteca.listar(u, q);
  }

  @Post()
  @Roles('ADMINISTRADOR')
  @ApiCreatedResponse({ type: PiezaAudioDto, description: 'La pieza en GENERANDO; el worker la genera en fal y pasa a PROPUESTA' })
  generar(@UsuarioActual() u: UsuarioSesion, @Body() dto: GenerarPiezaDto): Promise<PiezaAudioDto> {
    return this.biblioteca.generar(u, dto);
  }

  @Post(':id/aprobar')
  @HttpCode(200)
  @Roles('ADMINISTRADOR')
  @ApiOkResponse({ type: PiezaAudioDto })
  aprobar(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AprobarPiezaDto): Promise<PiezaAudioDto> {
    return this.biblioteca.aprobar(u, id, dto);
  }

  @Post(':id/descartar')
  @HttpCode(200)
  @Roles('ADMINISTRADOR')
  @ApiOkResponse({ type: PiezaAudioDto })
  descartar(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DescartarPiezaDto): Promise<PiezaAudioDto> {
    return this.biblioteca.descartar(u, id, dto);
  }
}
