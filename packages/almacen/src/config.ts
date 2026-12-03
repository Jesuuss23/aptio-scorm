/** Configuración del almacenamiento compatible con S3 (LocalStack en local, S3 real en la nube; SUP-08). */

/**
 * ADR-016 · Cifrado de los objetos: `kms` (por defecto, ADR-009) con la clave KMS; `sse`, cifrado AES256 del proveedor,
 * para almacenes compatibles con S3 sin KMS (Backblaze B2 y otros); `ninguno`, solo fuera de producción.
 */
export const MODOS_CIFRADO = ['kms', 'sse', 'ninguno'] as const;
export type ModoCifrado = (typeof MODOS_CIFRADO)[number];

export interface ConfigAlmacen {
  /** Vacío en la nube: el SDK usa el punto de acceso de AWS. */
  endpoint?: string;
  region: string;
  bucket: string;
  /** Cómo se cifra cada objeto (ALMACEN_CIFRADO). Sin valor, `kms`. */
  cifrado?: ModoCifrado;
  /** Clave KMS con la que se cifra todo objeto en el modo `kms` (ADR-009). Id, ARN o alias. */
  claveKms: string;
  credenciales?: { accessKeyId: string; secretAccessKey: string };
}

/** Vigencia de toda URL firmada: 15 minutos (ADR-009, CP-103). */
export const VIGENCIA_URL_S = 15 * 60;

/** Lee ALMACEN_CIFRADO: un valor desconocido, o `ninguno` con NODE_ENV=production, detiene el arranque. */
export function modoCifradoDesdeEnv(env: NodeJS.ProcessEnv = process.env): ModoCifrado {
  const valor = (env.ALMACEN_CIFRADO ?? '').trim().toLowerCase() || 'kms';
  if (!(MODOS_CIFRADO as readonly string[]).includes(valor)) {
    throw new Error(`ALMACEN_CIFRADO debe ser kms, sse o ninguno (llegó «${env.ALMACEN_CIFRADO}»)`);
  }
  if (valor === 'ninguno' && env.NODE_ENV === 'production') throw new Error('ALMACEN_CIFRADO=ninguno no se permite en producción: usa kms o sse');
  return valor as ModoCifrado;
}

export function configDesdeEnv(env: NodeJS.ProcessEnv = process.env): ConfigAlmacen {
  return {
    ...(env.AWS_ENDPOINT ? { endpoint: env.AWS_ENDPOINT } : {}),
    region: env.AWS_REGION ?? 'us-east-1',
    bucket: env.S3_BUCKET_NAME ?? 'aptio-scorm-assets',
    cifrado: modoCifradoDesdeEnv(env),
    claveKms: env.KMS_KEY_ID ?? 'alias/aptio-documentos',
    ...(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
      ? { credenciales: { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY } }
      : {}),
  };
}
