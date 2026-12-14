import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { ACCESORIOS, CABEZAS, COLORES_KIT, COLORES_PIEZA, LARGO_PERSONAJE, PIELES } from '@aptio/schema/personaje-ia';
import { ESTILOS_PERSONAJE } from '@aptio/schema/personajes-base';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const KIT = Object.keys(COLORES_KIT);

/** HU-1827 · «✦ Generar con IA»: lo que pide el equipo y, si quiere, el estilo. */
export class GenerarPersonajesEntradaDto {
  @ApiPropertyOptional({ maxLength: LARGO_PERSONAJE.descripcion, description: 'Cómo debe ser el personaje: quién es, dónde trabaja, qué lleva…' })
  @IsOptional() @Transform(recortar) @IsString() @MaxLength(LARGO_PERSONAJE.descripcion) descripcion?: string;
  @ApiPropertyOptional({ enum: ESTILOS_PERSONAJE, description: 'Sin estilo, la IA elige el que mejor vaya con el kit' })
  @IsOptional() @IsIn(ESTILOS_PERSONAJE) estilo?: string;
}

export class CabezaPersonajeDto {
  @ApiProperty({ enum: CABEZAS }) @IsIn(CABEZAS) pieza: string;
  @ApiProperty({ enum: COLORES_PIEZA, description: 'Un color de cabello o uno del kit (primario, secundario o acento)' }) @IsIn(COLORES_PIEZA) color: string;
}
export class RopaPersonajeDto {
  @ApiProperty({ enum: KIT, description: 'Cuerpo y brazos' }) @IsIn(KIT) principal: string;
  @ApiProperty({ enum: KIT, description: 'Cuello; distinto del principal' }) @IsIn(KIT) detalle: string;
}
/** HU-1827 · Un personaje descrito con piezas, que se arma sobre la plantilla de Ana. */
export class DisenoPersonajeDto {
  @ApiProperty({ maxLength: LARGO_PERSONAJE.nombre }) @Transform(recortar) @IsString() @MinLength(1) @MaxLength(LARGO_PERSONAJE.nombre) nombre: string;
  @ApiProperty({ maxLength: LARGO_PERSONAJE.papel }) @Transform(recortar) @IsString() @MinLength(1) @MaxLength(LARGO_PERSONAJE.papel) papel: string;
  @ApiProperty({ enum: ESTILOS_PERSONAJE }) @IsIn(ESTILOS_PERSONAJE) estilo: string;
  @ApiProperty({ enum: Object.keys(PIELES) }) @IsIn(Object.keys(PIELES)) piel: string;
  @ApiProperty({ type: CabezaPersonajeDto }) @ValidateNested() @Type(() => CabezaPersonajeDto) cabeza: CabezaPersonajeDto;
  @ApiProperty({ type: RopaPersonajeDto }) @ValidateNested() @Type(() => RopaPersonajeDto) ropa: RopaPersonajeDto;
  @ApiProperty({ enum: ACCESORIOS }) @IsIn(ACCESORIOS) accesorio: string;
}
export class PersonajePropuestoDto extends DisenoPersonajeDto {
  @ApiProperty({ description: 'Por qué encaja con el cliente, para el diseñador' }) motivo: string;
}
class ErrorPropuestaDto {
  @ApiProperty() codigo: string;
  @ApiProperty() mensaje: string;
}
/** HU-1827 · Los personajes propuestos por IA-25 (el último pedido del cliente que no se descartó). */
export class PropuestaPersonajesDto {
  @ApiProperty({ format: 'uuid' }) trabajoId: string;
  @ApiProperty({ enum: ['procesando', 'lista', 'error'] }) estado: string;
  @ApiProperty() descripcion: string;
  @ApiProperty({ enum: ESTILOS_PERSONAJE, nullable: true }) estilo: string | null;
  @ApiProperty() creadoEn: string;
  @ApiPropertyOptional({ type: [PersonajePropuestoDto], description: 'Con estado lista: 3 personajes' }) propuestas?: PersonajePropuestoDto[];
  @ApiPropertyOptional({ type: ErrorPropuestaDto }) error?: ErrorPropuestaDto;
}
