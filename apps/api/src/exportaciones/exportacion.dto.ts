import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ESTADOS_TRABAJO } from '@aptio/schema/generacion';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { TONOS_MUSICA } from '@aptio/schema/biblioteca-audio';
import { LARGO, PLANTILLAS, POSICIONES_LLAMADO, RELACIONES, VOCES_CORTO } from '@aptio/schema/video-corto';

export const FORMATOS = ['SCORM12', 'SCORM12_DINAMICO', 'SCORM2004', 'HTML', 'JSON', 'KIT_GAMIFICACION', 'VIDEO', 'VIDEO_CORTO'] as const;

/** HU-1901 · Una pantalla del video corto. */
export class EscenaCortoDto {
  @ApiProperty() @IsString() @MaxLength(100) pantallaId: string;
  @ApiProperty({ type: String, nullable: true, maxLength: LARGO.rotulo, description: 'Texto corto sobre la pantalla; null: sin rótulo' }) @ValidateIf((_o, v) => v !== null) @IsString() @MaxLength(LARGO.rotulo) rotulo: string | null;
  @ApiPropertyOptional({ maxLength: LARGO.narracion, description: 'ADR-027 fase 4 · La narración de la pantalla contada como historia (IA-24 v4); se dice con voz nueva si `voz` es historia' }) @IsOptional() @IsString() @MaxLength(LARGO.narracion) narracion?: string;
}
/** ADR-027 fase 4 · El llamado a la acción: una tarjeta de 3 s con el texto y el enlace, en la posición elegida. */
export class LlamadoCortoDto {
  @ApiProperty({ maxLength: LARGO.llamado, description: 'Lo que se pide al espectador (por ejemplo «Inscríbete en el curso completo»)' }) @IsString() @MaxLength(LARGO.llamado) texto: string;
  @ApiPropertyOptional({ maxLength: LARGO.enlace, description: 'El enlace o la dirección que se muestra debajo del texto' }) @IsOptional() @IsString() @MaxLength(LARGO.enlace) enlace?: string;
  @ApiProperty({ enum: POSICIONES_LLAMADO, description: 'inicio: después del gancho; medio: a la mitad de las pantallas; final: después del cierre' }) @IsIn(POSICIONES_LLAMADO) posicion: (typeof POSICIONES_LLAMADO)[number];
}
/** HU-1901 · El guion revisado del video corto (el que propone IA-24, con los cambios del equipo). */
export class GuionCortoDto {
  @ApiPropertyOptional({ enum: PLANTILLAS, description: 'HU-1902 · La plantilla del guion; al exportar se comprueban sus reglas. Sin ella, libre' }) @IsOptional() @IsIn(PLANTILLAS) plantilla?: (typeof PLANTILLAS)[number];
  @ApiPropertyOptional({ enum: TONOS_MUSICA, description: 'HU-2011 · El tono de la música que propuso la IA (IA-24 v3)' }) @IsOptional() @IsIn(TONOS_MUSICA) tonoMusica?: (typeof TONOS_MUSICA)[number];
  @ApiProperty({ maxLength: LARGO.titulo }) @IsString() @MaxLength(LARGO.titulo) titulo: string;
  @ApiProperty({ maxLength: LARGO.gancho, description: 'La frase del inicio, sola en pantalla 2,5 s' }) @IsString() @MaxLength(LARGO.gancho) gancho: string;
  @ApiProperty({ type: [EscenaCortoDto], description: 'De 2 a 8 pantallas del curso, en el orden del video' }) @IsArray() @ArrayMaxSize(8) @ValidateNested({ each: true }) @Type(() => EscenaCortoDto) escenas: EscenaCortoDto[];
  @ApiProperty({ maxLength: LARGO.cierre, description: 'La frase final, sola en pantalla 3 s' }) @IsString() @MaxLength(LARGO.cierre) cierre: string;
  @ApiPropertyOptional({ type: LlamadoCortoDto, description: 'ADR-027 fase 4 · El llamado a la acción, una tarjeta más del video. Sin él, el video no lo lleva' }) @IsOptional() @ValidateNested() @Type(() => LlamadoCortoDto) llamado?: LlamadoCortoDto;
  @ApiPropertyOptional({ enum: VOCES_CORTO, default: 'curso', description: 'ADR-027 fase 4 · curso: cada pantalla con su narración (sin costo); historia: cada pantalla se dice con su `narracion` y la voz de esa pantalla (se paga y se confirma el costo)' }) @IsOptional() @IsIn(VOCES_CORTO) voz?: (typeof VOCES_CORTO)[number];
}
/** HU-1901 · Con VIDEO_CORTO: el formato y el guion. */
export class VideoCortoEntradaDto {
  @ApiProperty({ enum: RELACIONES }) @IsIn(RELACIONES) relacion: (typeof RELACIONES)[number];
  @ApiProperty({ type: GuionCortoDto }) @ValidateNested() @Type(() => GuionCortoDto) guion: GuionCortoDto;
  @ApiPropertyOptional({ description: 'ADR-027 fase 4 · Con `guion.voz` historia: el costo estimado de la voz nueva que el equipo confirmó (US$). Si falta o no coincide con el de la API, 422 COSTO_SIN_CONFIRMAR con `costoUsd`' }) @IsOptional() @IsNumber() @Min(0) confirmaCostoUsd?: number;
}
/** HU-2011 · La música del video: una pista aprobada de la biblioteca, o null para ir sin música. */
export class MusicaVideoDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Una pieza de música APROBADA de la organización; null: sin música' }) @ValidateIf((_o, v) => v !== null) @IsUUID() piezaId: string | null;
}
export const PERFILES_LMS = ['generico', 'moodle', 'blackboard', 'chamilo', 'canvas'] as const;
export const MODOS_IDIOMA = ['unico', 'separados', 'mismo-paquete'] as const;

/** HU-1202 · SCORM12 o HTML (HU-1203) en un idioma (SUP-49) o en los dos (HU-0804); el perfil no cambia el paquete (RN-12-1). */
export class ExportacionEntradaDto {
  @ApiProperty({ enum: FORMATOS, description: 'SCORM12, SCORM12_DINAMICO (HU-1815: envoltorio que trae el curso publicado del servidor), HTML (HU-1203, sin LMS ni seguimiento), VIDEO (HU-1816: MP4 narrado en un solo idioma; HU-1828: cada pantalla grabada con el reproductor en marcha) KIT_GAMIFICACION (HU-1205: insignias, plan y guía del LMS de perfilLms; solo al exportar, no se valida) o VIDEO_CORTO (HU-1901: video de 30 a 90 s para redes desde el guion de `videoCorto`, en un solo idioma; solo al exportar); los demás responden 422 FORMATO_NO_DISPONIBLE' })
  @IsIn(FORMATOS) formato: (typeof FORMATOS)[number];
  @ApiPropertyOptional({ enum: PERFILES_LMS, default: 'generico', description: 'Solo agrega recomendaciones; el paquete es el mismo. En HTML se ignora y se guarda generico. En KIT_GAMIFICACION es el LMS de la guía; sin él, el LMS del cliente en los datos técnicos del proyecto' })
  @IsOptional() @IsIn(PERFILES_LMS) perfilLms?: (typeof PERFILES_LMS)[number];
  @ApiPropertyOptional({ enum: MODOS_IDIOMA, default: 'unico', description: 'unico: el primer idioma del curso; mismo-paquete: español e inglés con el botón de idioma (HU-0804); separados responde 422 IDIOMA_NO_DISPONIBLE' })
  @IsOptional() @IsIn(MODOS_IDIOMA) modoIdioma?: (typeof MODOS_IDIOMA)[number];
  @ApiPropertyOptional({ default: true, description: 'Modo diagnóstico en el paquete (HU-1204): con false no se abre ni con el atajo ni con ?diagnostico=1. En HTML no hay modo diagnóstico (se guarda false)' })
  @IsOptional() @IsBoolean() incluirDiagnostico?: boolean;
  @ApiPropertyOptional({ default: true, description: 'Informe para el cliente; todavía no cambia nada' })
  @IsOptional() @IsBoolean() incluirInforme?: boolean;
  @ApiPropertyOptional({ type: VideoCortoEntradaDto, description: 'HU-1901 · Obligatorio con VIDEO_CORTO: el formato (9:16, 1:1 o 16:9) y el guion revisado' })
  @IsOptional() @ValidateNested() @Type(() => VideoCortoEntradaDto) videoCorto?: VideoCortoEntradaDto;
  @ApiPropertyOptional({ type: MusicaVideoDto, description: 'HU-2011 · Solo con VIDEO y VIDEO_CORTO: la pista de música aprobada (baja 12 dB mientras se habla). Sin ella, el video va sin música. Con otro formato o una pieza que no es música aprobada de la organización, 422 PIEZA_NO_APROBADA' })
  @IsOptional() @ValidateNested() @Type(() => MusicaVideoDto) musica?: MusicaVideoDto;
}

export class InformeExportacionDto {
  @ApiProperty({ type: [String] }) errores: string[];
  @ApiProperty({ type: [String], description: 'Recursos que faltan: el paquete muestra su texto alternativo' }) advertencias: string[];
  @ApiPropertyOptional({ type: [String] }) recursosFaltantes?: string[];
  @ApiPropertyOptional() idioma?: string;
  @ApiPropertyOptional({ description: 'Archivos dentro del ZIP' }) archivos?: number;
  @ApiPropertyOptional({ enum: PERFILES_LMS, description: 'HU-1205 · LMS de la guía del kit de gamificación' }) lms?: string;
  @ApiPropertyOptional({ description: 'HU-1205 · Insignias del kit de gamificación' }) insignias?: number;
  @ApiPropertyOptional({ format: 'uri', description: 'HU-1815 · Carpeta del servidor que lee el envoltorio del SCORM dinámico' }) servidor?: string;
  @ApiPropertyOptional({ description: 'HU-1816 y HU-1901 · Lo que dura el video, en segundos' }) duracionS?: number;
  @ApiPropertyOptional({ description: 'HU-1816 y HU-1901 · Pantallas del curso que salen en el video' }) pantallas?: number;
  @ApiPropertyOptional({ enum: RELACIONES, description: 'HU-1901 · Formato del video corto' }) relacion?: string;
  @ApiPropertyOptional({ type: Object, description: 'HU-2011 · Videos: { lufs (-14, o null si es silencio), picoDbtp, musica (nombre de la pista o null), duckingDb, efectos }' }) audio?: Record<string, unknown>;
}

/** HU-2024 · El enlace público de un paquete exportado. */
export class EnlaceMaterialDto {
  @ApiProperty({ description: 'La página pública es /ver/{token}' }) token: string;
  @ApiProperty({ description: 'Veces que se abrió' }) aperturas: number;
  @ApiProperty() creadoEn: string;
}

/** HU-2024 · Lo que recibe quien abre un enlace público. */
export class MaterialPublicoDto {
  @ApiProperty({ example: 'Bloqueo y etiquetado' }) titulo: string;
  @ApiProperty() bytes: number;
  @ApiProperty({ format: 'uri', description: 'Paquete firmado por 15 minutos' }) paqueteUrl: string;
}

export class ExportacionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) cursoId: string;
  @ApiProperty({ enum: FORMATOS }) formato: string;
  @ApiProperty({ enum: PERFILES_LMS }) perfilLms: string;
  @ApiProperty({ enum: MODOS_IDIOMA }) modoIdioma: string;
  @ApiProperty({ description: 'Versión del curso exportada; volver a exportar no cambia esta (RN-12-4)' }) versionCurso: number;
  @ApiProperty({ enum: ESTADOS_TRABAJO }) estado: string;
  @ApiProperty({ nullable: true, description: 'Peso del ZIP' }) bytes: number | null;
  @ApiProperty({ type: InformeExportacionDto, nullable: true }) informe: InformeExportacionDto | null;
  @ApiProperty({ nullable: true, description: 'Por qué terminó en ERROR' }) motivo: string | null;
  @ApiPropertyOptional({ enum: RELACIONES, description: 'HU-1901 · Solo con VIDEO_CORTO: el formato del video' }) relacion?: string;
  @ApiProperty({ nullable: true, description: 'Nombre del archivo: <proyecto>-scorm12-v<versión>.zip' }) nombreArchivo: string | null;
  @ApiProperty({ nullable: true, format: 'uri', description: 'Solo en COMPLETADO y en GET /exportaciones/{id}: descarga firmada por 15 minutos' }) descargaUrl: string | null;
  @ApiProperty() creadoEn: string;
  @ApiProperty({ type: EnlaceMaterialDto, nullable: true, description: 'HU-2024 · El enlace público, si está activo' }) enlace: EnlaceMaterialDto | null;
}

export class RecursoPesadoDto {
  @ApiProperty() id: string;
  @ApiProperty() nombre: string;
  @ApiProperty() bytes: number;
}

/** HU-1201 · Resultado de validar antes de exportar. Nunca bloquea por tamaño (RN-12-2): solo los errores impiden exportar. */
/** HU-1406 · Una fila de los créditos de IA del paquete. */
export class FilaCreditosDto {
  @ApiProperty({ example: 'Voz' }) que: string;
  @ApiProperty({ example: 'Google' }) proveedor: string;
  @ApiProperty({ example: 'es-US-Neural2-A' }) modelo: string;
  @ApiProperty() licencia: string;
}

/** HU-1406 · Créditos de IA que llevará el paquete (CP-107). */
export class CreditosDto {
  @ApiProperty({ example: 'Voz e ilustraciones generadas con IA y revisadas por AulasEducativas' }) aviso: string;
  @ApiProperty({ type: [FilaCreditosDto] }) filas: FilaCreditosDto[];
}

/** HU-0804 · Textos del curso con su inglés escrito. */
export class TextosInglesDto {
  @ApiProperty() traducidos: number;
  @ApiProperty() total: number;
}

/** HU-2017 · Un punto de la lista de control del paquete. */
export class ItemControlDto {
  @ApiProperty({ enum: ['nota', 'interacciones', 'suspend-data', 'sin-sonido-automatico', 'peso-medios', 'restos-otros-cursos', 'tipografias', 'subtitulos', 'privacidad'] }) id: string;
  @ApiProperty({ example: 'Subtítulos en todo audio y video' }) titulo: string;
  @ApiProperty({ enum: ['ok', 'falla', 'no-aplica'] }) estado: 'ok' | 'falla' | 'no-aplica';
  @ApiProperty({ description: 'Qué se revisó y qué se encontró' }) detalle: string;
  @ApiPropertyOptional({ description: 'Cómo arreglarlo (solo si falla)' }) arreglo?: string;
}

export class ValidacionDto {
  @ApiProperty({ enum: ['SCORM12', 'SCORM12_DINAMICO', 'HTML', 'VIDEO'] }) formato: 'SCORM12' | 'SCORM12_DINAMICO' | 'HTML' | 'VIDEO';
  @ApiProperty({ type: [String], description: 'Impiden exportar (el curso no cumple el esquema)' }) errores: string[];
  @ApiProperty({ type: [String], description: 'No impiden exportar: peso sobre el límite, archivos faltantes, suspend_data, pantallas sin aprobar' }) advertencias: string[];
  @ApiProperty({ description: 'Peso estimado del paquete en MB (1 MB = 1.048.576 bytes)' }) pesoEstimadoMb: number;
  @ApiProperty() pesoEstimadoBytes: number;
  @ApiProperty({ nullable: true, type: Number, description: 'Límite de subida del destino en MB; null en HTML (no hay LMS)' }) limiteMb: number | null;
  @ApiProperty({ enum: ['ficha', 'referencia'], nullable: true, description: 'ficha: la ficha de compatibilidad del cliente; referencia: LIMITE_SUBIDA_REFERENCIA_MB; null en HTML' }) origenLimite: 'ficha' | 'referencia' | null;
  @ApiProperty() superaLimite: boolean;
  @ApiProperty({ type: [String], description: 'Las 5 alternativas de docs/08 cuando se pasa el límite' }) alternativas: string[];
  @ApiProperty({ type: [RecursoPesadoDto], description: 'Los 5 recursos que más pesan' }) recursosPesados: RecursoPesadoDto[];
  @ApiProperty({ nullable: true, type: Number, description: 'Peor caso de cmi.suspend_data v2 (límite 4096); null en HTML' }) suspendDataCaracteres: number | null;
  @ApiProperty() pantallasTotal: number;
  @ApiProperty() pantallasSinAprobar: number;
  @ApiProperty({ type: [String] }) recursosFaltantes: string[];
  @ApiProperty({ enum: ['unico', 'mismo-paquete'], description: 'HU-0804 · Idiomas del paquete validado' }) modoIdioma: 'unico' | 'mismo-paquete';
  @ApiProperty({ type: TextosInglesDto, nullable: true, description: 'HU-0804 · En el paquete bilingüe, cuántos textos tienen su inglés; null con un solo idioma' }) textosIngles: TextosInglesDto | null;
  @ApiProperty({ description: 'HU-1001 · Objetivos con alertas de alineación; advierte, no bloquea' }) objetivosSinAlinear: number;
  @ApiProperty({ type: [ItemControlDto], description: 'HU-2017 · Lista de control del paquete: cada punto en ok, falla (con su arreglo) o no aplica. No bloquea' }) listaControl: ItemControlDto[];
  @ApiProperty({ type: CreditosDto, nullable: true, description: 'HU-1406 · Créditos de IA tal como saldrán en el paquete; null si ningún recurso es de IA' }) creditos: CreditosDto | null;
  @ApiPropertyOptional({ nullable: true, type: Number, description: 'HU-1816 · Solo en VIDEO: duración estimada del video en segundos (null si el curso tiene errores)' }) duracionS?: number | null;
}

/** HU-1815 · La publicación del SCORM dinámico de un curso, por modo de idioma. */
export class PublicacionDinamicaDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['unico', 'mismo-paquete'] }) modoIdioma: string;
  @ApiProperty({ description: 'Versión del curso que ven los participantes' }) versionCurso: number;
  @ApiProperty({ description: 'false: el envoltorio muestra que el curso no está disponible' }) activa: boolean;
  @ApiProperty({ format: 'uri', description: 'Carpeta del servidor que lee el envoltorio' }) servidor: string;
  @ApiProperty() actualizadoEn: string;
}

export class PublicacionCambioDto {
  @ApiProperty({ description: 'false la desactiva sin borrarla; true la vuelve a activar con la misma versión' })
  @IsBoolean() activa: boolean;
}
