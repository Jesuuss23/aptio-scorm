import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { Trabajo202Dto } from '../cursos/propuesta.dto.js';
import { GenerarPersonajesEntradaDto, PropuestaPersonajesDto } from './personaje-ia.dto.js';
import { PersonajeIaService } from './personaje-ia.service.js';

/** HU-1827 · Generar el personaje del kit con IA (IA-25). Lo hace quien edita el kit; lo revisa el diseñador gráfico. */
@ApiTags('Clientes y kits')
@ApiCookieAuth('sesion')
@Controller('clientes/:clienteId/kit/personaje')
@Roles('ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO')
export class PersonajeIaController {
  constructor(private readonly personajes: PersonajeIaService) {}

  @Post('generar')
  @HttpCode(202)
  @ApiAcceptedResponse({ type: Trabajo202Dto, description: 'Encola IA-25: 3 personajes armados con piezas sobre la plantilla de Ana, con el estilo y los colores del kit. El kit no cambia. Sin kit, 404 SIN_KIT' })
  generar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string, @Body() dto: GenerarPersonajesEntradaDto): Promise<Trabajo202Dto> {
    return this.personajes.generar(u, clienteId, dto);
  }

  @Get('propuestas')
  @ApiOkResponse({ type: PropuestaPersonajesDto })
  propuesta(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<PropuestaPersonajesDto> {
    return this.personajes.propuesta(u, clienteId);
  }

  @Delete('propuestas')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Los personajes propuestos dejan de ofrecerse; el kit no cambia' })
  descartar(@UsuarioActual() u: UsuarioSesion, @Param('clienteId', ParseUUIDPipe) clienteId: string): Promise<void> {
    return this.personajes.descartar(u, clienteId);
  }
}
