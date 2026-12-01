import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { SuperadminsController } from './superadmins.controller.js';
import { SuperadminsService } from './superadmins.service.js';

/** SUP-367 · Configuración › Superadmins. */
@Module({ imports: [AuthModule], controllers: [SuperadminsController], providers: [SuperadminsService] })
export class SuperadminsModule {}
