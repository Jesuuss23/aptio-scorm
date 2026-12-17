// ADR-014 · Proveedor de texto con la API de OpenAI (ChatGPT), por la API de Responses. Igual que con Claude: el prompt
// versionado, la salida en JSON (modo `json_object`) y la validación contra el esquema en ejecutarTarea, que reintenta
// con los errores. El consumo se registra con la tarifa de `TARIFAS`; la lectura de caché se cobra aparte.
import OpenAI from 'openai';
import { CorteTokens } from './corte.js';
import type { MensajeProveedor, ProveedorTexto, RespuestaProveedor } from './texto.js';

/** Modelo de OpenAI por defecto (el que la guía de salidas estructuradas recomienda para proyectos nuevos). */
export const MODELO_OPENAI_POR_DEFECTO = 'gpt-6.2-astra';
type EsfuerzoOpenAI = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface OpcionesOpenAI {
  apiKey?: string;
  /** Valores de OPENAI_MODEL_TEXTO, OPENAI_MODEL_RAPIDO y OPENAI_MODEL_PANTALLAS, por la variable del prompt. */
  modelos?: Partial<Record<string, string>>;
  esfuerzo?: EsfuerzoOpenAI;
  /** Para pruebas: un cliente ya construido. */
  cliente?: Pick<OpenAI, 'responses'>;
}

/** La variable de modelo de OpenAI que corresponde a la del prompt (ANTHROPIC_MODEL_TEXTO → OPENAI_MODEL_TEXTO). */
export const variableOpenAI = (variable: string) => variable.replace(/^ANTHROPIC_/, 'OPENAI_');

/** Texto de la respuesta; un rechazo del modelo o una respuesta cortada se informan como error (nunca a medias). */
export function textoDeRespuesta(r: Pick<OpenAI.Responses.Response, 'status' | 'incomplete_details' | 'output'>): string {
  if (r.status === 'incomplete') {
    if (r.incomplete_details?.reason === 'max_output_tokens') throw new CorteTokens();
    throw new Error(`La respuesta quedó incompleta (${r.incomplete_details?.reason ?? 'sin motivo'})`);
  }
  if (r.status && r.status !== 'completed') throw new Error(`OpenAI no completó la respuesta (${r.status})`);
  const partes: string[] = [];
  for (const item of r.output) {
    if (item.type !== 'message') continue;
    for (const c of item.content) {
      if (c.type === 'refusal') throw new Error('El modelo declinó la tarea');
      if (c.type === 'output_text') partes.push(c.text);
    }
  }
  return partes.join('');
}

export function proveedorOpenAI(o: OpcionesOpenAI = {}): ProveedorTexto {
  const cliente = o.cliente ?? new OpenAI(o.apiKey ? { apiKey: o.apiKey } : {});
  return {
    nombre: 'openai',
    modeloPara: (variable) => o.modelos?.[variableOpenAI(variable)] || MODELO_OPENAI_POR_DEFECTO,
    async completar({ modelo, sistema, mensajes, maxTokens, esfuerzo }): Promise<RespuestaProveedor> {
      const r = await cliente.responses
        .stream({
          model: modelo,
          instructions: sistema,
          input: mensajes.map((m: MensajeProveedor) => ({ role: m.rol, content: m.texto })),
          max_output_tokens: Math.max(maxTokens, 16000),
          reasoning: { effort: esfuerzo ?? o.esfuerzo ?? 'medium' },
          text: { format: { type: 'json_object' } },
          store: false,
        })
        .finalResponse();
      const texto = textoDeRespuesta(r);
      const u = r.usage;
      const cacheLeidos = u?.input_tokens_details?.cached_tokens ?? 0;
      return {
        texto,
        // La API puede responder con la versión fechada del modelo (gpt-6.2-astra-2026-…): se registra el pedido, que es el de la tarifa.
        modelo: r.model.startsWith(modelo) ? modelo : r.model,
        consumo: {
          // input_tokens incluye los leídos de caché, que tienen su propia tarifa.
          tokensEntrada: Math.max((u?.input_tokens ?? 0) - cacheLeidos, 0),
          tokensSalida: u?.output_tokens ?? 0,
          tokensCacheLeidos: cacheLeidos,
          tokensCacheEscritos: 0,
        },
      };
    },
  };
}

/**
 * Prueba de conexión: lista los modelos (no genera ni cobra tokens). Un error de la API se informa solo con su estado
 * HTTP (nunca con la clave).
 */
export async function probarOpenAI(o: { apiKey: string; cliente?: Pick<OpenAI, 'models'> }): Promise<void> {
  const cliente = o.cliente ?? new OpenAI({ apiKey: o.apiKey, maxRetries: 0 });
  try {
    await cliente.models.list();
  } catch (e) {
    const estado = (e as { status?: number }).status;
    throw new Error(estado ? `OpenAI respondió ${estado}` : 'OpenAI no respondió');
  }
}
