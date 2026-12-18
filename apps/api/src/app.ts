import { HttpStatus, type INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppModule } from './app.module.js';
import { BaseDatosService } from './base-datos/base-datos.service.js';
import { AuditorAccesoCruzado } from './comun/acceso-cruzado.js';
import { FiltroErrores } from './comun/filtro-errores.js';

export const PREFIJO = 'api/v1';

type Siguiente = (e?: unknown) => void;
/** Lee el cuerpo entero como Buffer y marca la petición como leída (el parser de JSON la salta). */
export const cuerpoCrudo = (limite: number) => (req: IncomingMessage & { body?: unknown; _body?: boolean }, res: ServerResponse, next: Siguiente) => {
  if (req.method !== 'POST') return next();
  const partes: Buffer[] = [];
  let total = 0;
  let cortado = false;
  req.on('data', (c: Buffer) => {
    total += c.length;
    if (total > limite) {
      if (!cortado) {
        cortado = true;
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ codigo: 'DEMASIADO_GRANDE', mensaje: 'El evento es demasiado grande' }));
      }
      return;
    }
    partes.push(c);
  });
  req.on('end', () => {
    if (cortado) return;
    req.body = Buffer.concat(partes);
    req._body = true;
    next();
  });
  req.on('error', (e) => next(e));
};

/**
 * HU-1405 · Cuántos proxies hay delante de la API (`TRUST_PROXY`): en la nube son 2, CloudFront y el balanceador. Con
 * eso Express toma de `X-Forwarded-For` la IP del visitante para los límites por IP (SUP-169); sin la variable, 0.
 */
export function saltosProxy(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.TRUST_PROXY ?? 0);
  return Number.isInteger(n) && n >= 0 && n <= 5 ? n : 0;
}

/** Configuración común a la app real y a las pruebas: prefijo, validación, errores y OpenAPI. */
export function configurarApp(app: INestApplication): INestApplication {
  // HU-1508 · El sitio público pre-renderizado queda fuera del prefijo de la API.
  app.setGlobalPrefix(PREFIJO, {
    // HU-1601 · También el envío del formulario de contacto (`POST /s/_lead`), que funciona sin JavaScript.
    // HU-1603 · Y los eventos de los popups (`POST /s/_popup`). HU-1607 · Y las visitas anónimas (`POST /s/_visita`).
    exclude: [
      { path: 's', method: RequestMethod.GET }, { path: 's/{*ruta}', method: RequestMethod.GET }, { path: 's/_lead', method: RequestMethod.POST }, { path: 's/_popup', method: RequestMethod.POST },
      { path: 's/_cita', method: RequestMethod.POST }, { path: 's/_visita', method: RequestMethod.POST },
    ],
  });
  // M5 · Sin la cabecera X-Powered-By (no anuncia Express).
  (app as NestExpressApplication).disable?.('x-powered-by');
  // Cierre §6 · Cabeceras de seguridad (helmet). La API solo responde JSON: su política de contenido no carga nada y no
  // se deja enmarcar. El sitio público (`/s/…`) pone después su propia política por página. HSTS solo en producción, que
  // es donde hay HTTPS delante. La documentación generada (fuera de producción) necesita sus scripts: queda sin política.
  const cabeceras = (csp: boolean) => helmet({
    contentSecurityPolicy: csp ? { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] } } : false,
    strictTransportSecurity: process.env.NODE_ENV === 'production' ? { maxAge: 15_552_000, includeSubDomains: false } : false,
    // Los archivos se sirven desde el almacén con URL firmada, no desde la API: no hace falta abrir ni cerrar esto.
    crossOriginResourcePolicy: false,
  });
  const conPolitica = cabeceras(true);
  const sinPolitica = cabeceras(false);
  app.use((req: IncomingMessage, res: ServerResponse, next: Siguiente) => ((req.url ?? '').startsWith(`/${PREFIJO}/docs`) ? sinPolitica : conPolitica)(req, res, next));
  app.use(cookieParser());
  const saltos = saltosProxy();
  if (saltos > 0) (app as NestExpressApplication).set('trust proxy', saltos);
  // HU-1703 · Los webhooks de pago llegan como el cuerpo crudo (Buffer): la firma HMAC se calcula sobre los bytes tal como
  // llegaron, antes de que el parser de JSON los toque. Hasta 64 KB; más, 413.
  app.use(`/${PREFIJO}/webhooks/pago`, cuerpoCrudo(64 * 1024));
  // HU-1707 · Igual el aviso del OSE.
  app.use(`/${PREFIJO}/webhooks/ose`, cuerpoCrudo(64 * 1024));
  // HU-2002 · El webhook de fal firma el cuerpo crudo; las salidas traen solo URLs, pero se deja margen (5 MB).
  app.use(`/${PREFIJO}/webhooks/fal`, cuerpoCrudo(5 * 1024 * 1024));
  // HU-1509 · El logo y el favicon llegan como el archivo mismo (SVG o PNG), hasta 200 KB; más, 413 DEMASIADO_GRANDE.
  (app as NestExpressApplication).useBodyParser('raw', { type: ['image/svg+xml', 'image/png'], limit: '200kb' });
  app.enableCors({ origin: process.env.WEB_URL ?? 'http://localhost:5173', credentials: true });
  app.useGlobalPipes(
    // 422 para datos no válidos, como define docs/api/openapi.yaml (respuesta NoValido).
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    }),
  );
  // HU-1701 · El 404 de un recurso de otra organización queda en la auditoría de plataforma (CP-139).
  // Una app de prueba sin base de datos (o con la base simulada) queda sin auditor.
  let bd: BaseDatosService | undefined;
  try {
    bd = app.get(BaseDatosService, { strict: false });
  } catch {
    bd = undefined;
  }
  app.useGlobalFilters(new FiltroErrores(bd?.cliente && bd.enSegundoPlano ? new AuditorAccesoCruzado(bd.cliente, (t) => bd.enSegundoPlano(t)) : undefined));

  // M5 · La documentación generada no se publica en producción (ni en el entorno de pruebas de la nube, que también corre
  // con NODE_ENV=production): el contrato vive en docs/api/openapi.yaml.
  if (process.env.NODE_ENV === 'production') return app;
  const config = new DocumentBuilder()
    .setTitle('Aptio SCORM · API')
    .setDescription('Generado desde el código. El contrato de referencia es docs/api/openapi.yaml.')
    .setVersion('0.2.0')
    .addCookieAuth('sesion')
    .build();
  SwaggerModule.setup(`${PREFIJO}/docs`, app, () => SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: `${PREFIJO}/docs-json`,
  });
  return app;
}

export async function crearApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule);
  return configurarApp(app);
}
