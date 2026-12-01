import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ROLES_PRUEBA, type RolPrueba } from '@aptio/schema/pruebas';

/** SUP-365 · Lo que envía el superadmin al invitar a una prueba (datos no confiables: los valida `@aptio/schema/pruebas`). */
export class PruebaEntradaDto {
  @ApiProperty({ example: 'jefa.capacitacion@empresa.pe' }) correo: string;
  @ApiProperty({ example: 'Lucía Paredes', maxLength: 120 }) nombre: string;
  @ApiProperty({ example: 'Minera del Sur', maxLength: 120 }) empresa: string;
  @ApiProperty({ enum: ROLES_PRUEBA }) rol: RolPrueba;
  @ApiPropertyOptional({ example: 14, minimum: 1, maximum: 60, default: 14 }) dias?: number;
  @ApiPropertyOptional({ example: 1, minimum: 0, maximum: 10, default: 1, description: 'Cápsulas propias de toda la prueba (no por mes)' }) capsulas?: number;
  @ApiPropertyOptional({ default: false, description: 'Si puede exportar y descargar el paquete; si no, ve la cápsula en la vista previa' }) permiteDescarga?: boolean;
}

export class ExtensionPruebaDto {
  @ApiProperty({ example: 7, minimum: 1, maximum: 30, description: 'Días que se suman al vencimiento (desde hoy si ya venció)' }) dias: number;
}

export class PruebaDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) organizacionId: string;
  @ApiProperty({ example: 'Prueba · Minera del Sur' }) organizacion: string;
  @ApiProperty({ example: 'jefa.capacitacion@empresa.pe' }) correo: string;
  @ApiProperty({ example: 'Lucía Paredes' }) nombre: string;
  @ApiProperty({ enum: ROLES_PRUEBA }) rol: RolPrueba;
  @ApiProperty({ example: 14 }) dias: number;
  @ApiProperty({ example: 1 }) capsulas: number;
  @ApiProperty({ example: 0 }) usadas: number;
  @ApiProperty() permiteDescarga: boolean;
  @ApiProperty({ enum: ['ACTIVA', 'VENCIDA', 'CONVERTIDA'], description: 'VENCIDA aunque el worker aún no la haya marcado si pasó la fecha' }) estado: 'ACTIVA' | 'VENCIDA' | 'CONVERTIDA';
  @ApiProperty({ example: 9 }) diasRestantes: number;
  @ApiProperty({ example: '2026-12-15T17:00:00.000Z' }) iniciaEn: string;
  @ApiProperty({ example: '2026-12-15T17:00:00.000Z' }) venceEn: string;
  @ApiProperty({ description: 'Si el invitado ya creó su clave' }) ingreso: boolean;
}

export class PruebasDto {
  @ApiProperty({ type: [PruebaDto] }) pruebas: PruebaDto[];
}

/** El medidor de la prueba que ve el equipo de la organización; `prueba` es null si no es una organización de prueba. */
export class EstadoPruebaDto {
  @ApiProperty() activa: boolean;
  @ApiProperty() vencida: boolean;
  @ApiProperty({ example: 9 }) diasRestantes: number;
  @ApiProperty() venceEn: string;
  @ApiProperty({ example: 1 }) capsulas: number;
  @ApiProperty({ example: 0 }) usadas: number;
  @ApiProperty({ example: 1 }) disponibles: number;
  @ApiProperty() permiteDescarga: boolean;
  @ApiProperty({ example: 'Te quedan 9 días y 1 cápsula de prueba.' }) mensaje: string;
  @ApiProperty({ example: '/s/precios', description: 'Adónde ir para suscribirse' }) planes: string;
}

export class PruebaOrgDto {
  @ApiProperty({ type: EstadoPruebaDto, nullable: true }) prueba: EstadoPruebaDto | null;
}
