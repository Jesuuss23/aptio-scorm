import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ESTADOS_PIEZA_AUDIO, MODELOS_AUDIO_IDS, TIPOS_PIEZA_AUDIO, TONOS_MUSICA, USOS_EFECTO } from '@aptio/schema/biblioteca-audio';

export class PiezasConsultaDto {
  @ApiPropertyOptional({ enum: TIPOS_PIEZA_AUDIO }) @IsOptional() @IsIn(TIPOS_PIEZA_AUDIO) tipo?: string;
  @ApiPropertyOptional({ enum: ESTADOS_PIEZA_AUDIO, description: 'Solo administración ve las que no están aprobadas' }) @IsOptional() @IsIn(ESTADOS_PIEZA_AUDIO) estado?: string;
}

export class GenerarPiezaDto {
  @ApiProperty({ enum: TIPOS_PIEZA_AUDIO }) @IsIn(TIPOS_PIEZA_AUDIO) tipo: string;
  @ApiProperty({ enum: MODELOS_AUDIO_IDS }) @IsIn(MODELOS_AUDIO_IDS) modelo: string;
  @ApiPropertyOptional({ enum: TONOS_MUSICA, description: 'Con música' }) @IsOptional() @IsIn(TONOS_MUSICA) tono?: string;
  @ApiPropertyOptional({ enum: USOS_EFECTO, description: 'Con efectos' }) @IsOptional() @IsIn(USOS_EFECTO) uso?: string;
  @ApiPropertyOptional({ maxLength: 300, description: 'Se agrega a las instrucciones base (en inglés)' }) @IsOptional() @IsString() @MaxLength(300) detalle?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 120, description: 'Música de 60 a 120 s; efectos de 1 a 5 s' }) @IsOptional() @IsInt() @Min(1) @Max(120) duracionSeg?: number;
}

export class AprobarPiezaDto {
  @ApiPropertyOptional({ description: 'El final empalma con el inicio (se puede repetir sin corte)' }) @IsOptional() @IsBoolean() buclePerfecto?: boolean;
  @ApiPropertyOptional({ maxLength: 80 }) @IsOptional() @IsString() @MaxLength(80) nombre?: string;
}

export class DescartarPiezaDto {
  @ApiPropertyOptional({ maxLength: 200, example: 'Tiene voces' }) @IsOptional() @IsString() @MaxLength(200) motivo?: string;
}

export class PiezaAudioDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: TIPOS_PIEZA_AUDIO }) tipo: string;
  @ApiProperty({ example: 'Corporativo · MiniMax Music 2.0' }) nombre: string;
  @ApiPropertyOptional({ enum: TONOS_MUSICA, nullable: true }) tono: string | null;
  @ApiPropertyOptional({ enum: USOS_EFECTO, nullable: true }) uso: string | null;
  @ApiProperty({ enum: MODELOS_AUDIO_IDS }) modelo: string;
  @ApiProperty({ example: 'fal-ai/minimax-music/v2' }) endpoint: string;
  @ApiProperty() prompt: string;
  @ApiProperty() duracionSeg: number;
  @ApiProperty() buclePerfecto: boolean;
  @ApiProperty({ enum: ESTADOS_PIEZA_AUDIO }) estado: string;
  @ApiPropertyOptional({ nullable: true }) motivo: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'request_id de fal' }) requestId: string | null;
  @ApiProperty({ example: 0.03 }) costoUsd: number;
  @ApiPropertyOptional({ format: 'uri', nullable: true, description: 'URL firmada de 15 minutos del audio' }) url: string | null;
  @ApiPropertyOptional({ nullable: true }) aprobadaPor: string | null;
  @ApiPropertyOptional({ nullable: true, format: 'date-time' }) aprobadaEn: string | null;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class PiezasAudioDto {
  @ApiProperty({ type: [PiezaAudioDto] }) piezas: PiezaAudioDto[];
  @ApiProperty({ description: 'Quien consulta puede generar, aprobar y descartar (administración)' }) puedeAdministrar: boolean;
}
