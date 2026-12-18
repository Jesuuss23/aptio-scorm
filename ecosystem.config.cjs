// Piloto en el VPS (ADR-022, SUP-387). Las claves van en apps/api/.env y apps/worker/.env, nunca aquí.
// TRUST_PROXY=1: Nginx es el único proxy delante de la API (IP real del visitante para los límites por IP).
// La API y el worker arrancan compilados (`start:prod`, SUP-462): tras cada `git pull` hay que correr `pnpm compilar`
// antes de `pm2 restart`; si no, el proceso no arranca y lo dice en el registro.
// WORKER_CONCURRENCIA=2: el VPS comparte CPU con la base, Redis y la web; subir a 3 solo si sobra memoria.
module.exports = {
  apps: [
    {
      name: 'aptio-api',
      cwd: '/var/www/aptio-scorm/apps/api',
      script: 'pnpm',
      args: 'start:prod',
      env: { NODE_ENV: 'production', TRUST_PROXY: '1', NODE_OPTIONS: '--max-old-space-size=512' }
    },
    {
      name: 'aptio-worker',
      cwd: '/var/www/aptio-scorm/apps/worker',
      script: 'pnpm',
      args: 'start:prod',
      env: { NODE_ENV: 'production', WORKER_CONCURRENCIA: '2', NODE_OPTIONS: '--max-old-space-size=512' }
    },
    {
      name: 'aptio-web',
      cwd: '/var/www/aptio-scorm/apps/web',
      script: 'pnpm',
      args: 'preview --host 127.0.0.1 --port 4173',
      env: { API_URL: 'http://127.0.0.1:4010', NODE_OPTIONS: '--max-old-space-size=256' }
    }
  ]
};
