import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBody, ApiConflictResponse, ApiCookieAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { EQUIPO } from '../comun/organizacion.js';
import { PermitidoSuspendida, Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { ExtensionPruebaDto, PruebaDto, PruebaEntradaDto, PruebaOrgDto, PruebasDto } from './pruebas.dto.js';
import { PruebasService } from './pruebas.service.js';

/** SUP-365 · Usuarios de prueba: Ventas › Pruebas del superadmin. */
@ApiTags('Ventas')
@ApiCookieAuth('sesion')
@ApiUnauthorizedResponse({ description: 'Sin sesión' })
@ApiForbiddenResponse({ description: 'Solo el superadmin de plataforma' })
@Controller('ventas/pruebas')
@Roles('SUPERADMIN')
export class PruebasController {
  constructor(private readonly pruebas: PruebasService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: PruebasDto, description: 'La más nueva primero, con las cápsulas usadas, los días que quedan y si el invitado ya entró' })
  listar(): Promise<PruebasDto> {
    return this.pruebas.listar();
  }

  @Post()
  @HttpCode(201)
  @ApiBody({ type: PruebaEntradaDto })
  @ApiCreatedResponse({ type: PruebaDto, description: 'Organización de prueba con un cliente y un proyecto LOTO de ejemplo; invitación de 72 horas por correo. Auditoría PRUEBA_CREADA' })
  @ApiConflictResponse({ description: 'CORREO_EN_USO' })
  @ApiUnprocessableEntityResponse({ description: 'NO_VALIDO con el campo de cada error en `detalles`' })
  invitar(@UsuarioActual() u: UsuarioSesion, @Body() cuerpo: Record<string, unknown>): Promise<PruebaDto> {
    return this.pruebas.invitar(u, cuerpo);
  }

  @Post(':id/extender')
  @HttpCode(200)
  @ApiBody({ type: ExtensionPruebaDto })
  @ApiOkResponse({ type: PruebaDto, description: 'Suma días al vencimiento (desde hoy si ya venció) y la vuelve ACTIVA. Auditoría PRUEBA_EXTENDIDA' })
  @ApiNotFoundResponse({ description: 'NO_ENCONTRADO' })
  @ApiUnprocessableEntityResponse({ description: 'NO_VALIDO o PRUEBA_CONVERTIDA' })
  extender(@UsuarioActual() u: UsuarioSesion, @Param('id', ParseUUIDPipe) id: string, @Body() cuerpo: Record<string, unknown>): Promise<PruebaDto> {
    return this.pruebas.extender(u, id, cuerpo);
  }
}

/** SUP-365 · El medidor de la prueba para el equipo de la organización (sigue disponible en solo lectura). */
@ApiTags('Ventas')
@ApiCookieAuth('sesion')
@ApiUnauthorizedResponse({ description: 'Sin sesión' })
@Controller('organizacion/prueba')
@Roles(...EQUIPO, 'REVISOR_CLIENTE')
@PermitidoSuspendida()
export class PruebaOrgController {
  constructor(private readonly pruebas: PruebasService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: PruebaOrgDto, description: 'Días y cápsulas que quedan; `prueba` es null si la organización no es de prueba o ya se suscribió' })
  estado(@UsuarioActual() u: UsuarioSesion): Promise<PruebaOrgDto> {
    return this.pruebas.estadoOrg(u);
  }
}
