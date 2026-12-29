import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import { CATEGORIAS } from '@aptio/schema/calidad';

const recortar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Texto por idioma; lo vacío no se guarda. */
export class TextoI18nDto {
  @ApiPropertyOptional() @IsOptional() @Transform(recortar) @IsString() @MaxLength(2000) es?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(recortar) @IsString() @MaxLength(2000) en?: string;
}

/** HU-0501 · Cambios de la revisión sobre una pantalla (título, textos por id de bloque y narración). HU-0602 · Y sus retoques. */
export class PantallaCambioDto {
  @ApiProperty({ description: 'Versión del curso leída (bloqueo optimista)' }) @IsInt() @Min(1) version: number;
  @ApiPropertyOptional({ type: TextoI18nDto }) @IsOptional() @ValidateNested() @Type(() => TextoI18nDto) titulo?: TextoI18nDto;
  @ApiPropertyOptional({ type: TextoI18nDto }) @IsOptional() @ValidateNested() @Type(() => TextoI18nDto) narracion?: TextoI18nDto;
  @ApiPropertyOptional({ type: 'object', additionalProperties: { $ref: '#/components/schemas/TextoI18nDto' }, description: 'Clave = id del bloque de texto' })
  @IsOptional() @IsObject() textos?: Record<string, TextoI18nDto>;
  @ApiPropertyOptional({
    type: 'object', additionalProperties: { nullable: true, $ref: '#/components/schemas/AjusteElemento' },
    description: 'HU-0602 · Retoques por id de bloque (RN-06-1). Cada clave reemplaza el ajuste de ese elemento; null lo restablece. Colores solo por rol del kit (RN-06-4).',
  })
  @IsOptional() @IsObject() ajustes?: Record<string, Record<string, unknown> | null>;
  @ApiPropertyOptional({
    enum: ['idea', 'personaje', 'dato', 'lista', 'portada', 'objetivos', 'seccion', 'resumen', 'cierre'],
    description: 'HU-0605 · Otra composición de contenido (idea, personaje, dato o lista; o volver a portada, objetivos, sección, resumen o cierre) con los mismos bloques: cambia la plantilla, reinicia los ajustes y conserva los extras (RN-06-3). Los `ajustes` del mismo cambio se aplican después (Deshacer). 422 DISENO_NO_PERMITIDO en una pantalla con actividad o con otro valor.',
  })
  @IsOptional() @IsString() disposicion?: string;
  @ApiPropertyOptional({
    type: 'array', items: { $ref: '#/components/schemas/ElementoExtra' },
    description: 'HU-0606 · Elementos agregados en el editor: la lista completa de la pantalla (RN-06-1). 422 EXTRA_NO_VALIDO si un id se repite o es el de un bloque; quitar uno borra su ajuste.',
  })
  @IsOptional() @IsArray() extras?: Record<string, unknown>[];
  @ApiPropertyOptional({
    type: 'array', items: { $ref: '#/components/schemas/Disparador' },
    description: 'HU-0610 · Disparadores simples: la lista completa de la pantalla, como los extras (lista vacía los quita). Como mucho 10; `segundo` de 0 a 600, obligatorio con «tiempo»; el elemento debe estar en la pantalla y la pantalla de «ir-a» en el curso. 422 DISPARADOR_NO_VALIDO si no. Quitar un extra borra sus disparadores.',
  })
  @IsOptional() @IsArray() disparadores?: Record<string, unknown>[];
  @ApiPropertyOptional({
    type: 'object', additionalProperties: { type: 'string' },
    description: 'Piloto LOTO (SUP-452) · Reemplazar imagen: clave = id del bloque de imagen de la pantalla, valor = la imagen nueva (una del curso o una imagen o SVG subido al proyecto). Conserva el lugar, el tamaño, la animación y el texto alternativo, que conviene revisar. 422 BLOQUE_NO_EXISTE si el bloque no es una imagen de la pantalla y RECURSO_NO_VALIDO si la imagen no sirve.',
  })
  @IsOptional() @IsObject() imagenes?: Record<string, string>;
  @ApiPropertyOptional({
    type: 'object', additionalProperties: { type: 'array', items: { $ref: '#/components/schemas/MarcadorVideo' } },
    description: 'HU-0901 · Marcadores del video por id del bloque de video: la lista completa (capítulos y puntos incluidos). El tiempo es un entero desde 0 que no pasa la duración del video si se conoce; los ids no se repiten; una pregunta trae enunciado, al menos 2 opciones y exactamente 1 correcta. 422 BLOQUE_NO_EXISTE si el bloque no es un video de la pantalla y MARCADOR_NO_VALIDO si no.',
  })
  @IsOptional() @IsObject() marcadores?: Record<string, unknown[]>;
  @ApiPropertyOptional({
    type: 'object', additionalProperties: { $ref: '#/components/schemas/ReglasVideo' },
    description: 'HU-0902 · Reglas del video por id del bloque de video. `impedirAdelantar` (sí o no) impide ir más allá de una pregunta sin responder; `porcentajeMinimo` (0 a 100) se conserva si no se manda. 422 BLOQUE_NO_EXISTE si el bloque no es un video de la pantalla y REGLA_VIDEO_NO_VALIDA si no.',
  })
  @IsOptional() @IsObject() reglasVideo?: Record<string, unknown>;
  @ApiPropertyOptional({
    enum: ['deshacer', 'rehacer'],
    description: 'HU-0607 · Rótulo de la versión cuando el cambio viene de deshacer o rehacer en el editor (SUP-46). Sin él, la versión dice «edición».',
  })
  @IsOptional() @IsIn(['deshacer', 'rehacer']) motivo?: 'deshacer' | 'rehacer';
}

/** HU-0502 · Aprobar varias: las indicadas o, con soloSinObservaciones, todas las que no tienen observaciones abiertas. */
export class AprobacionDto {
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @ArrayUnique() @IsString({ each: true }) pantallaIds?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() soloSinObservaciones?: boolean;
}

/** HU-1814 (ADR-020) · La actividad de una pantalla editada a mano: los datos completos del bloque de interacción. */
export class ActividadCambioDto {
  @ApiProperty({ description: 'Versión del curso leída (bloqueo optimista)' }) @IsInt() @Min(1) version: number;
  @ApiProperty({ maxLength: 64, description: 'Id del bloque de interacción de la pantalla' }) @IsString() @MaxLength(64) bloqueId: string;
  @ApiPropertyOptional({ type: TextoI18nDto, description: 'La consigna que ve el participante' }) @IsOptional() @ValidateNested() @Type(() => TextoI18nDto) instruccion?: TextoI18nDto;
  @ApiProperty({
    type: 'object', additionalProperties: true,
    description: 'Los datos completos de la actividad, con la misma forma que el esquema del curso según su tipo: INT-03 (pasos en su orden correcto), INT-04 (tarjetas con frente y reverso), INT-05 (preguntas con enunciado, opciones, correcta y retroalimentación), INT-07 (afirmaciones), INT-08 (situaciones y opciones), INT-09 (turnos del personaje con respuestas y reacciones) o INT-10 (palabras de la sopa de letras, con pista opcional). El modo no cambia; el tipo, solo con `tipo`.',
  })
  @IsObject() datos: Record<string, unknown>;
  @ApiPropertyOptional({ enum: ['INT-03', 'INT-09', 'INT-10'], description: 'SUP-475 · Cambiar unas tarjetas (INT-04) por ordenar pasos (INT-03): la pantalla queda con el título, el personaje y la actividad. HU-1829 · Convertir la decisión con consecuencias (INT-08) en diálogo con el personaje (INT-09); solo en una pantalla con personaje. ADR-029 · Cambiar una actividad formativa por una sopa de letras (INT-10); una sumativa no se cambia. Los datos ya vienen con la forma del tipo nuevo.' })
  @IsOptional() @IsIn(['INT-03', 'INT-09', 'INT-10']) tipo?: 'INT-03' | 'INT-09' | 'INT-10';
}

export class CambioResultadoDto {
  @ApiProperty() version: number;
  @ApiProperty({ type: [String], description: 'HU-0503 · Lo que se regenera en cascada tras el cambio: `voz-es`, `boca` y `subtitulos-es` cuando cambia la narración en español de una pantalla que ya tenía voz. El inglés se suma en el S7.' }) regenerando: string[];
  @ApiPropertyOptional({ type: [String] }) aprobadas?: string[];
  @ApiPropertyOptional({ type: [String], description: 'Las que no se aprobaron porque tienen observaciones abiertas' }) pendientes?: string[];
  @ApiPropertyOptional({ description: 'Estado de la pantalla después del cambio' }) estado?: string;
  @ApiPropertyOptional({ type: [String], description: 'HU-0903 · Los ids nuevos de los marcadores que se sumaron al video' }) agregados?: string[];
  @ApiPropertyOptional({ type: [String], description: 'HU-0903 · Por qué se omitió algún marcador elegido (a menos de 2 s de otro del mismo tipo)' }) observaciones?: string[];
  @ApiPropertyOptional({ type: () => [PantallaPorRevisarDto], description: 'HU-1002 · Pantallas nuevas o cambiadas por la corrección de la alineación: quedan en borrador' }) pantallasPorRevisar?: PantallaPorRevisarDto[];
}

/** HU-1002 · Una pantalla que creó o cambió la corrección de la alineación. */
export class PantallaPorRevisarDto {
  @ApiProperty() pantallaId: string;
  @ApiProperty({ description: 'Número de la pantalla en el curso (1 = la primera)' }) numero: number;
  @ApiProperty() titulo: string;
  @ApiProperty({ description: 'true si la pantalla es nueva' }) nueva: boolean;
}

export class FiltroObservacionesDto {
  @ApiPropertyOptional() @IsOptional() @IsString() pantallaId?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value)) @IsBoolean() resuelta?: boolean;
}

export class ObservacionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ nullable: true, type: String }) pantallaId: string | null;
  @ApiProperty({ enum: ['CALIDAD', 'ALINEACION', 'IDIOMA', 'ACCESIBILIDAD', 'MATERIAL_FALTANTE'] }) tipo: string;
  @ApiProperty({ enum: ['info', 'aviso', 'bloquea-entrega'] }) severidad: string;
  @ApiProperty() mensaje: string;
  @ApiProperty({ enum: ['regla', 'ia', 'usuario', 'tiempo'], description: '`tiempo`: «Revisar tiempo» de la línea de tiempo (HU-0608)' }) origen: string;
  @ApiProperty() resuelta: boolean;
  @ApiProperty({ format: 'date-time' }) creadoEn: string;
  @ApiProperty({ nullable: true, type: String, enum: [...CATEGORIAS], description: 'HU-0505 · Categoría que muestra Revisión' }) categoria: string | null;
  @ApiProperty({ nullable: true, type: String, description: 'HU-0505 · Sugerencia de IA-12' }) sugerencia: string | null;
  @ApiProperty({ nullable: true, type: String, description: 'HU-0505 · JSON Pointer del texto o bloque' }) ruta: string | null;
}

/** HU-0505 · Descartar (o reabrir) una observación de la IA. */
export class ObservacionCambioDto {
  @ApiProperty() @IsBoolean() resuelta: boolean;
}

type FilaObservacion = { id: string; pantallaId: string | null; tipo: string; severidad: string; mensaje: string; origen: string; resuelta: boolean; creadoEn: Date; categoria: string | null; sugerencia: string | null; ruta: string | null };
export const aObservacionDto = (o: FilaObservacion): ObservacionDto => ({
  id: o.id, pantallaId: o.pantallaId, tipo: o.tipo, severidad: o.severidad, mensaje: o.mensaje, origen: o.origen, resuelta: o.resuelta, creadoEn: o.creadoEn.toISOString(),
  categoria: o.categoria, sugerencia: o.sugerencia, ruta: o.ruta,
});

export class FiltroNarracionesDto {
  @ApiPropertyOptional({ enum: ['es', 'en'] }) @IsOptional() @IsIn(['es', 'en']) idioma?: 'es' | 'en';
}

/** HU-0701 · Una narración del curso: estado, duración, voz y el audio (URL firmada de 15 minutos). */
export class GrabacionNarracionDto {
  @ApiProperty({ format: 'uuid' }) materialId: string;
  @ApiPropertyOptional({ format: 'uuid' }) recursoOrigenId?: string;
  @ApiPropertyOptional({ enum: ['original', 'limpio'] }) version?: string;
  @ApiProperty() autorizadoPor: string;
  @ApiProperty({ format: 'date-time' }) autorizadoEn: string;
}

export class NarracionDto {
  @ApiProperty() pantallaId: string;
  @ApiProperty({ enum: ['es', 'en'] }) idioma: string;
  @ApiPropertyOptional() texto?: string;
  @ApiPropertyOptional({ description: 'Duración del audio en segundos' }) duracionS?: number;
  @ApiProperty({ enum: ['tts', 'grabacion'] }) origen: string;
  @ApiPropertyOptional() voz?: string;
  @ApiProperty({ enum: ['ACTUALIZADA', 'DESACTUALIZADA', 'GENERANDO', 'ERROR'] }) estado: string;
  @ApiPropertyOptional({ format: 'uri' }) audioUrl?: string;
  @ApiPropertyOptional({ type: 'array', items: { type: 'array', items: {} }, description: "[[ms, 'A'..'X'], …]" }) bocas?: unknown[];
  @ApiPropertyOptional({ format: 'uri', description: 'HU-0801 · WebVTT de la narración (URL firmada de 15 minutos)' }) subtitulosUrl?: string;
  @ApiPropertyOptional({ type: () => GrabacionNarracionDto, description: 'HU-0704 · Origen grabacion: el audio del cliente y su autorización (RN-07-4)' }) grabacion?: GrabacionNarracionDto;
}

