// HU-2025 (ADR-037) · Gemini Omni 1.2 Flash directo en Google: una ilustración 16:9 pasa a ser un clip que empieza y
// termina en ella. Usa la misma GEMINI_API_KEY del texto y de las ilustraciones, leída en cada pedido.
import { GoogleGenAI } from '@google/genai';
import { ImagenNoDisponible } from './imagen.js';

export interface PedidoMovimiento { modelo: string; prompt: string; imagen: { datos: Uint8Array; mime: string }; segundos: number }
export interface MovimientoGenerado { datos: Uint8Array | null; tokens: { entrada: number; video: number }; simulada: boolean }
export type GeneradorMovimiento = (p: PedidoMovimiento) => Promise<MovimientoGenerado>;

type ClienteOmni = { interactions: Pick<GoogleGenAI['interactions'], 'create'> };

function errorOmni(e: unknown): Error {
  const estado = (e as { status?: number; statusCode?: number }).status ?? (e as { statusCode?: number }).statusCode;
  const texto = (e instanceof Error ? e.message : String(e)).slice(0, 300);
  if (estado === 429) return new ImagenNoDisponible(`Se agotó la cuota de Google para video (429): revisa en Google AI Studio que el proyecto tenga la facturación activa y saldo en su presupuesto. Google dice: ${texto}`);
  if (estado === 401 || estado === 403 || /api key/i.test(texto)) return new ImagenNoDisponible(`Google rechazó la llave para generar video: revisa GEMINI_API_KEY y sus restricciones. Google dice: ${texto}`);
  if (estado === 400 || estado === 404 || estado === 422) return new Error(`Gemini Omni rechazó el pedido: ${texto}`);
  return new ImagenNoDisponible(`Gemini Omni no respondió: ${texto}`);
}

export async function generarMovimientoGemini(p: PedidoMovimiento, o: { cliente: ClienteOmni }): Promise<MovimientoGenerado> {
  const imagen = { type: 'image' as const, data: Buffer.from(p.imagen.datos).toString('base64'), mime_type: p.imagen.mime };
  let r: Awaited<ReturnType<ClienteOmni['interactions']['create']>>;
  try {
    r = await o.cliente.interactions.create({
      model: p.modelo,
      // La misma imagen dos veces: primer y último cuadro, para que la repetición no salte.
      input: [imagen, imagen, { type: 'text', text: p.prompt }],
      response_format: { type: 'video', aspect_ratio: '16:9', resolution: '720p', duration: `${p.segundos}s` },
      stream: false,
    } as never);
  } catch (e) {
    throw errorOmni(e);
  }
  const v = r as unknown as { status?: string; output_video?: { data?: string }; usage?: { total_input_tokens?: number; output_tokens_by_modality?: { modality?: string; tokens?: number }[] } };
  if (!v.output_video?.data) throw new Error(`Gemini Omni no devolvió un video${v.status ? ` (${v.status})` : ''}: puede ser su filtro de contenido. Prueba con otra indicación o con otra imagen`);
  const video = v.usage?.output_tokens_by_modality?.find((m) => m.modality?.toLowerCase() === 'video')?.tokens ?? 0;
  return { datos: new Uint8Array(Buffer.from(v.output_video.data, 'base64')), tokens: { entrada: v.usage?.total_input_tokens ?? 0, video }, simulada: false };
}

/** Simulado por defecto (sin red ni costo: `datos` null, y quien llama arma un clip local); en modo real, Google. */
export function generadorMovimientoDesdeEntorno(env: NodeJS.ProcessEnv): GeneradorMovimiento {
  if ((env.PROVEEDORES_MODO ?? 'simulado') === 'simulado') return async () => ({ datos: null, tokens: { entrada: 0, video: 0 }, simulada: true });
  return async (p) => {
    if (!env.GEMINI_API_KEY) throw new ImagenNoDisponible('Falta GEMINI_API_KEY: cárgala en Configuración › Llaves para dar movimiento a las ilustraciones');
    return generarMovimientoGemini(p, { cliente: new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { timeout: 600_000 } }) });
  };
}
