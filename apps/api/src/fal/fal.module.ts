import { Module } from '@nestjs/common';
import { FalWebhookController } from './fal-webhook.controller.js';
import { FalWebhookService } from './fal-webhook.service.js';

/** HU-2002 (ADR-025) · Conexión con fal: el webhook de resultados. */
@Module({ controllers: [FalWebhookController], providers: [FalWebhookService] })
export class FalModule {}
