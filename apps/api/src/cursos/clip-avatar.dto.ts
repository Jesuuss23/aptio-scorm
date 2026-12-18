import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ESTADOS_CLIP, MODELOS_KLING, MOTIVOS_CLIP_VIEJO } from '@aptio/schema/avatar-hablado';

export class ClipAvatarEntradaDto {
  @ApiProperty({ example: 'p01' }) @IsString() @MaxLength(80) pantallaId: string;
  @ApiPropertyOptional({ enum: ['es', 'en'], default: 'es' }) @IsOptional() @IsIn(['es', 'en']) idioma?: 'es' | 'en';
  @ApiPropertyOptional({ description: 'Confirma el costo de un clip de más de 30 s (si no, 409 CONFIRMAR_COSTO)' }) @IsOptional() @IsBoolean() confirmarCosto?: boolean;
}

/** ADR-027 · Los clips de todas las pantallas narradas que todavía no tienen uno (en curso o listo). */
export class ClipsTodasEntradaDto {
  @ApiPropertyOptional({ enum: ['es', 'en'], default: 'es' }) @IsOptional() @IsIn(['es', 'en']) idioma?: 'es' | 'en';
  @ApiProperty({ description: 'Confirma el costo total (si no, 409 CONFIRMAR_COSTO con el total)' }) @IsBoolean() confirmarCosto: boolean;
}

export class ClipsTodasDto {
  @ApiProperty({ example: 8, description: 'Clips pedidos' }) pedidos: number;
  @ApiProperty({ example: 20.23 }) costoEstimadoUsd: number;
  @ApiProperty({ type: () => [ClipAvatarDto] }) clips: ClipAvatarDto[];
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
  @ApiProperty({ enum: MOTIVOS_CLIP_VIEJO, nullable: true, description: 'ADR-033 · El clip vigente ya no corresponde a la narración de su pantalla; texto = cambió y falta su voz, voz = la voz se generó de nuevo' }) desactualizado: string | null;
}

export class ClipViejoDto {
  @ApiProperty({ format: 'uuid' }) clipId: string;
  @ApiProperty({ example: 'p03' }) pantallaId: string;
  @ApiProperty({ enum: ['es', 'en'] }) idioma: string;
  @ApiProperty({ enum: MOTIVOS_CLIP_VIEJO }) motivo: string;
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
  @ApiProperty({ type: [ClipViejoDto], description: 'ADR-033 · Pantallas cuyo personaje hay que volver a generar' }) desactualizados: ClipViejoDto[];
  @ApiProperty({ enum: ['narrador', 'animado', 'cliente'], description: 'ADR-027 · Modo del personaje del kit (animado, ADR-032: sin clips por pantalla)' }) modoPersonaje: string;
  @ApiProperty({ type: [String], description: 'ADR-027 · Pantallas narradas sin clip en curso ni listo en el idioma' }) pendientes: string[];
  @ApiProperty({ example: 20.23, description: 'ADR-027 · Lo que costarían los clips de las pantallas pendientes' }) costoPendientesUsd: number;
}
