// HU-0405 y HU-1301 · Tareas de IA de texto: arma el prompt versionado de packages/ai/prompts, llama al proveedor,
// valida la salida contra el esquema de la tarea y reintenta hasta 2 veces con los errores (RN-04-2, CP-041).
// Nada se devuelve sin validar; el consumo de todos los intentos se acumula para registrar el costo aunque falle.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esquemaSalida, leerSalidaSimulada, validarSalida } from './simulado.js';
import { CorteTokens } from './corte.js';

const PROMPTS = fileURLToPath(new URL('../prompts/', import.meta.url));
/** Intentos totales: el primero y 2 reintentos con el error (CP-041). */
export const INTENTOS_MAXIMOS = 3;

export interface Consumo {
  tokensEntrada: number;
  tokensSalida: number;
  tokensCacheLeidos: number;
  tokensCacheEscritos: number;
}

export interface RespuestaProveedor {
  texto: string;
  /** Modelo que respondió (puede diferir del pedido si actuó un modelo de respaldo). */
  modelo: string;
  consumo: Consumo;
}

export interface MensajeProveedor {
  rol: 'user' | 'assistant';
  texto: string;
}

export interface ProveedorTexto {
  /** anthropic | openai | gemini | simulado */
  nombre: string;
  /** Modelo según la variable del prompt (ANTHROPIC_MODEL_TEXTO, …). */
  modeloPara(variable: string): string;
  /** HU-2001 · `esfuerzo` viene del nivel de calidad (ADR-026); sin él, el proveedor usa el del entorno. */
  completar(p: { tarea: string; modelo: string; sistema: string; mensajes: MensajeProveedor[]; maxTokens: number; esfuerzo?: EsfuerzoTexto }): Promise<RespuestaProveedor>;
  /** ADR-014 · Otro proveedor de texto por su nombre (el que eligió la organización), o null si no está disponible. */
  con?(nombre: string): ProveedorTexto | null;
}

/** HU-2001 (ADR-026) · Esfuerzo del modelo que pide el nivel de calidad. */
export type EsfuerzoTexto = 'high' | 'xhigh' | 'max';

/** El esfuerzo del reintento cuando la respuesta se cortó: «max» y «xhigh» bajan a «high»; «high», al del modelo. */
export const esfuerzoMenor = (e: EsfuerzoTexto): EsfuerzoTexto | undefined => (e === 'high' ? undefined : 'high');

/** HU-2001 (ADR-026) · Lo que el nivel de calidad cambia en una tarea de texto (`CATALOGO_CALIDAD[n].texto`). */
export interface CalidadTarea {
  nivel?: string;
  esfuerzo?: EsfuerzoTexto | null;
  intentos?: number;
  segundaPasada?: boolean;
  maxTokensMinimo?: number;
}

/** Instrucción de la segunda pasada del nivel máximo: la IA revisa su propia salida y devuelve la versión mejorada. */
export const INSTRUCCION_SEGUNDA_PASADA = [
  'Revisa tu respuesta anterior como lo haría un revisor exigente de diseño instruccional, sin perder ninguna regla del pedido:',
  '- fidelidad al material del cliente (nada inventado que no esté marcado como aporte de la IA);',
  '- alineación de cada pantalla, actividad y pregunta con su objetivo;',
  '- claridad y brevedad para microaprendizaje en celular, con el tono pedido;',
  '- errores de contenido, de ortografía o de coherencia entre partes.',
  'Corrige lo que encuentres y responde SOLO con el JSON completo mejorado, con la misma forma. Si no hay nada que mejorar, repite el mismo JSON.',
].join('\n');

export interface PromptArmado {
  tarea: string;
  version: string;
  variableModelo: string;
  maxTokens: number;
  sistema: string;
  usuario: string;
}

export interface ResultadoTarea<T = unknown> {
  datos: T;
  proveedor: string;
  modelo: string;
  versionPrompt: string;
  intentos: number;
  consumo: Consumo;
  costoUsd: number;
  duracionMs: number;
  /** HU-2001 · Nivel máximo: «mejorada» si la revisión cambió la salida, «igual» si no, «descartada» si no validó (queda la primera). */
  segundaPasada?: 'mejorada' | 'igual' | 'descartada';
}

/** La salida no validó tras los 3 intentos: la etapa queda en ERROR y nada se guarda (CP-041). */
export class SalidaNoValida extends Error {
  constructor(
    readonly tarea: string,
    readonly errores: string[],
    readonly registro: Omit<ResultadoTarea, 'datos'>,
  ) {
    super(`La salida de ${tarea} no validó tras ${registro.intentos} intentos: ${errores.slice(0, 3).join('; ')}`);
  }
}

// ---------- Prompts ----------

function bloque(md: string, titulo: string): string {
  const normalizado = md.replace(/\r\n/g, '\n');
  const m = normalizado.match(new RegExp(`## ${titulo}\\s*\\n+\`\`\`text\\n([\\s\\S]*?)\\n\`\`\``));
  if (!m) throw new Error(`El prompt no tiene la sección «${titulo}»`);
  return m[1]!;
}

function valor(variables: Record<string, unknown>, ruta: string): string {
  const v = ruta.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), variables);
  if (v === undefined || v === null || v === '') return '(no indicado)';
  return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
}

/** Lee `IA-xx.vN.md`, antepone el bloque común y llena las variables `{{ruta}}`. */
export function armarPrompt(tarea: string, variables: Record<string, unknown>, version = 'v1'): PromptArmado {
  const md = readFileSync(join(PROMPTS, `${tarea}.${version}.md`), 'utf8');
  const comun = readFileSync(join(PROMPTS, '_comun.md'), 'utf8').match(/```text\n([\s\S]*?)\n```/)?.[1] ?? '';
  const cabecera = (clave: string) => md.match(new RegExp(`^${clave}:\\s*(.+)$`, 'm'))?.[1]?.trim();
  const llenar = (t: string) => t.replace('{{> _comun}}', comun).replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, r: string) => valor(variables, r));
  return {
    tarea, version,
    variableModelo: cabecera('modelo') ?? 'ANTHROPIC_MODEL_TEXTO',
    maxTokens: Number(cabecera('max_tokens') ?? 8000),
    sistema: llenar(bloque(md, 'Sistema')),
    usuario: llenar(bloque(md, 'Usuario')),
  };
}

// ---------- Salida ----------

/** Extrae el JSON de la respuesta (tolera un bloque ```json alrededor). */
export function leerJson(texto: string): { datos?: unknown; error?: string } {
  const limpio = texto.trim().replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  try {
    return { datos: JSON.parse(limpio) };
  } catch (e) {
    return { error: `La respuesta no es JSON válido: ${(e as Error).message}` };
  }
}

/** Esquema primero; las reglas propias solo corren sobre una salida con la forma correcta. */
function revisar(tarea: string, datos: unknown, extra?: (datos: unknown) => string[]): string[] {
  // validarSalida acepta listas (salidas grabadas con varias respuestas); una respuesta debe ser un solo objeto.
  if (Array.isArray(datos)) return ['La respuesta debe ser un objeto JSON, no una lista'];
  const errores = validarSalida(tarea, datos);
  return errores.length ? errores : (extra?.(datos) ?? []);
}

const sumar = (a: Consumo, b: Consumo): Consumo => ({
  tokensEntrada: a.tokensEntrada + b.tokensEntrada,
  tokensSalida: a.tokensSalida + b.tokensSalida,
  tokensCacheLeidos: a.tokensCacheLeidos + b.tokensCacheLeidos,
  tokensCacheEscritos: a.tokensCacheEscritos + b.tokensCacheEscritos,
});
export const SIN_CONSUMO: Consumo = { tokensEntrada: 0, tokensSalida: 0, tokensCacheLeidos: 0, tokensCacheEscritos: 0 };

// ---------- Costos (HU-1301) ----------

/**
 * USD por millón de tokens (tarifa estándar). HU-2020 · Todas consultadas el 2026-12-29 en la página oficial:
 * - Anthropic: https://platform.claude.com/docs/en/about-claude/pricing. claude-haiku-5-5 sube a 0,5 / 2,5 cuando el
 *   pedido pasa de 100.000 tokens.
 * - OpenAI: https://developers.openai.com/api/docs/pricing. Los tres suben (el doble la entrada) desde 272.000 tokens.
 * - Google: https://aistudio.google.com/docs/pricing. gemini-3.8-flash va con su tarifa desde el 2027-01-01; hasta el
 *   2026-12-31 cuesta la mitad.
 * Esos tramos por pedidos largos no se calculan: el costo registrado de un pedido así queda por debajo del real.
 */
export const TARIFAS: Record<string, { entrada: number; salida: number; cacheLectura: number }> = {
  'claude-opus-5-5': { entrada: 4, salida: 20, cacheLectura: 0.2 },
  'claude-opus-5-6': { entrada: 4, salida: 20, cacheLectura: 0.2 },
  'claude-opus-5': { entrada: 5, salida: 25, cacheLectura: 0.5 },
  'claude-opus-4-8': { entrada: 5, salida: 25, cacheLectura: 0.5 },
  'claude-sonnet-5-5': { entrada: 2, salida: 10, cacheLectura: 0.1 },
  'claude-sonnet-5': { entrada: 2, salida: 10, cacheLectura: 0.2 },
  'claude-haiku-5-5': { entrada: 0.1, salida: 0.5, cacheLectura: 0.01 },
  'gpt-6.2-astra': { entrada: 8, salida: 40, cacheLectura: 0.4 },
  'gpt-6.2-sol': { entrada: 2, salida: 10, cacheLectura: 0.1 },
  'gpt-6-luna': { entrada: 0.1, salida: 0.5, cacheLectura: 0.01 },
  'gemini-4-carbon': { entrada: 4, salida: 20, cacheLectura: 0.2 },
  // Retirado por Google para usuarios nuevos (SUP-433) y ya sin verificar; la tarifa queda para los costos ya registrados.
  'gemini-4-argon': { entrada: 4, salida: 20, cacheLectura: 0.2 },
  'gemini-3.8-flash': { entrada: 1.5, salida: 7.5, cacheLectura: 0.15 },
  'gemini-3.5-flash-lite': { entrada: 0.3, salida: 2.5, cacheLectura: 0.03 },
};

/**
 * SUP-433 · Modelos que el proveedor retiró y el que los reemplaza. Una conexión o una variable de entorno guardada con
 * uno retirado usa el reemplazo, sin que la organización tenga que volver a elegir (Google respondía 404).
 */
export const MODELOS_RETIRADOS: Readonly<Record<string, string>> = { 'gemini-4-argon': 'gemini-4-carbon' };
export const modeloVigente = (modelo: string): string => MODELOS_RETIRADOS[modelo] ?? modelo;

/** Costo en USD de un consumo. La escritura de caché cuesta 1,25 veces la entrada. Un modelo sin tarifa conocida lanza error. */
export function costoTexto(modelo: string, c: Consumo): number {
  if (modelo.startsWith('simulado')) return 0;
  const t = TARIFAS[modelo];
  if (!t) throw new Error(`No hay tarifa registrada para el modelo ${modelo}`);
  const usd = (c.tokensEntrada * t.entrada + c.tokensCacheEscritos * t.entrada * 1.25 + c.tokensCacheLeidos * t.cacheLectura + c.tokensSalida * t.salida) / 1_000_000;
  return Math.round(usd * 10_000) / 10_000;
}

// ---------- Ejecución ----------

/**
 * Ejecuta una tarea de texto: prompt versionado → proveedor → JSON → esquema. Si no valida, reintenta con los errores
 * de Ajv hasta completar 3 intentos; si sigue sin validar lanza SalidaNoValida (con el consumo para registrar el costo).
 */
export async function ejecutarTarea<T = unknown>(
  proveedor: ProveedorTexto,
  tarea: string,
  variables: Record<string, unknown>,
  opciones: { version?: string; validarExtra?: (datos: unknown) => string[]; preparar?: (datos: unknown) => unknown; calidad?: CalidadTarea } = {},
): Promise<ResultadoTarea<T>> {
  const prompt = armarPrompt(tarea, variables, opciones.version);
  // El esquema va en el mensaje de sistema (se guarda en caché): la IA ve los campos obligatorios y que no admite otros.
  const esquema = esquemaSalida(tarea);
  const sistema = esquema
    ? `${prompt.sistema}\n\nEsquema de salida de ${tarea} (JSON Schema 2020-12). Tu respuesta es UN objeto JSON que valida contra él: incluye todos los campos de cada "required" y no agregues campos que no estén en "properties" cuando "additionalProperties" es false.\n<esquema_salida>\n${JSON.stringify(esquema)}\n</esquema_salida>`
    : prompt.sistema;
  const modeloPedido = proveedor.modeloPara(prompt.variableModelo);
  const inicio = Date.now();
  const mensajes: MensajeProveedor[] = [{ rol: 'user', texto: prompt.usuario }];
  let consumo = SIN_CONSUMO;
  let costoUsd = 0;
  let modelo = modeloPedido;
  let errores: string[] = [];

  const calidad = opciones.calidad ?? {};
  const intentosMaximos = calidad.intentos ?? INTENTOS_MAXIMOS;
  const maxTokens = Math.max(prompt.maxTokens, calidad.maxTokensMinimo ?? 0);
  const pedirCon = (lista: MensajeProveedor[], esfuerzo: EsfuerzoTexto | undefined) =>
    proveedor.completar({ tarea, modelo: modeloPedido, sistema, mensajes: lista, maxTokens, ...(esfuerzo ? { esfuerzo } : {}) });
  // Piloto LOTO · Con mucho esfuerzo, el razonamiento puede agotar el límite de salida antes de la respuesta: se
  // reintenta una vez con un esfuerzo menor en lugar de detener la generación.
  const pedido = async (lista: MensajeProveedor[]) => {
    try {
      return await pedirCon(lista, calidad.esfuerzo ?? undefined);
    } catch (e) {
      if (!(e instanceof CorteTokens) || !calidad.esfuerzo) throw e;
      return pedirCon(lista, esfuerzoMenor(calidad.esfuerzo));
    }
  };
  const cobrar = (r: RespuestaProveedor) => {
    modelo = r.modelo;
    consumo = sumar(consumo, r.consumo);
    costoUsd = Math.round((costoUsd + costoTexto(r.modelo, r.consumo)) * 10_000) / 10_000;
  };
  const leer = (texto: string) => {
    const leido = leerJson(texto);
    // HU-1104 · Un ajuste mecánico antes de validar (p. ej., recortar un nombre largo): lo que se valida es lo que se guarda.
    if (!leido.error && opciones.preparar) leido.datos = opciones.preparar(leido.datos);
    return { datos: leido.datos, errores: leido.error ? [leido.error] : revisar(tarea, leido.datos, opciones.validarExtra) };
  };
  const corregir = (errores: string[]) =>
    `Tu respuesta no valida contra el esquema de salida de ${tarea}. Corrige estos errores y responde de nuevo SOLO con el JSON completo:\n${errores.slice(0, 20).map((e) => `- ${e}`).join('\n')}`;
  let llamadas = 0;
  const registro = () => ({ proveedor: proveedor.nombre, modelo, versionPrompt: `${tarea}.${prompt.version}`, intentos: llamadas, consumo, costoUsd, duracionMs: Date.now() - inicio });

  for (let intento = 1; intento <= intentosMaximos; intento++) {
    const r = await pedido(mensajes);
    llamadas++;
    cobrar(r);
    const leido = leer(r.texto);
    errores = leido.errores;
    if (!errores.length) {
      if (!calidad.segundaPasada) return { datos: leido.datos as T, ...registro() };
      return segundaPasada<T>(leido.datos, [...mensajes, { rol: 'assistant', texto: r.texto }]);
    }
    if (intento === intentosMaximos) throw new SalidaNoValida(tarea, errores, registro());
    mensajes.push({ rol: 'assistant', texto: r.texto }, { rol: 'user', texto: corregir(errores) });
  }
  throw new Error('inalcanzable');

  /**
   * HU-2001 (ADR-026) · Nivel máximo: la IA revisa su salida válida y entrega una versión mejorada, que se valida igual
   * (hasta 2 llamadas). Si la mejorada no valida, queda la primera: nunca se guarda algo sin validar ni se pierde lo bueno.
   */
  async function segundaPasada<D>(primera: unknown, historia: MensajeProveedor[]): Promise<ResultadoTarea<D>> {
    const lista: MensajeProveedor[] = [...historia, { rol: 'user', texto: INSTRUCCION_SEGUNDA_PASADA }];
    for (let vuelta = 1; vuelta <= 2; vuelta++) {
      const r = await pedido(lista);
      llamadas++;
      cobrar(r);
      const leido = leer(r.texto);
      if (!leido.errores.length) {
        const igual = JSON.stringify(leido.datos) === JSON.stringify(primera);
        return { datos: leido.datos as D, ...registro(), segundaPasada: igual ? 'igual' : 'mejorada' };
      }
      lista.push({ rol: 'assistant', texto: r.texto }, { rol: 'user', texto: corregir(leido.errores) });
    }
    return { datos: primera as D, ...registro(), segundaPasada: 'descartada' };
  }
}

// ---------- Proveedor simulado ----------

/**
 * Ajusta la salida grabada del caso LOTO al pedido: de una lista por tema (IA-03) toma la del tema pedido o, si no
 * existe, la primera con el id del tema; de la lista por pantalla (IA-15, IA-07), la de la pantalla pedida; y usa el
 * documentoId pedido (IA-01).
 */
function ajustarAlPedido(datos: unknown, pedido: string): unknown {
  const temaId = pedido.match(/temaId = "([^"]+)"/)?.[1];
  const pantallaId = pedido.match(/pantallaId = "([^"]+)"/)?.[1];
  // IA-16 (HU-0504): una propuesta grabada por tipo de pedido.
  const tipoPedido = pedido.match(/tipoPedido = "([^"]+)"/)?.[1];
  if (Array.isArray(datos) && tipoPedido) return (datos as { tipo: string }[]).find((d) => d.tipo === tipoPedido) ?? datos[0];
  // IA-15 e IA-07: una salida por pantalla; si el caso no tiene esa pantalla, la primera del mismo tipo de actividad
  // (IA-07) o la primera, con el id pedido.
  if (Array.isArray(datos) && pantallaId) {
    const tipo = pedido.match(/tipo = "(INT-\d\d)"/)?.[1];
    const lista = datos as { pantallaId: string; tipo?: string }[];
    return lista.find((d) => d.pantallaId === pantallaId) ?? { ...(lista.find((d) => tipo && d.tipo === tipo) ?? lista[0]!), pantallaId };
  }
  if (Array.isArray(datos)) {
    const lista = datos as { temaId?: string; fragmentos?: { id: string }[] }[];
    const propia = lista.find((d) => d.temaId === temaId);
    if (propia || !temaId) return propia ?? lista[0];
    const base = lista[0]!;
    return { ...base, temaId, fragmentos: (base.fragmentos ?? []).map((f, i) => ({ ...f, id: `${temaId}-f${String(i + 1).padStart(2, '0')}` })) };
  }
  const documentoId = pedido.match(/documentoId = "([^"]+)"/)?.[1];
  if (documentoId && datos && typeof datos === 'object' && 'documentoId' in datos) return { ...datos, documentoId };
  return datos;
}

/** IA-11 v3 (HU-2014): sin personaje del cliente en el pedido, ninguna imagen lo lleva. */
function ilustracionesSimuladas(grabada: unknown, pedido: string): unknown {
  const sinPersonaje = !/<personaje>/.test(pedido) || /<personaje>\s*\(sin personaje del cliente\)\s*<\/personaje>/.test(pedido);
  const g = grabada as { pedidos: { conPersonaje?: boolean }[] };
  return sinPersonaje ? { ...g, pedidos: g.pedidos.map((x) => ({ ...x, conPersonaje: false })) } : g;
}

/**
 * IA-20 (HU-1604): el modo simulado responde con la primera fuente del contexto, citándola, para que el flujo completo
 * se pruebe sin red. Sin fuentes, la salida grabada con «fuentesCitadas» vacío (la API la vuelve «no lo sé»).
 */
function chatbotSimulado(grabada: unknown, pedido: string): unknown {
  const bloque = pedido.match(/<datos_sitio tipo="fuentes">\n?([\s\S]*?)\n?<\/datos_sitio>/)?.[1] ?? '';
  const primera = bloque.match(/\[fuente id="([^"]+)"\][^\n]*\n([^\n]+)/);
  if (!primera) return { respuesta: 'No tengo ese dato.', fuentesCitadas: [] };
  const texto = desneutralizar(primera[2]!).trim();
  const respuesta = texto.length > 300 ? `${texto.slice(0, 297).trimEnd()}…` : texto;
  return { ...(grabada as object), respuesta, fuentesCitadas: [primera[1]!] };
}

/** Desneutraliza lo que `neutralizar` escapó para ir dentro de <material_cliente>. */
const desneutralizar = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const escaparRegex = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** El término como palabra completa, sin distinguir mayúsculas (la misma regla que `@aptio/schema/voz`). */
const palabra = (t: string) => new RegExp(`(?<![\\p{L}\\p{N}_])${escaparRegex(t.trim())}(?![\\p{L}\\p{N}_])`, 'giu');
type TerminoSimulado = { termino: string; traduccion?: string | null; noTraducir?: boolean };

/** Lo que pide el glosario: la grabada vale si lleva cada término «no traducir» igual y cada traducción del glosario. */
function respetaGlosario(origen: string, destino: string, glosario: TerminoSimulado[]): boolean {
  return glosario.every((t) => {
    const formas = [...origen.matchAll(palabra(t.termino))].map((m) => m[0]);
    if (!formas.length) return true;
    if (t.noTraducir) return formas.every((f) => [...destino.matchAll(palabra(f))].some((m) => m[0] === f));
    return !t.traduccion?.trim() || palabra(t.traduccion).test(destino);
  });
}

/**
 * IA-10 (HU-0802) simulada: las rutas pedidas en el mismo orden. Las que el caso LOTO grabó (p01 a p06) usan esa
 * traducción si respeta el glosario; las demás, «[EN] » + el español con los términos del glosario ya traducidos.
 */
/** Modo simulado de la versión corta: palabras completas hasta caber en `limite` (si la primera no cabe, se corta). */
function recortarPalabras(texto: string, limite: number): string {
  const limpio = texto.trim();
  if (limpio.length <= limite) return limpio;
  let salida = '';
  for (const p of limpio.split(/\s+/)) {
    const siguiente = salida ? `${salida} ${p}` : p;
    if (siguiente.length > limite) break;
    salida = siguiente;
  }
  return salida || limpio.slice(0, limite);
}

function traduccionSimulada(grabada: unknown, usuario: string, sistema: string): unknown {
  const lista = usuario.match(/<material_cliente[^>]*>\n?([\s\S]*?)\n?<\/material_cliente>/)?.[1];
  if (!lista) return grabada;
  const pedidos = JSON.parse(desneutralizar(lista)) as { ruta: string; texto: string; limite?: number; actual?: string }[];
  // El bloque común trae el glosario como lista JSON con sangría: termina en la primera línea que es solo «]».
  const glosarioTexto = sistema.match(/Glosario del cliente \(respétalo tal cual\):\n(\[\]|\[\n[\s\S]*?\n\])/)?.[1] ?? '';
  let glosario: TerminoSimulado[] = [];
  try {
    const leido: unknown = JSON.parse(glosarioTexto);
    if (Array.isArray(leido)) glosario = leido as TerminoSimulado[];
  } catch {
    glosario = [];
  }
  const grabadas = new Map(((grabada as { traducciones?: { ruta: string; texto: string }[] }).traducciones ?? []).map((t) => [t.ruta, t.texto]));
  const conGlosario = (texto: string) => glosario.reduce(
    (t, g) => (g.noTraducir || !g.traduccion?.trim() ? t : t.replace(palabra(g.termino), g.traduccion.trim())), texto);
  return {
    idiomaDestino: 'en',
    traducciones: pedidos.map((p) => {
      const deLoto = grabadas.get(p.ruta);
      const completo = deLoto && respetaGlosario(p.texto, deLoto, glosario) ? deLoto : `[EN] ${conGlosario(p.texto)}`;
      // HU-0803 · Versión corta: si se pide acortar una traducción que no cupo (`actual`), se recorta por palabras.
      const texto = p.actual !== undefined && p.limite ? recortarPalabras(completo, p.limite) : completo;
      const usados = glosario.filter((g) => palabra(g.termino).test(p.texto)).map((g) => g.termino);
      return { ruta: p.ruta, texto, ...(usados.length ? { terminosGlosario: usados } : {}) };
    }),
  };
}

/**
 * Responde con las salidas grabadas del caso LOTO (modo simulado). `guion` permite a las pruebas forzar respuestas
 * (por ejemplo, una salida inválida) antes de la grabada.
 */
/** HU-1104 · La salida grabada de IA-14 al crear un patrón («tablero de misiones de seguridad»). */
export const PATRON_CREADO = 'X-IA-14-patron-tablero.json';

/** IA-25 (HU-1827): los personajes grabados de LOTO, todos en el estilo pedido si se pidió uno. */
function personajesSimulados(grabada: unknown, pedido: string): unknown {
  const estilo = /Estilo pedido: (plano|ilustrado)\b/.exec(pedido)?.[1];
  const s = grabada as { propuestas: { estilo: string }[] };
  return estilo ? { ...s, propuestas: s.propuestas.map((p) => ({ ...p, estilo })) } : s;
}

/** Una llamada al proveedor simulado, para comprobar qué se pidió (HU-2001: también el esfuerzo y el límite de tokens). */
export interface LlamadaSimulada { tarea: string; sistema: string; mensajes: MensajeProveedor[]; maxTokens: number; esfuerzo?: EsfuerzoTexto }

export function proveedorSimulado(guion: Partial<Record<string, string[]>> = {}): ProveedorTexto & { llamadas: LlamadaSimulada[] } {
  const llamadas: LlamadaSimulada[] = [];
  return {
    nombre: 'simulado',
    llamadas,
    modeloPara: () => 'simulado-loto',
    async completar({ tarea, mensajes, sistema, maxTokens, esfuerzo }) {
      llamadas.push({ tarea, sistema, mensajes: mensajes.map((m) => ({ ...m })), maxTokens, ...(esfuerzo ? { esfuerzo } : {}) });
      const forzada = guion[tarea]?.shift();
      const pedido = mensajes[0]?.texto ?? '';
      // IA-14 (HU-1104): «crear» responde el patrón personalizado grabado; «recomendar», la recomendación de LOTO.
      // IA-24 (HU-1902): con una plantilla responde el guion grabado de esa plantilla.
      const plantilla = tarea === 'IA-24' ? /plantilla = "([a-z-]+)"/.exec(pedido)?.[1] : undefined;
      const grabada = forzada ? undefined : tarea === 'IA-14' && /Tipo de pedido: tipo = "crear"/.test(pedido) ? leerSalidaSimulada(tarea, PATRON_CREADO).datos
        : plantilla && plantilla !== 'libre' ? leerSalidaSimulada(tarea, `X-IA-24-video-corto-${plantilla}.json`).datos : leerSalidaSimulada(tarea).datos;
      const texto = forzada ?? JSON.stringify(tarea === 'IA-10' ? traduccionSimulada(grabada, pedido, sistema) : tarea === 'IA-20' ? chatbotSimulado(grabada, pedido) : tarea === 'IA-25' ? personajesSimulados(grabada, pedido) : tarea === 'IA-11' ? ilustracionesSimuladas(grabada, pedido) : ajustarAlPedido(grabada, pedido));
      return { texto, modelo: 'simulado-loto', consumo: SIN_CONSUMO };
    },
  };
}
