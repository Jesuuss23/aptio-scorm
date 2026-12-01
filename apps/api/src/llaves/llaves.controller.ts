import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put } from '@nestjs/common';
import {
  ApiBody, ApiConflictResponse, ApiCookieAuth, ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiServiceUnavailableResponse, ApiTags, ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Roles, type UsuarioSesion } from '../comun/roles.js';
import { UsuarioActual } from '../comun/usuario-actual.js';
import { LlaveEntradaDto, LlavesDto, ResultadoPruebaLlavesDto } from './llaves.dto.js';
import { LlavesService } from './llaves.service.js';

/** HU-1801 (ADR-013) · Configuración › Llaves del superadmin: guardar una vez, nunca ver, solo probar o eliminar. */
@ApiTags('Configuración')
@ApiCookieAuth('sesion')
@ApiUnauthorizedResponse({ description: 'Sin sesión' })
@ApiForbiddenResponse({ description: 'Solo el superadmin de plataforma' })
@Controller('configuracion/llaves')
@Roles('SUPERADMIN')
export class LlavesController {
  constructor(private readonly llaves: LlavesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: LlavesDto, description: 'Las secciones con el origen de cada llave (bóveda, entorno o ninguno), quién la guardó y la última prueba. Nunca el valor' })
  listar(): Promise<LlavesDto> {
    return this.llaves.listar();
  }

  @Put(':variable')
  @HttpCode(204)
  @ApiBody({ type: LlaveEntradaDto })
  @ApiNoContentResponse({ description: 'Guardada cifrada; manda sobre la del entorno desde ya. Auditoría LLAVE_GUARDADA y aviso por correo a los superadmins' })
  @ApiNotFoundResponse({ description: 'NO_ENCONTRADO: la variable no está en el catálogo' })
  @ApiConflictResponse({ description: 'LLAVE_GUARDADA: ya hay una; para cambiarla se elimina primero' })
  @ApiUnprocessableEntityResponse({ description: 'NO_VALIDO' })
  @ApiServiceUnavailableResponse({ description: 'BOVEDA_NO_DISPONIBLE: producción sin BOVEDA_KMS_ID ni BOVEDA_CLAVE_MAESTRA' })
  guardar(@UsuarioActual() u: UsuarioSesion, @Param('variable') variable: string, @Body() cuerpo: Record<string, unknown>): Promise<void> {
    return this.llaves.guardar(u, variable, cuerpo);
  }

  @Delete(':variable')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Borrada de la bóveda; vuelve a mandar la del entorno, si hay. Auditoría LLAVE_ELIMINADA y aviso por correo' })
  @ApiNotFoundResponse({ description: 'NO_ENCONTRADO: fuera del catálogo o no guardada' })
  eliminar(@UsuarioActual() u: UsuarioSesion, @Param('variable') variable: string): Promise<void> {
    return this.llaves.eliminar(u, variable);
  }

  @Post('servicios/:servicio/probar')
  @HttpCode(200)
  @ApiOkResponse({ type: ResultadoPruebaLlavesDto, description: 'Una llamada mínima al proveedor con la llave que manda hoy; en modo simulado no sale a la red. El mensaje nunca trae la llave' })
  @ApiNotFoundResponse({ description: 'NO_ENCONTRADO' })
  probar(@Param('servicio') servicio: string): Promise<ResultadoPruebaLlavesDto> {
    return this.llaves.probar(servicio);
  }
}
