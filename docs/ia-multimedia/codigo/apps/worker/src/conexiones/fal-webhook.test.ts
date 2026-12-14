import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { CacheJwksFal, leerCabeceras, mensajeFirmado, verificarFirmaFal, type ClaveJwk } from './fal-webhook';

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
  assert.deepEqual(r, { valida: true, requestId: 'r-1' });
});

test('acepta si cualquiera de las claves del JWKS verifica', () => {
  const a = parDeClaves();
  const b = parDeClaves();
  const r = verificarFirmaFal(firmar(b.privateKey), cuerpo, [a.jwk, b.jwk], AHORA);
  assert.equal(r.valida, true);
});

test('rechaza si el cuerpo fue alterado', () => {
  const { privateKey, jwk } = parDeClaves();
  const r = verificarFirmaFal(firmar(privateKey), Buffer.from(cuerpo.toString() + ' '), [jwk], AHORA);
  assert.equal(r.valida, false);
});

test('rechaza firma de otra clave', () => {
  const a = parDeClaves();
  const b = parDeClaves();
  const r = verificarFirmaFal(firmar(b.privateKey), cuerpo, [a.jwk], AHORA);
  assert.deepEqual(r, { valida: false, motivo: 'ninguna clave del JWKS verifica la firma' });
});

test('rechaza timestamp a más de 300 s', () => {
  const { privateKey, jwk } = parDeClaves();
  const cab = firmar(privateKey, String(AHORA - 301));
  assert.deepEqual(verificarFirmaFal(cab, cuerpo, [jwk], AHORA), { valida: false, motivo: 'timestamp fuera de tolerancia' });
  const cab2 = firmar(privateKey, String(AHORA - 300));
  assert.equal(verificarFirmaFal(cab2, cuerpo, [jwk], AHORA).valida, true);
});

test('rechaza si falta una cabecera o la firma no es hex', () => {
  const { privateKey, jwk } = parDeClaves();
  const cab = firmar(privateKey);
  assert.equal(verificarFirmaFal({ ...cab, userId: undefined }, cuerpo, [jwk], AHORA).valida, false);
  assert.deepEqual(verificarFirmaFal({ ...cab, firmaHex: 'zz' }, cuerpo, [jwk], AHORA), {
    valida: false,
    motivo: 'firma con formato inválido',
  });
});

test('ignora claves que no son Ed25519', () => {
  const { privateKey, jwk } = parDeClaves();
  const r = verificarFirmaFal(firmar(privateKey), cuerpo, [{ kty: 'RSA' }, { kty: 'OKP', crv: 'Ed25519', x: '!!' }, jwk], AHORA);
  assert.equal(r.valida, true);
});

test('lee cabeceras en minúsculas como las entrega Express', () => {
  const c = leerCabeceras({
    'x-fal-webhook-request-id': 'r-1',
    'x-fal-webhook-user-id': 'u-9',
    'x-fal-webhook-timestamp': '1',
    'x-fal-webhook-signature': ['ab', 'cd'],
  });
  assert.deepEqual(c, { requestId: 'r-1', userId: 'u-9', timestamp: '1', firmaHex: 'ab' });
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
  assert.equal(r.valida, true);
  assert.equal(llamadas, 2);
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
  assert.equal(llamadas, 1);
  await cache.lista(false, AHORA * 1000 + 25 * 3600 * 1000);
  assert.equal(llamadas, 2);
});
