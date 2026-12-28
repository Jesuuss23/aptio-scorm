// HU-2002 · CP-217 · Cliente de la cola de fal: clasificación de errores y política de reintentos, archivos de la salida,
// lectura del cuerpo del webhook, cliente simulado y costo por tarifa (docs/ia-multimedia/03-integracion-fal.md).
import { ApiError } from '@fal-ai/client';
import { describe, expect, it } from 'vitest';
import {
  archivosDeSalidaFal, CABECERAS_FAL, clasificarErrorFal, clienteFalDesdeEntorno, clienteFalSimulado, FalSinLlave, ESPERAS_REINTENTO_FAL_MS, extensionDeMime, leerWebhookFal,
  clienteFalSdk, errorLegibleFal, politicaErrorFal, salidaSimuladaFal, VIDA_ARCHIVOS_FAL_SEG,
} from '../../src/fal/cliente.js';
import { costoFal, TARIFAS_FAL_REFERENCIA, unidadesFal } from '../../src/fal/tarifas.js';

const errorApi = (status: number, body: unknown = {}) => new ApiError({ message: `fal ${status}`, status, body });

describe('CP-217 · errores de fal', () => {
  it('clasifica validación, contenido rechazado, temporal y otro', () => {
    expect(clasificarErrorFal(errorApi(422))).toBe('validacion');
    expect(clasificarErrorFal(errorApi(400))).toBe('validacion');
    expect(clasificarErrorFal(errorApi(500))).toBe('temporal');
    expect(clasificarErrorFal(errorApi(503))).toBe('temporal');
    expect(clasificarErrorFal(errorApi(429))).toBe('temporal');
    expect(clasificarErrorFal(new Error('socket hang up'))).toBe('temporal');
    expect(clasificarErrorFal(new Error('Request timed out'))).toBe('temporal');
    // El filtro de contenido gana aunque llegue con 422: no se reintenta igual, va a revisión humana.
    expect(clasificarErrorFal(new ApiError({ message: 'content_policy_violation', status: 422, body: {} }))).toBe('contenido');
    expect(clasificarErrorFal('Image flagged by safety checker')).toBe('contenido');
    expect(clasificarErrorFal(errorApi(403))).toBe('otro');
  });

  it('reintenta un error temporal 2 veces (30 s y 2 min) y luego pasa al respaldo', () => {
    expect(ESPERAS_REINTENTO_FAL_MS).toEqual([30_000, 120_000]);
    expect(politicaErrorFal('temporal', 0)).toEqual({ accion: 'reintentar', esperaMs: 30_000 });
    expect(politicaErrorFal('temporal', 1)).toEqual({ accion: 'reintentar', esperaMs: 120_000 });
    expect(politicaErrorFal('temporal', 2)).toEqual({ accion: 'respaldo' });
    expect(politicaErrorFal('contenido', 0)).toEqual({ accion: 'revision' });
    expect(politicaErrorFal('validacion', 0)).toEqual({ accion: 'alerta' });
    expect(politicaErrorFal('otro', 0)).toEqual({ accion: 'respaldo' });
  });
});

describe('CP-217 · salida y webhook', () => {
  it('lista los archivos de imágenes, audio y video con su tipo, y la extensión según el MIME', () => {
    const a = archivosDeSalidaFal({ images: [{ url: 'https://v3.fal.media/a.png', content_type: 'image/png', width: 1024, height: 768 }, { url: 'data:image/jpeg;base64,xx' }], audio: { url: 'https://v3.fal.media/b.mp3', content_type: 'audio/mpeg' } });
    expect(a).toEqual([
      { url: 'https://v3.fal.media/a.png', mime: 'image/png', tipo: 'imagen', ancho: 1024, alto: 768 },
      { url: 'data:image/jpeg;base64,xx', mime: 'image/jpeg', tipo: 'imagen' },
      { url: 'https://v3.fal.media/b.mp3', mime: 'audio/mpeg', tipo: 'audio' },
    ]);
    expect(archivosDeSalidaFal(null)).toEqual([]);
    expect(archivosDeSalidaFal({ video: { url: 'u', content_type: 'video/mp4' } })[0]!.tipo).toBe('video');
    expect([extensionDeMime('image/png'), extensionDeMime('image/jpeg'), extensionDeMime('audio/mpeg'), extensionDeMime('video/mp4'), extensionDeMime('x/y')]).toEqual(['png', 'jpg', 'mp3', 'mp4', 'bin']);
  });

  it('lee el cuerpo del webhook: OK, OK sin salida serializada, ERROR o forma desconocida', () => {
    expect(leerWebhookFal('{"request_id":"r1","status":"OK","payload":{"images":[]}}')).toEqual({ requestId: 'r1', estado: 'OK', salida: { images: [] } });
    expect(leerWebhookFal('{"request_id":"r1","status":"OK","payload":null,"payload_error":"demasiado grande"}')).toEqual({ requestId: 'r1', estado: 'OK_SIN_SALIDA', motivo: 'demasiado grande' });
    expect(leerWebhookFal('{"request_id":"r1","status":"ERROR","error":"Invalid status code: 422","payload":{"detail":[]}}')).toEqual({ requestId: 'r1', estado: 'ERROR', error: 'Invalid status code: 422', detalle: { detail: [] } });
    expect(leerWebhookFal('no es json')).toBeNull();
    expect(leerWebhookFal('{"status":"OK"}')).toBeNull();
    expect(leerWebhookFal('{"request_id":"r1","status":"EN_CURSO"}')).toBeNull();
  });
});

describe('CP-217 · cliente simulado y del entorno', () => {
  it('sin FAL_KEY usa el simulado; con FAL_KEY, el real', () => {
    expect(clienteFalDesdeEntorno({}).nombre).toBe('simulado');
    expect(clienteFalDesdeEntorno({ FAL_KEY: 'clave-de-prueba' }).nombre).toBe('fal');
    expect(CABECERAS_FAL).toEqual({ 'X-Fal-Store-IO': '0' });
    expect(VIDA_ARCHIVOS_FAL_SEG).toBe(86_400);
  });

  it('CP-359 · en modo real sin FAL_KEY no simula: cada llamada falla y dice qué falta', async () => {
    expect(clienteFalDesdeEntorno({ PROVEEDORES_MODO: 'simulado' }).nombre).toBe('simulado');
    const c = clienteFalDesdeEntorno({ PROVEEDORES_MODO: 'real' });
    expect(c.nombre).toBe('fal');
    await expect(c.enviar('fal-ai/nano-banana-pro', { prompt: 'x' })).rejects.toThrow('falta FAL_KEY');
    await expect(c.estado('fal-ai/nano-banana-pro', 'r1')).rejects.toBeInstanceOf(FalSinLlave);
    await expect(c.resultado('fal-ai/nano-banana-pro', 'r1')).rejects.toBeInstanceOf(FalSinLlave);
    // No es un error temporal: no se reintenta a los 30 s ni a los 2 min.
    expect(clasificarErrorFal(new FalSinLlave())).toBe('otro');
    expect(clienteFalDesdeEntorno({ PROVEEDORES_MODO: 'real', FAL_KEY: 'clave-de-prueba' }).nombre).toBe('fal');
  });

  it('el simulado guarda los envíos, completa al instante y devuelve la salida con la forma de fal', async () => {
    const c = clienteFalSimulado({ fallar: { 'fal-ai/nano-banana-pro': [errorApi(503)] } });
    await expect(c.enviar('fal-ai/nano-banana-pro', { prompt: 'x' })).rejects.toThrow('503');
    const { requestId } = await c.enviar('fal-ai/nano-banana-pro', { prompt: 'x', num_images: 2 }, { webhookUrl: 'https://api.ejemplo.test/api/v1/webhooks/fal' });
    expect(c.enviados).toHaveLength(1);
    expect(c.enviados[0]!.webhookUrl).toContain('/webhooks/fal');
    expect(await c.estado('fal-ai/nano-banana-pro', requestId)).toBe('COMPLETADA');
    const salida = await c.resultado('fal-ai/nano-banana-pro', requestId);
    expect(archivosDeSalidaFal(salida).map((a) => a.tipo)).toEqual(['imagen', 'imagen']);
    const voz = salidaSimuladaFal('elevenlabs/tts/eleven-v4', { text: 'Hola' }) as { timestamps: { characters: string[] }[] };
    expect(voz.timestamps[0]!.characters).toEqual(['H', 'o', 'l', 'a']);
    expect(archivosDeSalidaFal(salidaSimuladaFal('fal-ai/kling-video/ai-avatar/v2/pro', {}))[0]!.tipo).toBe('video');
  });
});

describe('CP-217 · costo por tarifa', () => {
  it('cobra por imagen (doble en 4K), por mil caracteres y por segundo; sin tarifa devuelve null', () => {
    expect(costoFal('fal-ai/nano-banana-pro/edit', { num_images: 2 }, { images: [{}, {}] })).toBe(0.3);
    expect(costoFal('fal-ai/nano-banana-pro', { resolution: '4K' }, { images: [{}] })).toBe(0.3);
    expect(costoFal('elevenlabs/tts/eleven-v4', { text: 'a'.repeat(2500) }, {})).toBe(0.2);
    expect(costoFal('fal-ai/kling-video/ai-avatar/v2/pro', {}, { video: { duration: 10 } })).toBe(1.15);
    expect(costoFal('fal-ai/elevenlabs/speech-to-text/scribe-v2', {}, {}, TARIFAS_FAL_REFERENCIA, 90)).toBe(0.012);
    expect(costoFal('fal-ai/desconocido', {}, {})).toBeNull();
    expect(unidadesFal({ endpoint: 'x', unidad: 'segundo', precioUsd: 1 }, { duration: 7 }, {})).toBe(7);
  });
});

describe('SUP-472 (CP-391) · un rechazo de fal dice qué pasó y qué revisar', () => {
  it('un 403 a secas pasa a decir que fal rechazó la petición, con el detalle de fal y el estado intacto', () => {
    const e = errorLegibleFal(new ApiError({ message: 'Forbidden', status: 403, body: { detail: 'Cuenta bloqueada de ejemplo' } })) as ApiError<unknown>;
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(403);
    expect(e.message).toContain('fal rechazó la petición (403: Cuenta bloqueada de ejemplo)');
    expect(e.message).toContain('saldo');
    expect(e.message).toContain('FAL_KEY');
    expect(clasificarErrorFal(e)).toBe('otro');
  });

  it('sin detalle conserva el texto de fal; un 401 se trata igual', () => {
    expect((errorLegibleFal(new ApiError({ message: 'Forbidden', status: 403, body: {} })) as Error).message).toContain('(403: Forbidden)');
    expect((errorLegibleFal(new ApiError({ message: 'Unauthorized', status: 401, body: undefined })) as Error).message).toContain('(401: Unauthorized)');
  });

  it('los demás errores solo suman su detalle, y lo que no es de fal pasa igual', () => {
    const e422 = errorLegibleFal(new ApiError({ message: 'Unprocessable Entity', status: 422, body: { detail: [{ msg: 'field required' }, { msg: 'too long' }] } })) as ApiError<unknown>;
    expect(e422.message).toBe('Unprocessable Entity: field required; too long');
    expect(clasificarErrorFal(e422)).toBe('validacion');
    const mismo = new ApiError({ message: 'fal 500', status: 500, body: {} });
    expect(errorLegibleFal(mismo)).toBe(mismo);
    const otro = new Error('socket hang up');
    expect(errorLegibleFal(otro)).toBe(otro);
  });

  it('el cliente real entrega el error legible cuando fal responde 403 al enviar', async () => {
    const fetchFalso = (async () => new Response(JSON.stringify({ detail: 'Cuenta bloqueada de ejemplo' }), { status: 403, statusText: 'Forbidden', headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;
    const cliente = clienteFalSdk({ apiKey: 'clave-de-prueba', fetch: fetchFalso });
    await expect(cliente.enviar('fal-ai/nano-banana-pro/edit', { prompt: 'x' })).rejects.toThrow('fal rechazó la petición (403');
  });
});
