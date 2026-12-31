// Colas de trabajos largos y eventos de avance (HU-0105, M15).
// La API encola y escucha; el worker procesa y publica. Ambos usan estos nombres y formatos.
import { Queue, type ConnectionOptions } from 'bullmq';
import { Redis } from 'ioredis';

/** Colas separadas por tipo de trabajo (docs/01-arquitectura.md). */
export const COLAS = ['ia', 'voz', 'media', 'export'] as const;
export type NombreCola = (typeof COLAS)[number];

/** HU-1202 · Tarea de la cola `export`: arma el paquete de una Exportacion (`trabajoId` es su id). */
export const TAREA_EXPORTAR = 'EXPORTAR';

/**
 * HU-1404 y HU-1403 · Cola de mantenimiento, fuera de COLAS (no son trabajos de IA): el borrado de documentos vencidos y
 * la copia de seguridad diaria, ambos a las 3:00 de Lima. «Respaldar ahora» encola la copia con el id fijo de la manual.
 */
export const COLA_MANTENIMIENTO = 'mantenimiento';
export const TAREA_RESPALDO = 'respaldar';
export const PATRON_RESPALDO = '0 3 * * *';
export const ID_RESPALDO_MANUAL = 'respaldo-manual';
/** HU-1502 · Publica las páginas del sitio programadas cuya hora ya llegó (CP-111): cada 30 s, antes del minuto. */
export const TAREA_PUBLICAR_PAGINAS = 'publicar-paginas';
export const CADA_PUBLICAR_PAGINAS_MS = 30_000;
/**
 * HU-1508 · Pre-renderiza una versión del sitio al bucket (DA-08). Se encola al crear cada versión, con `jobId`
 * `sitio-prerender-v{numero}` para no repetirla.
 */
export const TAREA_PRERENDER = 'sitio-prerender';
export interface DatosPrerender { numero: number }
export const idPrerender = (numero: number) => `sitio-prerender-v${numero}`;
/**
 * HU-1511 · Volver a renderizar la versión vigente porque cambió algo de fuera de la instantánea (el blog). Lleva un id
 * propio: con el de la versión, BullMQ ignoraría el pedido mientras otro render de esa versión está en curso.
 */
export const idRehacerPrerender = (numero: number) => `sitio-prerender-v${numero}-r${Date.now()}`;
/**
 * HU-1511 · Sincroniza el blog con WordPress (REQ-070). El worker la revisa cada minuto y solo lee WordPress si pasó la
 * frecuencia elegida (15, 30 o 60 min); «Sincronizar ahora» la encola con `forzar` y el id fijo `blog-sincronizar-manual`.
 */
export const TAREA_BLOG = 'blog-sincronizar';
export const CADA_BLOG_MS = 60_000;
export const ID_BLOG_MANUAL = 'blog-sincronizar-manual';
export interface DatosBlog { forzar?: boolean; solicitadoPorId?: string }
export interface DatosRespaldo {
  origen: 'programado' | 'manual';
  solicitadoPorId?: string;
}

/**
 * HU-1602 · Envío de un lead a un CRM o al webhook (RN-17-2, CP-129). Fuera de COLAS: no es un trabajo de una
 * organización. Un trabajo por envío (lead y conexión): 1 intento y 3 reintentos a los 30 s, 2 min y 8 min; `entrega`
 * es la misma en los reintentos, así el receptor del webhook descarta los repetidos.
 */
export const COLA_CRM = 'crm';
export const TAREA_CRM = 'crm-enviar';
export const ESPERAS_CRM_MS = [30_000, 120_000, 480_000] as const;
export const INTENTOS_CRM = ESPERAS_CRM_MS.length + 1;
export interface DatosEnvioCrm { envioId: string; evento: 'lead.creado' | 'lead.actualizado'; entrega: string }
/** La espera antes del reintento `n` (1, 2 o 3), con las esperas dadas (las pruebas las acortan). */
export const esperaCrm = (n: number, esperas: readonly number[] = ESPERAS_CRM_MS) => esperas[Math.min(Math.max(n, 1), esperas.length) - 1]!;
export const opcionesTareaCrm = (entrega: string) => ({
  jobId: `crm-${entrega}`, attempts: INTENTOS_CRM, backoff: { type: 'crm' }, removeOnComplete: { age: 24 * 3600, count: 1_000 }, removeOnFail: { age: 7 * 24 * 3600 },
});

/**
 * HU-1605 · Avisos del agendamiento (RN-17-5, CP-136). Fuera de COLAS: no son trabajos de una organización. Un trabajo
 * por aviso y cita: la invitación y la cancelación salen al momento; los recordatorios se programan con espera hasta 24 h
 * y 1 h antes del inicio y se quitan si la cita se cancela. 1 intento y 3 reintentos (30 s, 2 min, 8 min) si falla el
 * SMTP; la cita ya está confirmada y no se toca. El worker vuelve a leer la cita antes de enviar.
 */
export const COLA_AGENDA = 'agenda';
export const TAREA_AGENDA = 'agenda-aviso';
export const AVISOS_AGENDA = ['invitacion', 'recordatorio24h', 'recordatorio1h', 'cancelacion'] as const;
export type AvisoAgenda = (typeof AVISOS_AGENDA)[number];
export const ESPERAS_AGENDA_MS = [30_000, 120_000, 480_000] as const;
export const INTENTOS_AGENDA = ESPERAS_AGENDA_MS.length + 1;
/**
 * `token` es el del enlace de cancelación: solo viaja en la invitación y los recordatorios (la base guarda su SHA-256).
 * Una cancelación no lo lleva.
 */
export interface DatosAgenda { citaId: string; aviso: AvisoAgenda; token?: string }
export const idTareaAgenda = (citaId: string, aviso: AvisoAgenda) => `agenda-${citaId}-${aviso}`;
export const opcionesTareaAgenda = (citaId: string, aviso: AvisoAgenda, demoraMs = 0) => ({
  jobId: idTareaAgenda(citaId, aviso), delay: Math.max(0, demoraMs), attempts: INTENTOS_AGENDA, backoff: { type: 'agenda' },
  removeOnComplete: { age: 24 * 3600, count: 1_000 }, removeOnFail: { age: 7 * 24 * 3600 },
});

/**
 * HU-1703 · Correo de bienvenida de una suscripción pagada (REQ-083, CP-143). Fuera de COLAS: no es un trabajo de IA.
 * Un trabajo por solicitud (`jobId` fijo, así un evento repetido no manda dos correos): 1 intento y 3 reintentos (30 s,
 * 2 min, 8 min) si falla el SMTP; la organización y la suscripción ya existen y no se tocan. `enlace` es el de crear la
 * clave del administrador (la base solo guarda el SHA-256 de su token).
 */
export const COLA_SUSCRIPCIONES = 'suscripciones';
export const TAREA_BIENVENIDA = 'suscripcion-bienvenida';
export const ESPERAS_SUSCRIPCIONES_MS = [30_000, 120_000, 480_000] as const;
export const INTENTOS_SUSCRIPCIONES = ESPERAS_SUSCRIPCIONES_MS.length + 1;
/** `prueba`: la suscripción quedó en la organización de prueba del mismo correo (SUP-365); el enlace es el ingreso, no crear clave. */
export interface DatosBienvenida { solicitudId: string; enlace: string; prueba?: boolean }
export const idTareaBienvenida = (solicitudId: string) => `bienvenida-${solicitudId}`;
export const opcionesTareaBienvenida = (solicitudId: string) => ({
  jobId: idTareaBienvenida(solicitudId), attempts: INTENTOS_SUSCRIPCIONES, backoff: { type: 'suscripciones' },
  removeOnComplete: { age: 24 * 3600, count: 1_000 }, removeOnFail: { age: 7 * 24 * 3600 },
});

/**
 * HU-1706 · En la misma cola `suscripciones`, la tarea retrasada que pasa a CANCELADA una suscripción con
 * `cancelarAlFin` al llegar su `finPeriodo` (RN-18-7). Una por suscripción (`jobId` fijo): reanudar la quita y volver a
 * cancelar la crea de nuevo. El trabajador vuelve a leer la suscripción y no hace nada si ya no debe cancelarse.
 */
export const TAREA_VENCER_SUSCRIPCION = 'suscripcion-vencer';
export interface DatosVencerSuscripcion { suscripcionId: string }
export const idTareaVencer = (suscripcionId: string) => `vencer-${suscripcionId}`;
export const opcionesTareaVencer = (suscripcionId: string, esperaMs: number) => ({
  jobId: idTareaVencer(suscripcionId), delay: Math.max(0, esperaMs), attempts: 5, backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: true, removeOnFail: { age: 30 * 24 * 3600 },
});

/**
 * HU-1708 · Cobranza (REQ-088, CP-150, RN-18-8). En la misma cola `suscripciones`, la tarea periódica
 * `renovar-suscripciones` (cada 15 min): vence las canceladas, crea la renovación de cada período vencido (idempotente
 * por suscripción y período), hace los intentos de los días 0, 1, 3 y 7 y suspende el día 10. `renovacion-intento` es
 * el «Reintentar ahora» del superadmin: un intento fuera del calendario, que no lo adelanta.
 */
export const TAREA_RENOVAR_SUSCRIPCIONES = 'renovar-suscripciones';
export const CADA_RENOVAR_MS = 15 * 60_000;
export const TAREA_INTENTO_RENOVACION = 'renovacion-intento';
export interface DatosIntentoRenovacion { renovacionId: string; pedidoPorId?: string | null }
export const opcionesTareaIntento = (renovacionId: string, ahora = Date.now()) => ({
  jobId: `intento-${renovacionId}-${ahora}`, attempts: 3, backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: { age: 24 * 3600, count: 1_000 }, removeOnFail: { age: 7 * 24 * 3600 },
});

/**
 * HU-1704 · «Emitir comprobante» de cada cobro aprobado (RN-18-4, CP-144). Un trabajo por cobro (`jobId` = id del cobro):
 * un evento repetido no crea otro cobro ni otro trabajo. HU-1707: el worker emite el comprobante ante el OSE. Los completados se guardan 90 días para que el id siga
 * deduplicando.
 */
export const COLA_COMPROBANTES = 'comprobantes';
export const TAREA_EMITIR_COMPROBANTE = 'emitir-comprobante';
export const INTENTOS_COMPROBANTES = 6;
/** HU-1712 · Consulta periódica (cola `mantenimiento`) del estado de los comprobantes pendientes en el OSE real. */
export const TAREA_CONSULTAR_COMPROBANTES = 'consultar-comprobantes';
export const CADA_CONSULTAR_COMPROBANTES_MS = 10 * 60_000;
/**
 * HU-1707 · Sin `tipo`, la factura o la boleta del cobro; con `NOTA_CREDITO`, la nota de crédito de su reembolso. Con
 * `comprobanteId`, vuelve a enviar ese comprobante (corregido u observado) o, si el OSE ya lo aceptó, solo lo envía por
 * correo.
 */
export interface DatosComprobante { cobroId: string; tipo?: 'NOTA_CREDITO'; comprobanteId?: string }
export const opcionesTareaComprobante = (cobroId: string, jobId: string = cobroId) => ({
  jobId, attempts: INTENTOS_COMPROBANTES, backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: { age: 90 * 24 * 3600 }, removeOnFail: false,
});
/** HU-1707 · La nota de crédito de un cobro reembolsado: una por cobro. */
export const idTareaNotaCredito = (cobroId: string) => `nota-${cobroId}`;
/** HU-1707 · Un reenvío (corrección o evento del OSE): uno por comprobante y número de intento o evento. */
export const idTareaReenvio = (comprobanteId: string, marca: string | number) => `reenvio-${comprobanteId}-${marca}`;

export const esCola = (valor: string): valor is NombreCola => (COLAS as readonly string[]).includes(valor);

/** Datos con los que se encola un trabajo. El detalle vive en TrabajoIA (base de datos). */
export interface DatosTrabajo {
  trabajoId: string;
  organizacionId: string;
  /** Tarea de IA (IA-01 … IA-18) o tarea de voz, media o exportación. */
  tarea: string;
  /** HU-0503 · La pantalla de una regeneración en cascada (`trabajoId` es entonces el curso). */
  pantallaId?: string;
  /** HU-0504 · El pedido de una propuesta de la IA (IA-16; HU-1002: IA-17 con tipo `alineacion`, sin pantalla); `trabajoId` es entonces el TrabajoIA. */
  propuesta?: { cursoId: string; tipo: string; texto?: string; /** HU-1104 · Tipo `patron` (IA-14): recomendar o crear. */ modo?: string;
    /** HU-0903 · Tipo `pausas-video` (IA-09): el bloque de video y el material con su transcripción. */ bloqueId?: string; materialId?: string;
    /** HU-1901 · Tipo `video-corto` (IA-24): la duración pedida, en segundos, y (HU-1902) la plantilla. */ duracionObjetivoS?: number; plantilla?: string };
  /** HU-0802 · El curso cuyos textos pendientes se traducen (IA-10); `trabajoId` es entonces el TrabajoIA. */
  traduccion?: { cursoId: string };
  /** HU-0505 · El curso que revisa el control de calidad (IA-12); `trabajoId` es entonces el TrabajoIA. */
  calidad?: { cursoId: string };
  /**
   * HU-0704 · Una grabación del cliente como narración en español de `pantallaId` (`trabajoId` es entonces el curso):
   * el material de audio, el recurso que se usa (original o limpio) y quién autorizó usarla y cuándo (RN-07-4).
   */
  grabacion?: { materialId: string; recursoId: string; version: 'original' | 'limpio'; autorizadoPor: string; autorizadoEn: string };
  /** HU-0206 · El kit propuesto desde un ZIP o PDF del cliente (IA-18 v2); `trabajoId` es entonces el TrabajoIA. */
  kit?: { clienteId: string; recursoId: string };
  /** HU-1827 · Personajes propuestos desde el kit del cliente (IA-25); la descripción y el estilo van en `TrabajoIA.resultado`. */
  personaje?: { clienteId: string };
}

export type EstadoTrabajo = 'EN_COLA' | 'EN_CURSO' | 'EN_REVISION' | 'COMPLETADO' | 'ERROR' | 'CANCELADO';

/** Evento que la web recibe por SSE. */
export interface EventoTrabajo {
  tipo: 'estado' | 'progreso';
  trabajoId: string;
  organizacionId: string;
  cola: NombreCola;
  tarea: string;
  estado: EstadoTrabajo;
  /** 0 a 100. */
  progreso: number;
  mensaje?: string;
  /** Fecha ISO de emisión. */
  en: string;
}

/** Canal de Redis donde el worker publica los eventos y la API los reparte. */
export const CANAL_EVENTOS = 'aptio:eventos';

export function opcionesRedis(env: NodeJS.ProcessEnv = process.env): ConnectionOptions & { host: string; port: number } {
  return {
    host: env.REDIS_HOST ?? 'localhost',
    port: Number(env.REDIS_PORT ?? 6379),
    // HU-1405 · En la nube (ElastiCache) el tráfico va cifrado y con clave de acceso, leída de Secrets Manager.
    ...(env.REDIS_TLS === 'true' ? { tls: {} } : {}),
    ...(env.REDIS_PASSWORD ? { password: env.REDIS_PASSWORD } : {}),
    // BullMQ lo exige en los workers; en la API evita que un comando espere para siempre.
    maxRetriesPerRequest: null,
  };
}

/** Conexión de Redis para publicar o suscribirse. `lazyConnect` evita conectar hasta usarla. */
export function crearRedis(env: NodeJS.ProcessEnv = process.env): Redis {
  return new Redis({ ...opcionesRedis(env), lazyConnect: true });
}

/** Prefijo de las claves de BullMQ en Redis. Las pruebas usan uno propio para no cruzarse con un worker de desarrollo. */
export const prefijoColas = (env: NodeJS.ProcessEnv = process.env): string => env.COLAS_PREFIJO ?? 'aptio';

export function crearCola(nombre: NombreCola, env: NodeJS.ProcessEnv = process.env): Queue<DatosTrabajo> {
  return new Queue<DatosTrabajo>(nombre, {
    connection: opcionesRedis(env),
    prefix: prefijoColas(env),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2_000 },
      removeOnComplete: { age: 24 * 3600, count: 1_000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  });
}

export async function publicarEvento(redis: Redis, evento: EventoTrabajo): Promise<void> {
  await redis.publish(CANAL_EVENTOS, JSON.stringify(evento));
}

/** Lee un mensaje del canal; descarta lo que no tenga la forma de un evento. */
export function leerEvento(mensaje: string): EventoTrabajo | null {
  try {
    const e = JSON.parse(mensaje) as Partial<EventoTrabajo>;
    if (typeof e.trabajoId !== 'string' || typeof e.organizacionId !== 'string' || !e.cola || !esCola(e.cola)) return null;
    return e as EventoTrabajo;
  } catch {
    return null;
  }
}

/**
 * HU-2002 (ADR-025) · Cola `fal`, fuera de COLAS (no es un trabajo de una etapa): el resultado que trae el webhook de
 * fal (la API responde 200 enseguida y deja aquí lo pesado), la consulta de respaldo cada minuto (las peticiones sin
 * webhook tras 5 min, o 20 en video) y el reenvío de una petición tras un error temporal (30 s y luego 2 min).
 */
export const COLA_FAL = 'fal';
export const TAREA_FAL_RESULTADO = 'fal-resultado';
export const TAREA_FAL_REVISAR = 'fal-revisar';
export const TAREA_FAL_REENVIAR = 'fal-reenviar';
export const CADA_FAL_REVISAR_MS = 60_000;
/** HU-2003 · Tarifas de fal desde su API, cada día a las 4:30 de Lima. */
export const TAREA_FAL_TARIFAS = 'fal-tarifas';
export const PATRON_FAL_TARIFAS = '30 4 * * *';
/** HU-2003 · Conciliación con el uso que informa fal, los lunes a las 5:00 de Lima. */
export const TAREA_FAL_CONCILIAR = 'fal-conciliar';
export const PATRON_FAL_CONCILIAR = '0 5 * * 1';
export interface DatosFalResultado { requestId: string; cuerpo: string }
/** HU-2010 · Generar una pieza de la biblioteca de música y efectos (la API la crea en GENERANDO y encola su id). */
export const TAREA_FAL_PIEZA_AUDIO = 'fal-pieza-audio';
export interface DatosFalPiezaAudio { piezaId: string }
/** HU-2013 · Generar las tomas de la ficha del personaje del cliente. */
export const TAREA_FAL_FICHA_PERSONAJE = 'fal-ficha-personaje';
/** `tomaId`: solo al pedir la toma sobre verde de una ficha aprobada (ADR-031). */
export interface DatosFalFichaPersonaje { fichaId: string; tomaId?: string }
/** ADR-028 (entrega 2) · Generar una escena del kit con IA (Nano Banana Pro). */
export const TAREA_FAL_ESCENA_IA = 'fal-escena-ia';
export interface DatosFalEscenaIa { escenaId: string }
/** HU-2015 (ADR-025) · Clip hablado del personaje del cliente (Kling AI Avatar v2). */
export const TAREA_FAL_CLIP_AVATAR = 'fal-clip-avatar';
export interface DatosFalClipAvatar { clipId: string }
/** HU-2025 (ADR-037) · «Dar movimiento» a una ilustración con Gemini Omni. Va en esta cola porque tarda minutos, aunque no use fal. */
export const TAREA_MOVIMIENTO = 'movimiento-imagen';
export interface DatosMovimiento { movimientoId: string }
/** HU-2016 (ADR-025) · Voz diseñada desde una descripción (diseñador de voces de ElevenLabs). */
export const TAREA_FAL_VOZ_DISENADA = 'fal-voz-disenada';
export interface DatosFalVozDisenada { vozId: string }
export interface DatosFalReenviar { peticionId: string }
/** Un id por entrega del webhook: fal puede mandar el mismo `request_id` más de una vez; el manejador es idempotente. */
export const idFalResultado = (requestId: string) => `fal-resultado-${requestId}`;
