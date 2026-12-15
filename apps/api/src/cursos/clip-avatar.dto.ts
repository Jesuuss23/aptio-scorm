import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ESTADOS_CLIP, MODELOS_KLING } from '@aptio/schema/avatar-hablado';

export class ClipAvatarEntradaDto {
  @ApiProperty({ example: 'p01' }) @IsString() @MaxLength(80) pantallaId: string;
  @ApiPropertyOptional({ enum: ['es', 'en'], default: 'es' }) @IsOptional() @IsIn(['es', 'en']) idioma?: 'es' | 'en';
  @ApiPropertyOptional({ description: 'Confirma el costo de un clip de más de 30 s (si no, 409 CONFIRMAR_COSTO)' }) @IsOptional() @IsBoolean() confirmarCosto?: boolean;
}

export class ClipAvatarDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'p01' }) pantallaId: string;
  @ApiProperty({ enum: ['es', 'en'] }) idioma: string;
  @ApiProperty({ enum: ESTADOS_CLIP }) estado: string;
  @ApiProperty({ enum: MODELOS_KLING, description: 'El que lo hizo' }) modelo: string;
  @ApiProperty({ description: 'Salió con Standard porque Pro falló' }) respaldo: boolean;
  @ApiProperty({ type: String, nullable: true }) motivoRespaldo: string | null;
  @ApiProperty({ example: 18.4 }) duracionS: number;
  @ApiProperty({ example: 2.12 }) costoEstimadoUsd: number;
  @ApiProperty({ example: 0 }) costoUsd: number;
  @ApiProperty({ type: String, nullable: true }) motivo: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada del MP4 (720p)' }) url: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'URL firmada del póster (WebP)' }) posterUrl: string | null;
  @ApiProperty({ type: Number, nullable: true }) bytes: number | null;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class PantallaClipDto {
  @ApiProperty({ example: 'p01' }) pantallaId: string;
  @ApiProperty({ example: 'Bienvenida' }) titulo: string;
  @ApiProperty({ example: 18.4, description: 'Duración de la narración: la del clip' }) duracionS: number;
  @ApiProperty({ example: 2.12 }) costoEstimadoUsd: number;
}

export class ClipsAvatarDto {
  @ApiProperty({ description: 'El kit tiene personaje con la ficha aprobada y su plano medio' }) disponible: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué no está disponible' }) motivo: string | null;
  @ApiProperty({ enum: MODELOS_KLING, description: 'Según el nivel de calidad: estándar usa Standard; alto y máximo, Pro' }) modelo: string;
  @ApiProperty({ example: 0.115 }) costoSegUsd: number;
  @ApiProperty({ type: [PantallaClipDto], description: 'Pantallas con la narración lista en el idioma pedido' }) pantallas: PantallaClipDto[];
  @ApiProperty({ type: [ClipAvatarDto] }) clips: ClipAvatarDto[];
}
