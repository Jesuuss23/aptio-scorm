// SUP-462 · CP-368 · La API y el worker arrancan en producción desde JavaScript compilado, sin transpilar al arrancar.
// Aquí se revisa la configuración; que el compilado carga entero lo comprueba `pnpm compilado:comprobar` en el CI.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = join(__dirname, '..', '..');
const leer = (ruta: string) => readFileSync(join(raiz, ruta), 'utf8');
type Paquete = { name: string; scripts?: Record<string, string>; dependencies?: Record<string, string>; exports?: Record<string, unknown> };
const paquete = (dir: string) => JSON.parse(leer(`${dir}/package.json`)) as Paquete;
const unidades = [...leer('scripts/compilar.mjs').match(/export const UNIDADES = \[([\s\S]*?)\];/)![1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!);

/** Paquetes del monorepo que una app carga al correr, con los que cargan estos. */
function deLaApp(dir: string, vistos = new Set<string>()): Set<string> {
  for (const nombre of Object.keys(paquete(dir).dependencies ?? {}).filter((d) => d.startsWith('@aptio/'))) {
    const sub = `packages/${nombre.slice('@aptio/'.length)}`;
    if (vistos.has(sub)) continue;
    vistos.add(sub);
    deLaApp(sub, vistos);
  }
  return vistos;
}

describe('SUP-462 · arranque compilado de la API y del worker', () => {
  it('se compila cada paquete que la API o el worker cargan', () => {
    const necesarios = [...deLaApp('apps/api'), ...deLaApp('apps/worker'), 'apps/api', 'apps/worker'];
    expect(necesarios.filter((n) => !unidades.includes(n))).toEqual([]);
  });

  it('cada paquete compilado ofrece dist con la condición aptio-compilado y src por defecto', () => {
    const mal = unidades.filter((u) => u.startsWith('packages/')).filter((u) => {
      const raizPaquete = paquete(u).exports?.['.'] as Record<string, string> | undefined;
      return !(raizPaquete?.['aptio-compilado']?.startsWith('./dist/') && raizPaquete.default?.startsWith('./src/'));
    });
    expect(mal).toEqual([]);
    // La condición va antes que `default`: Node toma la primera que coincide.
    expect(Object.keys(paquete('packages/schema').exports!['./*'] as object)).toEqual(['aptio-compilado', 'default']);
  });

  it('el arranque de producción no usa transpiladores y revisa que el compilado esté al día', () => {
    const arranques = [paquete('apps/api').scripts!['start:prod']!, paquete('apps/worker').scripts!['start:prod']!,
      leer('docker/api.Dockerfile').match(/^CMD .*$/m)![0], leer('docker/worker.Dockerfile').match(/^CMD .*$/m)![0]];
    for (const a of arranques) {
      expect(a).not.toMatch(/swc|tsx|\.ts\b/);
      expect(a).toContain('--conditions=aptio-compilado');
      expect(a).toContain('--no-experimental-strip-types');
      expect(a).toContain('../../scripts/arranque-compilado.mjs');
      expect(a).toMatch(/dist\/(main|index)\.js/);
    }
    // El guardián no carga el compilador: solo compara huellas.
    expect(leer('scripts/arranque-compilado.mjs')).not.toContain('@swc/core');
    expect(leer('scripts/compilar.mjs')).not.toMatch(/^import .*@swc\/core/m);
  });

  it('las imágenes compilan al construirse y PM2 arranca el compilado', () => {
    for (const f of ['docker/api.Dockerfile', 'docker/worker.Dockerfile']) expect(leer(f)).toMatch(/pnpm compilar && node scripts\/comprobar-compilado\.mjs/);
    const pm2 = leer('ecosystem.config.cjs');
    expect(pm2).toMatch(/name: 'aptio-api'[\s\S]*?args: 'start:prod'/);
    expect(pm2).toMatch(/name: 'aptio-worker'[\s\S]*?args: 'start:prod'/);
  });
});
