import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { DURACIONES_OBJETIVO, PLANTILLAS } from '@aptio/schema/video-corto';
import { GuionCortoDto } from '../exportaciones/exportacion.dto.js';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Tipos del contrato; en el S5 se calculan mas-visual, menos-texto, actividad, variantes y libre (SUP-39). */
export const TIPOS_CONTRATO = ['mas-visual', 'menos-texto', 'actividad', 'variantes', 'otra-ilustracion', 'libre', 'alineacion', 'patron', 'pausas-video', 'kit-extraer', 'animacion', 'gestos', 'video-corto'] as const;
/** HU-1104 · Pedidos del tipo `patron` (IA-14). */
export const MODOS_PATRON_DTO = ['recomendar', 'crear'] as const;

/** HU-0504 · Pedido de una propuesta a la IA (IA-16; HU-1002: `alineacion` encola IA-17; HU-1104: `patron` encola IA-14). */
export class PropuestaSolicitudDto {
  @ApiProperty({ enum: TIPOS_CONTRATO }) @IsIn(TIPOS_CONTRATO) tipo: string;
  @ApiPropertyOptional({ description: 'Pantalla a la que se le propone el cambio (obligatoria salvo en `alineacion` y `patron`, que son del curso entero)' }) @IsOptional() @IsString() pantallaId?: string;
  @ApiPropertyOptional({ maxLength: 500, description: 'Texto del pedido libre' }) @IsOptional() @Transform(recortar) @IsString() @MaxLength(500) pedido?: string;
  @ApiPropertyOptional({ enum: MODOS_PATRON_DTO, description: 'HU-1104 · Con `tipo: patron`: recomendar uno del catálogo o crear un personalizado' }) @IsOptional() @IsIn(MODOS_PATRON_DTO) modo?: string;
  @ApiPropertyOptional({ maxLength: 300, description: 'HU-1104 · Con `modo: crear`: cómo debe ser el patrón (obligatoria)' }) @IsOptional() @Transform(recortar) @IsString() @MaxLength(300) descripcion?: string;
  @ApiPropertyOptional({ enum: DURACIONES_OBJETIVO, default: 45, description: 'HU-1901 · Con `tipo: video-corto`: cuánto debe durar el video, en segundos' }) @IsOptional() @IsIn(DURACIONES_OBJETIVO) duracionObjetivoS?: number;
  @ApiPropertyOptional({ enum: PLANTILLAS, default: 'libre', description: 'HU-1902 · Con `tipo: video-corto`: la estructura que sigue el guion (dato impactante, mito o realidad, paso a paso, pregunta al espectador, caso o historia); libre: la elige la IA' }) @IsOptional() @IsIn(PLANTILLAS) plantilla?: string;
}

export class FiltroPropuestasDto {
  @ApiPropertyOptional({ enum: ['PENDIENTE', 'APLICADA', 'DESCARTADA', 'VENCIDA'] }) @IsOptional() @IsIn(['PENDIENTE', 'APLICADA', 'DESCARTADA', 'VENCIDA']) estado?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() pantallaId?: string;
}

export class AplicarPropuestaDto {
  @ApiPropertyOptional({ minimum: 0, description: 'Si la propuesta trae variantes' }) @IsOptional() @IsInt() @Min(0) varianteIndice?: number;
  @ApiPropertyOptional({ type: [String], maxItems: 12, description: 'HU-0903 · Con `pausas-video`: los ids de los marcadores propuestos que se aplican (al menos uno); los demás quedan descartados' }) @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) marcadorIds?: string[];
}

export class Trabajo202Dto {
  @ApiProperty({ format: 'uuid', description: 'El TrabajoIA de la propuesta (GET /trabajos/{id})' }) id: string;
  @ApiProperty({ enum: ['EN_COLA'] }) estado: string;
  @ApiProperty({ format: 'uri' }) eventos: string;
}

export class VarianteDto {
  @ApiProperty() nombre: string;
  @ApiProperty() disposicion: string;
  @ApiProperty({ type: 'array', items: { type: 'object' }, description: 'JSON Patch relativo a la pantalla' }) patch: object[];
}

/** HU-1002 · Un cambio de la corrección de la alineación (IA-17), para mostrarlo antes de aplicar. */
export class CorreccionDto {
  @ApiProperty({ enum: ['nueva-pregunta', 'nueva-pantalla', 'ajustar-pregunta', 'ajustar-objetivo'] }) tipo: string;
  @ApiProperty() objetivoId: string;
  @ApiProperty({ enum: ['recordar', 'comprender', 'aplicar', 'analizar', 'evaluar', 'crear'] }) nivelBloom: string;
  @ApiProperty() motivo: string;
  @ApiPropertyOptional() pantallaId?: string;
  @ApiPropertyOptional() preguntaId?: string;
}

/** HU-1104 · El patrón propuesto por IA-14: lo que se aplica y, al recomendar, la alternativa. */
export class PatronOpcionDto {
  @ApiProperty({ enum: ['clasico', 'historias', 'vertical', 'mapa', 'hub', 'ramificado', 'inmersivo', 'personalizado'] }) patron: string;
  @ApiProperty() motivo: string;
}
export class PatronPropuestoDto {
  @ApiProperty({ enum: MODOS_PATRON_DTO }) modo: string;
  @ApiProperty({ type: 'object', additionalProperties: true, description: '`navegacion` propuesta; al aplicar solo se toman `patron` y `patronPersonalizado`' }) navegacion: Record<string, unknown>;
  @ApiProperty({ type: PatronOpcionDto }) recomendado: PatronOpcionDto;
  @ApiProperty({ type: PatronOpcionDto }) alternativa: PatronOpcionDto;
  @ApiProperty({ nullable: true, type: String, description: 'Lo que escribió la persona al crear' }) descripcion: string | null;
}

/** HU-0903 · Un cambio de tema que la IA vio en la transcripción. */
export class CambioTemaDto {
  @ApiProperty() tiempoMs: number;
  @ApiProperty() tema: string;
}
/** HU-0903 · Las pausas propuestas desde la transcripción (salida de IA-09 v2, ya validada). */
export class PausasPropuestasDto {
  @ApiProperty() bloqueId: string;
  @ApiProperty() duracionMs: number;
  @ApiProperty({ type: [CambioTemaDto] }) cambiosTema: CambioTemaDto[];
  @ApiProperty({ type: 'array', items: { $ref: '#/components/schemas/MarcadorVideo' }, description: 'Los marcadores propuestos, con ids provisionales («ia-N»)' }) marcadores: object[];
  @ApiProperty({ type: [String] }) observaciones: string[];
}

/** HU-1819 · Una palabra de la narración elegida por la IA. */
export class PalabraElegidaDto {
  @ApiProperty({ description: 'Índice de la palabra en la narración en español (desde 0)' }) indice: number;
  @ApiProperty() palabra: string;
}
/** HU-1819 · Lo que la IA propone para un elemento. */
export class ElementoAnimadoDto {
  @ApiProperty() elementoId: string;
  @ApiProperty() orden: number;
  @ApiProperty({ enum: ['aparecer', 'deslizar', 'zoom', 'rebotar', 'ninguna'] }) entrada: string;
  @ApiProperty({ type: PalabraElegidaDto, nullable: true, description: 'La palabra con la que aparece; null: al empezar la pantalla' }) aparece: PalabraElegidaDto | null;
  @ApiProperty({ type: PalabraElegidaDto, nullable: true, description: 'La palabra con la que se resalta; null: no se resalta' }) resaltar: PalabraElegidaDto | null;
  @ApiProperty() motivo: string;
}
/** HU-1819 · La animación propuesta (salida de IA-22 ya validada) y los ajustes que resultan, con los segundos de la voz. */
export class AnimacionPropuestaDto {
  @ApiProperty({ enum: ['ninguna', 'fundido', 'deslizar', 'zoom'] }) transicion: string;
  @ApiProperty({ type: [ElementoAnimadoDto] }) elementos: ElementoAnimadoDto[];
  @ApiProperty({ type: 'object', additionalProperties: { type: 'object' }, description: 'Por elemento: animacion, retardoS, anclaPalabra, resaltarS y resaltarPalabra' }) ajustes: Record<string, object>;
}

/** HU-1825 · Un gesto propuesto por la IA (IA-23). */
export class GestoPropuestoDto {
  @ApiProperty({ enum: ['reposo', 'explicar', 'celebrar', 'pensar', 'advertir', 'saludar', 'senalar', 'enumerar', 'asentir', 'negar', 'encogerse', 'mirar_pantalla'] }) gesto: string;
  @ApiProperty({ type: PalabraElegidaDto, nullable: true, description: 'La palabra con la que empieza; null: al empezar la pantalla (solo el primero)' }) palabra: PalabraElegidaDto | null;
  @ApiProperty({ type: String, nullable: true, description: 'Al señalar, el elemento al que apunta' }) hacia: string | null;
  @ApiProperty() motivo: string;
}
/** HU-1825 · Un paso de la línea de gestos, con el segundo que sale de las marcas de la voz. */
export class PasoGestoDto {
  @ApiProperty() gesto: string;
  @ApiProperty() s: number;
  @ApiPropertyOptional({ description: 'Al señalar, el elemento al que apunta (el reproductor elige el lado)' }) hacia?: string;
  @ApiPropertyOptional({ description: 'Índice de la palabra con que empieza' }) palabra?: number;
}
/** HU-1825 · La línea de gestos propuesta (salida de IA-23 ya validada) y la que resulta, con los segundos de la voz. */
export class GestosPropuestosDto {
  @ApiProperty() personajeId: string;
  @ApiProperty({ type: [GestoPropuestoDto] }) gestos: GestoPropuestoDto[];
  @ApiProperty({ type: [PasoGestoDto] }) linea: PasoGestoDto[];
}

/** HU-1901 · El guion de video corto propuesto (salida de IA-24 ya validada) y lo que dura. */
export class VideoCortoPropuestoDto {
  @ApiProperty() duracionObjetivoS: number;
  @ApiProperty({ enum: PLANTILLAS, description: 'HU-1902 · La plantilla con que se pidió' }) plantilla: string;
  @ApiProperty({ description: 'Lo que dura el guion propuesto: las dos tarjetas más cada pantalla' }) duracionS: number;
  @ApiProperty({ type: GuionCortoDto }) guion: GuionCortoDto;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' }, description: 'Por pantalla: por qué la eligió la IA' }) motivos: Record<string, string>;
}

export class PropuestaDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() tipo: string;
  @ApiProperty({ nullable: true }) pantallaId: string | null;
  @ApiProperty() titulo: string;
  @ApiProperty() descripcion: string;
  @ApiProperty({ type: 'array', items: { type: 'object' }, description: 'JSON Patch relativo a la pantalla (vacío si trae variantes)' }) cambios: object[];
  @ApiPropertyOptional({ type: [VarianteDto], description: 'Las 3 variantes de «Ver 3 variantes»' }) vistaPrevia?: VarianteDto[];
  @ApiPropertyOptional({ type: [CorreccionDto], description: 'HU-1002 · Los cambios de la corrección de la alineación' }) correcciones?: CorreccionDto[];
  @ApiPropertyOptional({ type: PatronPropuestoDto, description: 'HU-1104 · El patrón propuesto (tipo `patron`)' }) patron?: PatronPropuestoDto;
  @ApiPropertyOptional({ type: PausasPropuestasDto, description: 'HU-0903 · Las pausas propuestas (tipo `pausas-video`)' }) pausas?: PausasPropuestasDto;
  @ApiPropertyOptional({ type: AnimacionPropuestaDto, description: 'HU-1819 · La animación propuesta (tipo `animacion`)' }) animacion?: AnimacionPropuestaDto;
  @ApiPropertyOptional({ type: GestosPropuestosDto, description: 'HU-1825 · La línea de gestos propuesta (tipo `gestos`)' }) gestos?: GestosPropuestosDto;
  @ApiPropertyOptional({ type: VideoCortoPropuestoDto, description: 'HU-1901 · El guion del video corto (tipo `video-corto`); se usa al exportar, no se aplica al curso' }) videoCorto?: VideoCortoPropuestoDto;
  @ApiProperty() versionBase: number;
  @ApiProperty({ enum: ['PENDIENTE', 'APLICADA', 'DESCARTADA', 'VENCIDA'] }) estado: string;
  @ApiProperty() costoUsd: number;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
}

export class CursoRestauradoDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) proyectoId: string;
  @ApiProperty() versionEsquema: string;
  @ApiProperty() version: number;
  @ApiProperty({ type: 'object', additionalProperties: true }) documento: Record<string, unknown>;
  @ApiProperty({ format: 'date-time' }) actualizadoEn: string;
}
