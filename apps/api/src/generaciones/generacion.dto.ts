import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ETAPAS, ESTADOS_TRABAJO, type VerificacionEtapa } from '@aptio/schema/generacion';
import { LARGO_MAX_INDICACION_IMAGEN, MAX_VARIANTES } from '@aptio/schema/ilustraciones';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import {
  LARGO_MAX_ACTA, LARGO_MAX_COMENTARIO, LARGO_MAX_INDICACION, MAX_EDICIONES, MAX_INDICACIONES_POR_CAMPO,
} from '@aptio/schema/generacion';

/** SUP-461 · Qué etapas a pedido corren dentro de la generación (por defecto ninguna: se hacen en Idiomas y en Entrega). */
export class AutomaticoGeneracionDto {
  @ApiPropertyOptional({ description: 'Etapa 9: traducir al inglés lo pendiente con la IA (solo si el proyecto tiene inglés). La voz en inglés se sigue pidiendo en Idiomas' })
  @IsOptional() @IsBoolean() ingles?: boolean;
  @ApiPropertyOptional({ description: 'Etapa 11: armar el SCORM 1.2 de prueba, que queda en Entrega' })
  @IsOptional() @IsBoolean() paquete?: boolean;
}

/** Todo es opcional: lo que no se envía se toma del proyecto (HU-0401). */
export class GeneracionEntradaDto {
  @ApiPropertyOptional({ minimum: 5, maximum: 120, description: 'Sin valor, la IA propone la extensión con el material' })
  @IsOptional() @IsInt() @Min(5) @Max(120) pantallas?: number;
  @ApiPropertyOptional({ enum: ['es', 'en'], isArray: true }) @IsOptional() @IsArray() @IsIn(['es', 'en'], { each: true }) idiomas?: ('es' | 'en')[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) publico?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) tono?: string;
  @ApiPropertyOptional({ minimum: 0, maximum: 100 }) @IsOptional() @IsInt() @Min(0) @Max(100) porcentajeActividades?: number;
  @ApiPropertyOptional({ type: AutomaticoGeneracionDto }) @IsOptional() @ValidateNested() @Type(() => AutomaticoGeneracionDto) automatico?: AutomaticoGeneracionDto;
  @ApiPropertyOptional({ description: 'ADR-033 · La IA propone en el guion la información adicional que dice el personaje (del material, no va en pantalla). Alarga la voz y los clips del personaje' })
  @IsOptional() @IsBoolean() informacionAdicional?: boolean;
}

export class EtapaDto {
  @ApiProperty({ enum: ETAPAS }) etapa: string;
  @ApiProperty() orden: number;
  @ApiProperty({ enum: ESTADOS_TRABAJO }) estado: string;
  @ApiProperty({ nullable: true, description: 'Resumen legible de lo hecho o del error' }) detalle: string | null;
  @ApiProperty({ nullable: true }) inicio: string | null;
  @ApiProperty({ nullable: true }) fin: string | null;
  @ApiProperty() costoUsd: number;
  @ApiProperty({ description: 'ADR-017 · Rondas de revisión humana de la etapa (aprobar o rehacer)' }) rondas: number;
}

/** ADR-027 · Los clips del personaje del cliente que se piden al aprobar la voz en español. */
export class ClipsPersonajeDto {
  @ApiProperty({ example: 8, description: 'Pantallas narradas sin clip en curso ni listo' }) pendientes: number;
  @ApiProperty({ example: 20.23 }) costoEstimadoUsd: number;
  @ApiProperty({ enum: ['pro', 'standard'] }) modelo: string;
  @ApiPropertyOptional({ example: 8, description: 'Al aprobar: cuántos se pidieron' }) pedidos?: number;
}

/** ADR-033 · El paso «Personaje hablado» de la generación: cómo van los clips del personaje del cliente en español. */
export class PersonajeHabladoDto {
  @ApiProperty({ description: 'El kit tiene la imagen del personaje que usan los clips' }) disponible: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'Por qué no se pueden hacer los clips' }) motivo: string | null;
  @ApiProperty({ example: 11, description: 'Pantallas con la voz en español lista' }) pantallas: number;
  @ApiProperty({ example: 9, description: 'Pantallas con su clip listo y hecho con la voz actual' }) listos: number;
  @ApiProperty({ example: 1, description: 'Pantallas con un clip haciéndose' }) enCurso: number;
  @ApiProperty({ example: 0, description: 'Pantallas cuyo último intento falló' }) conError: number;
  @ApiProperty({ example: 1, description: 'Pantallas cuyo clip ya no corresponde a su texto o a su voz' }) porRegenerar: number;
  @ApiProperty({ example: 1, description: 'Pantallas narradas sin clip vigente ni en curso (incluye las que hay que volver a generar)' }) pendientes: number;
  @ApiProperty({ example: 2.3, description: 'Lo que costaría hacer los pendientes' }) costoPendientesUsd: number;
}

export class GeneracionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) proyectoId: string;
  @ApiProperty({ enum: ESTADOS_TRABAJO }) estado: string;
  @ApiProperty({ minimum: 0, maximum: 100, description: 'Porcentaje de etapas terminadas' }) avance: number;
  @ApiProperty() costoUsd: number;
  @ApiProperty({ description: 'Parámetros con los que se lanzó' }) parametros: Record<string, unknown>;
  @ApiProperty({ type: [EtapaDto] }) etapas: EtapaDto[];
  @ApiProperty() creadoEn: string;
  @ApiProperty({ nullable: true }) terminadoEn: string | null;
  @ApiPropertyOptional({ type: () => ClipsPersonajeDto, description: 'ADR-027 · Al aprobar la voz en español con el personaje del cliente en video: los clips que se pidieron' })
  clipsPersonaje?: ClipsPersonajeDto;
  @ApiPropertyOptional({ type: () => PersonajeHabladoDto, description: 'ADR-033 · Solo al consultar una generación o la lista (en la más reciente), con el kit en «personaje del cliente en video»: el paso «Personaje hablado»' })
  personajeHablado?: PersonajeHabladoDto;
}

/** ADR-017 · Una indicación al rehacer una etapa. */
export class IndicacionDto {
  @ApiPropertyOptional({ example: 'p04', description: 'Elemento al que apunta: pantalla, objetivo o idea' })
  @IsOptional() @IsString() @MaxLength(60) ref?: string;
  @ApiProperty({ maxLength: LARGO_MAX_INDICACION }) @IsString() @MaxLength(LARGO_MAX_INDICACION) texto: string;
}

/** ADR-017 · Lo que pide la persona al rehacer: qué conservar, qué quitar, qué agregar o ampliar y contenido adicional. */
export class RehacerEtapaDto {
  @ApiPropertyOptional({ type: [IndicacionDto] }) @IsOptional() @IsArray() @ArrayMaxSize(MAX_INDICACIONES_POR_CAMPO) @ValidateNested({ each: true }) @Type(() => IndicacionDto) conservar?: IndicacionDto[];
  @ApiPropertyOptional({ type: [IndicacionDto] }) @IsOptional() @IsArray() @ArrayMaxSize(MAX_INDICACIONES_POR_CAMPO) @ValidateNested({ each: true }) @Type(() => IndicacionDto) quitar?: IndicacionDto[];
  @ApiPropertyOptional({ type: [IndicacionDto] }) @IsOptional() @IsArray() @ArrayMaxSize(MAX_INDICACIONES_POR_CAMPO) @ValidateNested({ each: true }) @Type(() => IndicacionDto) agregar?: IndicacionDto[];
  @ApiPropertyOptional({ type: [IndicacionDto] }) @IsOptional() @IsArray() @ArrayMaxSize(MAX_INDICACIONES_POR_CAMPO) @ValidateNested({ each: true }) @Type(() => IndicacionDto) contenidoAdicional?: IndicacionDto[];
  @ApiPropertyOptional({ maxLength: LARGO_MAX_COMENTARIO }) @IsOptional() @IsString() @MaxLength(LARGO_MAX_COMENTARIO) comentario?: string;
}

/** ADR-017 · fase 3, parte 2: un texto de la propuesta corregido a mano al aprobar. */
export class EdicionEtapaDto {
  @ApiProperty({ maxLength: 60, description: 'Id del elemento: idea (t01-f01), objetivo (O1), módulo, cápsula o pantalla (p04); «acta» para el acta de omitidos' })
  @IsString() @MaxLength(60) id: string;
  @ApiProperty({ maxLength: 40, description: 'Campo: texto, textoActa, verbo, tituloModulo, tituloCapsula, proposito, titulo, textoPantalla, narracion, visual, consigna o notas, según la etapa' })
  @IsString() @MaxLength(40) campo: string;
  @ApiProperty({ maxLength: LARGO_MAX_ACTA }) @IsString() @MaxLength(LARGO_MAX_ACTA) valor: string;
}

/** ADR-017 · Aprobar, con correcciones a mano opcionales (solo etapas 1 a 3). */
export class AprobarEtapaDto {
  @ApiPropertyOptional({ type: [EdicionEtapaDto], description: 'Textos corregidos antes de aprobar; la forma y los ids no cambian' })
  @IsOptional() @IsArray() @ArrayMaxSize(MAX_EDICIONES) @ValidateNested({ each: true }) @Type(() => EdicionEtapaDto) ediciones?: EdicionEtapaDto[];
}

/** ADR-017 · Una ronda de revisión humana de la etapa. */
export class RevisionEtapaDto {
  @ApiProperty() ronda: number;
  @ApiProperty({ enum: ['APROBADA', 'REHACER'] }) decision: string;
  @ApiProperty({ type: RehacerEtapaDto, nullable: true, description: 'Lo pedido, solo al rehacer' }) indicaciones: RehacerEtapaDto | null;
  @ApiProperty({ format: 'uuid' }) autorId: string;
  @ApiProperty({ nullable: true, description: 'Nombre de quien decidió' }) autor: string | null;
  @ApiProperty() creadoEn: string;
  @ApiProperty({ type: Object, nullable: true, description: 'ADR-017 · Fase 2: informe de la IA revisora (IA-21) después de rehacer; null al aprobar o si todavía no se rehízo. Ver VerificacionEtapa en el contrato' })
  verificacion: VerificacionEtapa | null;
  @ApiProperty({ type: [EdicionEtapaDto], nullable: true, description: 'ADR-017 · Fase 3: los textos corregidos a mano al aprobar; null si se aprobó sin cambios o al rehacer' })
  ediciones: EdicionEtapaDto[] | null;
}

export class EtapaResultadoDto extends EtapaDto {
  @ApiProperty({ nullable: true, description: 'Lo que guardó la etapa (p. ej. ResumenMaterial en RESUMEN_MATERIAL); en curso, su avance si lo guarda (PANTALLAS); esperando revisión, la propuesta a revisar; si no, null' })
  datos: unknown;
  @ApiProperty({ type: [RevisionEtapaDto], description: 'ADR-017 · Historial de rondas, de la primera a la última' })
  revisiones: RevisionEtapaDto[];
  @ApiProperty({ description: 'ADR-017 · Si esta etapa acepta «Rehacer con indicaciones» (etapas 1 a 4 y 10 desde la fase 3)' })
  admiteIndicaciones: boolean;
  @ApiProperty({ description: 'ADR-017 · Fase 3: si al aprobar se pueden corregir a mano los textos de la propuesta (etapas 1 a 3)' })
  admiteEdicion: boolean;
  @ApiPropertyOptional({ type: () => GastoImagenesDto, nullable: true, description: 'HU-1812 · Solo en ILUSTRACIONES: gasto del mes en imágenes y su límite, para mostrar el gasto previsto antes de encolar' })
  gastoImagenes?: GastoImagenesDto | null;
  @ApiPropertyOptional({ type: () => ClipsPersonajeDto, nullable: true, description: 'ADR-027 · Solo en VOZ_ES con el kit en «personaje del cliente en video»: los clips que se piden al aprobar y su costo' })
  clipsPersonaje?: ClipsPersonajeDto | null;
}


/** HU-1812 · Lo gastado en imágenes este mes (Lima) y el límite de la conexión, si tiene. */
export class GastoImagenesDto {
  @ApiProperty({ description: 'USD gastados en imágenes desde el día 1 del mes de Lima' }) gastoMesUsd: number;
  @ApiProperty({ type: Number, nullable: true, description: 'Límite mensual de la conexión de imágenes; null sin límite' }) limiteGastoMensualUsd: number | null;
  @ApiProperty({ description: 'USD de referencia por imagen con que se calcula el gasto previsto' }) costoImagenUsd: number;
}

/** HU-1807 · Rehacer una imagen sola con su indicación; con variantes, varias en la misma llamada (HU-1806). */
export class RehacerImagenDto {
  @ApiProperty({ maxLength: 80 }) @IsString() @MaxLength(80) pedidoId: string;
  @ApiProperty({ maxLength: LARGO_MAX_INDICACION_IMAGEN }) @IsString() @MaxLength(LARGO_MAX_INDICACION_IMAGEN) indicacion: string;
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_VARIANTES, default: 1 }) @IsOptional() @IsInt() @Min(1) @Max(MAX_VARIANTES) variantes?: number;
}

/** HU-1807 · Cambiar una imagen por un recurso (de la biblioteca del cliente o una variante ya generada). */
export class RecursoImagenDto {
  @ApiProperty({ maxLength: 80 }) @IsString() @MaxLength(80) pedidoId: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() recursoId: string;
}

/** HU-1807 y HU-1806 · Decisiones por imagen sobre el lote de ilustraciones; cada imagen, una sola decisión. */
export class DecisionesImagenesDto {
  @ApiPropertyOptional({ type: [RehacerImagenDto], description: 'Se rehacen solas con su indicación: solo estas llaman al proveedor y suman al gasto' })
  @IsOptional() @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => RehacerImagenDto) rehacer?: RehacerImagenDto[];
  @ApiPropertyOptional({ type: [RecursoImagenDto], description: 'Se cambian por un recurso de la biblioteca del mismo cliente; no cuesta' })
  @IsOptional() @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => RecursoImagenDto) reemplazar?: RecursoImagenDto[];
  @ApiPropertyOptional({ type: [RecursoImagenDto], description: 'Se elige otra de las variantes ya generadas; no llama al proveedor' })
  @IsOptional() @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => RecursoImagenDto) elegir?: RecursoImagenDto[];
}

/** HU-0703 · Qué narraciones regenerar. Por defecto, solo las desactualizadas (RN-07-1). */
export class NarracionSolicitudDto {
  @ApiPropertyOptional({ type: [String], example: ['p02', 'p12'], description: 'Limita a estas pantallas; sin lista, todas las del curso' })
  @IsOptional() @IsArray() @ArrayMaxSize(500) @IsString({ each: true }) @Matches(/^[A-Za-z0-9_-]{1,64}$/, { each: true }) pantallaIds?: string[];
  @ApiPropertyOptional({ type: [String], enum: ['es', 'en'], example: ['es'], description: 'Un idioma por pedido: es (por defecto) o en (HU-0804, las pantallas narradas que ya tienen su inglés). Los dos juntos responden 422 IDIOMA_NO_DISPONIBLE; en sin ninguna narración traducida, 422 SIN_TRADUCCION' })
  @IsOptional() @IsArray() @IsIn(['es', 'en'], { each: true }) idiomas?: ('es' | 'en')[];
  @ApiPropertyOptional({ default: true, description: 'false (con pantallaIds) pide una toma nueva aunque nada haya cambiado' })
  @IsOptional() @IsBoolean() soloDesactualizadas?: boolean;
}

/** HU-0703 · La regeneración continúa la última generación: su id, su estado y su flujo de eventos. */
export class RegeneracionDto {
  @ApiProperty({ format: 'uuid', description: 'Id de la generación que se continúa' }) id: string;
  @ApiProperty({ enum: ESTADOS_TRABAJO }) estado: string;
  @ApiProperty({ format: 'uri', description: 'URL de eventos (SSE) de la generación' }) eventos: string;
  @ApiProperty({ description: 'Narraciones marcadas «Por regenerar» o con error al pedirlo; en inglés, también las traducidas que aún no tienen voz' }) pendientes: number;
}
