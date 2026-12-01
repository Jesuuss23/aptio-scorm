module.exports = {
  apps: [
    {
      name: 'aptio-api',
      cwd: '/var/www/aptio-scorm/apps/api',
      script: 'pnpm',
      args: 'start',
      env: { NODE_ENV: 'production', NODE_OPTIONS: '--max-old-space-size=512' }
    },
    {
      name: 'aptio-worker',
      cwd: '/var/www/aptio-scorm/apps/worker',
      script: 'pnpm',
      args: 'start',
      env: { NODE_ENV: 'production', NODE_OPTIONS: '--max-old-space-size=512' }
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
