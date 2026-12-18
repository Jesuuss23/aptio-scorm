// Comprueba que la API y el worker cargan enteros desde `dist/` (SUP-462), sin transpilar nada al arrancar: importa el
// módulo raíz de cada uno con la condición `aptio-compilado` y con el TypeScript nativo de Node apagado, de modo que un
// `dist/` incompleto o un paquete que todavía apunte a `src/` falla aquí y no en el servidor. No abre conexiones: del
// worker importa los módulos de la generación y de la exportación, no `index.js`, que se conecta a Redis al cargarse.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const BANDERAS = ['--conditions=aptio-compilado', '--no-experimental-strip-types'];

const CARGA = `
const cargados = [];
const { registerHooks } = await import('node:module');
registerHooks({ load(url, contexto, siguiente) { cargados.push(url); return siguiente(url, contexto); } });
for (const m of process.argv.slice(1)) await import(new URL(m, 'file://' + process.cwd() + '/').href);
const fuente = cargados.filter((u) => u.startsWith('file:') && !u.includes('/node_modules/') && /\\.tsx?$/.test(u));
if (fuente.length) { console.error('Se cargó TypeScript sin compilar:\\n' + fuente.slice(0, 10).join('\\n')); process.exit(1); }
console.log(cargados.filter((u) => u.includes('/dist/') && !u.includes('/node_modules/')).length + ' módulos compilados');
process.exit(0);
`;

// Lo que depende de rutas relativas al archivo: los casos simulados y los prompts de @aptio/ai, el esquema JSON del curso
// y el reproductor que esbuild empaqueta al exportar. Debe dar lo mismo desde `dist/` que desde `src/`.
const RUTAS = `
const { readFileSync } = await import('node:fs');
const { tareasSimuladas, armarPrompt } = await import('@aptio/ai');
const { validarCurso } = await import('@aptio/schema');
const { codigoReproductor } = await import('@aptio/exporters');
const curso = JSON.parse(readFileSync('../../packages/ai/casos/loto/curso-esperado-es.json', 'utf8'));
const errores = validarCurso(curso).errores ?? [];
const tareas = tareasSimuladas();
const reproductor = await codigoReproductor();
if (!tareas.length || errores.length || reproductor.length < 50000) { console.error(JSON.stringify({ tareas: tareas.length, errores, reproductor: reproductor.length })); process.exit(1); }
if (!armarPrompt('IA-10', {}).sistema) { console.error('IA-10 sin prompt'); process.exit(1); }
console.log(tareas.length + ' tareas simuladas, curso LOTO válido, reproductor de ' + Math.round(reproductor.length / 1024) + ' KB');
process.exit(0);
`;

const CASOS = [
  { nombre: 'api', dir: 'apps/api', modulos: ['dist/app.js'] },
  { nombre: 'worker', dir: 'apps/worker', modulos: ['dist/generar.js', 'dist/exportar.js', 'dist/etapas/cierre.js'] },
  { nombre: 'rutas', dir: 'apps/worker', modulos: [], codigo: RUTAS },
];

// Sin argumentos corre todo; con nombres (`api`, `worker`, `rutas`) solo esos: cada imagen comprueba lo que lleva instalado.
const pedidos = process.argv.slice(2);
let fallos = 0;
for (const c of CASOS.filter((x) => !pedidos.length || pedidos.includes(x.nombre))) {
  const cwd = `${RAIZ}${c.dir}`;
  const faltan = c.modulos.filter((m) => !existsSync(`${cwd}/${m}`));
  if (faltan.length) { console.error(`${c.nombre}: falta ${faltan.join(', ')}; corre antes "pnpm compilar"`); fallos += 1; continue; }
  const r = spawnSync(process.execPath, [...BANDERAS, '--input-type=module', '-e', c.codigo ?? CARGA, ...c.modulos], { cwd, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production' } });
  process.stdout.write(`${c.nombre}: ${(r.stdout || '').trim()}\n`);
  if (r.status !== 0) { process.stderr.write(r.stderr || ''); fallos += 1; }
}
process.exit(fallos ? 1 : 0);
