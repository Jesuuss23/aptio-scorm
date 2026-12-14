import { Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiProperty, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Publico } from '../comun/roles.js';
import { FalWebhookService } from './fal-webhook.service.js';

export class FalWebhookRecibidoDto {
  @ApiProperty({ example: true }) recibido: true;
  @ApiProperty({ description: 'request_id de fal' }) requestId: string;
}

/** HU-2002 (ADR-025) · Resultados de fal, firmados con Ed25519 sobre el cuerpo crudo; sin sesión. */
@ApiTags('Conexiones IA')
@Controller('webhooks/fal')
@Publico()
export class FalWebhookController {
  constructor(private readonly fal: FalWebhookService) {}

  @Post()
  @HttpCode(200)
  @ApiHeader({ name: 'X-Fal-Webhook-Request-Id', required: true })
  @ApiHeader({ name: 'X-Fal-Webhook-User-Id', required: true })
  @ApiHeader({ name: 'X-Fal-Webhook-Timestamp', required: true, description: 'Segundos Unix; se rechaza con más de 300 s de diferencia' })
  @ApiHeader({ name: 'X-Fal-Webhook-Signature', required: true, description: 'Ed25519 en hexadecimal de request_id, user_id, timestamp y el SHA-256 del cuerpo, unidos con saltos de línea' })
  @ApiOkResponse({ type: FalWebhookRecibidoDto, description: 'Encolado para el worker (también si es una entrega repetida)' })
  @ApiUnauthorizedResponse({ description: 'FIRMA_NO_VALIDA: no se encola nada' })
  @ApiUnprocessableEntityResponse({ description: 'EVENTO_NO_VALIDO' })
  recibir(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<FalWebhookRecibidoDto> {
    res.setHeader('Cache-Control', 'no-store');
    return this.fal.recibir(req.body as Buffer | undefined, req.headers);
  }
}
