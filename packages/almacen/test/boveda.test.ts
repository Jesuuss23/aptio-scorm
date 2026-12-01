// HU-1801 (ADR-013) · Bóveda de llaves: cifrado ligado a la variable, los tres modos y la capa sobre el entorno.
import { randomBytes } from 'node:crypto';
import { CreateKeyCommand, KMSClient } from '@aws-sdk/client-kms';
import { describe, expect, it, vi } from 'vitest';
import { bovedaConClave, bovedaDesdeEnv, bovedaKms, CapaLlaves, type ClienteKms } from '../src/index.js';

const MAESTRA = 'una-clave-maestra-larga-y-aleatoria-de-prueba-0001';

/** KMS de mentira: «cifra» la clave de datos con una clave fija y exige el mismo contexto al descifrar. */
function kmsFalso(): ClienteKms & { llamadas: string[] } {
  const llamadas: string[] = [];
  return {
    llamadas,
    async send(c) {
      const i = c.input as { EncryptionContext?: Record<string, string>; CiphertextBlob?: Uint8Array };
      const ctx = JSON.stringify(i.EncryptionContext);
      llamadas.push(c.constructor.name);
      if (c.constructor.name === 'GenerateDataKeyCommand') {
        const clave = randomBytes(32);
        return { Plaintext: clave, CiphertextBlob: Buffer.concat([Buffer.from(`${ctx}|`), clave]) };
      }
      const blob = Buffer.from(i.CiphertextBlob!);
      const corte = blob.indexOf('|');
      if (blob.subarray(0, corte).toString() !== ctx) throw new Error('InvalidCiphertextException');
      return { Plaintext: blob.subarray(corte + 1) };
    },
  };
}

describe('bóveda con clave maestra', () => {
  it('cifra cada vez distinto, nunca guarda la llave en claro y la descifra', async () => {
    const b = bovedaConClave(MAESTRA);
    const a = await b.cifrar('ANTHROPIC_API_KEY', 'sk-ant-secreta');
    const c = await b.cifrar('ANTHROPIC_API_KEY', 'sk-ant-secreta');
    expect(a).not.toBe(c);
    expect(a).toMatch(/^c1\./);
    expect(a).not.toContain('secreta');
    expect(await b.descifrar('ANTHROPIC_API_KEY', a)).toBe('sk-ant-secreta');
  });

  it('una fila copiada a otra variable o con otra clave maestra no descifra', async () => {
    const guardado = await bovedaConClave(MAESTRA).cifrar('STRIPE_LLAVE_SECRETA_PRODUCCION', 'sk_live_x');
    await expect(bovedaConClave(MAESTRA).descifrar('STRIPE_LLAVE_SECRETA_PRUEBAS', guardado)).rejects.toThrow('unable to authenticate data');
    await expect(bovedaConClave(`${MAESTRA}-otra`).descifrar('STRIPE_LLAVE_SECRETA_PRODUCCION', guardado)).rejects.toThrow('unable to authenticate data');
  });
});

describe('bóveda con KMS (cifrado de sobre)', () => {
  it('pide una clave de datos por llave con el contexto de la variable y descifra con KMS', async () => {
    const kms = kmsFalso();
    const b = bovedaKms(kms, 'alias/aptio-pruebas-llaves');
    const guardado = await b.cifrar('HUBSPOT_TOKEN', 'pat-na1-123');
    expect(guardado).toMatch(/^kms1\./);
    expect(await b.descifrar('HUBSPOT_TOKEN', guardado)).toBe('pat-na1-123');
    await expect(b.descifrar('PIPEDRIVE_TOKEN', guardado)).rejects.toThrow('InvalidCiphertextException');
    expect(kms.llamadas).toEqual(['GenerateDataKeyCommand', 'DecryptCommand', 'DecryptCommand']);
  });

  it('avisa si la fila se guardó en el otro modo', async () => {
    const conClave = await bovedaConClave(MAESTRA).cifrar('SMTP_URL', 'smtp://x');
    await expect(bovedaKms(kmsFalso(), 'k').descifrar('SMTP_URL', conClave)).rejects.toThrow('clave maestra');
    const conKms = await bovedaKms(kmsFalso(), 'k').cifrar('SMTP_URL', 'smtp://x');
    await expect(bovedaConClave(MAESTRA).descifrar('SMTP_URL', conKms)).rejects.toThrow('BOVEDA_KMS_ID');
  });
});

describe('bovedaDesdeEnv', () => {
  it('KMS si hay BOVEDA_KMS_ID, clave maestra si es larga, desarrollo fuera de producción y nada en producción', () => {
    expect(bovedaDesdeEnv({ BOVEDA_KMS_ID: 'alias/x', BOVEDA_CLAVE_MAESTRA: MAESTRA }, kmsFalso())?.modo).toBe('kms');
    expect(bovedaDesdeEnv({ BOVEDA_CLAVE_MAESTRA: MAESTRA, NODE_ENV: 'production' })?.modo).toBe('clave');
    expect(bovedaDesdeEnv({})?.modo).toBe('desarrollo');
    expect(bovedaDesdeEnv({ NODE_ENV: 'production' })).toBeNull();
    expect(bovedaDesdeEnv({ NODE_ENV: 'production', BOVEDA_CLAVE_MAESTRA: 'corta' })).toBeNull();
  });
});

describe('CapaLlaves', () => {
  it('la bóveda manda sobre el entorno y al quitarla vuelve el valor del .env', async () => {
    const env: NodeJS.ProcessEnv = { ANTHROPIC_API_KEY: 'del-env' };
    const b = bovedaConClave(MAESTRA);
    const capa = new CapaLlaves(env);
    expect(capa.origen('ANTHROPIC_API_KEY')).toBe('entorno');
    expect(capa.origen('HUBSPOT_TOKEN')).toBeNull();
    const fila = { variable: 'ANTHROPIC_API_KEY', cifrado: await b.cifrar('ANTHROPIC_API_KEY', 'de-la-boveda'), guardadaEn: new Date(1) };
    const fila2 = { variable: 'HUBSPOT_TOKEN', cifrado: await b.cifrar('HUBSPOT_TOKEN', 'pat'), guardadaEn: new Date(1) };
    await capa.aplicar([fila, fila2], b);
    expect(env).toEqual({ ANTHROPIC_API_KEY: 'de-la-boveda', HUBSPOT_TOKEN: 'pat' });
    expect(capa.origen('ANTHROPIC_API_KEY')).toBe('boveda');
    await capa.aplicar([fila], b);
    expect(env).toEqual({ ANTHROPIC_API_KEY: 'de-la-boveda' });
    expect(capa.origen('HUBSPOT_TOKEN')).toBeNull();
    capa.quitar('ANTHROPIC_API_KEY');
    expect(env).toEqual({ ANTHROPIC_API_KEY: 'del-env' });
    expect(capa.origen('ANTHROPIC_API_KEY')).toBe('entorno');
  });

  it('no vuelve a descifrar una fila que no cambió y registra la que no descifra sin tocar el entorno', async () => {
    const b = bovedaConClave(MAESTRA);
    const descifrar = vi.spyOn(b, 'descifrar');
    const registrar = vi.fn<(m: string) => void>();
    const env: NodeJS.ProcessEnv = { SMTP_URL: 'smtp://env' };
    const capa = new CapaLlaves(env, registrar);
    const fila = { variable: 'GOOGLE_TTS_API_KEY', cifrado: await b.cifrar('GOOGLE_TTS_API_KEY', 'AIza'), guardadaEn: new Date(5) };
    const rota = { variable: 'SMTP_URL', cifrado: 'c1.roto.roto.roto', guardadaEn: new Date(5) };
    await capa.aplicar([fila, rota], b);
    await capa.aplicar([fila, rota], b);
    expect(descifrar.mock.calls.filter(([v]) => v === 'GOOGLE_TTS_API_KEY')).toHaveLength(1);
    expect(env.SMTP_URL).toBe('smtp://env');
    expect(registrar.mock.calls[0]?.[0]).toContain('no se pudo descifrar SMTP_URL');
    expect(registrar.mock.calls.flat().join(' ')).not.toContain('AIza');
  });

  it('sin bóveda disponible avisa y deja el entorno como está', async () => {
    const registrar = vi.fn<(m: string) => void>();
    const env: NodeJS.ProcessEnv = {};
    await new CapaLlaves(env, registrar).aplicar([{ variable: 'X', cifrado: 'c1.a.b.c', guardadaEn: new Date() }], null);
    expect(env).toEqual({});
    expect(registrar).toHaveBeenCalledWith(expect.stringContaining('BOVEDA_CLAVE_MAESTRA'));
  });
});

// Contra LocalStack (KMS real del emulador). Sin LocalStack se omite en local; en CI es obligatoria.
const endpoint = process.env.AWS_ENDPOINT ?? 'http://localhost:9000';
const disponible = await fetch(`${endpoint}/_localstack/health`).then((r) => r.ok).catch(() => false);
if (!disponible && process.env.CI) throw new Error(`LocalStack no responde en ${endpoint}`);

describe.skipIf(!disponible)('bóveda con KMS de LocalStack', () => {
  it('guarda y lee con una clave KMS real del emulador', async () => {
    const env = { AWS_ENDPOINT: endpoint, AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', AWS_REGION: 'us-east-1' };
    const kms = new KMSClient({ region: env.AWS_REGION, endpoint, credentials: { accessKeyId: 'test', secretAccessKey: 'test' } });
    const clave = (await kms.send(new CreateKeyCommand({ Description: 'Aptio SCORM · llaves (prueba)' }))).KeyMetadata!.KeyId!;
    const b = bovedaDesdeEnv({ ...env, BOVEDA_KMS_ID: clave })!;
    expect(b.modo).toBe('kms');
    const guardado = await b.cifrar('ELEVENLABS_API_KEY', 'el-123');
    expect(await b.descifrar('ELEVENLABS_API_KEY', guardado)).toBe('el-123');
    // AWS responde InvalidCiphertextException al cambiar el contexto; LocalStack 3.8, UnknownError.
    await expect(b.descifrar('ANTHROPIC_API_KEY', guardado)).rejects.toThrow(/InvalidCiphertext|UnknownError/);
  });
});

