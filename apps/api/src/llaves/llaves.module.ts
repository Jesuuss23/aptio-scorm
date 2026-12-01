import { Module } from '@nestjs/common';
import { LlavesController } from './llaves.controller.js';
import { LlavesService } from './llaves.service.js';

/** HU-1801 (ADR-013) · Bóveda de llaves del superadmin. Va antes que los demás módulos: al arrancar pone la bóveda sobre el entorno. */
@Module({ controllers: [LlavesController], providers: [LlavesService], exports: [LlavesService] })
export class LlavesModule {}
