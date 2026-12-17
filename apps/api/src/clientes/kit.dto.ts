import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';
import { LIMITES_DIRECCION, MAX_REFERENCIAS_ACTIVAS, MODOS_TONOS_SVG, ORIGENES_REFERENCIA, PROVEEDORES_IMAGEN } from '@aptio/schema/ilustraciones';
import { ESTILOS_KIT, FAMILIAS_KIT, HEX } from '@aptio/schema/marca';
import { NIVELES_CALIDAD } from '@aptio/schema/nivel-calidad';
import { FONDOS_CLIP, MODOS_PERSONAJE, ZONAS_CONTENIDO } from '@aptio/schema/modo-personaje';
import { LADOS_PERSONAJE_ESCENA, LIMITES_ESCENA, MAX_ESCENAS } from '@aptio/schema/escenas-kit';
import { PERSONAJES_BASE } from '@aptio/schema/personajes-base';
import { PROVEEDORES_VOZ_KIT } from '@aptio/schema/voz';
import { LICENCIAS_PERSONAJE, LIMITES_PERSONAJE, ORIGENES_VOZ_PERSONAJE, VISTAS_PERSONAJE } from '@aptio/schema/personaje-kit';
import { DisenoPersonajeDto } from './personaje-ia.dto.js';

export const PROVEEDORES_VOZ = PROVEEDORES_VOZ_KIT;
const hex = { message: '$property debe ser un color #RRGGBB' };

export class PaletaDto {
  @ApiProperty({ example: '#12355B' }) @Matches(HEX, hex) primario: string;
  @ApiProperty({ example: '#2E7D6B' }) @Matches(HEX, hex) secundario: string;
  @ApiProperty({ example: '#F2A900' }) @Matches(HEX, hex) acento: string;
  @ApiProperty({ example: '#F5F7FA' }) @Matches(HEX, hex) fondo: string;
  @ApiProperty({ example: '#102033' }) @Matches(HEX, hex) texto: string;
}

export class TipografiasDto {
  @ApiProperty({ enum: FAMILIAS_KIT }) @IsIn(FAMILIAS_KIT) titulos: string;
  @ApiProperty({ enum: FAMILIAS_KIT }) @IsIn(FAMILIAS_KIT) textos: string;
}

export class VozDto {
  @ApiProperty({ enum: PROVEEDORES_VOZ, example: 'google' }) @IsIn(PROVEEDORES_VOZ) proveedor: string;
  @ApiProperty({ example: 'es-US-Neural2-A' }) @IsString() @MaxLength(80) voz: string;
  @ApiPropertyOptional({ minimum: 0.5, maximum: 2, default: 1 }) @IsOptional() @IsNumber() @Min(0.5) @Max(2) velocidad?: number;
  @ApiPropertyOptional({ example: 'Roxas - Latino Narrator', description: 'HU-2007 · Nombre visible de la voz principal' }) @IsOptional() @IsString() @MaxLength(80) nombre?: string;
  @ApiPropertyOptional({ example: 'ztwZnGFc2Casuvd49Dzj', description: 'HU-2007 · Voz de respaldo si la principal deja de estar disponible' }) @IsOptional() @IsString() @MaxLength(80) respaldo?: string;
  @ApiPropertyOptional({ example: 'Aria', description: 'HU-2007 · Voz de último recurso' }) @IsOptional() @IsString() @MaxLength(80) ultimoRecurso?: string;
  @ApiPropertyOptional({ minimum: 0.5, maximum: 2, default: 1, description: 'HU-2007 · Velocidad para los clips de video (se guarda; se usa con el avatar)' }) @IsOptional() @IsNumber() @Min(0.5) @Max(2) velocidadVideos?: number;
}

export class VocesDto {
  @ApiPropertyOptional({ type: VozDto }) @IsOptional() @ValidateNested() @Type(() => VozDto) es?: VozDto;
  @ApiPropertyOptional({ type: VozDto }) @IsOptional() @ValidateNested() @Type(() => VozDto) en?: VozDto;
}

export class KitEntradaDto {
  @ApiProperty({ enum: ESTILOS_KIT }) @IsIn(ESTILOS_KIT) estilo: string;
  @ApiProperty({ type: PaletaDto }) @ValidateNested() @Type(() => PaletaDto) paleta: PaletaDto;
  @ApiProperty({ type: TipografiasDto }) @ValidateNested() @Type(() => TipografiasDto) tipografias: TipografiasDto;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Imagen PNG, JPEG o WebP subida para este cliente' })
  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsUUID() logoRecursoId?: string | null;
  @ApiProperty({ type: VocesDto }) @ValidateNested() @Type(() => VocesDto) voces: VocesDto;
  @ApiProperty({ description: 'Versión leída (bloqueo optimista, RN-02-3). 0 para crear el kit.' }) @IsInt() @Min(0) version: number;
}

export class PersonajeEntradaDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'SVG subido (y saneado) para este cliente. Va este o `baseId`.' }) @IsOptional() @IsUUID() recursoId?: string;
  @ApiPropertyOptional({ enum: PERSONAJES_BASE.map((p) => p.id), description: 'HU-1826 · Un personaje base del catálogo de Aptio. Va este o `recursoId`.' })
  @IsOptional() @IsIn(PERSONAJES_BASE.map((p) => p.id)) baseId?: string;
  @ApiPropertyOptional({ type: DisenoPersonajeDto, description: 'HU-1827 · Un personaje armado con piezas sobre la plantilla de Ana (propuesto por IA-25 y ajustado). Va este, `recursoId` o `baseId`.' })
  @IsOptional() @ValidateNested() @Type(() => DisenoPersonajeDto) diseno?: DisenoPersonajeDto;
  @ApiPropertyOptional({ format: 'uuid', description: 'HU-1827 · Con `diseno`: el pedido de IA-25 del que salió, para marcarlo como generado con IA' })
  @IsOptional() @IsUUID() trabajoId?: string;
  @ApiProperty({ example: 'Ana' }) @IsString() @MaxLength(60) nombre: string;
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

export class PersonajeDto {
  @ApiProperty({ format: 'uuid' }) recursoId: string;
  @ApiProperty() nombre: string;
  @ApiProperty({ type: [String], example: ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'X'] }) bocasDisponibles: string[];
  @ApiProperty({ type: [String], example: ['G'] }) bocasFaltantes: string[];
  @ApiProperty({ example: { G: 'B' }, description: 'Boca que reemplaza a la que falta (RN-07-3)' }) reemplazos: Record<string, string>;
  @ApiProperty({ type: [String] }) poses: string[];
  @ApiPropertyOptional({ description: 'HU-1824 · Tiene el esqueleto completo y se anima con gestos; si no, con las poses fijas' }) articulado?: boolean;
  @ApiProperty({ type: [String] }) avisos: string[];
  @ApiProperty({ type: [String], description: 'Lo que se quitó al sanear el SVG' }) eliminadosAlSanear: string[];
  @ApiPropertyOptional({ format: 'uri', description: 'URL firmada de 15 minutos del SVG saneado' }) url?: string;
  @ApiPropertyOptional({ description: 'HU-1826 · El personaje base del catálogo del que salió, si no es propio del cliente' }) baseId?: string;
  @ApiPropertyOptional({ type: DisenoPersonajeDto, description: 'HU-1827 · Las piezas con que se armó, si se armó sobre la plantilla de Ana' }) diseno?: DisenoPersonajeDto;
  @ApiPropertyOptional({ description: 'HU-1827 · Lo propuso la IA (IA-25); el diseñador lo revisó al usarlo' }) generadoConIa?: boolean;
}

export class ContrasteDto {
  @ApiProperty() textoFondo: number;
  @ApiProperty() cumpleAA: boolean;
}

export class AdvertenciaKitDto {
  @ApiProperty({ example: 'CONTRASTE_BAJO' }) codigo: string;
  @ApiProperty() mensaje: string;
  @ApiProperty({ type: [String] }) colores: string[];
  @ApiProperty() relacion: number;
}

/** HU-1808 (ADR-018, SUP-379) · Dirección de arte de las ilustraciones del cliente. */
export class DireccionArteDto {
  @ApiProperty({ example: 'Ilustración vectorial plana, formas geométricas limpias, trazos gruesos y sin degradados', maxLength: LIMITES_DIRECCION.campo })
  @IsString() @MaxLength(LIMITES_DIRECCION.campo) tecnica: string;
  @ApiProperty({ example: 'Luz cenital suave con sombras planas cortas', maxLength: LIMITES_DIRECCION.campo }) @IsString() @MaxLength(LIMITES_DIRECCION.campo) luz: string;
  @ApiProperty({ example: 'Planta industrial con tableros, tuberías y equipos de seguridad', maxLength: LIMITES_DIRECCION.campo })
  @IsString() @MaxLength(LIMITES_DIRECCION.campo) escenario: string;
  @ApiProperty({ type: [String], maxItems: LIMITES_DIRECCION.reglas, example: ['Sin personas reconocibles', 'Sin texto dentro de la imagen'] })
  @IsArray() @ArrayMaxSize(LIMITES_DIRECCION.reglas) @IsString({ each: true }) @MaxLength(LIMITES_DIRECCION.regla, { each: true }) reglas: string[];
  @ApiProperty({ enum: PROVEEDORES_IMAGEN, example: 'recraft' }) @IsIn(PROVEEDORES_IMAGEN) proveedor: string;
  @ApiPropertyOptional({ maxLength: 60, example: 'light beige', description: 'HU-2004 · Nano Banana Pro: el espacio libre a la izquierda para el texto («white» si falta)' })
  @IsOptional() @IsString() @MaxLength(60) fondo?: string;
  @ApiPropertyOptional({ maxLength: 60, example: 'soil', description: 'HU-2004 · Nano Banana Pro: la franja de suelo que se repite en la serie (vacío: sin suelo)' })
  @IsOptional() @IsString() @MaxLength(60) suelo?: string;
  @ApiPropertyOptional({ enum: MODOS_TONOS_SVG, description: 'HU-2006 · Recraft (SVG): aplanar a los colores del kit (por defecto) o derivar las sombras con su matiz' })
  @IsOptional() @IsIn(MODOS_TONOS_SVG) tonos?: (typeof MODOS_TONOS_SVG)[number];
}

export class DireccionArteEntradaDto {
  @ApiProperty({ type: DireccionArteDto, nullable: true, description: 'null vuelve a la dirección derivada del estilo del kit' })
  @ValidateIf((_o, v) => v !== null) @ValidateNested() @Type(() => DireccionArteDto) direccion: DireccionArteDto | null;
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

/** HU-2001 (ADR-026) · Nivel de calidad que heredan los cursos del cliente. */
/** ADR-027 · Modo del personaje en el curso y dónde va el contenido sobre el clip. */
export class ModoPersonajeDto {
  @ApiProperty({ enum: MODOS_PERSONAJE, description: 'narrador: personaje SVG animado; animado (ADR-032): el personaje del cliente animado por cuadros dentro del curso, sin video; cliente: clip de video del personaje del cliente' }) @IsIn(MODOS_PERSONAJE) modo: (typeof MODOS_PERSONAJE)[number];
  @ApiProperty({ enum: ZONAS_CONTENIDO, description: 'Zona del clip donde va el contenido' }) @IsIn(ZONAS_CONTENIDO) zona: (typeof ZONAS_CONTENIDO)[number];
  @ApiPropertyOptional({ enum: FONDOS_CLIP, description: 'ADR-031 · recortado (por defecto): solo el personaje, recortado de una toma sobre verde y parado en la escena del kit; video: el clip con su fondo a pantalla completa (ADR-027)' })
  @IsOptional() @IsIn(FONDOS_CLIP) fondo?: (typeof FONDOS_CLIP)[number];
}

/** ADR-032 · Un cuadro listo del personaje del cliente animado. */
export class CuadroPersonajeAnimadoDto {
  @ApiProperty({ example: 'boca_abierta' }) cuadro: string;
  @ApiProperty({ format: 'uuid' }) recursoId: string;
  @ApiPropertyOptional({ description: 'URL firmada del cuadro (WebP con transparencia)' }) url?: string;
}
export class PersonajeAnimadoDto {
  @ApiProperty({ description: 'Están los cuadros mínimos (base y dos bocas): se puede elegir el modo «animado»' }) lista: boolean;
  @ApiProperty({ type: [CuadroPersonajeAnimadoDto] }) cuadros: CuadroPersonajeAnimadoDto[];
}

export class ModoPersonajeEntradaDto extends ModoPersonajeDto {
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

export class NivelCalidadEntradaDto {
  @ApiProperty({ enum: NIVELES_CALIDAD }) @IsIn(NIVELES_CALIDAD) nivel: (typeof NIVELES_CALIDAD)[number];
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

/** ADR-028 · Zona del contenido sobre la escena, en % del cuadro 16:9. */
export class ZonaEscenaDto {
  @ApiProperty({ minimum: 0, maximum: 100, example: 30 }) @IsNumber() @Min(0) @Max(100) x: number;
  @ApiProperty({ minimum: 0, maximum: 100, example: 12 }) @IsNumber() @Min(0) @Max(100) y: number;
  @ApiProperty({ minimum: 0, maximum: 100, example: 62 }) @IsNumber() @Min(0) @Max(100) ancho: number;
  @ApiProperty({ minimum: 0, maximum: 100, example: 66 }) @IsNumber() @Min(0) @Max(100) alto: number;
}

/** ADR-028 · Una escena del kit: imagen de fondo de las pantallas, con la zona del contenido y el lado del narrador. */
export class EscenaKitDto {
  @ApiProperty({ maxLength: LIMITES_ESCENA.id, example: 'oficina' }) @IsString() @MaxLength(LIMITES_ESCENA.id) @Matches(/^[A-Za-z0-9_-]+$/) id: string;
  @ApiProperty({ maxLength: LIMITES_ESCENA.nombre, example: 'Oficina con pizarra' }) @IsString() @MaxLength(LIMITES_ESCENA.nombre) nombre: string;
  @ApiProperty({ format: 'uuid', description: 'Imagen de la biblioteca del cliente (PNG, JPEG o WebP), de preferencia 16:9' }) @IsUUID() recursoId: string;
  @ApiProperty({ type: ZonaEscenaDto }) @ValidateNested() @Type(() => ZonaEscenaDto) zona: ZonaEscenaDto;
  @ApiProperty({ enum: LADOS_PERSONAJE_ESCENA, description: 'Dónde se para el narrador animado' }) @IsIn(LADOS_PERSONAJE_ESCENA) personaje: (typeof LADOS_PERSONAJE_ESCENA)[number];
  @ApiProperty({ maxLength: LIMITES_ESCENA.licencia, example: 'Del cliente', description: 'Quién tiene los derechos (ADR-010)' }) @IsString() @MaxLength(LIMITES_ESCENA.licencia) licencia: string;
  @ApiPropertyOptional({ description: 'Solo en la respuesta: URL firmada de la imagen' }) @IsOptional() @IsString() url?: string;
}

export class EscenasKitEntradaDto {
  @ApiProperty({ type: [EscenaKitDto], maxItems: MAX_ESCENAS }) @IsArray() @ArrayMaxSize(MAX_ESCENAS) @ValidateNested({ each: true }) @Type(() => EscenaKitDto) escenas: EscenaKitDto[];
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

/** HU-2004 (ADR-025) · Una imagen que fija el estilo de las ilustraciones de Nano Banana Pro. */
export class ReferenciaEstiloDto {
  @ApiProperty({ format: 'uuid', description: 'Imagen de la biblioteca del cliente (PNG, JPEG o WebP)' }) @IsUUID() recursoId: string;
  @ApiProperty({ enum: ORIGENES_REFERENCIA, description: 'Subida por el cliente o ilustración ya aprobada de un curso' }) @IsIn(ORIGENES_REFERENCIA) origen: (typeof ORIGENES_REFERENCIA)[number];
  @ApiProperty({ maxLength: 200, example: 'Del cliente', description: 'Quién tiene los derechos (ADR-010)' }) @IsString() @MaxLength(200) licencia: string;
  @ApiProperty({ description: `Hasta ${MAX_REFERENCIAS_ACTIVAS} activas` }) @IsBoolean() activa: boolean;
  @ApiPropertyOptional({ description: 'Solo en la respuesta: nombre de la imagen' }) @IsOptional() @IsString() nombre?: string;
  @ApiPropertyOptional({ description: 'Solo en la respuesta: URL firmada de la imagen' }) @IsOptional() @IsString() url?: string;
}

export class ReferenciasEstiloEntradaDto {
  @ApiProperty({ type: [ReferenciaEstiloDto], maxItems: 12 }) @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => ReferenciaEstiloDto) referencias: ReferenciaEstiloDto[];
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

/** HU-2012 (ADR-025) · Una imagen del personaje del cliente. */
export class ReferenciaPersonajeDto {
  @ApiProperty({ format: 'uuid', description: 'Imagen de la biblioteca del cliente' }) @IsUUID() recursoId: string;
  @ApiProperty({ enum: VISTAS_PERSONAJE }) @IsIn(VISTAS_PERSONAJE) vista: (typeof VISTAS_PERSONAJE)[number];
  @ApiPropertyOptional({ description: 'Solo en la respuesta: URL firmada de la imagen' }) @IsOptional() @IsString() url?: string;
}
export class VozPersonajeDto {
  @ApiProperty({ maxLength: LIMITES_PERSONAJE.voz, example: 'roxas' }) @IsString() @MaxLength(LIMITES_PERSONAJE.voz) id: string;
  @ApiProperty({ maxLength: LIMITES_PERSONAJE.voz, example: 'Roxas' }) @IsString() @MaxLength(LIMITES_PERSONAJE.voz) nombre: string;
  @ApiProperty({ enum: ORIGENES_VOZ_PERSONAJE }) @IsIn(ORIGENES_VOZ_PERSONAJE) origen: (typeof ORIGENES_VOZ_PERSONAJE)[number];
}
export class DerechosPersonajeDto {
  @ApiProperty({ maxLength: LIMITES_PERSONAJE.titular, description: 'Quién es dueño del personaje' }) @IsString() @MaxLength(LIMITES_PERSONAJE.titular) titular: string;
  @ApiProperty({ enum: LICENCIAS_PERSONAJE }) @IsIn(LICENCIAS_PERSONAJE) licencia: (typeof LICENCIAS_PERSONAJE)[number];
  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Contrato o licencia, en la biblioteca del cliente' }) @IsOptional() @ValidateIf((_o, v) => v !== null) @IsUUID() evidenciaRecursoId?: string | null;
  @ApiProperty() @IsBoolean() basadoEnPersonaReal: boolean;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'Obligatorio si está basado en una persona real: el consentimiento firmado' }) @IsOptional() @ValidateIf((_o, v) => v !== null) @IsUUID() consentimientoRecursoId?: string | null;
}
/** HU-2012 (ADR-025) · El personaje propio del cliente (su avatar). */
export class PersonajeClienteDto {
  @ApiProperty({ maxLength: LIMITES_PERSONAJE.nombre, example: 'Presentadora SUNAT' }) @IsString() @MaxLength(LIMITES_PERSONAJE.nombre) nombre: string;
  @ApiProperty({ maxLength: LIMITES_PERSONAJE.rasgos, description: 'Rasgos fijos en inglés que van en cada prompt' }) @IsString() @MaxLength(LIMITES_PERSONAJE.rasgos) descripcionPrompt: string;
  @ApiProperty({ type: [ReferenciaPersonajeDto], description: 'De 1 a 4; la primera es la principal' }) @IsArray() @ArrayMaxSize(LIMITES_PERSONAJE.referencias) @ValidateNested({ each: true }) @Type(() => ReferenciaPersonajeDto) referencias: ReferenciaPersonajeDto[];
  @ApiPropertyOptional({ format: 'uuid', nullable: true, description: 'La escena típica del cliente' }) @IsOptional() @ValidateIf((_o, v) => v !== null) @IsUUID() escenarioRecursoId?: string | null;
  @ApiPropertyOptional({ description: 'Solo en la respuesta: URL firmada del escenario' }) @IsOptional() @IsString() escenarioUrl?: string;
  @ApiProperty({ type: VozPersonajeDto, nullable: true }) @ValidateIf((_o, v) => v !== null) @ValidateNested() @Type(() => VozPersonajeDto) voz: VozPersonajeDto | null;
  @ApiProperty({ enum: [true], description: 'Siempre verdadero: los logos van como capa, la IA no los genera' }) @IsBoolean() logosComoCapa: true;
  @ApiProperty({ type: DerechosPersonajeDto }) @ValidateNested() @Type(() => DerechosPersonajeDto) derechos: DerechosPersonajeDto;
  @ApiPropertyOptional({ description: 'HU-2013 · Solo en la respuesta: la ficha está aprobada. Al guardar vuelve a falso' }) @IsOptional() @IsBoolean() fichaAprobada?: boolean;
  @ApiPropertyOptional({ type: [String], description: 'Solo en la respuesta: avisos que no impiden guardar (licencia de banco de imágenes)' }) @IsOptional() @IsArray() @IsString({ each: true }) avisos?: string[];
}
export class PersonajeClienteEntradaDto {
  @ApiProperty({ type: PersonajeClienteDto, nullable: true, description: 'null quita el personaje del cliente' }) @ValidateIf((_o, v) => v !== null) @ValidateNested() @Type(() => PersonajeClienteDto) personaje: PersonajeClienteDto | null;
  @ApiProperty({ description: 'Versión leída del kit (RN-02-3)' }) @IsInt() @Min(1) version: number;
}

export class KitDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) clienteId: string;
  @ApiProperty({ enum: ESTILOS_KIT }) estilo: string;
  @ApiProperty({ type: PaletaDto }) paleta: PaletaDto;
  @ApiProperty({ type: TipografiasDto }) tipografias: TipografiasDto;
  @ApiProperty({ format: 'uuid', nullable: true }) logoRecursoId: string | null;
  @ApiPropertyOptional({ format: 'uri', description: 'URL firmada de 15 minutos del logo' }) logoUrl?: string;
  @ApiProperty({ type: PersonajeDto, nullable: true }) personaje: PersonajeDto | null;
  @ApiProperty({ type: VocesDto }) voces: VocesDto;
  @ApiProperty({ type: DireccionArteDto, nullable: true, description: 'HU-1808 · Dirección de arte guardada; null si todavía se deriva del estilo' })
  direccionArte: DireccionArteDto | null;
  @ApiProperty({ type: DireccionArteDto, description: 'La que se propone desde el estilo del kit (la usa un curso cuando el kit no tiene una guardada)' })
  direccionSugerida: DireccionArteDto;
  @ApiProperty({ enum: NIVELES_CALIDAD, description: 'HU-2001 (ADR-026) · Nivel de calidad que heredan los cursos del cliente' }) nivelCalidad: string;
  @ApiProperty({ type: [ReferenciaEstiloDto], description: 'HU-2004 (ADR-025) · Referencias de estilo para Nano Banana Pro' }) referenciasEstilo: ReferenciaEstiloDto[];
  @ApiProperty({ type: PersonajeClienteDto, nullable: true, description: 'HU-2012 (ADR-025) · Personaje propio del cliente (su avatar); null si no tiene' }) personajeCliente: PersonajeClienteDto | null;
  @ApiProperty({ type: ModoPersonajeDto, description: 'ADR-027 · Modo del personaje; con la ficha del personaje del cliente sin aprobar, vale como narrador' }) modoPersonaje: ModoPersonajeDto;
  @ApiPropertyOptional({ type: PersonajeAnimadoDto, nullable: true, description: 'ADR-032 · Los cuadros listos del personaje del cliente animado; null si la ficha aprobada no los tiene' }) personajeAnimado?: PersonajeAnimadoDto | null;
  @ApiProperty({ type: [EscenaKitDto], description: 'ADR-028 · Escenas de fondo de las pantallas, hasta 3, que se alternan' }) escenas: EscenaKitDto[];
  @ApiProperty() version: number;
  @ApiProperty() actualizadoEn: string;
  @ApiProperty({ type: ContrasteDto }) contraste: ContrasteDto;
  @ApiProperty({ type: [AdvertenciaKitDto], description: 'Avisos que no bloquean el guardado (RN-02-2)' }) advertencias: AdvertenciaKitDto[];
}
