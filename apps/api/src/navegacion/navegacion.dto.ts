import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Matches, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { LIMITE_TITULO_DESCARGABLE, MAX_DESCARGABLES } from '@aptio/schema/descargables';

/** Los mismos valores que `navegacion` en el esquema del curso (curso-v0.schema.json). */
export const PATRONES = ['clasico', 'historias', 'vertical', 'mapa', 'hub', 'ramificado', 'inmersivo', 'personalizado'] as const;
export const MODOS = ['libre', 'condiciones', 'secuencial'] as const;
export const HABILITA = ['siempre', 'narracion', 'actividad'] as const;
export const REANUDAR = ['preguntar', 'automatica', 'no'] as const;
export const ELEMENTOS = ['temario', 'progreso', 'contador', 'botones', 'glosario', 'recursos', 'ayuda', 'accesibilidad', 'puntos', 'idioma'] as const;

class TextoGlosarioDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(600) es?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(600) en?: string;
}

/** SUP-104 · Un término del glosario del curso, en los idiomas del curso. */
export class TerminoGlosarioDto {
  @ApiProperty({ pattern: '^[a-z0-9][a-z0-9-]{1,63}$' }) @IsString() @Matches(/^[a-z0-9][a-z0-9-]{1,63}$/) id: string;
  @ApiProperty({ type: TextoGlosarioDto }) @ValidateNested() @Type(() => TextoGlosarioDto) termino: TextoGlosarioDto;
  @ApiProperty({ type: TextoGlosarioDto }) @ValidateNested() @Type(() => TextoGlosarioDto) definicion: TextoGlosarioDto;
}

class TituloDescargableDto {
  @ApiPropertyOptional({ maxLength: LIMITE_TITULO_DESCARGABLE }) @IsOptional() @IsString() @MaxLength(LIMITE_TITULO_DESCARGABLE) es?: string;
  @ApiPropertyOptional({ maxLength: LIMITE_TITULO_DESCARGABLE }) @IsOptional() @IsString() @MaxLength(LIMITE_TITULO_DESCARGABLE) en?: string;
}

/** Un documento PDF del curso que el alumno descarga desde «Recursos». */
export class DescargableDto {
  @ApiProperty({ pattern: '^[a-z0-9][a-z0-9-]{1,63}$' }) @IsString() @Matches(/^[a-z0-9][a-z0-9-]{1,63}$/) id: string;
  @ApiProperty({ format: 'uuid', description: 'PDF subido al proyecto (no material del cliente)' }) @IsUUID() recursoId: string;
  @ApiProperty({ type: TituloDescargableDto }) @ValidateNested() @Type(() => TituloDescargableDto) titulo: TituloDescargableDto;
}

export class DescargableVistaDto extends DescargableDto {
  @ApiProperty({ example: 'Guía LOTO.pdf' }) nombre: string;
}

class CamposNavegacion {
  @ApiPropertyOptional({ enum: PATRONES }) @IsOptional() @IsIn(PATRONES) patron?: string;
  @ApiPropertyOptional({ description: 'Solo con patrón personalizado; lo valida el esquema del curso (HU-1104)', type: Object })
  @IsOptional() @IsObject() patronPersonalizado?: Record<string, unknown>;
  @ApiPropertyOptional({ enum: MODOS }) @IsOptional() @IsIn(MODOS) modo?: string;
  @ApiPropertyOptional({ enum: HABILITA }) @IsOptional() @IsIn(HABILITA) siguienteSeHabilita?: string;
  @ApiPropertyOptional({ enum: REANUDAR, description: 'Al volver al curso' }) @IsOptional() @IsIn(REANUDAR) reanudar?: string;
  @ApiPropertyOptional({ enum: ELEMENTOS, isArray: true }) @IsOptional() @IsArray() @ArrayUnique() @ArrayMaxSize(ELEMENTOS.length) @IsIn(ELEMENTOS, { each: true }) mostrar?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() objetivosAlInicio?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() atajosTeclado?: boolean;
  @ApiPropertyOptional({ description: 'ADR-038 · La narración empieza sola al llegar a cada pantalla. Si falta, sí; con false, el alumno la inicia' })
  @IsOptional() @IsBoolean() narracionAutomatica?: boolean;
  @ApiPropertyOptional({ description: 'ADR-029 · En un LMS, saludar al participante con su nombre de pila (cmi.core.student_name) en la primera pantalla. El paquete no lo guarda ni lo envía; en la vista previa y en el HTML no hay saludo' })
  @IsOptional() @IsBoolean() saludarConNombre?: boolean;
  @ApiPropertyOptional({ description: 'SUP-469 · La pantalla de entrada pide «Ingresa tu nombre»: queda en el navegador del participante, vale también en el HTML y se reutiliza donde un texto diga {nombre}' })
  @IsOptional() @IsBoolean() pedirNombre?: boolean;
}

/** HU-1103 · Patrón y reglas del curso, con la versión leída y el patrón preferido del cliente (kit de marca). */
export class NavegacionDto extends CamposNavegacion {
  @ApiProperty({ description: 'Versión del curso leída (para el PUT)' }) version: number;
  @ApiProperty({ type: [TerminoGlosarioDto], description: 'SUP-104 · Glosario del curso que muestra el reproductor' }) glosario: TerminoGlosarioDto[];
  @ApiProperty({ type: [DescargableVistaDto], description: 'SUP-445 · Documentos que el reproductor ofrece en «Recursos»' }) descargables: DescargableVistaDto[];
  @ApiProperty({ description: 'El patrón del curso es el preferido del cliente' }) patronPreferidoDelCliente: boolean;
  @ApiProperty({ enum: PATRONES, nullable: true, type: String, description: 'Preferido del cliente guardado en su kit de marca' }) patronPreferido: string | null;
  @ApiProperty({ description: 'El cliente tiene kit de marca (sin kit no se puede guardar el preferido)' }) hayKit: boolean;
}

/** Cambia los campos que vengan (los demás quedan); crea una versión del curso con motivo «navegación». */
export class NavegacionCambioDto extends CamposNavegacion {
  @ApiProperty({ description: 'Versión del curso leída; si otra persona guardó antes, 409 VERSION_CAMBIO' }) @IsInt() @Min(1) version: number;
  @ApiPropertyOptional({ description: 'true guarda el patrón como preferido en el kit de marca del cliente' })
  @IsOptional() @IsBoolean() patronPreferidoDelCliente?: boolean;
  @ApiPropertyOptional({ type: [TerminoGlosarioDto], description: 'SUP-104 · Reemplaza el glosario del curso (vacío lo quita)' })
  @IsOptional() @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => TerminoGlosarioDto) glosario?: TerminoGlosarioDto[];
  @ApiPropertyOptional({ type: [DescargableDto], description: 'SUP-445 · Reemplaza los documentos descargables (vacío los quita)' })
  @IsOptional() @IsArray() @ArrayMaxSize(MAX_DESCARGABLES) @ValidateNested({ each: true }) @Type(() => DescargableDto) descargables?: DescargableDto[];
}
