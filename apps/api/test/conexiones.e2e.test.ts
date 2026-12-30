// HU-1304 · Conexiones IA (PNT-23, RN-13-2, RN-13-3): lista cerrada de tareas con proveedor, modelo, clave «sí o no»,
// costo estimado, gasto del mes de Lima y límite; solo administración ve, cambia y prueba. Ninguna respuesta lleva una
// clave. Cada organización tiene las suyas. PostgreSQL real; la prueba de conexión corre en modo simulado.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hashearClave, prisma, Rol } from '@aptio/db';
import { TAREAS_CONEXION } from '@aptio/schema/conexiones';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';

const hayBase = Boolean(process.env.DATABASE_URL);
const CLAVE = 'clave-de-prueba-123';
const sufijo = Math.random().toString(36).slice(2, 8);
const correo = (n: string) => `${n}-${sufijo}@conexiones.test`;
// Claves falsas del entorno: ninguna puede aparecer en una respuesta.
const SECRETOS = { ANTHROPIC_API_KEY: `sk-ant-falsa-${sufijo}`, ELEVENLABS_API_KEY: `eleven-falsa-${sufijo}` };

describe.skipIf(!hayBase && !process.env.CI)('conexiones IA (HU-1304)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  const orgs: string[] = [];
  const cookies: Record<string, string> = {};
  const antes = { ...process.env };
  const como = (quien: string) => ({
    get: () => request(servidor).get('/api/v1/conexiones-ia').set('Cookie', cookies[quien]!),
    put: (tarea: string, datos: object) => request(servidor).put(`/api/v1/conexiones-ia/${tarea}`).set('Cookie', cookies[quien]!).send(datos),
    probar: (tarea: string) => request(servidor).post(`/api/v1/conexiones-ia/${tarea}/probar`).set('Cookie', cookies[quien]!),
  });
  const sinSecretos = (cuerpo: unknown) => {
    const texto = JSON.stringify(cuerpo);
    for (const s of Object.values(SECRETOS)) expect(texto).not.toContain(s);
    expect(texto).not.toMatch(/apiKey|api_key|"clave"/i);
  };

  beforeAll(async () => {
    Object.assign(process.env, SECRETOS, { PROVEEDORES_MODO: 'simulado' });
    delete process.env.GOOGLE_TTS_API_KEY;
    const org = (await prisma.organizacion.create({ data: { nombre: 'Org conexiones', slug: `conexiones-${sufijo}` } })).id;
    const otra = (await prisma.organizacion.create({ data: { nombre: 'Otra', slug: `conexiones-otra-${sufijo}` } })).id;
    orgs.push(org, otra);
    const hashClave = await hashearClave(CLAVE);
    const crear = (nombre: string, rol: Rol, organizacionId = org, extra: object = {}) =>
      prisma.usuario.create({ data: { nombre, email: correo(nombre), rol, organizacionId, hashClave, emailVerificado: true, ...extra } });
    await crear('admin', Rol.ADMINISTRADOR);
    await crear('di', Rol.DISENADOR_INSTRUCCIONAL);
    await crear('productor', Rol.PRODUCTOR);
    await crear('ajeno', Rol.ADMINISTRADOR, otra);
    const cliente = (await prisma.cliente.create({ data: { organizacionId: org, nombre: 'Minera Andina' } })).id;
    await crear('revisor', Rol.REVISOR_CLIENTE, org, { clienteId: cliente });
    // Gasto de este mes: texto y voz (y uno de otra organización, que no cuenta).
    await prisma.trabajoIA.createMany({
      data: [
        { organizacionId: org, tarea: 'IA-04', tipo: 'TEXTO', proveedor: 'anthropic', modelo: 'claude-opus-5-5', costoUsd: 4.5, estado: 'COMPLETADO' },
        { organizacionId: org, tarea: 'VOZ', tipo: 'VOZ', proveedor: 'google', modelo: 'es-US-Neural2-A', costoUsd: 1.25, estado: 'COMPLETADO' },
        { organizacionId: otra, tarea: 'IA-04', tipo: 'TEXTO', proveedor: 'anthropic', modelo: 'claude-opus-5-5', costoUsd: 99, estado: 'COMPLETADO' },
      ],
    });

    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    for (const n of ['admin', 'di', 'productor', 'revisor', 'ajeno']) {
      const res = await request(servidor).post('/api/v1/auth/ingresar').send({ email: correo(n), clave: CLAVE });
      cookies[n] = ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]!.split(';')[0]!;
    }
  });

  afterAll(async () => {
    await app?.close();
    process.env = antes;
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.auditoria.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.usuario.deleteMany({ where: { email: { endsWith: `-${sufijo}@conexiones.test` } } });
    await prisma.cliente.deleteMany({ where: { organizacionId: { in: orgs } } });
    await prisma.organizacion.deleteMany({ where: { id: { in: orgs } } });
  });

  it('solo administración ve, cambia y prueba las conexiones (403 al resto)', async () => {
    for (const quien of ['di', 'productor', 'revisor']) {
      expect((await como(quien).get()).status).toBe(403);
      expect((await como(quien).put('texto', { modelo: 'claude-sonnet-5-5' })).status).toBe(403);
      expect((await como(quien).probar('texto')).status).toBe(403);
    }
    expect((await request(servidor).get('/api/v1/conexiones-ia')).status).toBe(401);
  });

  it('lista las 8 tareas con el entorno por defecto, la clave sí o no y el gasto del mes', async () => {
    const r = await como('admin').get().expect(200);
    sinSecretos(r.body);
    expect(r.body.conexiones.map((c: { tarea: string }) => c.tarea)).toEqual([...TAREAS_CONEXION]);
    expect(r.body).toMatchObject({ modo: 'simulado', gastoMesUsd: 5.75, limiteTotalUsd: null, mes: expect.stringMatching(/^\d{4}-\d{2}$/) });
    const de = (t: string) => r.body.conexiones.find((c: { tarea: string }) => c.tarea === t);
    expect(de('TEXTO')).toMatchObject({ proveedor: 'anthropic', claveConfigurada: true, gastoMesUsd: 4.5, limiteGastoMensualUsd: null, limiteAlcanzado: false, configurada: false, costoEstimadoScormUsd: 0.9, fijo: false });
    // Google sin clave en este entorno; Azure se ofrece como próximamente.
    expect(de('VOZ')).toMatchObject({ proveedor: 'google', claveConfigurada: false, gastoMesUsd: 1.25, voces: {} });
    expect(de('VOZ').opciones).toContainEqual({ proveedor: 'azure', nombre: 'Azure Speech', proximamente: true });
    expect(de('BOCA')).toMatchObject({ fijo: true, proveedor: 'rhubarb' });
  });

  it('cambia proveedor, voz por idioma y límite, con auditoría y sin devolver claves', async () => {
    const r = await como('admin').put('voz', { proveedor: 'elevenlabs', voces: { es: 'voz-es-123', en: 'voz-en-456' }, limiteGastoMensualUsd: 1.25 }).expect(200);
    sinSecretos(r.body);
    expect(r.body).toMatchObject({
      tarea: 'VOZ', proveedor: 'elevenlabs', modelo: 'eleven_multilingual_v2', voces: { es: 'voz-es-123', en: 'voz-en-456' }, claveConfigurada: true,
      limiteGastoMensualUsd: 1.25, gastoMesUsd: 1.25, limiteAlcanzado: true, configurada: true,
    });
    const fila = await prisma.configProveedor.findFirstOrThrow({ where: { organizacionId: orgs[0]!, tarea: 'VOZ' } });
    sinSecretos(fila);
    expect(await prisma.auditoria.findFirst({ where: { organizacionId: orgs[0]!, accion: 'CONEXION_IA_GUARDADA', entidadId: fila.id } })).toMatchObject({ datos: { tarea: 'VOZ', proveedor: 'elevenlabs' } });

    // Un modelo de texto sin tarifa, Azure (próximamente) o un campo de clave se rechazan con 422.
    expect((await como('admin').put('texto', { modelo: 'gpt-inventado' }).expect(422)).body).toMatchObject({ codigo: 'MODELO_NO_VALIDO' });
    expect((await como('admin').put('voz', { proveedor: 'azure' }).expect(422)).body).toMatchObject({ codigo: 'PROVEEDOR_NO_VALIDO' });
    await como('admin').put('texto', { apiKey: 'sk-otra' }).expect(422);
    await como('admin').put('texto', { limiteGastoMensualUsd: -1 }).expect(422);
    await como('admin').put('inventada', { modelo: 'x' }).expect(404);

    const t = await como('admin').put('TEXTO', { modelo: 'claude-sonnet-5-5', limiteGastoMensualUsd: 20 }).expect(200);
    expect(t.body).toMatchObject({ modelo: 'claude-sonnet-5-5', limiteGastoMensualUsd: 20, limiteAlcanzado: false });
    const lista = await como('admin').get().expect(200);
    expect(lista.body.limiteTotalUsd).toBe(21.25);
    // null quita el límite.
    expect((await como('admin').put('voz', { limiteGastoMensualUsd: null }).expect(200)).body).toMatchObject({ limiteGastoMensualUsd: null, limiteAlcanzado: false, proveedor: 'elevenlabs' });
  });

  it('CP-401 · Ilustraciones ofrece Gemini 3 Pro Image (Google), lo guarda con su modelo y acepta límite; la transcripción mira su propia llave', async () => {
    const llaves = { gemini: process.env.GEMINI_API_KEY, stt: process.env.GOOGLE_STT_API_KEY };
    process.env.GEMINI_API_KEY = 'gemini-de-prueba';
    process.env.GOOGLE_STT_API_KEY = 'stt-de-prueba';
    try {
      const lista = await como('ajeno').get().expect(200);
      const de = (t: string) => lista.body.conexiones.find((c: { tarea: string }) => c.tarea === t);
      // El proveedor por defecto no cambia.
      expect(de('IMAGEN')).toMatchObject({ proveedor: 'nano-banana', modelo: 'fal-ai/nano-banana-pro' });
      expect(de('IMAGEN').opciones).toContainEqual({ proveedor: 'gemini-image', nombre: 'Gemini 3 Pro Image (Google)' });
      expect(de('TRANSCRIPCION')).toMatchObject({ claveConfigurada: true });
      expect(de('VOZ')).toMatchObject({ claveConfigurada: false });
      const r = await como('ajeno').put('imagen', { proveedor: 'gemini-image', limiteGastoMensualUsd: 10 }).expect(200);
      expect(r.body).toMatchObject({ proveedor: 'gemini-image', modelo: 'gemini-3-pro-image', limiteGastoMensualUsd: 10, claveConfigurada: true });
    } finally {
      for (const [k, v] of [['GEMINI_API_KEY', llaves.gemini], ['GOOGLE_STT_API_KEY', llaves.stt]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v;
      await prisma.configProveedor.deleteMany({ where: { organizacionId: orgs[1]!, tarea: 'IMAGEN' } });
    }
  });

  it('cada organización tiene sus conexiones y su gasto', async () => {
    const r = await como('ajeno').get().expect(200);
    expect(r.body.gastoMesUsd).toBe(99);
    expect(r.body.conexiones.every((c: { configurada: boolean }) => !c.configurada)).toBe(true);
    expect(r.body.conexiones.find((c: { tarea: string }) => c.tarea === 'TEXTO').modelo).not.toBe('claude-sonnet-5-5');
  });

  it('probar responde en modo simulado sin registrar nada en TrabajoIA', async () => {
    const antesCuenta = await prisma.trabajoIA.count({ where: { organizacionId: orgs[0]! } });
    const r = await como('admin').probar('texto').expect(200);
    sinSecretos(r.body);
    expect(r.body).toMatchObject({ ok: true, modo: 'simulado', mensaje: 'simulado, OK', proveedor: 'anthropic', modelo: 'claude-sonnet-5-5' });
    expect(r.body.latenciaMs).toBeGreaterThanOrEqual(0);
    expect((await como('admin').probar('voz').expect(200)).body).toMatchObject({ ok: true, proveedor: 'elevenlabs' });
    await como('admin').probar('inventada').expect(404);
    expect(await prisma.trabajoIA.count({ where: { organizacionId: orgs[0]! } })).toBe(antesCuenta);
  });

  it('en modo real sin clave, probar dice qué variable falta sin llamar a nadie', async () => {
    process.env.PROVEEDORES_MODO = 'real';
    try {
      await como('admin').put('voz', { proveedor: 'google' }).expect(200);
      const r = await como('admin').probar('voz').expect(200);
      expect(r.body).toMatchObject({ ok: false, modo: 'real', mensaje: 'Falta la clave: define GOOGLE_TTS_API_KEY en el entorno del servidor' });
    } finally {
      process.env.PROVEEDORES_MODO = 'simulado';
    }
  });
  it('CP-361 · Voz ofrece Eleven v4 (fal.ai) y la tabla dice con qué proveedor se trabajó en el mes', async () => {
    const usada = await prisma.trabajoIA.create({ data: { organizacionId: orgs[0]!, tarea: 'VOZ', tipo: 'VOZ', proveedor: 'eleven-v4', modelo: 'elevenlabs/tts/eleven-v4', costoUsd: 2.4, estado: 'COMPLETADO' } });
    const falAntes = process.env.FAL_KEY;
    try {
      delete process.env.FAL_KEY;
      const voz = (await como('admin').get().expect(200)).body.conexiones.find((c: { tarea: string }) => c.tarea === 'VOZ');
      expect(voz.opciones).toContainEqual({ proveedor: 'eleven-v4', nombre: 'Eleven v4 (fal.ai)' });
      // Lo usado, de mayor a menor gasto: el kit narró con Eleven v4 aunque la conexión diga Google.
      expect(voz).toMatchObject({ proveedor: 'google', gastoMesUsd: 3.65 });
      expect(voz.usadoMes).toEqual([
        { proveedor: 'eleven-v4', modelo: 'elevenlabs/tts/eleven-v4', trabajos: 1, costoUsd: 2.4 },
        { proveedor: 'google', modelo: 'es-US-Neural2-A', trabajos: 1, costoUsd: 1.25 },
      ]);
      // Elegirla: la clave es la de fal y el modelo, su endpoint.
      const r = await como('admin').put('voz', { proveedor: 'eleven-v4', voces: { es: 'voz-es-123' } }).expect(200);
      expect(r.body).toMatchObject({ proveedor: 'eleven-v4', modelo: 'elevenlabs/tts/eleven-v4', claveConfigurada: false });
      expect(r.body.usadoMes).toHaveLength(2);
      process.env.PROVEEDORES_MODO = 'real';
      expect((await como('admin').probar('voz').expect(200)).body).toMatchObject({ ok: false, mensaje: 'Falta la clave: define FAL_KEY en el entorno del servidor' });
      process.env.FAL_KEY = 'clave-fal-de-prueba';
      const lista = (await como('admin').get().expect(200)).body;
      expect(JSON.stringify(lista)).not.toContain('clave-fal-de-prueba');
      expect(lista.conexiones.find((c: { tarea: string }) => c.tarea === 'VOZ')).toMatchObject({ proveedor: 'eleven-v4', claveConfigurada: true });
      // Sin llamada de prueba (cobra por caracteres): solo confirma la llave.
      expect((await como('admin').probar('voz').expect(200)).body).toMatchObject({ ok: true, modo: 'real', proveedor: 'eleven-v4' });
    } finally {
      process.env.PROVEEDORES_MODO = 'simulado';
      if (falAntes === undefined) delete process.env.FAL_KEY; else process.env.FAL_KEY = falAntes;
      await prisma.trabajoIA.delete({ where: { id: usada.id } });
      await como('admin').put('voz', { proveedor: 'google' }).expect(200);
    }
  });

  it('CP-413 · Ilustraciones dice qué proveedor usa cada kit, y su clave y su prueba son las de esos proveedores', async () => {
    const [org, otra] = orgs as [string, string];
    const direccion = (proveedor: string) => ({ tecnica: 'Plana', luz: 'Suave', escenario: 'Planta', reglas: [], proveedor });
    const conKit = async (organizacionId: string, nombre: string, direccionArte: object | null, activo = true) =>
      (await prisma.cliente.create({
        data: { organizacionId, nombre, activo, kit: { create: { estilo: 'Industrial', paleta: {}, tipografias: {}, voces: {}, ...(direccionArte ? { direccionArte } : {}) } } },
      })).id;
    const imagen = async () => (await como('admin').get().expect(200)).body.conexiones.find((c: { tarea: string }) => c.tarea === 'IMAGEN');
    const claves = ['FAL_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY'] as const;
    const antesClaves = claves.map((v) => process.env[v]);
    const creados: string[] = [];
    try {
      for (const v of claves) delete process.env[v];
      // Sin ningún kit, el proveedor por defecto; las demás tareas no dependen del kit.
      expect((await imagen()).porKit).toEqual([]);
      expect((await como('admin').get().expect(200)).body.conexiones.find((c: { tarea: string }) => c.tarea === 'BOCA').porKit).toBeNull();

      creados.push(await conKit(org, 'Zinc del Norte', direccion('gemini-image')), await conKit(org, 'Banco Azul', direccion('gemini-image')));
      creados.push(await conKit(org, 'Archivado', direccion('recraft'), false), await conKit(otra, 'De otra organización', direccion('recraft')));
      process.env.GEMINI_API_KEY = 'gemini-de-prueba';
      expect(await imagen()).toMatchObject({ porKit: [{ proveedor: 'gemini-image', clientes: ['Banco Azul', 'Zinc del Norte'] }], claveConfigurada: true });

      // Un kit sin dirección guardada dibuja con el proveedor por defecto: falta la clave de fal, y la prueba lo dice.
      creados.push(await conKit(org, 'Sin dirección', null));
      expect(await imagen()).toMatchObject({
        porKit: [{ proveedor: 'gemini-image', clientes: ['Banco Azul', 'Zinc del Norte'] }, { proveedor: 'nano-banana', clientes: ['Sin dirección'] }], claveConfigurada: false,
      });
      expect((await como('admin').put('imagen', { limiteGastoMensualUsd: null }).expect(200)).body.porKit).toHaveLength(2);
      process.env.PROVEEDORES_MODO = 'real';
      // Primero el proveedor con más kits; las claves faltan, así que nunca se llama a nadie de verdad.
      delete process.env.GEMINI_API_KEY;
      process.env.FAL_KEY = 'fal-de-prueba';
      expect((await como('admin').probar('imagen').expect(200)).body).toMatchObject({ ok: false, proveedor: 'gemini-image', mensaje: 'Falta la clave: define GEMINI_API_KEY en el entorno del servidor' });
      await prisma.cliente.updateMany({ where: { id: { in: creados.slice(0, 2) } }, data: { activo: false } });
      expect((await como('admin').probar('imagen').expect(200)).body).toMatchObject({ ok: true, proveedor: 'nano-banana' });
      delete process.env.FAL_KEY;
      expect((await como('admin').probar('imagen').expect(200)).body).toMatchObject({ ok: false, mensaje: 'Falta la clave: define FAL_KEY en el entorno del servidor' });
    } finally {
      process.env.PROVEEDORES_MODO = 'simulado';
      claves.forEach((v, i) => { if (antesClaves[i] === undefined) delete process.env[v]; else process.env[v] = antesClaves[i]; });
      await prisma.cliente.deleteMany({ where: { id: { in: creados } } });
    }
  });

  it('ADR-014 · una tarea de texto puede usar ChatGPT con sus propios modelos', async () => {
    const r = await como('admin').get().expect(200);
    const traduccion = r.body.conexiones.find((c: { tarea: string }) => c.tarea === 'TRADUCCION');
    expect(traduccion.opciones.map((o: { proveedor: string }) => o.proveedor)).toEqual(['anthropic', 'openai', 'gemini']);
    expect(traduccion.opciones[1]).toEqual({ proveedor: 'openai', nombre: 'ChatGPT (OpenAI)', modelos: ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6-luna'] });
    // Al pasar a ChatGPT toma su modelo por defecto y su lista; un modelo de Claude con ChatGPT se rechaza.
    const t = await como('admin').put('traduccion', { proveedor: 'openai' }).expect(200);
    sinSecretos(t.body);
    expect(t.body).toMatchObject({ proveedor: 'openai', modelo: 'gpt-6.2-astra', modelos: ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6-luna'] });
    expect((await como('admin').put('traduccion', { modelo: 'claude-sonnet-5-5' }).expect(422)).body).toMatchObject({ codigo: 'MODELO_NO_VALIDO' });
    expect((await como('admin').put('traduccion', { modelo: 'gpt-6-luna' }).expect(200)).body).toMatchObject({ proveedor: 'openai', modelo: 'gpt-6-luna' });
    const fila = await prisma.configProveedor.findFirstOrThrow({ where: { organizacionId: orgs[0]!, tarea: 'TRADUCCION' } });
    expect(fila).toMatchObject({ proveedor: 'openai', modelo: 'gpt-6-luna' });
    // De vuelta a Claude, el modelo vuelve a uno de Claude.
    expect((await como('admin').put('traduccion', { proveedor: 'anthropic' }).expect(200)).body.modelo).toMatch(/^claude-/);
    await como('admin').put('traduccion', { proveedor: 'openai' }).expect(200);
    const antes = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    process.env.PROVEEDORES_MODO = 'real';
    try {
      expect((await como('admin').get().expect(200)).body.conexiones.find((c: { tarea: string }) => c.tarea === 'TRADUCCION').claveConfigurada).toBe(false);
      expect((await como('admin').probar('traduccion').expect(200)).body).toMatchObject({ ok: false, proveedor: 'openai', mensaje: 'Falta la clave: define OPENAI_API_KEY en el entorno del servidor' });
    } finally {
      process.env.PROVEEDORES_MODO = 'simulado';
      if (antes !== undefined) process.env.OPENAI_API_KEY = antes;
    }
  });
  it('ADR-015 · una tarea de texto puede usar Gemini con sus propios modelos', async () => {
    const r = await como('admin').get().expect(200);
    const texto = r.body.conexiones.find((c: { tarea: string }) => c.tarea === 'CALIDAD');
    expect(texto.opciones[2]).toEqual({ proveedor: 'gemini', nombre: 'Gemini (Google)', modelos: ['gemini-4-carbon', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'] });
    const t = await como('admin').put('calidad', { proveedor: 'gemini' }).expect(200);
    sinSecretos(t.body);
    expect(t.body).toMatchObject({ proveedor: 'gemini', modelo: 'gemini-4-carbon', modelos: ['gemini-4-carbon', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'] });
    // SUP-433 (CP-278) · Una conexión guardada con el modelo retirado de Gemini se muestra y se guarda con su reemplazo.
    await prisma.configProveedor.updateMany({ where: { tarea: 'CALIDAD', proveedor: 'gemini', organizacion: { nombre: 'Org conexiones' } }, data: { modelo: 'gemini-4-argon' } });
    expect((await como('admin').get().expect(200)).body.conexiones.find((c: { tarea: string }) => c.tarea === 'CALIDAD')).toMatchObject({ proveedor: 'gemini', modelo: 'gemini-4-carbon' });
    expect((await como('admin').put('calidad', { limiteGastoMensualUsd: 50 }).expect(200)).body).toMatchObject({ proveedor: 'gemini', modelo: 'gemini-4-carbon' });
    expect((await como('admin').put('calidad', { modelo: 'gpt-6-luna' }).expect(422)).body).toMatchObject({ codigo: 'MODELO_NO_VALIDO' });
    expect((await como('admin').put('calidad', { modelo: 'gemini-3.5-flash-lite' }).expect(200)).body).toMatchObject({ proveedor: 'gemini', modelo: 'gemini-3.5-flash-lite' });
    const antes = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    process.env.PROVEEDORES_MODO = 'real';
    try {
      expect((await como('admin').probar('calidad').expect(200)).body).toMatchObject({ ok: false, proveedor: 'gemini', mensaje: 'Falta la clave: define GEMINI_API_KEY en el entorno del servidor' });
    } finally {
      process.env.PROVEEDORES_MODO = 'simulado';
      if (antes !== undefined) process.env.GEMINI_API_KEY = antes;
      await como('admin').put('calidad', { proveedor: 'anthropic' }).expect(200);
    }
  });
});
