// HU-1801 (ADR-013) · Configuración › Llaves: el catálogo de las llaves que el superadmin guarda desde el panel, por
// secciones. Cada llave es la misma variable de entorno que ya lee el sistema: si está en la bóveda, manda la de la
// bóveda; si no, la del entorno (`.env` o Secrets Manager). Los secretos de arranque (base de datos, Redis, sesión,
// cifrado del segundo factor) no están aquí: siguen en el entorno.

export type SeccionLlaves = 'ia' | 'pasarelas' | 'facturacion' | 'crm' | 'correo' | 'google';

export interface LlaveCatalogo {
  /** El nombre de la variable de entorno que reemplaza. */
  variable: string;
  etiqueta: string;
  /** Una pista de cómo luce, sin ser una llave real. */
  formato?: string;
}

export interface ServicioLlaves {
  codigo: string;
  nombre: string;
  /** Dónde se consigue la llave. */
  enlace: string;
  /** Si «Probar» hace una llamada mínima al proveedor con la llave que manda. */
  probar: boolean;
  llaves: LlaveCatalogo[];
}

export interface SeccionCatalogo {
  codigo: SeccionLlaves;
  nombre: string;
  servicios: ServicioLlaves[];
}

export const SECCIONES_LLAVES: readonly SeccionCatalogo[] = [
  {
    codigo: 'ia', nombre: 'IA',
    servicios: [
      { codigo: 'anthropic', nombre: 'Claude (Anthropic)', enlace: 'https://console.anthropic.com/settings/keys', probar: true, llaves: [{ variable: 'ANTHROPIC_API_KEY', etiqueta: 'API key', formato: 'sk-ant-…' }] },
      { codigo: 'openai', nombre: 'ChatGPT (OpenAI)', enlace: 'https://platform.openai.com/api-keys', probar: true, llaves: [{ variable: 'OPENAI_API_KEY', etiqueta: 'API key', formato: 'sk-…' }] },
      { codigo: 'gemini', nombre: 'Gemini (Google)', enlace: 'https://aistudio.google.com/app/apikey', probar: true, llaves: [{ variable: 'GEMINI_API_KEY', etiqueta: 'API key', formato: 'AIza…' }] },
      { codigo: 'google-tts', nombre: 'Google Text-to-Speech', enlace: 'https://console.cloud.google.com/apis/credentials', probar: true, llaves: [{ variable: 'GOOGLE_TTS_API_KEY', etiqueta: 'API key', formato: 'AIza…' }] },
      { codigo: 'google-stt', nombre: 'Google Speech-to-Text', enlace: 'https://console.cloud.google.com/apis/credentials', probar: false, llaves: [{ variable: 'GOOGLE_STT_API_KEY', etiqueta: 'API key', formato: 'AIza…' }] },
      { codigo: 'elevenlabs', nombre: 'ElevenLabs', enlace: 'https://elevenlabs.io/app/settings/api-keys', probar: true, llaves: [{ variable: 'ELEVENLABS_API_KEY', etiqueta: 'API key' }] },
      { codigo: 'recraft', nombre: 'Recraft (ilustraciones)', enlace: 'https://www.recraft.ai/profile/api', probar: false, llaves: [{ variable: 'RECRAFT_API_KEY', etiqueta: 'API key' }] },
      // HU-2002 y HU-2003 (ADR-025) · Imágenes, voz, música, efectos y avatar por la cola de fal; la misma clave lee tarifas y uso.
      { codigo: 'fal', nombre: 'fal.ai (imágenes, voz, audio y avatar)', enlace: 'https://fal.ai/dashboard/keys', probar: false, llaves: [{ variable: 'FAL_KEY', etiqueta: 'API key' }] },
    ],
  },
  {
    codigo: 'pasarelas', nombre: 'Pasarelas',
    servicios: [
      {
        codigo: 'stripe', nombre: 'Stripe', enlace: 'https://dashboard.stripe.com/apikeys', probar: true,
        llaves: [
          { variable: 'STRIPE_LLAVE_SECRETA_PRUEBAS', etiqueta: 'Llave secreta de pruebas', formato: 'sk_test_…' },
          { variable: 'STRIPE_SECRETO_WEBHOOK_PRUEBAS', etiqueta: 'Secreto del webhook de pruebas', formato: 'whsec_…' },
          { variable: 'STRIPE_LLAVE_SECRETA_PRODUCCION', etiqueta: 'Llave secreta de producción', formato: 'sk_live_…' },
          { variable: 'STRIPE_SECRETO_WEBHOOK_PRODUCCION', etiqueta: 'Secreto del webhook de producción', formato: 'whsec_…' },
        ],
      },
      {
        codigo: 'culqi', nombre: 'Culqi', enlace: 'https://culqipanel.culqi.com/login', probar: false,
        llaves: [
          { variable: 'CULQI_LLAVE_PUBLICA_PRUEBAS', etiqueta: 'Llave pública de pruebas', formato: 'pk_test_…' },
          { variable: 'CULQI_LLAVE_SECRETA_PRUEBAS', etiqueta: 'Llave secreta de pruebas', formato: 'sk_test_…' },
          { variable: 'CULQI_SECRETO_WEBHOOK_PRUEBAS', etiqueta: 'Secreto del webhook de pruebas' },
          { variable: 'CULQI_LLAVE_PUBLICA_PRODUCCION', etiqueta: 'Llave pública de producción', formato: 'pk_live_…' },
          { variable: 'CULQI_LLAVE_SECRETA_PRODUCCION', etiqueta: 'Llave secreta de producción', formato: 'sk_live_…' },
          { variable: 'CULQI_SECRETO_WEBHOOK_PRODUCCION', etiqueta: 'Secreto del webhook de producción' },
        ],
      },
    ],
  },
  {
    codigo: 'facturacion', nombre: 'Facturación',
    servicios: [{ codigo: 'mifact', nombre: 'Mifact (OSE)', enlace: 'https://www.mifact.net.pe', probar: false, llaves: [{ variable: 'MIFACT_TOKEN', etiqueta: 'Token' }] }],
  },
  {
    codigo: 'crm', nombre: 'CRM',
    servicios: [
      { codigo: 'hubspot', nombre: 'HubSpot', enlace: 'https://app.hubspot.com/private-apps', probar: true, llaves: [{ variable: 'HUBSPOT_TOKEN', etiqueta: 'Token de la app privada', formato: 'pat-…' }] },
      { codigo: 'pipedrive', nombre: 'Pipedrive', enlace: 'https://app.pipedrive.com/settings/api', probar: true, llaves: [{ variable: 'PIPEDRIVE_TOKEN', etiqueta: 'Token de la API' }] },
      {
        codigo: 'zoho', nombre: 'Zoho CRM', enlace: 'https://api-console.zoho.com', probar: true,
        llaves: [
          { variable: 'ZOHO_CLIENT_ID', etiqueta: 'Client ID' },
          { variable: 'ZOHO_CLIENT_SECRET', etiqueta: 'Client secret' },
          { variable: 'ZOHO_REFRESH_TOKEN', etiqueta: 'Refresh token' },
        ],
      },
    ],
  },
  {
    codigo: 'correo', nombre: 'Correo',
    servicios: [{ codigo: 'smtp', nombre: 'Servidor SMTP', enlace: 'https://console.aws.amazon.com/ses/home#/smtp', probar: true, llaves: [{ variable: 'SMTP_URL', etiqueta: 'URL del SMTP', formato: 'smtps://usuario:clave@servidor:465' }] }],
  },
  {
    codigo: 'google', nombre: 'Ingreso con Google',
    servicios: [
      {
        codigo: 'google-oauth', nombre: 'Google OAuth', enlace: 'https://console.cloud.google.com/apis/credentials', probar: false,
        llaves: [
          { variable: 'GOOGLE_CLIENT_ID', etiqueta: 'Client ID', formato: '….apps.googleusercontent.com' },
          { variable: 'GOOGLE_CLIENT_SECRET', etiqueta: 'Client secret', formato: 'GOCSPX-…' },
        ],
      },
    ],
  },
];

/** Todas las variables que se pueden guardar en la bóveda. */
export const VARIABLES_LLAVES: readonly string[] = SECCIONES_LLAVES.flatMap((s) => s.servicios.flatMap((x) => x.llaves.map((l) => l.variable)));

export const LARGO_MAXIMO_LLAVE = 4096;

/** El servicio al que pertenece una variable (o undefined si no está en el catálogo). */
export function servicioDeVariable(variable: string): (ServicioLlaves & { seccion: SeccionLlaves }) | undefined {
  for (const s of SECCIONES_LLAVES) {
    const x = s.servicios.find((y) => y.llaves.some((l) => l.variable === variable));
    if (x) return { ...x, seccion: s.codigo };
  }
  return undefined;
}

export function servicioPorCodigo(codigo: string): ServicioLlaves | undefined {
  return SECCIONES_LLAVES.flatMap((s) => s.servicios).find((x) => x.codigo === codigo);
}

export type ResultadoLlave = { ok: true; valor: string } | { ok: false; errores: { campo: string; mensaje: string }[] };

/**
 * Valida lo que pega el superadmin (dato no confiable): texto sin espacios a los lados, no vacío, hasta 4096
 * caracteres y sin saltos de línea ni caracteres de control. El SMTP debe ser una URL smtp:// o smtps://.
 */
export function validarLlave(variable: string, entrada: unknown): ResultadoLlave {
  if (!VARIABLES_LLAVES.includes(variable)) return { ok: false, errores: [{ campo: 'variable', mensaje: 'Esa llave no está en el catálogo' }] };
  const bruto = entrada && typeof entrada === 'object' ? (entrada as { valor?: unknown }).valor : undefined;
  if (typeof bruto !== 'string' || !bruto.trim()) return { ok: false, errores: [{ campo: 'valor', mensaje: 'Pega la llave' }] };
  const valor = bruto.trim();
  if (valor.length > LARGO_MAXIMO_LLAVE) return { ok: false, errores: [{ campo: 'valor', mensaje: `La llave no puede pasar de ${LARGO_MAXIMO_LLAVE} caracteres` }] };
  if ([...valor].some((c) => c.charCodeAt(0) <= 32 || c.charCodeAt(0) === 127 || /\s/.test(c))) return { ok: false, errores: [{ campo: 'valor', mensaje: 'La llave no lleva espacios, saltos de línea ni caracteres invisibles' }] };
  if (variable === 'SMTP_URL' && !/^smtps?:\/\/[^/]+/.test(valor)) return { ok: false, errores: [{ campo: 'valor', mensaje: 'Escribe una URL que empiece con smtp:// o smtps://' }] };
  return { ok: true, valor };
}

export type OrigenLlave = 'boveda' | 'entorno' | null;

export function textoOrigen(origen: OrigenLlave): string {
  return origen === 'boveda' ? 'Guardada' : origen === 'entorno' ? 'Desde el servidor (.env)' : 'Sin configurar';
}
