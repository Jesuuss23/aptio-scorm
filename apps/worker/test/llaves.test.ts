// HU-1801 · El worker toma las llaves de la bóveda: al arrancar, al guardarse una nueva y al eliminarse (vuelve la del .env).
import { bovedaConClave } from '@aptio/almacen';
import { describe, expect, it } from 'vitest';
import { correoDesdeEntorno } from '../src/correo.js';
import { crearRecargaLlaves } from '../src/llaves.js';

const boveda = bovedaConClave('clave-maestra-de-prueba-del-worker-0001');

describe('recarga de llaves del worker', () => {
  it('pone las llaves de la bóveda sobre el entorno y al borrarlas vuelve la del .env', async () => {
    const filas: { variable: string; cifrado: string; guardadaEn: Date }[] = [];
    const bd = { llave: { findMany: async () => filas } } as never;
    const env: NodeJS.ProcessEnv = { MIFACT_TOKEN: 'del-env' };
    const { recargar, capa } = crearRecargaLlaves(bd, env, boveda);
    await recargar();
    expect(env.MIFACT_TOKEN).toBe('del-env');
    filas.push({ variable: 'MIFACT_TOKEN', cifrado: await boveda.cifrar('MIFACT_TOKEN', 'de-la-boveda'), guardadaEn: new Date() });
    await recargar();
    expect(env.MIFACT_TOKEN).toBe('de-la-boveda');
    expect(capa.origen('MIFACT_TOKEN')).toBe('boveda');
    filas.length = 0;
    await recargar();
    expect(env.MIFACT_TOKEN).toBe('del-env');
  });

  it('si la base no responde, deja el entorno como estaba', async () => {
    const env: NodeJS.ProcessEnv = { SMTP_URL: 'smtp://env' };
    const bd = { llave: { findMany: async () => { throw new Error('sin conexión'); } } } as never;
    await crearRecargaLlaves(bd, env, boveda).recargar();
    expect(env).toEqual({ SMTP_URL: 'smtp://env' });
  });

  it('el correo lee SMTP_URL en cada envío', async () => {
    const env: NodeJS.ProcessEnv = { NODE_ENV: 'production' };
    const enviar = correoDesdeEntorno(env);
    await expect(enviar({ para: 'a@b.pe', asunto: 'x', texto: 'y' })).rejects.toThrow('SMTP_URL');
    env.SMTP_URL = 'smtp://127.0.0.1:1';
    await expect(enviar({ para: 'a@b.pe', asunto: 'x', texto: 'y' })).rejects.not.toThrow('SMTP_URL no definido');
  });
});
