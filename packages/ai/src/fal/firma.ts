/**
 * HU-2002 (ADR-025) · Verificación de la firma de los webhooks de fal. Viene del zip IA multimedia
 * (`docs/ia-multimedia/codigo/apps/worker/src/conexiones/fal-webhook.ts`) sin cambios de lógica; vive en @aptio/ai
 * porque el webhook lo recibe la API.
 *
 * Según la documentación de fal (webhooks, consultada el 13/12/2026):
 *  - Cabeceras: X-Fal-Webhook-Request-Id, X-Fal-Webhook-User-Id,
 *    X-Fal-Webhook-Timestamp (segundos Unix) y X-Fal-Webhook-Signature (hex).
 *  - Se rechaza si el timestamp difiere de la hora actual en más de 300 s.
 *  - Mensaje firmado: request_id, user_id, timestamp y el SHA-256 en hex del
 *    cuerpo CRUDO, unidos con saltos de línea, en UTF-8.
 *  - Algoritmo Ed25519; la firma es válida si la verifica cualquiera de las
 *    claves del JWKS (https://rest.fal.ai/.well-known/jwks.json). Cada clave
 *    trae en `x` la clave pública en base64url. Guardarlas en caché 24 h como
 *    máximo.
 *
 * El cuerpo debe ser el crudo (Buffer) recibido, antes de parsear el JSON.
 */
import { createHash, createPublicKey, verify, type KeyObject } from 'node:crypto';

export const URL_JWKS_FAL = 'https://rest.fal.ai/.well-known/jwks.json';
const TOLERANCIA_SEG = 300;
const CACHE_MAX_MS = 24 * 60 * 60 * 1000;

export interface ClaveJwk {
  kty: string;
  crv?: string;
  x?: string;
  kid?: string;
}

export interface CabecerasFal {
  requestId?: string | undefined;
  userId?: string | undefined;
  timestamp?: string | undefined;
  firmaHex?: string | undefined;
}

export type ResultadoVerificacion =
  | { valida: true; requestId: string }
  | { valida: false; motivo: string };

/** Lee las cabeceras sin importar mayúsculas (Express las entrega en minúsculas). */
export function leerCabeceras(h: Record<string, string | string[] | undefined>): CabecerasFal {
  const g = (n: string) => {
    const v = h[n.toLowerCase()] ?? h[n];
    return Array.isArray(v) ? v[0] : v;
  };
  return {
    requestId: g('X-Fal-Webhook-Request-Id'),
    userId: g('X-Fal-Webhook-User-Id'),
    timestamp: g('X-Fal-Webhook-Timestamp'),
    firmaHex: g('X-Fal-Webhook-Signature'),
  };
}

export function mensajeFirmado(requestId: string, userId: string, timestamp: string, cuerpo: Buffer): Buffer {
  const hashCuerpo = createHash('sha256').update(cuerpo).digest('hex');
  return Buffer.from([requestId, userId, timestamp, hashCuerpo].join('\n'), 'utf8');
}

function aClavePublica(jwk: ClaveJwk): KeyObject | null {
  if (jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519' || !jwk.x) return null;
  try {
    return createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: jwk.x }, format: 'jwk' });
  } catch {
    return null;
  }
}

export function verificarFirmaFal(
  cab: CabecerasFal,
  cuerpo: Buffer,
  claves: ClaveJwk[],
  ahoraSeg: number = Math.floor(Date.now() / 1000),
): ResultadoVerificacion {
  const { requestId, userId, timestamp, firmaHex } = cab;
  if (!requestId || !userId || !timestamp || !firmaHex) {
    return { valida: false, motivo: 'faltan cabeceras de firma' };
  }
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(ahoraSeg - ts) > TOLERANCIA_SEG) {
    return { valida: false, motivo: 'timestamp fuera de tolerancia' };
  }
  if (!/^[0-9a-fA-F]+$/.test(firmaHex) || firmaHex.length % 2 !== 0) {
    return { valida: false, motivo: 'firma con formato inválido' };
  }
  const firma = Buffer.from(firmaHex, 'hex');
  const msg = mensajeFirmado(requestId, userId, timestamp, cuerpo);
  for (const jwk of claves) {
    const clave = aClavePublica(jwk);
    if (clave && verify(null, msg, clave, firma)) return { valida: true, requestId };
  }
  return { valida: false, motivo: 'ninguna clave del JWKS verifica la firma' };
}

/** Caché de las claves de fal. `obtener` se inyecta para poder probar sin red. */
export class CacheJwksFal {
  private claves: ClaveJwk[] = [];
  private cargadoEn = 0;

  constructor(
    private readonly obtener: () => Promise<{ keys: ClaveJwk[] }> = async () => {
      const r = await fetch(URL_JWKS_FAL);
      if (!r.ok) throw new Error(`JWKS de fal respondió ${r.status}`);
      return (await r.json()) as { keys: ClaveJwk[] };
    },
    private readonly vigenciaMs: number = CACHE_MAX_MS,
  ) {}

  async lista(forzar = false, ahoraMs: number = Date.now()): Promise<ClaveJwk[]> {
    if (forzar || this.claves.length === 0 || ahoraMs - this.cargadoEn > this.vigenciaMs) {
      this.claves = (await this.obtener()).keys ?? [];
      this.cargadoEn = ahoraMs;
    }
    return this.claves;
  }

  /**
   * Verifica con las claves en caché; si falla por la firma, recarga una vez
   * (fal pudo rotar claves) y vuelve a intentar.
   */
  async verificar(cab: CabecerasFal, cuerpo: Buffer, ahoraMs: number = Date.now()): Promise<ResultadoVerificacion> {
    const ahoraSeg = Math.floor(ahoraMs / 1000);
    const r = verificarFirmaFal(cab, cuerpo, await this.lista(false, ahoraMs), ahoraSeg);
    if (r.valida || r.motivo !== 'ninguna clave del JWKS verifica la firma') return r;
    return verificarFirmaFal(cab, cuerpo, await this.lista(true, ahoraMs), ahoraSeg);
  }
}
