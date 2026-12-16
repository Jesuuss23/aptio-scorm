import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { DireccionArteEntradaDto, EscenasKitEntradaDto, KitDto, KitEntradaDto, ModoPersonajeEntradaDto, NivelCalidadEntradaDto, PersonajeClienteEntradaDto, PersonajeEntradaDto, ReferenciasEstiloEntradaDto } from './kit.dto.js';
import { KitService } from './kit.service.js';

/** Permisos de docs/14-modulos.md: el productor ve el kit, el revisor del cliente no. */
@ApiTags('Clientes y kits')
@ApiCookieAuth('sesion')
@Controller('clientes/:clienteId/kit')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR')
export class KitController {
  constructor(private readonly kits: KitService) {}

  @Get()
  @ApiOkResponse({ type: KitDto })
  ver(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<KitDto> {
    return this.kits.ver(u, clienteId);
  }

  @Put()
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto })
  guardar(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: KitEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardar(u, clienteId, dto);
  }

  @Put('personaje')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto })
  guardarPersonaje(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: PersonajeEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarPersonaje(u, clienteId, dto);
  }

  /** HU-1808 · Dirección de arte de las ilustraciones del cliente (la heredan sus cursos siguientes). */
  @Put('direccion-arte')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto })
  guardarDireccion(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: DireccionArteEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarDireccion(u, clienteId, dto);
  }

  /** HU-2001 (ADR-026) · Nivel de calidad de la generación que heredan los cursos del cliente. */
  @Put('nivel-calidad')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto })
  guardarNivelCalidad(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: NivelCalidadEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarNivelCalidad(u, clienteId, dto);
  }

  /** ADR-027 · Modo del personaje en el curso (narrador animado o personaje del cliente en video) y zona del contenido. */
  @Put('modo-personaje')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto, description: 'Con el personaje del cliente sin ficha aprobada, 409 SIN_FICHA_APROBADA; con otra versión, 409' })
  guardarModoPersonaje(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: ModoPersonajeEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarModoPersonaje(u, clienteId, dto);
  }

  /** ADR-028 · Escenas de fondo de las pantallas (hasta 3), con la zona del contenido y el lado del narrador. */
  @Put('escenas')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto, description: 'Con escenas no válidas o imágenes de otro cliente, 422 ESCENAS_NO_VALIDAS; con otra versión, 409' })
  guardarEscenas(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: EscenasKitEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarEscenas(u, clienteId, dto);
  }

  /** HU-2004 (ADR-025) · Referencias de estilo que Nano Banana Pro recibe con cada ilustración del cliente. */
  @Put('referencias-estilo')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto })
  guardarReferencias(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: ReferenciasEstiloEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarReferencias(u, clienteId, dto);
  }

  /** HU-2012 (ADR-025) · El personaje propio del cliente: imágenes, escenario, voz, rasgos y derechos. */
  @Put('personaje-cliente')
  @Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
  @ApiOkResponse({ type: KitDto })
  guardarPersonajeCliente(
    @UsuarioActual() u: UsuarioSesion,
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Body() dto: PersonajeClienteEntradaDto,
  ): Promise<KitDto> {
    return this.kits.guardarPersonajeCliente(u, clienteId, dto);
  }
}
