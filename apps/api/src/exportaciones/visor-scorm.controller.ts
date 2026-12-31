// HU-2023 · La página de «Probar SCORM» donde se abre un paquete exportado. La sirve la API, y no la web estática, para
// que lleve su propia política de contenido: la web no deja correr guiones `blob:` y el paquete los necesita. No lleva
// datos: es la misma para todos y el paquete se lo pasa el navegador de quien lo abre.
import { Controller, Get, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { paginaVisor, RUTA_VISOR } from '@aptio/exporters';
import type { Response } from 'express';
import { Publico } from '../comun/roles.js';

const PAGINA = paginaVisor();

@ApiExcludeController()
@Controller(RUTA_VISOR)
@Publico()
export class VisorScormController {
  @Get()
  pagina(@Res() res: Response): void {
    for (const [nombre, valor] of Object.entries(PAGINA.cabeceras)) res.setHeader(nombre, valor);
    res.send(PAGINA.html);
  }
}
