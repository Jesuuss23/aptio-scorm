import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsString, MaxLength, ValidateNested } from 'class-validator';
import { LADOS_PERSONAJE_ESCENA } from '@aptio/schema/escenas-kit';
import { ESTADOS_ESCENA_IA, LIMITE_DESCRIPCION_ESCENA } from '@aptio/schema/escenas-ia';
import { ZonaEscenaDto } from './kit.dto.js';

/** ADR-028 (entrega 2) · Lo que se pide al generar una escena con IA. */
export class PedidoEscenaIaDto {
  @ApiProperty({ maxLength: LIMITE_DESCRIPCION_ESCENA, example: 'Oficina de atención al ciudadano con una pizarra grande' }) @IsString() @MaxLength(LIMITE_DESCRIPCION_ESCENA) descripcion: string;
  @ApiProperty({ type: ZonaEscenaDto, description: 'La zona que la escena deja libre para el contenido' }) @ValidateNested() @Type(() => ZonaEscenaDto) zona: ZonaEscenaDto;
  @ApiProperty({ enum: LADOS_PERSONAJE_ESCENA, description: 'Lado donde la escena deja suelo libre para el narrador' }) @IsIn(LADOS_PERSONAJE_ESCENA) personaje: string;
}

/** Una escena generada con IA, propuesta hasta que el equipo la agrega a las escenas del kit. */
export class EscenaIaDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() descripcion: string;
  @ApiProperty({ type: ZonaEscenaDto }) zona: ZonaEscenaDto;
  @ApiProperty({ enum: LADOS_PERSONAJE_ESCENA }) personaje: string;
  @ApiProperty({ enum: ESTADOS_ESCENA_IA }) estado: string;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué falló' }) motivo: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid', description: 'La imagen, como recurso del cliente' }) recursoId: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada de la imagen' }) url: string | null;
  @ApiProperty({ example: 'Nano Banana Pro en fal.ai · uso comercial (plan de pago); generada para el cliente' }) licencia: string;
  @ApiProperty({ example: 0.15 }) costoUsd: number;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class EscenasIaRespuestaDto {
  @ApiProperty({ example: 0.15, description: 'Costo estimado de una escena con el nivel de calidad del kit' }) costoEscenaUsd: number;
  @ApiProperty({ enum: ['2K', '4K'] }) resolucion: string;
  @ApiProperty({ description: 'Si el kit tiene referencias de estilo activas que fijan el estilo' }) conReferencias: boolean;
  @ApiProperty({ description: 'Descripción sugerida: el escenario de la dirección de arte del kit' }) descripcionSugerida: string;
  @ApiProperty({ type: [EscenaIaDto], description: 'Las últimas escenas generadas, sin las descartadas' }) escenas: EscenaIaDto[];
}
