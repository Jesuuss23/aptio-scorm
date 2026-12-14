// HU-2002 (ADR-025) · CP-219 · Webhook de fal: sin sesión, verifica la firma Ed25519 sobre el cuerpo crudo con las claves
// del JWKS (en caché; recarga una vez si fal rotó la clave), 401 con firma mala o vieja sin encolar nada, 422 si el
// cuerpo no es un resultado o su request_id no es el firmado, y 200 encolando el resultado con un id por request_id.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CacheJwksFal, type ClaveJwk, mensajeFirmado } from '@aptio/ai';
import type { DatosFalResultado } from '@aptio/colas';
import { generateKeyPairSync, sign } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { FalWebhookService } from '../src/fal/fal-webhook.service.js';
import { ColasService } from '../src/trabajos/colas.service.js';

process.env.AWS_ENDPOINT ??= 'http://localhost:9000';
process.env.AWS_ACCESS_KEY_ID ??= 'test';
process.env.AWS_SECRET_ACCESS_KEY ??= 'test';
process.env.S3_BUCKET_NAME ??= 'aptio-pruebas-api';

const hayBase = Boolean(process.env.DATABASE_URL);
const par = () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return { privateKey, jwk: { ...(publicKey.export({ format: 'jwk' }) as ClaveJwk), kid: Math.random().toString(36).slice(2) } };
};

describe.skipIf(!hayBase && !process.env.CI)('webhook de fal (HU-2002)', () => {
  let app: INestApplication;
  let servidor: ReturnType<INestApplication['getHttpServer']>;
  let servicio: FalWebhookService;
  const vieja = par();
  const nueva = par();
  let publicadas: ClaveJwk[] = [];
  let cargas = 0;
  const encolados: DatosFalResultado[] = [];

  const firmado = (cuerpo: string, o: { clave?: typeof vieja; requestId?: string; ts?: number; enviar?: string } = {}) => {
    const requestId = o.requestId ?? (JSON.parse(cuerpo) as { request_id: string }).request_id;
    const ts = String(o.ts ?? Math.floor(Date.now() / 1000));
    const firma = sign(null, mensajeFirmado(requestId, 'usuario-fal', ts, Buffer.from(cuerpo)), (o.clave ?? vieja).privateKey).toString('hex');
    return request(servidor).post('/api/v1/webhooks/fal').set('Content-Type', 'application/json')
      .set('X-Fal-Webhook-Request-Id', requestId).set('X-Fal-Webhook-User-Id', 'usuario-fal').set('X-Fal-Webhook-Timestamp', ts).set('X-Fal-Webhook-Signature', firma)
      .send(o.enviar ?? cuerpo);
  };

  beforeAll(async () => {
    const colas = { encolar: async () => undefined, encolarConEspera: async () => 'x' };
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(ColasService).useValue(colas).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
    servidor = app.getHttpServer();
    servicio = app.get(FalWebhookService);
    servicio.jwks = new CacheJwksFal(async () => { cargas++; return { keys: publicadas }; });
    servicio.encolar = async (d) => { encolados.push(d); };
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    encolados.length = 0;
  });

  it('CP-219 · una firma válida responde 200 sin sesión y encola el cuerpo tal como llegó', async () => {
    publicadas = [vieja.jwk];
    const cuerpo = '{"request_id":"req-1","gateway_request_id":"req-1","status":"OK","payload":{"images":[{"url":"https://v3.fal.media/a.png","content_type":"image/png"}]}}';
    const res = await firmado(cuerpo).expect(200);
    expect(res.body).toEqual({ recibido: true, requestId: 'req-1' });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(encolados).toEqual([{ requestId: 'req-1', cuerpo }]);
    // Una entrega repetida también responde 200 (la cola no la repite: un id por request_id).
    await firmado(cuerpo).expect(200);
    expect(encolados).toHaveLength(2);
  });

  it('CP-219 · firma de otra clave, cuerpo alterado, sin cabeceras o fuera de tiempo: 401 y nada encolado', async () => {
    publicadas = [vieja.jwk];
    const cuerpo = '{"request_id":"req-2","status":"OK","payload":{}}';
    const otra = par();
    expect((await firmado(cuerpo, { clave: otra }).expect(401)).body.codigo).toBe('FIRMA_NO_VALIDA');
    await firmado(cuerpo, { enviar: '{"request_id":"req-2","status":"OK","payload":{"x":1}}' }).expect(401);
    await firmado(cuerpo, { ts: Math.floor(Date.now() / 1000) - 600 }).expect(401);
    await request(servidor).post('/api/v1/webhooks/fal').set('Content-Type', 'application/json').send(cuerpo).expect(401);
    expect(encolados).toEqual([]);
  });

  it('CP-219 · si fal rotó la clave, recarga el JWKS una vez y acepta', async () => {
    publicadas = [vieja.jwk];
    await firmado('{"request_id":"req-3","status":"OK","payload":{}}').expect(200);
    const antes = cargas;
    publicadas = [vieja.jwk, nueva.jwk];
    await firmado('{"request_id":"req-4","status":"OK","payload":{}}', { clave: nueva }).expect(200);
    expect(cargas).toBe(antes + 1);
    expect(encolados.map((e) => e.requestId)).toEqual(['req-3', 'req-4']);
  });

  it('CP-219 · un cuerpo firmado que no es un resultado, o con otro request_id, responde 422', async () => {
    publicadas = [vieja.jwk];
    expect((await firmado('{"request_id":"req-5","status":"RARO"}').expect(422)).body.codigo).toBe('EVENTO_NO_VALIDO');
    await firmado('{"request_id":"req-6","status":"OK","payload":{}}', { requestId: 'req-otro' }).expect(422);
    expect(encolados).toEqual([]);
  });
});
