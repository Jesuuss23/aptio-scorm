// Proveedor de texto con la API de Anthropic (Claude). Responde JSON en texto: el esquema se valida con Ajv en
// ejecutarTarea, porque los modelos actuales no aceptan forzar una herramienta y los esquemas usan $ref al del curso.
import Anthropic from '@anthropic-ai/sdk';
import { CorteTokens } from './corte.js';
import { proveedorGemini } from './gemini.js';
import { proveedorOpenAI } from './openai.js';
import type { MensajeProveedor, ProveedorTexto, RespuestaProveedor } from './texto.js';

/** Modelo por defecto de todas las variables de modelo, salvo que el entorno indique otro. */
export const MODELO_POR_DEFECTO = 'claude-opus-5-5';
type Esfuerzo = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface OpcionesAnthropic {
  apiKey?: string;
  /** Valores de ANTHROPIC_MODEL_TEXTO, ANTHROPIC_MODEL_RAPIDO y ANTHROPIC_MODEL_PANTALLAS. */
  modelos?: Partial<Record<string, string>>;
  esfuerzo?: Esfuerzo;
  /** Para pruebas: un cliente ya construido. */
  cliente?: Anthropic;
}

export function proveedorAnthropic(o: OpcionesAnthropic = {}): ProveedorTexto {
  const cliente = o.cliente ?? new Anthropic(o.apiKey ? { apiKey: o.apiKey } : {});
  return {
    nombre: 'anthropic',
    modeloPara: (variable) => o.modelos?.[variable] || MODELO_POR_DEFECTO,
    async completar({ modelo, sistema, mensajes, maxTokens, esfuerzo }): Promise<RespuestaProveedor> {
      const r = await cliente.beta.messages
        .stream({
          model: modelo,
          max_tokens: Math.max(maxTokens, 16000),
          system: [{ type: 'text', text: sistema, cache_control: { type: 'ephemeral' } }],
          messages: mensajes.map((m: MensajeProveedor) => ({ role: m.rol, content: m.texto })),
          output_config: { effort: esfuerzo ?? o.esfuerzo ?? 'medium' },
          // Si el modelo declina por sus filtros de seguridad, la API reintenta con un modelo de respaldo.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        })
        .finalMessage();
      if (r.stop_reason === 'refusal') throw new Error(`El modelo declinó la tarea (${r.stop_details?.category ?? 'sin categoría'})`);
      if (r.stop_reason === 'max_tokens') throw new CorteTokens();
      const texto = r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
      return {
        texto,
        modelo: r.model,
        consumo: {
          tokensEntrada: r.usage.input_tokens,
          tokensSalida: r.usage.output_tokens,
          tokensCacheLeidos: r.usage.cache_read_input_tokens ?? 0,
          tokensCacheEscritos: r.usage.cache_creation_input_tokens ?? 0,
        },
      };
    },
  };
}

/** Proveedores de texto que se pueden elegir (ADR-014, ADR-015). */
export const PROVEEDORES_TEXTO = ['anthropic', 'openai', 'gemini'] as const;
export type NombreProveedorTexto = (typeof PROVEEDORES_TEXTO)[number];

/** Un proveedor que vuelve a armarse solo cuando cambia su clave (HU-1801: la llave guardada vale sin reiniciar). */
function conClaveVigente(nombre: string, leerClave: () => string | undefined, armar: (clave: string | undefined) => ProveedorTexto): ProveedorTexto {
  let actual: { clave: string | undefined; proveedor: ProveedorTexto } | undefined;
  const vigente = (): ProveedorTexto => {
    const clave = leerClave() || undefined;
    if (!actual || actual.clave !== clave) actual = { clave, proveedor: armar(clave) };
    return actual.proveedor;
  };
  return { nombre, modeloPara: (variable) => vigente().modeloPara(variable), completar: (pedido) => vigente().completar(pedido) };
}

/**
 * Elige el proveedor según PROVEEDORES_MODO: `simulado` (por defecto, sin red) o `real`. En modo real el proveedor por
 * defecto es IA_TEXTO_PROVEEDOR (`anthropic`, si no se indica, `openai` o `gemini`) y `con(nombre)` da otro, para la
 * organización que eligió Claude, ChatGPT o Gemini en Conexiones IA (ADR-014, ADR-015). HU-1801 · La clave se lee en cada llamada: la
 * guardada en Configuración › Llaves vale sin reiniciar el worker. El cliente se reutiliza mientras la clave no cambie.
 */
export function proveedorDesdeEntorno(entorno: NodeJS.ProcessEnv, simulado: () => ProveedorTexto): ProveedorTexto {
  if ((entorno.PROVEEDORES_MODO ?? 'simulado') === 'simulado') return simulado();
  const proveedores: Record<NombreProveedorTexto, ProveedorTexto> = {
    anthropic: conClaveVigente('anthropic', () => entorno.ANTHROPIC_API_KEY, (clave) => proveedorAnthropic({
      ...(clave ? { apiKey: clave } : {}),
      modelos: {
        ANTHROPIC_MODEL_TEXTO: entorno.ANTHROPIC_MODEL_TEXTO,
        ANTHROPIC_MODEL_RAPIDO: entorno.ANTHROPIC_MODEL_RAPIDO,
        ANTHROPIC_MODEL_PANTALLAS: entorno.ANTHROPIC_MODEL_PANTALLAS,
      },
      ...(entorno.ANTHROPIC_ESFUERZO ? { esfuerzo: entorno.ANTHROPIC_ESFUERZO as Esfuerzo } : {}),
    })),
    openai: conClaveVigente('openai', () => entorno.OPENAI_API_KEY, (clave) => proveedorOpenAI({
      ...(clave ? { apiKey: clave } : {}),
      modelos: {
        OPENAI_MODEL_TEXTO: entorno.OPENAI_MODEL_TEXTO,
        OPENAI_MODEL_RAPIDO: entorno.OPENAI_MODEL_RAPIDO,
        OPENAI_MODEL_PANTALLAS: entorno.OPENAI_MODEL_PANTALLAS,
      },
      ...(entorno.OPENAI_ESFUERZO ? { esfuerzo: entorno.OPENAI_ESFUERZO as Esfuerzo } : {}),
    })),
    gemini: conClaveVigente('gemini', () => entorno.GEMINI_API_KEY, (clave) => proveedorGemini({
      ...(clave ? { apiKey: clave } : {}),
      modelos: {
        GEMINI_MODEL_TEXTO: entorno.GEMINI_MODEL_TEXTO,
        GEMINI_MODEL_RAPIDO: entorno.GEMINI_MODEL_RAPIDO,
        GEMINI_MODEL_PANTALLAS: entorno.GEMINI_MODEL_PANTALLAS,
      },
      ...(entorno.GEMINI_ESFUERZO ? { esfuerzo: entorno.GEMINI_ESFUERZO as Esfuerzo } : {}),
    })),
  };
  const pedido = (entorno.IA_TEXTO_PROVEEDOR ?? '').trim().toLowerCase();
  const porDefecto = proveedores[(PROVEEDORES_TEXTO as readonly string[]).includes(pedido) ? (pedido as NombreProveedorTexto) : 'anthropic'];
  return { ...porDefecto, con: (nombre) => proveedores[nombre as NombreProveedorTexto] ?? null };
}

/**
 * HU-1304 · Prueba de conexión: una llamada mínima (1 token de salida) con el modelo elegido. No se registra en TrabajoIA.
 * Devuelve el modelo que respondió; un error de la API se informa solo con su estado HTTP (nunca con la clave).
 */
export async function probarAnthropic(o: { apiKey: string; modelo: string; cliente?: Anthropic }): Promise<{ modelo: string }> {
  const cliente = o.cliente ?? new Anthropic({ apiKey: o.apiKey, maxRetries: 0 });
  try {
    const r = await cliente.messages.create({ model: o.modelo, max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] });
    return { modelo: r.model };
  } catch (e) {
    const estado = (e as { status?: number }).status;
    throw new Error(estado ? `Anthropic respondió ${estado}` : 'Anthropic no respondió');
  }
}
