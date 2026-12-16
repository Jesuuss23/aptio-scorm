import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { ClipAvatarDto, ClipAvatarEntradaDto, ClipsAvatarDto, ClipsTodasDto, ClipsTodasEntradaDto } from './clip-avatar.dto.js';
import { ClipAvatarService } from './clip-avatar.service.js';

/** HU-2015 (ADR-025) · Clips hablados del personaje del cliente, en Personaje y voz. */
@ApiTags('Personaje y voz')
@ApiCookieAuth('sesion')
@Controller('cursos/:cursoId/clips-avatar')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'PRODUCTOR')
export class ClipAvatarController {
  constructor(private readonly clips: ClipAvatarService) {}

  @Get()
  @ApiQuery({ name: 'idioma', required: false, enum: ['es', 'en'] })
  @ApiOkResponse({ type: ClipsAvatarDto })
  listar(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) cursoId: string, @Query('idioma') idioma?: string): Promise<ClipsAvatarDto> {
    return this.clips.listar(u, cursoId, idioma === 'en' ? 'en' : 'es');
  }

  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({ type: ClipAvatarDto, description: 'Encola el clip en fal (Kling AI Avatar v2). Sin ficha aprobada, 409 SIN_FICHA_APROBADA; más de 30 s sin confirmar, 409 CONFIRMAR_COSTO; sin narración, 422 SIN_NARRACION' })
  crear(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) cursoId: string, @Body() dto: ClipAvatarEntradaDto): Promise<ClipAvatarDto> {
    return this.clips.crear(u, cursoId, dto);
  }

  /** ADR-027 · Los clips de todas las pantallas narradas sin clip, con el costo total confirmado. */
  @Post('todas')
  @HttpCode(202)
  @ApiAcceptedResponse({ type: ClipsTodasDto, description: 'Encola un clip por pantalla narrada sin clip. Sin confirmar, 409 CONFIRMAR_COSTO con el total; sin ficha aprobada, 409 SIN_FICHA_APROBADA; sin pendientes, 422 SIN_PENDIENTES' })
  crearTodas(@UsuarioActual() u: UsuarioSesion, @Param('cursoId', ParseUUIDPipe) cursoId: string, @Body() dto: ClipsTodasEntradaDto): Promise<ClipsTodasDto> {
    return this.clips.crearTodas(u, cursoId, dto);
  }
}
