import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** HU-1801 · Lo que pega el superadmin (dato no confiable: lo valida `@aptio/schema/llaves`). Nunca se devuelve. */
export class LlaveEntradaDto {
  @ApiProperty({ example: 'sk-ant-…', maxLength: 4096, writeOnly: true }) valor: string;
}

export class PruebaLlaveDto {
  @ApiProperty() en: string;
  @ApiProperty() ok: boolean;
  @ApiProperty({ example: 'Claude respondió con claude-opus-5-5' }) mensaje: string;
}

/** El estado de una llave, nunca su valor. */
export class EstadoLlaveDto {
  @ApiProperty({ example: 'ANTHROPIC_API_KEY' }) variable: string;
  @ApiProperty({ example: 'API key' }) etiqueta: string;
  @ApiPropertyOptional({ example: 'sk-ant-…' }) formato?: string;
  @ApiProperty({ enum: ['boveda', 'entorno'], nullable: true, description: 'boveda: guardada desde el panel (manda); entorno: viene del .env o de Secrets Manager; null: sin configurar' }) origen: 'boveda' | 'entorno' | null;
  @ApiProperty({ nullable: true, example: '2026-12-02T15:00:00.000Z' }) guardadaEn: string | null;
  @ApiProperty({ nullable: true, example: 'Máximo Pérez' }) guardadaPor: string | null;
  @ApiProperty({ type: PruebaLlaveDto, nullable: true }) prueba: PruebaLlaveDto | null;
}

export class ServicioLlavesDto {
  @ApiProperty({ example: 'anthropic' }) codigo: string;
  @ApiProperty({ example: 'Claude (Anthropic)' }) nombre: string;
  @ApiProperty({ example: 'https://console.anthropic.com/settings/keys' }) enlace: string;
  @ApiProperty({ description: 'Si «Probar» hace una llamada mínima al proveedor' }) probar: boolean;
  @ApiProperty({ type: [EstadoLlaveDto] }) llaves: EstadoLlaveDto[];
}

export class SeccionLlavesDto {
  @ApiProperty({ enum: ['ia', 'pasarelas', 'facturacion', 'crm', 'correo', 'google'] }) codigo: string;
  @ApiProperty({ example: 'IA' }) nombre: string;
  @ApiProperty({ type: [ServicioLlavesDto] }) servicios: ServicioLlavesDto[];
}

export class EstadoBovedaDto {
  @ApiProperty({ description: 'false en producción sin BOVEDA_KMS_ID ni BOVEDA_CLAVE_MAESTRA: no se puede guardar' }) disponible: boolean;
  @ApiProperty({ enum: ['kms', 'clave', 'desarrollo'], nullable: true }) modo: 'kms' | 'clave' | 'desarrollo' | null;
}

export class LlavesDto {
  @ApiProperty({ type: EstadoBovedaDto }) boveda: EstadoBovedaDto;
  @ApiProperty({ type: [SeccionLlavesDto] }) secciones: SeccionLlavesDto[];
}

export class ResultadoPruebaLlavesDto {
  @ApiProperty() ok: boolean;
  @ApiProperty({ enum: ['simulado', 'real'] }) modo: 'simulado' | 'real';
  @ApiProperty({ example: 'Stripe aceptó la llave de pruebas' }) mensaje: string;
}
