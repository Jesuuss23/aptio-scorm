// ADR-016 · ALMACEN_CIFRADO=kms|sse|ninguno: qué se valida al arrancar y qué parámetros y cabeceras se firman.
import { describe, expect, it } from 'vitest';
import { Almacen, cifradoEsperado, configDesdeEnv, modoCifradoDesdeEnv, parametrosCifrado } from '../src/index.js';

const base = { AWS_ENDPOINT: 'http://localhost:9010', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', KMS_KEY_ID: 'alias/aptio-documentos' };

describe('modoCifradoDesdeEnv', () => {
  it('sin valor es kms (ADR-009) y acepta mayúsculas y espacios', () => {
    expect(modoCifradoDesdeEnv({})).toBe('kms');
    expect(modoCifradoDesdeEnv({ ALMACEN_CIFRADO: '' })).toBe('kms');
    expect(modoCifradoDesdeEnv({ ALMACEN_CIFRADO: ' SSE ' })).toBe('sse');
    expect(configDesdeEnv({ ...base, ALMACEN_CIFRADO: 'ninguno' }).cifrado).toBe('ninguno');
  });

  it('un valor desconocido detiene el arranque', () => {
    expect(() => modoCifradoDesdeEnv({ ALMACEN_CIFRADO: 'aes' })).toThrow('ALMACEN_CIFRADO debe ser kms, sse o ninguno (llegó «aes»)');
  });

  it('ninguno no se permite en producción; sse sí', () => {
    expect(() => modoCifradoDesdeEnv({ ALMACEN_CIFRADO: 'ninguno', NODE_ENV: 'production' })).toThrow('no se permite en producción');
    expect(modoCifradoDesdeEnv({ ALMACEN_CIFRADO: 'sse', NODE_ENV: 'production' })).toBe('sse');
  });
});

describe('parametrosCifrado', () => {
  it('kms (y sin modo) usa la clave KMS', () => {
    for (const config of [{ cifrado: 'kms' as const, claveKms: 'alias/k' }, { claveKms: 'alias/k' }]) {
      expect(parametrosCifrado(config)).toEqual({
        params: { ServerSideEncryption: 'aws:kms', SSEKMSKeyId: 'alias/k' },
        cabeceras: { 'x-amz-server-side-encryption': 'aws:kms', 'x-amz-server-side-encryption-aws-kms-key-id': 'alias/k' },
      });
    }
  });

  it('sse usa AES256 sin nada de KMS; ninguno no envía nada', () => {
    expect(parametrosCifrado({ cifrado: 'sse', claveKms: 'alias/k' })).toEqual({
      params: { ServerSideEncryption: 'AES256' }, cabeceras: { 'x-amz-server-side-encryption': 'AES256' },
    });
    expect(parametrosCifrado({ cifrado: 'ninguno', claveKms: 'alias/k' })).toEqual({ params: {}, cabeceras: {} });
  });

  it('cifradoEsperado: lo que la API exige al revisar una subida', () => {
    expect([cifradoEsperado('kms'), cifradoEsperado('sse'), cifradoEsperado('ninguno'), cifradoEsperado()]).toEqual(['aws:kms', 'AES256', null, 'aws:kms']);
  });
});

describe('urlSubida firma solo las cabeceras del modo', () => {
  const firmadas = async (ALMACEN_CIFRADO: string) => {
    const { url, cabeceras } = await new Almacen(configDesdeEnv({ ...base, ALMACEN_CIFRADO })).urlSubida('a/b.pdf', 'application/pdf');
    return { firmadas: new URL(url).searchParams.get('X-Amz-SignedHeaders')!.split(';'), cabeceras };
  };

  it('kms firma el cifrado y la clave', async () => {
    const r = await firmadas('kms');
    expect(r.firmadas).toEqual(expect.arrayContaining(['content-type', 'x-amz-server-side-encryption', 'x-amz-server-side-encryption-aws-kms-key-id']));
    expect(r.cabeceras['x-amz-server-side-encryption-aws-kms-key-id']).toBe('alias/aptio-documentos');
  });

  it('sse firma AES256 y no manda la clave KMS (Backblaze B2 la rechaza)', async () => {
    const r = await firmadas('sse');
    expect(r.firmadas).toContain('x-amz-server-side-encryption');
    expect(r.firmadas).not.toContain('x-amz-server-side-encryption-aws-kms-key-id');
    expect(r.cabeceras).toEqual({ 'Content-Type': 'application/pdf', 'x-amz-server-side-encryption': 'AES256' });
  });

  it('ninguno solo firma el tipo', async () => {
    const r = await firmadas('ninguno');
    expect(r.firmadas.filter((c) => c.startsWith('x-amz-server-side'))).toEqual([]);
    expect(r.cabeceras).toEqual({ 'Content-Type': 'application/pdf' });
  });
});
