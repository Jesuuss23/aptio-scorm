import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ESTADOS_FICHA, ESTADOS_TOMA, TOMA_VERDE, TOMAS_FICHA } from '@aptio/schema/ficha-personaje';

/** HU-2013 · Una de las 4 imágenes de la ficha del personaje del cliente. */
export class TomaFichaDto {
  @ApiProperty({ enum: [...TOMAS_FICHA, TOMA_VERDE], description: 'plano_verde: la toma sobre verde para el clip «solo el personaje» (ADR-031), se pide aparte' }) toma: string;
  @ApiProperty({ example: 'Frente' }) nombre: string;
  @ApiProperty({ enum: ESTADOS_TOMA }) estado: string;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué falló' }) motivo: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid', description: 'La imagen, como recurso del cliente' }) recursoId: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada de la imagen' }) url: string | null;
  @ApiProperty({ example: 0.15 }) costoUsd: number;
}

export class FichaPersonajeDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ESTADOS_FICHA }) estado: string;
  @ApiProperty({ type: [TomaFichaDto] }) tomas: TomaFichaDto[];
  @ApiProperty({ example: 0.6, description: 'Costo estimado de la ficha (4 imágenes)' }) costoEstimadoUsd: number;
  @ApiProperty({ type: String, nullable: true }) aprobadaPor: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) aprobadaEn: string | null;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class FichaPersonajeRespuestaDto {
  @ApiPropertyOptional({ type: FichaPersonajeDto, nullable: true, description: 'La última ficha que no fue reemplazada; null si no hay' }) ficha: FichaPersonajeDto | null;
}
