import { LARGO_INDICACION } from '@aptio/schema/movimiento';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class MovimientoEntradaDto {
  @ApiProperty({ example: 'p01' }) @IsString() @MaxLength(80) pantallaId: string;
  @ApiProperty({ example: 'p01-imagen', description: 'El bloque de imagen de la pantalla' }) @IsString() @MaxLength(120) bloqueId: string;
  @ApiPropertyOptional({ maxLength: LARGO_INDICACION, example: 'el vapor de las tuberías', description: 'Qué debe moverse' }) @IsOptional() @IsString() @MaxLength(LARGO_INDICACION) indicacion?: string;
  @ApiProperty({ description: 'La persona vio el costo y lo aceptó (si no, 409 CONFIRMAR_COSTO)' }) @IsBoolean() confirmarCosto: boolean;
}

export class MovimientoDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() pantallaId: string;
  @ApiProperty() bloqueId: string;
  @ApiProperty({ enum: ['GENERANDO', 'LISTO', 'ERROR'] }) estado: string;
  @ApiProperty({ type: String, nullable: true }) indicacion: string | null;
  @ApiProperty({ example: 0.556 }) costoEstimadoUsd: number;
  @ApiProperty({ example: 0.56 }) costoUsd: number;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué no salió' }) motivo: string | null;
  @ApiProperty({ type: Number, nullable: true }) bytes: number | null;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class MovimientosDto {
  @ApiProperty({ description: 'Hay llave de Google (o el entorno es de prueba)' }) disponible: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué no está disponible' }) motivo: string | null;
  @ApiProperty({ example: 'gemini-omni-1.2-flash' }) modelo: string;
  @ApiProperty({ example: 8 }) duracionS: number;
  @ApiProperty({ example: 0.556, description: 'Costo previsto de un clip' }) costoEstimadoUsd: number;
  @ApiProperty({ type: [MovimientoDto], description: 'El último pedido de cada imagen' }) movimientos: MovimientoDto[];
}
