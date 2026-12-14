// HU-2002 · CP-216 · Firma de los webhooks de fal (pruebas del zip IA multimedia, pasadas a Vitest).
import { expect, test } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import { CacheJwksFal, leerCabeceras, mensajeFirmado, verificarFirmaFal, type ClaveJwk } from '../../src/fal/firma.js';

function parDeClaves() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const jwk = publicKey.export({ format: 'jwk' }) as ClaveJwk;
  return { privateKey, jwk };
}

const cuerpo = Buffer.from('{"request_id":"r-1","status":"OK","payload":{"images":[]}}');
const AHORA = 1_765_600_000;

function firmar(privateKey: ReturnType<typeof parDeClaves>['privateKey'], ts = String(AHORA), body = cuerpo) {
  const msg = mensajeFirmado('r-1', 'u-9', ts, body);
  return {
    requestId: 'r-1',
    userId: 'u-9',
    timestamp: ts,
    firmaHex: sign(null, msg, privateKey).toString('hex'),
  };
}

test('acepta una firma válida', () => {
  const { privateKey, jwk } = parDeClaves();
  const r = verificarFirmaFal(firmar(privateKey), cuerpo, [jwk], AHORA);
  expect(r).toEqual({ valida: true, requestId: 'r-1' });
});

test('acepta si cualquiera de las claves del JWKS verifica', () => {
  const a = parDeClaves();
  const b = parDeClaves();
  const r = verificarFirmaFal(firmar(b.privateKey), cuerpo, [a.jwk, b.jwk], AHORA);
  expect(r.valida).toBe(true);
});

test('rechaza si el cuerpo fue alterado', () => {
  const { privateKey, jwk } = parDeClaves();
  const r = verificarFirmaFal(firmar(privateKey), Buffer.from(cuerpo.toString() + ' '), [jwk], AHORA);
  expect(r.valida).toBe(false);
});

test('rechaza firma de otra clave', () => {
  const a = parDeClaves();
  const b = parDeClaves();
  const r = verificarFirmaFal(firmar(b.privateKey), cuerpo, [a.jwk], AHORA);
  expect(r).toEqual({ valida: false, motivo: 'ninguna clave del JWKS verifica la firma' });
});

test('rechaza timestamp a más de 300 s', () => {
  const { privateKey, jwk } = parDeClaves();
  const cab = firmar(privateKey, String(AHORA - 301));
  expect(verificarFirmaFal(cab, cuerpo, [jwk], AHORA)).toEqual({ valida: false, motivo: 'timestamp fuera de tolerancia' });
  const cab2 = firmar(privateKey, String(AHORA - 300));
  expect(verificarFirmaFal(cab2, cuerpo, [jwk], AHORA).valida).toBe(true);
});

test('rechaza si falta una cabecera o la firma no es hex', () => {
  const { privateKey, jwk } = parDeClaves();
  const cab = firmar(privateKey);
  expect(verificarFirmaFal({ ...cab, userId: undefined }, cuerpo, [jwk], AHORA).valida).toBe(false);
  expect(verificarFirmaFal({ ...cab, firmaHex: 'zz' }, cuerpo, [jwk], AHORA)).toEqual({
    valida: false,
    motivo: 'firma con formato inválido',
  });
});

test('ignora claves que no son Ed25519', () => {
  const { privateKey, jwk } = parDeClaves();
  const r = verificarFirmaFal(firmar(privateKey), cuerpo, [{ kty: 'RSA' }, { kty: 'OKP', crv: 'Ed25519', x: '!!' }, jwk], AHORA);
  expect(r.valida).toBe(true);
});

test('lee cabeceras en minúsculas como las entrega Express', () => {
  const c = leerCabeceras({
    'x-fal-webhook-request-id': 'r-1',
    'x-fal-webhook-user-id': 'u-9',
    'x-fal-webhook-timestamp': '1',
    'x-fal-webhook-signature': ['ab', 'cd'],
  });
  expect(c).toEqual({ requestId: 'r-1', userId: 'u-9', timestamp: '1', firmaHex: 'ab' });
});

test('la caché recarga el JWKS si la firma no verifica (rotación de claves)', async () => {
  const vieja = parDeClaves();
  const nueva = parDeClaves();
  let llamadas = 0;
  const cache = new CacheJwksFal(async () => {
    llamadas++;
    return { keys: llamadas === 1 ? [vieja.jwk] : [nueva.jwk] };
  });
  const r = await cache.verificar(firmar(nueva.privateKey), cuerpo, AHORA * 1000);
  expect(r.valida).toBe(true);
  expect(llamadas).toBe(2);
});

test('la caché no vuelve a pedir el JWKS dentro de la vigencia', async () => {
  const k = parDeClaves();
  let llamadas = 0;
  const cache = new CacheJwksFal(async () => {
    llamadas++;
    return { keys: [k.jwk] };
  });
  await cache.verificar(firmar(k.privateKey), cuerpo, AHORA * 1000);
  await cache.verificar(firmar(k.privateKey), cuerpo, AHORA * 1000 + 1000);
  expect(llamadas).toBe(1);
  await cache.lista(false, AHORA * 1000 + 25 * 3600 * 1000);
  expect(llamadas).toBe(2);
});
