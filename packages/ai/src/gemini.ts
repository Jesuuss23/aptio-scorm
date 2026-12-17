// ADR-015 · Proveedor de texto con la API de Gemini (Google), por generateContent del SDK oficial `@google/genai`. Igual
// que con Claude y ChatGPT: el prompt versionado (con el esquema de salida en el sistema), la salida en JSON
// (`responseMimeType: application/json`) y la validación contra el esquema en ejecutarTarea, que reintenta con los
// errores. No se usa `responseJsonSchema`: la guía de Gemini dice que ignora las palabras del esquema que no admite y que
// puede rechazar esquemas grandes o muy anidados, y Ajv valida igual. El consumo se registra con la tarifa de `TARIFAS`.
import { ApiError, type GenerateContentResponse, GoogleGenAI, ThinkingLevel } from '@google/genai';
import { CorteTokens } from './corte.js';
import { type MensajeProveedor, modeloVigente, type ProveedorTexto, type RespuestaProveedor } from './texto.js';

/** Modelo de Gemini por defecto: el modelo insignia de razonamiento de Google (estable). */
export const MODELO_GEMINI_POR_DEFECTO = 'gemini-4-carbon';
type EsfuerzoGemini = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

/** Los modelos actuales de Gemini admiten low, medium y high; xhigh y max (de Claude y ChatGPT) se llevan a high. */
const NIVEL: Record<EsfuerzoGemini, ThinkingLevel> = {
  low: ThinkingLevel.LOW, medium: ThinkingLevel.MEDIUM, high: ThinkingLevel.HIGH, xhigh: ThinkingLevel.HIGH, max: ThinkingLevel.HIGH,
};
/** generateContent sin streaming devuelve hasta 32 768 tokens, y el límite incluye los del razonamiento. */
const MAX_SALIDA = 32_768;

export interface OpcionesGemini {
  apiKey?: string;
  /** Valores de GEMINI_MODEL_TEXTO, GEMINI_MODEL_RAPIDO y GEMINI_MODEL_PANTALLAS, por la variable del prompt. */
  modelos?: Partial<Record<string, string>>;
  esfuerzo?: EsfuerzoGemini;
  /** Para pruebas: un cliente ya construido. */
  cliente?: Pick<GoogleGenAI, 'models'>;
}

/** La variable de modelo de Gemini que corresponde a la del prompt (ANTHROPIC_MODEL_TEXTO → GEMINI_MODEL_TEXTO). */
export const variableGemini = (variable: string) => variable.replace(/^ANTHROPIC_/, 'GEMINI_');

/** Texto de la respuesta; un pedido bloqueado, un corte por el límite o por seguridad se informan como error (nunca a medias). */
export function textoDeGemini(r: Pick<GenerateContentResponse, 'candidates' | 'promptFeedback'>): string {
  if (r.promptFeedback?.blockReason) throw new Error(`Gemini bloqueó el pedido (${r.promptFeedback.blockReason})`);
  const c = r.candidates?.[0];
  if (!c) throw new Error('Gemini no devolvió respuesta');
  if (c.finishReason === 'MAX_TOKENS') throw new CorteTokens();
  if (c.finishReason && c.finishReason !== 'STOP') throw new Error(`Gemini no completó la respuesta (${c.finishReason})`);
  // Las partes con `thought` son resúmenes del razonamiento, no la salida.
  return (c.content?.parts ?? []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
}

export function proveedorGemini(o: OpcionesGemini = {}): ProveedorTexto {
  const cliente = o.cliente ?? new GoogleGenAI(o.apiKey ? { apiKey: o.apiKey } : {});
  return {
    nombre: 'gemini',
    modeloPara: (variable) => modeloVigente(o.modelos?.[variableGemini(variable)] || MODELO_GEMINI_POR_DEFECTO),
    async completar({ modelo, sistema, mensajes, maxTokens, esfuerzo }): Promise<RespuestaProveedor> {
      const r = await cliente.models.generateContent({
        model: modelo,
        contents: mensajes.map((m: MensajeProveedor) => ({ role: m.rol === 'assistant' ? 'model' : 'user', parts: [{ text: m.texto }] })),
        config: {
          systemInstruction: sistema,
          responseMimeType: 'application/json',
          maxOutputTokens: Math.min(Math.max(maxTokens, 16000), MAX_SALIDA),
          thinkingConfig: { thinkingLevel: NIVEL[esfuerzo ?? o.esfuerzo ?? 'medium'] },
        },
      });
      const texto = textoDeGemini(r);
      const u = r.usageMetadata;
      const cacheLeidos = u?.cachedContentTokenCount ?? 0;
      return {
        texto,
        // Se registra el modelo pedido (el de la tarifa); modelVersion puede traer una versión con sufijo.
        modelo: !r.modelVersion || r.modelVersion.startsWith(modelo) ? modelo : r.modelVersion,
        consumo: {
          // promptTokenCount incluye los leídos de caché, que tienen su propia tarifa.
          tokensEntrada: Math.max((u?.promptTokenCount ?? 0) - cacheLeidos, 0),
          // El razonamiento se cobra como salida.
          tokensSalida: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0),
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
export async function probarGemini(o: { apiKey: string; cliente?: Pick<GoogleGenAI, 'models'> }): Promise<void> {
  const cliente = o.cliente ?? new GoogleGenAI({ apiKey: o.apiKey });
  try {
    await cliente.models.list({ config: { pageSize: 1 } });
  } catch (e) {
    const estado = e instanceof ApiError ? e.status : (e as { status?: number }).status;
    throw new Error(estado ? `Gemini respondió ${estado}` : 'Gemini no respondió');
  }
}
