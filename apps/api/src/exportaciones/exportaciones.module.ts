import { Module } from '@nestjs/common';
import { RecursosModule } from '../recursos/recursos.module.js';
import { TrabajosModule } from '../trabajos/trabajos.module.js';
import { ExportacionesController } from './exportaciones.controller.js';
import { ExportacionesService } from './exportaciones.service.js';
import { ScormDinamicoController } from './scorm-dinamico.controller.js';

/** M12 · Entrega y LMS (HU-1202). HU-1815: lo que sirve el SCORM dinámico. */
@Module({ imports: [RecursosModule, TrabajosModule], controllers: [ExportacionesController, ScormDinamicoController], providers: [ExportacionesService] })
export class ExportacionesModule {}
