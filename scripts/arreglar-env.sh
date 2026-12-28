#!/usr/bin/env bash
# Deja apps/api/.env y apps/worker/.env con el mismo almacén (Backblaze B2). Primero prueba la llave: si falla, no cambia nada.
set -euo pipefail
[ -f apps/api/.env ] && [ -f apps/worker/.env ] || { echo "Corre esto dentro de la carpeta del proyecto."; exit 1; }
grep -q '^AWS_ENDPOINT=https://' apps/worker/.env || { echo "apps/worker/.env no apunta a Backblaze (AWS_ENDPOINT). No se cambió nada."; exit 1; }
read -rp "keyID de Backblaze: " B2_ID
read -rsp "applicationKey de Backblaze (no se ve al pegar): " B2_CLAVE; echo
export B2_ID B2_CLAVE
T=packages/almacen/ajustar-env.tmp.ts
trap 'rm -f "$T"' EXIT
cat > "$T" <<'TS'
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseEnv } from 'node:util';
import { ListObjectsV2Command, PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { Almacen } from './src/index.js';

const API = '../../apps/api/.env', WORKER = '../../apps/worker/.env';
const leerEnv = (r: string) => readFileSync(r, 'utf8').replaceAll('&#34;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const textos = { [API]: leerEnv(API), [WORKER]: leerEnv(WORKER) };
const api = parseEnv(textos[API]!), worker = parseEnv(textos[WORKER]!);
const web = (api.WEB_URL ?? '').replace(/\/$/, '');
const B2 = {
  AWS_ENDPOINT: worker.AWS_ENDPOINT!, AWS_REGION: worker.AWS_REGION!, AWS_ACCESS_KEY_ID: process.env.B2_ID!.trim(),
  AWS_SECRET_ACCESS_KEY: process.env.B2_CLAVE!.trim(), S3_BUCKET_NAME: worker.S3_BUCKET_NAME!, ALMACEN_CIFRADO: 'sse',
};
const abrir = (e: Record<string, string | undefined>) => new Almacen({
  endpoint: e.AWS_ENDPOINT!, region: e.AWS_REGION!, bucket: e.S3_BUCKET_NAME!, cifrado: 'sse', claveKms: '',
  credenciales: { accessKeyId: e.AWS_ACCESS_KEY_ID!, secretAccessKey: e.AWS_SECRET_ACCESS_KEY! },
});
const motivo = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));
const nuevo = abrir(B2);

// 1. La llave: subir, leer y borrar un archivo de prueba.
const prueba = `prueba/${Date.now()}.txt`;
try {
  await nuevo.subir(prueba, 'hola', 'text/plain');
  if (new TextDecoder().decode(await nuevo.leer(prueba)) !== 'hola') throw new Error('lo leído no coincide');
  await nuevo.borrar([prueba]);
  console.log('OK   Backblaze: subir, leer y borrar');
} catch (e) {
  console.error(`FALLA Backblaze no aceptó la llave (${motivo(e)}). No se cambió ningún archivo.`);
  process.exit(1);
}

// 2. Permiso del bucket para que el navegador suba archivos (CORS).
const cors = async () => {
  const { url } = await nuevo.urlSubida(prueba, 'text/plain');
  const r = await fetch(url, { method: 'OPTIONS', headers: { Origin: web, 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type,x-amz-server-side-encryption' } });
  return r.ok && Boolean(r.headers.get('access-control-allow-origin'));
};
try {
  if (!(await cors())) {
    await nuevo.s3.send(new PutBucketCorsCommand({ Bucket: B2.S3_BUCKET_NAME, CORSConfiguration: { CORSRules: [{ AllowedOrigins: [web], AllowedMethods: ['PUT', 'GET'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3000 }] } }));
    console.log('OK   Subida desde el navegador: permiso agregado');
  } else console.log('OK   Subida desde el navegador');
} catch (e) { console.log(`AVISO No se pudo dar el permiso CORS al bucket (${motivo(e)})`); }

// 3. Los archivos que la API haya dejado en el almacén anterior. Se copian; el original no se borra.
if (api.AWS_ENDPOINT && api.AWS_ENDPOINT !== B2.AWS_ENDPOINT) {
  try {
    const viejo = abrir(api);
    let copiados = 0, estaban = 0, sigue: string | undefined;
    do {
      const r = await viejo.s3.send(new ListObjectsV2Command({ Bucket: viejo.config.bucket, ContinuationToken: sigue }));
      for (const { Key } of r.Contents ?? []) {
        if (await nuevo.info(Key!)) { estaban++; continue; }
        await nuevo.subir(Key!, await viejo.leer(Key!), (await viejo.info(Key!))?.mime ?? 'application/octet-stream');
        copiados++;
      }
      sigue = r.NextContinuationToken;
    } while (sigue);
    console.log(`OK   Almacén anterior: ${copiados} archivos copiados, ${estaban} ya estaban`);
  } catch (e) { console.log(`AVISO No se pudo copiar el almacén anterior (${motivo(e)})`); }
}

// 4. Los dos .env, con una copia de cada uno.
const poner = (texto: string, valores: Record<string, string>) => {
  const quedan = texto.split(/\r?\n/).filter((l) => !Object.keys(valores).some((k) => l.startsWith(`${k}=`)));
  return `${quedan.join('\n').trimEnd()}\n\n# Ajustado por arreglar-env.sh\n${Object.entries(valores).map(([k, v]) => `${k}=${v}`).join('\n')}\n`;
};
const sello = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const guardar = (ruta: string, valores: Record<string, string>) => {
  const carpeta = `${homedir()}/copias-env`, copia = `${carpeta}/${ruta === API ? 'api' : 'worker'}.${sello}`;
  mkdirSync(carpeta, { recursive: true, mode: 0o700 });
  copyFileSync(ruta, copia);
  chmodSync(copia, 0o600);
  writeFileSync(ruta, poner(textos[ruta]!, valores));
  chmodSync(ruta, 0o600);
};
guardar(API, { ...B2, GOOGLE_REDIRECT_URI: `${web}/api/v1/auth/google/callback`, ...(/^https?:/.test(api.MIFACT_URL ?? '') ? {} : { MIFACT_URL: '' }) });
guardar(WORKER, B2);
console.log('OK   apps/api/.env y apps/worker/.env listos');
TS
pnpm --dir packages/almacen exec tsx ajustar-env.tmp.ts
unset B2_ID B2_CLAVE
# Que PM2 no conserve valores antiguos de la terminal.
for v in $(grep -hoE '^[A-Z][A-Z0-9_]*' apps/api/.env apps/worker/.env | sort -u); do unset "$v"; done
if [ "$(pwd -P)" = "$(realpath -m /var/www/aptio-scorm)" ]; then
  pm2 delete aptio-api aptio-worker || true
  pm2 start ecosystem.config.cjs --only aptio-api,aptio-worker && pm2 save
else
  echo "Ahora reinicia aptio-api y aptio-worker con PM2 desde una terminal nueva."
fi
