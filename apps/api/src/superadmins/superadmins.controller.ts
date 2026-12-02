import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import {
  ApiConflictResponse, ApiCookieAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { SuperadminCambioDto, SuperadminDto, SuperadminEntradaDto } from './superadmins.dto.js';
import { SuperadminsService } from './superadmins.service.js';

/** SUP-367 · Configuración › Superadmins: el superadmin invita a otros, los desactiva o los reactiva. */
@ApiTags('Configuración')
@ApiCookieAuth('sesion')
@ApiUnauthorizedResponse({ description: 'Sin sesión' })
@ApiForbiddenResponse({ description: 'Solo el superadmin de plataforma' })
@Controller('configuracion/superadmins')
@Roles('SUPERADMIN')
export class SuperadminsController {
  constructor(private readonly superadmins: SuperadminsService) {}

  @Get()
  @ApiOkResponse({ type: SuperadminDto, isArray: true, description: 'Todos los superadmins, activos primero' })
  listar(@UsuarioActual() u: UsuarioSesion): Promise<SuperadminDto[]> {
    return this.superadmins.listar(u);
  }

  @Post()
  @ApiCreatedResponse({ type: SuperadminDto, description: 'Crea el superadmin sin clave y le envía la invitación (60 minutos, un solo uso). Auditoría SUPERADMIN_INVITADO y aviso a los demás superadmins' })
  @ApiConflictResponse({ description: 'CORREO_EN_USO' })
  @ApiUnprocessableEntityResponse({ description: 'NO_VALIDO' })
  invitar(@UsuarioActual() u: UsuarioSesion, @Body() dto: SuperadminEntradaDto): Promise<SuperadminDto> {
    return this.superadmins.invitar(u, dto);
  }

  @Post(':usuarioId/invitacion')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Invitación enviada de nuevo. Auditoría INVITACION_REENVIADA' })
  @ApiNotFoundResponse({ description: 'NO_ENCONTRADO' })
  @ApiConflictResponse({ description: 'CLAVE_CREADA: ya creó su clave' })
  @ApiUnprocessableEntityResponse({ description: 'NO_VALIDO: está desactivado' })
  reenviar(@UsuarioActual() u: UsuarioSesion, @Param('usuarioId', ParseUUIDPipe) id: string): Promise<void> {
    return this.superadmins.reenviar(u, id);
  }

  @Patch(':usuarioId')
  @ApiOkResponse({ type: SuperadminDto, description: 'Desactivar cierra sus sesiones. Auditoría SUPERADMIN_DESACTIVADO o SUPERADMIN_REACTIVADO y aviso a los demás' })
  @ApiNotFoundResponse({ description: 'NO_ENCONTRADO' })
  @ApiUnprocessableEntityResponse({ description: 'NO_VALIDO: nadie puede desactivarse a sí mismo' })
  actualizar(@UsuarioActual() u: UsuarioSesion, @Param('usuarioId', ParseUUIDPipe) id: string, @Body() dto: SuperadminCambioDto): Promise<SuperadminDto> {
    return this.superadmins.actualizar(u, id, dto);
  }
}
