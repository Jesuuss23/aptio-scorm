// HU-1801 (ADR-013) · Bóveda de llaves: cifra y descifra las llaves que el superadmin guarda desde el panel, y las pone
// por encima del entorno del proceso (la bóveda manda; sin llave en la bóveda queda la del `.env`).
//
// Tres modos, según el entorno:
// - `kms`: con `BOVEDA_KMS_ID` (la nube). Cifrado de sobre: KMS genera una clave de datos AES-256 por llave; se guarda la
//   clave de datos cifrada junto al texto cifrado. Descifrar necesita permiso sobre esa clave KMS.
// - `clave`: con `BOVEDA_CLAVE_MAESTRA` (un servidor propio sin KMS): AES-256-GCM con una clave derivada de ese texto.
// - `desarrollo`: sin ninguna de las dos y fuera de producción, con una clave fija que no protege nada real.
// En producción sin KMS ni clave maestra la bóveda no está disponible y el sistema sigue solo con el entorno.
// En los tres el nombre de la variable va como dato adicional autenticado: una fila copiada a otra variable no descifra.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { DecryptCommand, GenerateDataKeyCommand, KMSClient } from '@aws-sdk/client-kms';
import { configDesdeEnv } from './config.js';

export type ModoBoveda = 'kms' | 'clave' | 'desarrollo';

export interface Boveda {
  modo: ModoBoveda;
  cifrar(variable: string, valor: string): Promise<string>;
  descifrar(variable: string, guardado: string): Promise<string>;
}

/** Lo mínimo de KMS que usa la bóveda (un `KMSClient` o un doble en las pruebas). */
export interface ClienteKms {
  send(c: GenerateDataKeyCommand | DecryptCommand): Promise<{ Plaintext?: Uint8Array; CiphertextBlob?: Uint8Array }>;
}

/** La clave maestra debe ser un texto largo y aleatorio (p. ej. `openssl rand -base64 48`). */
export const LARGO_MINIMO_CLAVE_MAESTRA = 32;
const CONTEXTO = (variable: string) => ({ aplicacion: 'aptio-scorm', llave: variable });
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');

function sellar(clave: Buffer, variable: string, valor: string): string[] {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', clave, iv);
  c.setAAD(Buffer.from(variable, 'utf8'));
  const cifrado = Buffer.concat([c.update(valor, 'utf8'), c.final()]);
  return [b64(iv), b64(c.getAuthTag()), b64(cifrado)];
}

function abrir(clave: Buffer, variable: string, [iv, etiqueta, cifrado]: string[]): string {
  if (!iv || !etiqueta || cifrado === undefined) throw new Error('Llave cifrada con un formato desconocido');
  const d = createDecipheriv('aes-256-gcm', clave, Buffer.from(iv, 'base64url'));
  d.setAAD(Buffer.from(variable, 'utf8'));
  d.setAuthTag(Buffer.from(etiqueta, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(cifrado, 'base64url')), d.final()]).toString('utf8');
}

/** Con una clave simétrica derivada de un texto (clave maestra o la de desarrollo): `c1.<iv>.<etiqueta>.<cifrado>`. */
export function bovedaConClave(texto: string, modo: 'clave' | 'desarrollo' = 'clave'): Boveda {
  const clave = createHash('sha256').update(`aptio-llaves:${texto}`).digest();
  return {
    modo,
    cifrar: async (variable, valor) => ['c1', ...sellar(clave, variable, valor)].join('.'),
    descifrar: async (variable, guardado) => {
      const [v, ...resto] = guardado.split('.');
      if (v !== 'c1') throw new Error(v === 'kms1' ? 'La llave se guardó con KMS y este entorno no tiene BOVEDA_KMS_ID' : 'Llave cifrada con un formato desconocido');
      return abrir(clave, variable, resto);
    },
  };
}

/** Cifrado de sobre con KMS: `kms1.<clave de datos cifrada>.<iv>.<etiqueta>.<cifrado>`. */
export function bovedaKms(kms: ClienteKms, claveKms: string): Boveda {
  return {
    modo: 'kms',
    async cifrar(variable, valor) {
      const r = await kms.send(new GenerateDataKeyCommand({ KeyId: claveKms, KeySpec: 'AES_256', EncryptionContext: CONTEXTO(variable) }));
      if (!r.Plaintext || !r.CiphertextBlob) throw new Error('KMS no devolvió la clave de datos');
      const clave = Buffer.from(r.Plaintext);
      try {
        return ['kms1', b64(r.CiphertextBlob), ...sellar(clave, variable, valor)].join('.');
      } finally {
        clave.fill(0);
      }
    },
    async descifrar(variable, guardado) {
      const [v, claveCifrada, ...resto] = guardado.split('.');
      if (v !== 'kms1' || !claveCifrada) throw new Error(v === 'c1' ? 'La llave se guardó con la clave maestra y este entorno usa KMS' : 'Llave cifrada con un formato desconocido');
      const r = await kms.send(new DecryptCommand({ KeyId: claveKms, CiphertextBlob: Buffer.from(claveCifrada, 'base64url'), EncryptionContext: CONTEXTO(variable) }));
      if (!r.Plaintext) throw new Error('KMS no devolvió la clave de datos');
      const clave = Buffer.from(r.Plaintext);
      try {
        return abrir(clave, variable, resto);
      } finally {
        clave.fill(0);
      }
    },
  };
}

/** La bóveda de este entorno, o null si no hay cómo cifrar (producción sin KMS ni clave maestra válida). */
export function bovedaDesdeEnv(env: NodeJS.ProcessEnv = process.env, kms?: ClienteKms): Boveda | null {
  const idKms = env.BOVEDA_KMS_ID?.trim();
  if (idKms) {
    const c = configDesdeEnv(env);
    return bovedaKms(kms ?? new KMSClient({ region: c.region, ...(c.endpoint ? { endpoint: c.endpoint } : {}), ...(c.credenciales ? { credentials: c.credenciales } : {}) }), idKms);
  }
  const maestra = env.BOVEDA_CLAVE_MAESTRA?.trim();
  if (maestra && maestra.length >= LARGO_MINIMO_CLAVE_MAESTRA) return bovedaConClave(maestra);
  if (env.NODE_ENV === 'production') return null;
  return bovedaConClave('desarrollo-local-sin-valor', 'desarrollo');
}

export interface FilaLlave {
  variable: string;
  cifrado: string;
  guardadaEn: Date;
}

/**
 * Pone las llaves de la bóveda por encima del entorno del proceso. Recuerda el valor original de cada variable para
 * devolverlo cuando la llave se borra de la bóveda, y no vuelve a descifrar una fila que no cambió.
 */
export class CapaLlaves {
  private readonly originales = new Map<string, string | undefined>();
  private readonly aplicadas = new Map<string, number>();

  constructor(private readonly env: NodeJS.ProcessEnv = process.env, private readonly registrar: (m: string) => void = (m) => console.warn(m)) {}

  /** De dónde sale hoy la variable: la bóveda, el entorno o ninguno. */
  origen(variable: string): 'boveda' | 'entorno' | null {
    if (this.aplicadas.has(variable)) return 'boveda';
    const original = this.originales.has(variable) ? this.originales.get(variable) : this.env[variable];
    return original?.trim() ? 'entorno' : null;
  }

  /** Pone una llave recién guardada (ya en claro) sin volver a descifrarla. */
  poner(variable: string, valor: string, guardadaEn: Date): void {
    if (!this.originales.has(variable)) this.originales.set(variable, this.env[variable]);
    this.env[variable] = valor;
    this.aplicadas.set(variable, guardadaEn.getTime());
  }

  /** Quita una llave de la bóveda: vuelve el valor que tenía el entorno (o ninguno). */
  quitar(variable: string): void {
    if (!this.aplicadas.has(variable)) return;
    const original = this.originales.get(variable);
    if (original === undefined) delete this.env[variable];
    else this.env[variable] = original;
    this.aplicadas.delete(variable);
  }

  /** Sincroniza con las filas de la bóveda: pone las nuevas o cambiadas y quita las que ya no están. */
  async aplicar(filas: FilaLlave[], boveda: Boveda | null): Promise<void> {
    const vigentes = new Set(filas.map((f) => f.variable));
    for (const v of [...this.aplicadas.keys()]) if (!vigentes.has(v)) this.quitar(v);
    if (!boveda) {
      if (filas.length) this.registrar(`[llaves] hay ${filas.length} llaves en la bóveda pero este entorno no puede descifrarlas (falta BOVEDA_KMS_ID o BOVEDA_CLAVE_MAESTRA)`);
      return;
    }
    for (const f of filas) {
      if (this.aplicadas.get(f.variable) === f.guardadaEn.getTime()) continue;
      try {
        this.poner(f.variable, await boveda.descifrar(f.variable, f.cifrado), f.guardadaEn);
      } catch (e) {
        this.registrar(`[llaves] no se pudo descifrar ${f.variable}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
}
