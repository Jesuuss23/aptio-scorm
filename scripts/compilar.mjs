// Compila a JavaScript la API, el worker y los paquetes que cargan (SUP-462). En producción los procesos arrancan con
// `node --conditions=aptio-compilado` y leen `dist/`; en desarrollo y en las pruebas se sigue leyendo `src/`.
// Cada `src/x.ts` sale como `dist/x.js`, a la misma profundidad: las rutas relativas a `import.meta.url` (prompts, casos,
// esquemas) no cambian. No comprueba tipos: de eso se encarga `pnpm typecheck`.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

/** Lo que se compila, en cualquier orden: cada archivo se transforma por separado. */
export const UNIDADES = [
  'packages/schema', 'packages/colas', 'packages/almacen', 'packages/db', 'packages/ai', 'packages/sitio',
  'packages/player', 'packages/exporters', 'packages/respaldo', 'apps/api', 'apps/worker',
];

/** Archivos de `dist/` que no son de esta compilación y se conservan (el reproductor empaquetado, HU-1101). */
const CONSERVAR = new Set(['aptio-reproductor.js']);

const OPCIONES = {
  sourceMaps: true,
  module: { type: 'es6', strict: true, resolveFully: false },
  jsc: {
    target: 'es2022',
    parser: { syntax: 'typescript', decorators: true, dynamicImport: true },
    // Los mismos ajustes de tsconfig con los que hoy corre la API: decoradores de NestJS con sus metadatos.
    transform: { legacyDecorator: true, decoratorMetadata: true, useDefineForClassFields: true },
    keepClassNames: true,
    experimental: { keepImportAttributes: true },
    // `./x.ts` pasa a `./x.js` (packages/player y packages/exporters importan con la extensión .ts).
    rewriteRelativeImportExtensions: true,
  },
};

async function archivos(dir) {
  const salida = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) salida.push(...(await archivos(ruta)));
    else salida.push(ruta);
  }
  return salida;
}

/** Nombre del archivo de `dist/` con la huella del código fuente del que salió. */
export const ARCHIVO_HUELLA = '.huella';

/** Huella del código fuente de una unidad (rutas y contenido de lo que se compila): cambia si cambia cualquier archivo. */
export async function huella(unidad) {
  const origen = join(RAIZ, unidad, 'src');
  const h = createHash('sha256');
  for (const ruta of (await archivos(origen)).filter((r) => !esPrueba(r) && !r.endsWith('.d.ts')).sort()) {
    h.update(relative(origen, ruta).replaceAll('\\', '/')).update('\0').update(await readFile(ruta)).update('\0');
  }
  return h.digest('hex');
}

/** Unidades cuyo `dist/` falta o salió de otro código fuente. Lo usa el arranque de producción para no correr código viejo. */
export async function desactualizadas(unidades = UNIDADES) {
  const salida = [];
  for (const u of unidades) {
    const guardada = await readFile(join(RAIZ, u, 'dist', ARCHIVO_HUELLA), 'utf8').catch(() => '');
    if (guardada.trim() !== (await huella(u))) salida.push(u);
  }
  return salida;
}

const esPrueba = (ruta) => /\.(test|spec)\.ts$/.test(ruta);
const esCodigo = (ruta) => ruta.endsWith('.ts') && !ruta.endsWith('.d.ts');

export async function compilar(unidad) {
  // Se importa aquí y no arriba: el arranque de producción usa `desactualizadas` de este archivo sin cargar el compilador.
  const { transformFile } = await import('@swc/core');
  const origen = join(RAIZ, unidad, 'src');
  const destino = join(RAIZ, unidad, 'dist');
  await mkdir(destino, { recursive: true });
  for (const e of await readdir(destino)) if (!CONSERVAR.has(e)) await rm(join(destino, e), { recursive: true, force: true });
  let cuenta = 0;
  for (const ruta of await archivos(origen)) {
    if (esPrueba(ruta) || ruta.endsWith('.d.ts')) continue;
    const rel = relative(origen, ruta);
    const salida = join(destino, esCodigo(ruta) ? rel.replace(/\.ts$/, '.js') : rel);
    await mkdir(dirname(salida), { recursive: true });
    if (!esCodigo(ruta)) { await cp(ruta, salida); continue; }
    const { code, map } = await transformFile(ruta, { ...OPCIONES, filename: ruta, sourceFileName: relative(dirname(salida), ruta) });
    const nombre = salida.split(/[\\/]/).pop();
    await writeFile(salida, `${code}\n//# sourceMappingURL=${nombre}.map\n`);
    await writeFile(`${salida}.map`, map);
    cuenta += 1;
  }
  await writeFile(join(destino, ARCHIVO_HUELLA), `${await huella(unidad)}\n`);
  return cuenta;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const pedidas = process.argv.slice(2);
  const unidades = pedidas.length ? pedidas : UNIDADES;
  const inicio = Date.now();
  let total = 0;
  for (const u of unidades) {
    const n = await compilar(u);
    total += n;
    console.log(`${u}: ${n} archivos`);
  }
  console.log(`Compilado en ${((Date.now() - inicio) / 1000).toFixed(1)} s (${total} archivos)`);
}
