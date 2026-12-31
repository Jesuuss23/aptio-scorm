// HU-2023 · CP-424 · La página de «Probar SCORM» sale de la API con su propia política: aislada, sin red y sin las
// cabeceras generales de la API encima.
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configurarApp } from '../src/app.js';
import { VisorScormController } from '../src/exportaciones/visor-scorm.controller.js';

describe('HU-2023 · CP-424 · GET /visor-scorm', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ controllers: [VisorScormController] }).compile();
    app = configurarApp(modulo.createNestApplication());
    await app.init();
  });
  afterAll(() => app.close());

  it('sirve la página aislada, solo con su guion y los del paquete, y sin red', async () => {
    const r = await request(app.getHttpServer()).get('/api/v1/visor-scorm').expect(200).expect('Content-Type', /text\/html/);
    const csp = r.headers['content-security-policy']!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain('sandbox allow-scripts allow-downloads');
    expect(csp).not.toContain('allow-same-origin');
    expect(csp).not.toContain('connect-src');
    expect(csp).toContain("frame-ancestors 'self'");
    expect(r.headers['x-frame-options']).toBe('SAMEORIGIN');
    // El hash de la política es el del guion que de verdad va en la página.
    const guion = /<script>([\s\S]*)<\/script>/.exec(r.text)![1]!;
    expect(csp).toContain(`'sha256-${createHash('sha256').update(guion).digest('base64')}'`);
    expect(r.headers['set-cookie']).toBeUndefined();
  });
});
