import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { KitDto } from './kit.dto.js';
import { KitService } from './kit.service.js';
import { UsarVozDisenadaDto, VozDisenadaDto, VozDisenadaEntradaDto } from './voz-disenada.dto.js';
import { VozDisenadaService } from './voz-disenada.service.js';

/** HU-2016 (ADR-025) · Voces diseñadas desde una descripción, probadas en Eleven v4 y elegibles como voz del kit. */
@ApiTags('Clientes y kits')
@ApiCookieAuth('sesion')
@Controller('clientes/:clienteId/kit/voces-disenadas')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR')
export class VozDisenadaController {
  constructor(
    private readonly voces: VozDisenadaService,
    private readonly kits: KitService,
  ) {}

  @Get()
  @ApiOkResponse({ type: [VozDisenadaDto] })
  listar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<VozDisenadaDto[]> {
    return this.voces.listar(u, clienteId);
  }

  @Post()
  @HttpCode(202)
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiAcceptedResponse({ type: VozDisenadaDto, description: 'Encola el diseño en fal y su prueba en Eleven v4. Datos fuera de rango, 422 VOZ_NO_VALIDA; otra en curso, 409 VOZ_EN_CURSO' })
  disenar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Body() dto: VozDisenadaEntradaDto): Promise<VozDisenadaDto> {
    return this.voces.disenar(u, clienteId, dto);
  }

  @Post(':vozId/usar')
  @HttpCode(200)
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto, description: 'La voz pasa a ser la principal del idioma en el kit (Eleven v4). Sin pasar la prueba, 409 VOZ_NO_LISTA' })
  usar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('vozId', ParseUUIDPipe) vozId: string, @Body() dto: UsarVozDisenadaDto): Promise<KitDto> {
    return this.kits.usarVozDisenada(u, clienteId, vozId, dto.idioma ?? 'es', dto.version);
  }
}
