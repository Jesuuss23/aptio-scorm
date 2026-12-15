import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ESTADOS_VOZ_DISENADA } from '@aptio/schema/voz-disenada';

/** HU-2016 · Pedido de una voz diseñada (los largos se validan en el servicio: 422 VOZ_NO_VALIDA). */
export class VozDisenadaEntradaDto {
  @ApiProperty({ example: 'Lucía, narradora peruana' }) @IsString() @MaxLength(200) nombre: string;
  @ApiProperty({ description: 'Cómo debe sonar la voz (de 20 a 1.000 caracteres, mejor en inglés)', example: 'Peruvian woman in her mid-thirties, warm and clear voice…' }) @IsString() @MaxLength(2000) descripcion: string;
  @ApiProperty({ description: 'Frase de muestra que dice la voz (de 100 a 1.000 caracteres)' }) @IsString() @MaxLength(2000) texto: string;
}

export class UsarVozDisenadaDto {
  @ApiPropertyOptional({ enum: ['es', 'en'], default: 'es' }) @IsOptional() @IsIn(['es', 'en']) idioma?: 'es' | 'en';
  @ApiProperty({ description: 'Versión del kit que se edita (409 KIT_DESACTUALIZADO si cambió)' }) @IsInt() @Min(1) version: number;
}

export class VozDisenadaDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() nombre: string;
  @ApiProperty() descripcion: string;
  @ApiProperty() texto: string;
  @ApiProperty({ enum: ESTADOS_VOZ_DISENADA, description: 'COMPROBANDO: se está probando en Eleven v4; solo LISTA se puede usar en el kit' }) estado: string;
  @ApiProperty({ type: String, nullable: true, description: 'Id de la voz guardada (va al kit)' }) voiceId: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué falló' }) motivo: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada de la muestra del diseñador' }) muestraUrl: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada de la frase dicha con Eleven v4' }) pruebaUrl: string | null;
  @ApiProperty({ example: 0.0248 }) costoEstimadoUsd: number;
  @ApiProperty({ example: 0 }) costoUsd: number;
  @ApiProperty({ description: 'Es la voz principal de algún idioma del kit' }) enUso: boolean;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}
