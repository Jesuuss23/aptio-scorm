// Modo simulado de los proveedores (docs/17-guia-desarrollo.md): responde con las salidas grabadas
// del caso LOTO en lugar de llamar a la IA, para que el desarrollo y CI no gasten ni dependan de la red.
// Toda salida se valida contra el esquema de su tarea antes de devolverse (regla 5 de CLAUDE.md).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ErrorObject, ValidateFunction } from 'ajv';
import { Ajv2020 } from 'ajv/dist/2020.js';
import formatosModulo from 'ajv-formats';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const SALIDAS = join(RAIZ, 'casos', 'loto', 'salidas');
const ESQUEMAS = join(RAIZ, 'esquemas');
const ESQUEMA_CURSO = join(RAIZ, '..', 'schema', 'esquemas', 'curso-v0.schema.json');

/** Tareas sin IA de texto que también tienen salida grabada. */
const OTRAS: Record<string, string> = { VOZ: '06-voz-es.json', BOCA: '07-boca-p03.json' };
/** Tareas con varias salidas grabadas: la que responde el modo simulado (HU-0504: una propuesta por tipo de pedido). */
const PREFERIDAS: Record<string, string> = { 'IA-16': 'X-IA-16-propuestas-p05.json', 'IA-14': '04-IA-14-navegacion.json', 'IA-09': 'X-IA-09-pausas-p18.json', 'IA-24': 'X-IA-24-video-corto.json' };

export interface ResultadoSimulado {
  tarea: string;
  archivo: string;
  datos: unknown;
}

let validadores: Map<string, ValidateFunction> | undefined;

function cargarValidadores(): Map<string, ValidateFunction> {
  if (validadores) return validadores;
  type FormatsPlugin = (ajv: Ajv2020) => Ajv2020;
  const formatos = ((formatosModulo as unknown as { default?: FormatsPlugin }).default ?? formatosModulo) as unknown as FormatsPlugin;
  // verbose: los errores traen el esquema del nodo, para decir qué campos se permiten (describirError).
  const ajv = new Ajv2020({ allErrors: true, strict: false, verbose: true });
  formatos(ajv);
  ajv.addSchema(JSON.parse(readFileSync(ESQUEMA_CURSO, 'utf8')));
  validadores = new Map();
  for (const f of readdirSync(ESQUEMAS).filter((f) => f.endsWith('.salida.schema.json'))) {
    validadores.set(f.slice(0, 5), ajv.compile(JSON.parse(readFileSync(join(ESQUEMAS, f), 'utf8'))));
  }
  return validadores;
}

/** Tareas que el modo simulado sabe responder: IA-01 … IA-24, VOZ y BOCA. */
export function tareasSimuladas(): string[] {
  const ia = readdirSync(SALIDAS)
    .map((f) => f.match(/IA-\d\d/)?.[0])
    .filter((t): t is string => Boolean(t));
  return [...new Set(ia)].sort().concat(Object.keys(OTRAS));
}

/**
 * Un error de Ajv en palabras que la IA pueda corregir en el reintento: además del mensaje, qué campo sobra (y cuáles se
 * permiten) o qué valores se aceptan. Sin esto, «must NOT have additional properties» no dice qué quitar.
 */
export function describirError(e: ErrorObject): string {
  const ruta = e.instancePath || '/';
  const p = e.params as Record<string, unknown>;
  if (e.keyword === 'additionalProperties') {
    const permitidas = Object.keys(((e.parentSchema as { properties?: object } | undefined)?.properties) ?? {});
    return `${ruta} tiene el campo «${String(p.additionalProperty)}», que no está permitido: quítalo${permitidas.length ? ` (campos permitidos: ${permitidas.join(', ')})` : ''}`;
  }
  if (e.keyword === 'required') return `${ruta} must have required property '${String(p.missingProperty)}' (falta el campo «${String(p.missingProperty)}»: agrégalo)`;
  if (e.keyword === 'enum') return `${ruta} ${e.message ?? ''}: ${(p.allowedValues as unknown[]).map((v) => JSON.stringify(v)).join(', ')}`;
  return `${ruta} ${e.message ?? ''}`.trim();
}

/** Valida una salida contra el esquema de su tarea. Las tareas sin esquema (VOZ, BOCA) no se validan aquí. */
export function validarSalida(tarea: string, datos: unknown): string[] {
  const validar = cargarValidadores().get(tarea);
  if (!validar) return [];
  const lista = Array.isArray(datos) ? datos : [datos];
  const errores: string[] = [];
  for (const d of lista) {
    if (!validar(d)) errores.push(...(validar.errors ?? []).map(describirError));
  }
  return errores;
}

const cacheEsquemas = new Map<string, object | null>();

/**
 * El esquema de salida de la tarea listo para ponerlo en el prompt: los `$ref` al esquema del curso se copian dentro, en
 * `$defs` con el prefijo `curso_`, para que la IA vea todos los campos obligatorios y que no se permiten otros. Sin esto
 * la IA solo sabía el nombre del archivo y adivinaba los campos. null si la tarea no tiene esquema.
 */
export function esquemaSalida(tarea: string): object | null {
  if (cacheEsquemas.has(tarea)) return cacheEsquemas.get(tarea)!;
  const archivo = readdirSync(ESQUEMAS).find((f) => f.startsWith(`${tarea}.`) && f.endsWith('.salida.schema.json'));
  const esquema = archivo ? empaquetar(JSON.parse(readFileSync(join(ESQUEMAS, archivo), 'utf8')) as Record<string, unknown>) : null;
  cacheEsquemas.set(tarea, esquema);
  return esquema;
}

/**
 * SUP-372 · Un nodo de `$defs` del esquema del curso (p. ej. `pantalla`), empaquetado igual que `esquemaSalida`, para
 * las tareas que crean partes del curso dentro de un patch (IA-17): la IA ve los campos permitidos y los mínimos.
 * `sinCampos` quita campos del nodo que la tarea no debe escribir.
 */
export function esquemaCurso(definicion: string, sinCampos: string[] = []): object {
  const clave = `curso:${definicion}:${sinCampos.join(',')}`;
  if (!cacheEsquemas.has(clave)) {
    const esquema = empaquetar({ $ref: `${leerCurso().$id}#/$defs/${definicion}` }) as Record<string, unknown> & { $defs: Record<string, Record<string, unknown>> };
    // Los campos que la tarea no debe escribir (p. ej. la narración de una pantalla) se quitan, y con ellos sus $defs.
    const raiz = esquema.$defs[`curso_${definicion}`]!;
    const propiedades = { ...(raiz.properties as Record<string, unknown>) };
    for (const c of sinCampos) delete propiedades[c];
    esquema.$defs[`curso_${definicion}`] = { ...raiz, properties: propiedades };
    const usados = new Set<string>();
    const marcar = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(marcar);
      if (!n || typeof n !== 'object') return;
      for (const [k, v] of Object.entries(n)) {
        if (k === '$ref' && typeof v === 'string' && v.startsWith('#/$defs/')) {
          const nombre = v.slice('#/$defs/'.length);
          if (!usados.has(nombre)) {
            usados.add(nombre);
            marcar(esquema.$defs[nombre]);
          }
        } else marcar(v);
      }
    };
    marcar({ $ref: esquema.$ref });
    esquema.$defs = Object.fromEntries(Object.entries(esquema.$defs).filter(([k]) => usados.has(k)));
    cacheEsquemas.set(clave, esquema);
  }
  return cacheEsquemas.get(clave)!;
}

let cursoLeido: (Record<string, unknown> & { $id: string }) | undefined;
const leerCurso = () => (cursoLeido ??= JSON.parse(readFileSync(ESQUEMA_CURSO, 'utf8')) as Record<string, unknown> & { $id: string });

/** Copia los `$ref` al esquema del curso dentro de `$defs` (prefijo `curso_`), para que el esquema sea autocontenido. */
function empaquetar(propio: Record<string, unknown>): Record<string, unknown> {
  const curso = leerCurso();
  const agregados: Record<string, unknown> = {};
  const nombreDe = (puntero: string) => `curso_${puntero.replace(/^\/(\$defs|properties)\//, '').replace(/\//g, '_')}`;
  const resolver = (puntero: string): unknown => puntero.split('/').slice(1).reduce<unknown>((n, k) => (n as Record<string, unknown>)[k.replace(/~1/g, '/').replace(/~0/g, '~')], curso);
  // `delCurso`: el nodo viene del esquema del curso, así que sus `#/…` apuntan al curso y no al de la tarea.
  const copiar = (nodo: unknown, delCurso: boolean): unknown => {
    if (Array.isArray(nodo)) return nodo.map((x) => copiar(x, delCurso));
    if (!nodo || typeof nodo !== 'object') return nodo;
    const salida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(nodo)) {
      if (k === '$ref' && typeof v === 'string') {
        const puntero = v.startsWith(`${curso.$id}#`) ? v.slice(curso.$id.length + 1) : delCurso && v.startsWith('#') ? v.slice(1) : null;
        if (puntero === null) {
          salida[k] = v;
          continue;
        }
        const nombre = nombreDe(puntero);
        if (!(nombre in agregados)) {
          agregados[nombre] = true;
          agregados[nombre] = copiar(resolver(puntero), true);
        }
        salida[k] = `#/$defs/${nombre}`;
      } else salida[k] = copiar(v, delCurso);
    }
    return salida;
  };
  const esquema = copiar(propio, false) as Record<string, unknown>;
  delete esquema.$schema;
  delete esquema.$id;
  if (Object.keys(agregados).length) esquema.$defs = { ...((esquema.$defs as object | undefined) ?? {}), ...agregados };
  return esquema;
}

/** Devuelve la salida grabada de la tarea (o el archivo `cual`), ya validada. Lanza un error si no existe o no valida. */
export function leerSalidaSimulada(tarea: string, cual?: string): ResultadoSimulado {
  const archivo = cual ?? OTRAS[tarea] ?? PREFERIDAS[tarea] ?? readdirSync(SALIDAS).find((f) => f.includes(`-${tarea}-`) && f.endsWith('.json'));
  if (!archivo) throw new Error(`El modo simulado no tiene salida para la tarea ${tarea}`);
  const datos: unknown = JSON.parse(readFileSync(join(SALIDAS, archivo), 'utf8'));
  const errores = validarSalida(tarea, datos);
  if (errores.length) throw new Error(`La salida simulada de ${tarea} no valida: ${errores.slice(0, 3).join('; ')}`);
  return { tarea, archivo, datos };
}
