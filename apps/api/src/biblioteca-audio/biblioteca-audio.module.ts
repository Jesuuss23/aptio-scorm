import { Module } from '@nestjs/common';
import { RecursosModule } from '../recursos/recursos.module.js';
import { BibliotecaAudioController } from './biblioteca-audio.controller.js';
import { BibliotecaAudioService } from './biblioteca-audio.service.js';

/** HU-2010 (ADR-025) · Biblioteca de música y efectos de la organización. */
@Module({ imports: [RecursosModule], controllers: [BibliotecaAudioController], providers: [BibliotecaAudioService] })
export class BibliotecaAudioModule {}
