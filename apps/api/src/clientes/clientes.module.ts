import { Module } from '@nestjs/common';
import { RecursosModule } from '../recursos/recursos.module.js';
import { TrabajosModule } from '../trabajos/trabajos.module.js';
import { ClientesController } from './clientes.controller.js';
import { ClientesService } from './clientes.service.js';
import { FichasController } from './fichas.controller.js';
import { FichasService } from './fichas.service.js';
import { GlosarioController } from './glosario.controller.js';
import { GlosarioService } from './glosario.service.js';
import { FichaPersonajeController } from './ficha-personaje.controller.js';
import { FichaPersonajeService } from './ficha-personaje.service.js';
import { EscenasIaController } from './escenas-ia.controller.js';
import { EscenasIaService } from './escenas-ia.service.js';
import { VozDisenadaController } from './voz-disenada.controller.js';
import { VozDisenadaService } from './voz-disenada.service.js';
import { KitController } from './kit.controller.js';
import { KitExtraccionController } from './kit-extraccion.controller.js';
import { KitExtraccionService } from './kit-extraccion.service.js';
import { PersonajeIaController } from './personaje-ia.controller.js';
import { PersonajeIaService } from './personaje-ia.service.js';
import { KitService } from './kit.service.js';
import { PantallasModeloController } from './pantallas-modelo.controller.js';
import { PantallasModeloService } from './pantallas-modelo.service.js';

@Module({
  imports: [RecursosModule, TrabajosModule],
  controllers: [ClientesController, KitController, KitExtraccionController, PersonajeIaController, PantallasModeloController, GlosarioController, FichasController, FichaPersonajeController, EscenasIaController, VozDisenadaController],
  providers: [ClientesService, KitService, KitExtraccionService, PersonajeIaService, PantallasModeloService, GlosarioService, FichasService, FichaPersonajeService, EscenasIaService, VozDisenadaService],
  exports: [ClientesService, PantallasModeloService, GlosarioService],
})
export class ClientesModule {}
