import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ESTADOS_FICHA, ESTADOS_TOMA, TOMA_VERDE, TOMAS_FICHA } from '@aptio/schema/ficha-personaje';
import { CUADROS_ANIMACION, ESTADOS_ANIMACION } from '@aptio/schema/personaje-animado';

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

/** ADR-032 · Un cuadro del personaje animado (una toma `anim_*` de la ficha aprobada). */
export class CuadroAnimacionDto {
  @ApiProperty({ enum: CUADROS_ANIMACION }) cuadro: string;
  @ApiProperty({ example: 'Boca abierta' }) nombre: string;
  @ApiProperty({ enum: ESTADOS_TOMA }) estado: string;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué falló' }) motivo: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid', description: 'El cuadro sin fondo (WebP con transparencia), como recurso del cliente' }) recursoId: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada del cuadro' }) url: string | null;
  @ApiProperty({ example: 0.15 }) costoUsd: number;
}

/** ADR-032 · La animación del personaje: sus cuadros (base, bocas, parpadeo y gestos), que se generan una sola vez. */
export class AnimacionPersonajeDto {
  @ApiProperty({ enum: ESTADOS_ANIMACION, description: 'LISTA: están el cuadro base y dos bocas, lo mínimo para animarlo' }) estado: string;
  @ApiProperty({ type: [CuadroAnimacionDto] }) cuadros: CuadroAnimacionDto[];
  @ApiProperty({ example: 1.2, description: 'Costo estimado de los 8 cuadros' }) costoEstimadoUsd: number;
}

export class FichaPersonajeDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ESTADOS_FICHA }) estado: string;
  @ApiProperty({ type: [TomaFichaDto] }) tomas: TomaFichaDto[];
  @ApiProperty({ type: AnimacionPersonajeDto, description: 'ADR-032 · Los cuadros del personaje animado dentro del curso (sin video)' }) animacion: AnimacionPersonajeDto;
  @ApiProperty({ example: 0.6, description: 'Costo estimado de la ficha (4 imágenes)' }) costoEstimadoUsd: number;
  @ApiProperty({ type: String, nullable: true }) aprobadaPor: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) aprobadaEn: string | null;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class FichaPersonajeRespuestaDto {
  @ApiPropertyOptional({ type: FichaPersonajeDto, nullable: true, description: 'La última ficha que no fue reemplazada; null si no hay' }) ficha: FichaPersonajeDto | null;
}
