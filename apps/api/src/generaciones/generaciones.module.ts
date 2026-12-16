import { Module } from '@nestjs/common';
import { CursosModule } from '../cursos/cursos.module.js';
import { TrabajosModule } from '../trabajos/trabajos.module.js';
import { VentasModule } from '../ventas/ventas.module.js';
import { GeneracionesController } from './generaciones.controller.js';
import { GeneracionesService } from './generaciones.service.js';

@Module({ imports: [TrabajosModule, VentasModule, CursosModule], controllers: [GeneracionesController], providers: [GeneracionesService] })
export class GeneracionesModule {}
