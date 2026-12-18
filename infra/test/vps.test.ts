// ADR-022 · SUP-387: el piloto en el VPS no trae claves en archivos versionados. El compose las lee de `.env.vps`
// (fuera de git) y no arranca sin ellas, Redis exige clave, LocalStack queda fuera y nada escucha fuera de 127.0.0.1.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = join(__dirname, '..', '..');
const leer = (archivo: string) => readFileSync(join(raiz, archivo), 'utf8');
const compose = leer('docker-compose.vps.yml');

/** Formatos de llaves reales que nunca deben aparecer en un archivo versionado. */
const FORMATOS_DE_LLAVE = [
  /sk-ant-[A-Za-z0-9_-]{16,}/,
  /sk-(proj-)?[A-Za-z0-9]{32,}/,
  /(sk|pk|rk)_(live|test)_[A-Za-z0-9]{16,}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /smtps?:\/\/[^:\s/]+:(?!CLAVE@|<)[^@\s]{4,}@/, // `smtps://USUARIO:CLAVE@…` es el ejemplo de los manuales
];

describe('ADR-022 · compose del piloto en el VPS', () => {
  it('no trae claves escritas: PostgreSQL y Redis las exigen desde el entorno', () => {
    expect(compose).not.toMatch(/password123/);
    expect(compose).toMatch(/POSTGRES_PASSWORD: \$\{POSTGRES_PASSWORD:\?/);
    expect(compose).toMatch(/REDIS_PASSWORD: \$\{REDIS_PASSWORD:\?/);
    expect(compose).toMatch(/--requirepass "\$\$REDIS_PASSWORD"/);
    expect(compose).toMatch(/--maxmemory-policy noeviction/);
    // Ninguna variable con un valor literal que parezca una clave.
    expect(compose).not.toMatch(/^\s+[A-Z_]*(PASSWORD|SECRET|TOKEN|KEY)[A-Z_]*:\s*(?!\$\{)\S/m);
  });

  it('no despliega LocalStack y deja Mailpit detrás de un perfil', () => {
    expect(compose).not.toMatch(/image: localstack/i);
    expect(compose).not.toMatch(/s3_data/);
    expect(compose).toMatch(/mailpit:[\s\S]*profiles: \['correo-local'\]/);
  });

  it('solo publica puertos en 127.0.0.1', () => {
    const puertos = [...compose.matchAll(/^\s+- '([^']+)'$/gm)].map((m) => m[1]!).filter((p) => /:\d+$/.test(p));
    expect(puertos.length).toBeGreaterThan(0);
    for (const p of puertos) expect(p.startsWith('127.0.0.1:')).toBe(true);
  });

  it('la plantilla .env.vps.example trae las claves vacías y .env.vps no se versiona', () => {
    const plantilla = leer('.env.vps.example');
    expect(plantilla).toMatch(/^POSTGRES_PASSWORD=$/m);
    expect(plantilla).toMatch(/^REDIS_PASSWORD=$/m);
    expect(leer('.gitignore')).toMatch(/^\.env\.vps$/m);
  });

  it('CP-363 · la plantilla lista lo que la API y el worker necesitan en el VPS, con los secretos vacíos', () => {
    const plantilla = leer('.env.vps.example');
    const valor = (v: string) => new RegExp(`^${v}=(.*)$`, 'm').exec(plantilla)?.[1];
    const secretos = ['SESSION_SECRET', 'BOVEDA_CLAVE_MAESTRA', 'FAL_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GOOGLE_TTS_API_KEY', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'SMTP_URL'];
    const otras = ['PROVEEDORES_MODO', 'TRUST_PROXY', 'WEB_URL', 'FAL_WEBHOOK_URL', 'AWS_ENDPOINT', 'AWS_REGION', 'S3_BUCKET_NAME', 'S3_BUCKET_RESPALDOS', 'ALMACEN_CIFRADO', 'CORREO_REMITENTE', 'CHROMIUM_PATH'];
    for (const v of secretos) expect([v, valor(v)]).toEqual([v, '']);
    for (const v of otras) expect([v, valor(v) !== undefined]).toEqual([v, true]);
    expect(valor('PROVEEDORES_MODO')).toBe('real');
    expect(valor('ALMACEN_CIFRADO')).toBe('sse');
    // Cada variable de la plantilla existe en el ejemplo de la API o en el del worker (o es del compose).
    const ejemplos = leer('apps/api/.env.example') + leer('apps/worker/.env.example');
    const delCompose = ['POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB', 'REDIS_PASSWORD'];
    const deLasApps = [...plantilla.matchAll(/^([A-Z][A-Z0-9_]+)=/gm)].map((m) => m[1]!).filter((v) => !delCompose.includes(v));
    expect(deLasApps.filter((v) => !new RegExp(`^(# )?${v}=`, 'm').test(ejemplos))).toEqual([]);
  });

  it('PM2 confía en un proxy (Nginx) y limita el worker a 2 trabajos', () => {
    const pm2 = leer('ecosystem.config.cjs');
    expect(pm2).toMatch(/name: 'aptio-api'[\s\S]*?TRUST_PROXY: '1'/);
    expect(pm2).toMatch(/name: 'aptio-worker'[\s\S]*?WORKER_CONCURRENCIA: '2'/);
  });
});

describe('SUP-387 · sin llaves reales en los archivos de configuración versionados', () => {
  const archivos = ['docker-compose.yml', 'docker-compose.vps.yml', '.env.vps.example', 'ecosystem.config.cjs', 'apiskey.md',
    'apps/api/.env.example', 'apps/worker/.env.example', 'packages/db/.env.example'];
  const versionados = new Set(execFileSync('git', ['ls-files', ...archivos], { cwd: raiz, encoding: 'utf8' }).split('\n'));

  for (const archivo of archivos) {
    it.skipIf(!versionados.has(archivo))(`${archivo} no contiene valores con formato de llave`, () => {
      const texto = leer(archivo);
      for (const formato of FORMATOS_DE_LLAVE) expect(formato.test(texto), `${archivo} · ${formato}`).toBe(false);
    });
  }
});
