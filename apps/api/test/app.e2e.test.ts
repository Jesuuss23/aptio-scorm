import 'reflect-metadata';
import { Body, Controller, Get, type INestApplication, Module, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { IsEmail, IsString, MinLength } from 'class-validator';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { BaseDatosService } from '../src/base-datos/base-datos.service.js';
import { GuardaRoles } from '../src/comun/guarda-roles.js';
import { Publico, Roles } from '../src/comun/roles.js';

let app: INestApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function appConBase(disponible: boolean) {
  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(BaseDatosService)
    .useValue({ disponible: async () => disponible, onModuleDestroy: async () => {} })
    .compile();
  app = configurarApp(modulo.createNestApplication());
  await app.init();
  return app;
}

describe('CP-001 · salud', () => {
  it('GET /api/v1/salud responde 200 con la base disponible', async () => {
    const res = await request((await appConBase(true)).getHttpServer()).get('/api/v1/salud');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ estado: 'ok', baseDatos: 'ok', servicio: 'Aptio SCORM API' });
  });

  it('responde 503 si la base no responde', async () => {
    const res = await request((await appConBase(false)).getHttpServer()).get('/api/v1/salud');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ estado: 'degradado', baseDatos: 'error' });
  });

  it('publica la documentación OpenAPI generada', async () => {
    const res = await request((await appConBase(true)).getHttpServer()).get('/api/v1/docs-json');
    expect(res.status).toBe(200);
    expect(res.body.paths).toHaveProperty('/api/v1/salud');
  });

  it('CP-364 · responde con las cabeceras de seguridad: sin contenido que cargar, sin marcos y sin adivinar el tipo', async () => {
    const servidor = (await appConBase(true)).getHttpServer();
    const salud = await request(servidor).get('/api/v1/salud');
    expect(salud.headers['content-security-policy']).toBe("default-src 'none';frame-ancestors 'none';base-uri 'none';form-action 'none'");
    expect(salud.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(salud.headers['x-content-type-options']).toBe('nosniff');
    expect(salud.headers['referrer-policy']).toBe('no-referrer');
    // Fuera de producción no hay HTTPS delante: sin HSTS. La documentación generada queda sin política para poder abrirse.
    expect(salud.headers['strict-transport-security']).toBeUndefined();
    const docs = await request(servidor).get('/api/v1/docs-json');
    expect(docs.headers['content-security-policy']).toBeUndefined();
    expect(docs.headers['x-content-type-options']).toBe('nosniff');
    // También los errores llevan las cabeceras.
    expect((await request(servidor).get('/api/v1/no-existe')).headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('M5 · en producción no publica la documentación generada ni la cabecera X-Powered-By', async () => {
    const antes = { NODE_ENV: process.env.NODE_ENV, SESSION_SECRET: process.env.SESSION_SECRET, TOTP_CLAVE_CIFRADO: process.env.TOTP_CLAVE_CIFRADO };
    Object.assign(process.env, { NODE_ENV: 'production', SESSION_SECRET: 'prueba-'.repeat(8), TOTP_CLAVE_CIFRADO: 'prueba-totp-'.repeat(4) });
    try {
      const servidor = (await appConBase(true)).getHttpServer();
      expect((await request(servidor).get('/api/v1/docs-json')).status).toBe(404);
      expect((await request(servidor).get('/api/v1/docs')).status).toBe(404);
      const salud = await request(servidor).get('/api/v1/salud');
      expect(salud.status).toBe(200);
      expect(salud.headers['x-powered-by']).toBeUndefined();
      // CP-364 · En producción, además, HSTS (hay HTTPS delante).
      expect(salud.headers['strict-transport-security']).toBe('max-age=15552000');
    } finally {
      for (const [k, v] of Object.entries(antes)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });
});

// Controlador solo para pruebas: ejercita validación, errores y guardas.
class AltaDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(3) nombre!: string;
}

@Controller('prueba')
class PruebaController {
  @Post('publica') @Publico() alta(@Body() dto: AltaDto) {
    return dto;
  }
  @Get('privada') privada() {
    return { ok: true };
  }
  @Get('productor') @Roles('PRODUCTOR') soloProductor() {
    return { ok: true };
  }
}

@Module({ controllers: [PruebaController], providers: [{ provide: APP_GUARD, useClass: GuardaRoles }] })
class PruebaModule {}

async function appPrueba(rol?: string) {
  const modulo = await Test.createTestingModule({ imports: [PruebaModule] }).compile();
  app = modulo.createNestApplication();
  // Simula la sesión de HU-0104 colocando el usuario en la solicitud.
  if (rol) app.use((req: { usuario?: unknown }, _res: unknown, next: () => void) => {
    req.usuario = { id: 'u1', rol, organizacionId: 'o1', clienteId: null };
    next();
  });
  configurarApp(app);
  await app.init();
  return app.getHttpServer();
}

describe('validación y formato de errores', () => {
  it('rechaza datos inválidos con { codigo, mensaje, detalles }', async () => {
    const res = await request(await appPrueba()).post('/api/v1/prueba/publica').send({ email: 'no-es-correo', nombre: 'x' });
    expect(res.status).toBe(422);
    expect(res.body.codigo).toBe('NO_VALIDO');
    expect(res.body.detalles).toHaveLength(2);
  });

  it('rechaza campos que no están en el DTO', async () => {
    const res = await request(await appPrueba())
      .post('/api/v1/prueba/publica')
      .send({ email: 'a@b.test', nombre: 'Ana', rol: 'SUPERADMIN' });
    expect(res.status).toBe(422);
  });

  it('acepta datos válidos', async () => {
    const res = await request(await appPrueba()).post('/api/v1/prueba/publica').send({ email: 'a@b.test', nombre: 'Ana' });
    expect(res.status).toBe(201);
  });

  it('una ruta inexistente responde NO_ENCONTRADO', async () => {
    const res = await request(await appPrueba()).get('/api/v1/no-existe');
    expect(res.status).toBe(404);
    expect(res.body.codigo).toBe('NO_ENCONTRADO');
  });
});

describe('guarda de roles (RN-01-2)', () => {
  it('sin sesión, una ruta no pública responde 401', async () => {
    const res = await request(await appPrueba()).get('/api/v1/prueba/privada');
    expect(res.status).toBe(401);
    expect(res.body.codigo).toBe('NO_AUTENTICADO');
  });

  it('con sesión, una ruta sin @Roles responde 200', async () => {
    const res = await request(await appPrueba('REVISOR_CLIENTE')).get('/api/v1/prueba/privada');
    expect(res.status).toBe(200);
  });

  it('un rol no permitido responde 403', async () => {
    const res = await request(await appPrueba('REVISOR_CLIENTE')).get('/api/v1/prueba/productor');
    expect(res.status).toBe(403);
    expect(res.body.codigo).toBe('SIN_PERMISO');
  });

  it('el rol permitido pasa', async () => {
    const res = await request(await appPrueba('PRODUCTOR')).get('/api/v1/prueba/productor');
    expect(res.status).toBe(200);
  });
});
