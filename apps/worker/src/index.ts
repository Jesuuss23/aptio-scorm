// Worker de Aptio SCORM: un consumidor por cola (ia, voz, media, export).
// Variables del worker y, como respaldo, las de packages/db (DATABASE_URL), igual que la API.
import './arranque-node.js';
import { config } from 'dotenv';
config({ path: ['.env', '../../packages/db/.env'], quiet: true });
import {
  CADA_FAL_REVISAR_MS, COLA_AGENDA, COLA_COMPROBANTES, COLA_CRM, COLA_FAL, TAREA_FAL_REENVIAR, TAREA_FAL_REVISAR, COLA_SUSCRIPCIONES, COLAS, crearRedis, type DatosRespaldo, type DatosTrabajo, opcionesRedis, PATRON_RESPALDO, prefijoColas, TAREA_EXPORTAR, TAREA_RESPALDO, TAREA_PUBLICAR_PAGINAS, CADA_PUBLICAR_PAGINAS_MS,
  type DatosPrerender, idPrerender, idRehacerPrerender, TAREA_PRERENDER, CADA_BLOG_MS, type DatosBlog, TAREA_BLOG,
  CADA_RENOVAR_MS, CADA_CONSULTAR_COMPROBANTES_MS, TAREA_CONSULTAR_COMPROBANTES, type DatosComprobante, opcionesTareaComprobante, TAREA_EMITIR_COMPROBANTE, TAREA_RENOVAR_SUSCRIPCIONES,
  PATRON_FAL_CONCILIAR, PATRON_FAL_TARIFAS, TAREA_FAL_CONCILIAR, TAREA_FAL_TARIFAS, type DatosFalPiezaAudio, TAREA_FAL_PIEZA_AUDIO, type DatosFalFichaPersonaje, TAREA_FAL_FICHA_PERSONAJE, type DatosFalEscenaIa, TAREA_FAL_ESCENA_IA, type DatosFalClipAvatar, TAREA_FAL_CLIP_AVATAR, type DatosMovimiento, TAREA_MOVIMIENTO, type DatosFalVozDisenada, TAREA_FAL_VOZ_DISENADA,
} from '@aptio/colas';
import { sincronizarBlog } from './blog.js';
import { crearTrabajadorCrm } from './crm.js';
import { dependenciasTarifasDesdeEntorno } from './tarifas-fal.js';
import { crearTrabajadorFal, type DependenciasFal } from './fal.js';
import { crearTrabajadorAgenda } from './agenda.js';
import { crearTrabajadorSuscripciones } from './suscripciones.js';
import { consultarPendientes, crearTrabajadorComprobantes, type DependenciasComprobantes, proveedoresOseDesdeEntorno } from './comprobantes.js';
import { opcionesRenderDesdeEnv } from '@aptio/sitio';
import { bucketRespaldosDesdeEnv, crearRespaldo, purgarRespaldos } from '@aptio/respaldo';
import { configurarAvisoLimite } from './conexiones.js';
import { correoDesdeEntorno } from './correo.js';
import { clienteFalDesdeEntorno, conRitmo, generadorImagenDesdeEntorno, generadorMovimientoDesdeEntorno, proveedorDesdeEntorno, proveedorSimulado, sintetizadorDesdeEntorno, transcribirScribe, transcriptorDesdeEntorno } from '@aptio/ai';
import { Almacen } from '@aptio/almacen';
import { borrarLeadsVencidos, prisma, publicarProgramadas, ultimaVersion } from '@aptio/db';
import { prerenderizarVersion, versionPendienteDePrerender } from './sitio-prerender.js';
import { entornoSitio } from '@aptio/schema/sitio-ficticios';
import { TAREA_CASCADA, TAREA_GENERAR } from '@aptio/schema/generacion';
import { Queue, Worker } from 'bullmq';
import { crearCascada } from './cascada.js';
import { crearPropuestas } from './propuesta.js';
import { crearCorrecciones } from './alineacion.js';
import { crearPatrones } from './patron.js';
import { crearPausas } from './pausas.js';
import { crearAnimacion } from './animacion.js';
import { crearGestos } from './gestos.js';
import { crearVideoCorto } from './video-corto.js';
import { crearTraductor } from './traducir.js';
import { controlCalidad, crearRevisorCalidad } from './calidad.js';
import { TAREA_CALIDAD } from '@aptio/schema/calidad';
import { TAREA_TRADUCIR } from '@aptio/schema/traduccion';
import { TAREA_PROPUESTA } from '@aptio/schema/propuesta';
import { TAREA_CORRECCION } from '@aptio/schema/alineacion';
import { TAREA_PATRON } from '@aptio/schema/navegacion';
import { TAREA_PAUSAS } from '@aptio/schema/pausas';
import { TAREA_ANIMACION, TIPO_ANIMACION } from '@aptio/schema/animacion';
import { TAREA_GESTOS, TIPO_GESTOS } from '@aptio/schema/gestos';
import { TAREA_VIDEO_CORTO, TIPO_VIDEO_CORTO } from '@aptio/schema/video-corto';
import { crearEtapaIngles, crearEtapaPaquete } from './etapas/cierre.js';
import { EJECUTORES } from './etapas/index.js';
import { crearEtapaIlustraciones } from './etapas/ilustraciones.js';
import { crearEtapaVoz } from './etapas/voz.js';
import { crearEtapaSubtitulos } from './etapas/subtitulos.js';
import { crearEtapaBoca } from './etapas/boca.js';
import { calculadorBocasDesdeEntorno } from './extraer/rhubarb.js';
import { cerrarOcr, ocrTesseract } from './extraer/ocr.js';
import { crearGenerador } from './generar.js';
import { mediosFfmpeg } from './extraer/medios.js';
import { audioPaqueteFfmpeg } from './extraer/audio-paquete.js';
import { ritmoFfmpeg } from './extraer/audio-ritmo.js';
import { imagenPaqueteSharp } from './imagen-paquete.js';
import { alCompletarPieza, alFallarPieza, ETAPA_BIBLIOTECA_AUDIO, generarPiezaAudio } from './biblioteca-audio.js';
import { crearAlCompletarToma, alFallarToma, ETAPA_FICHA_PERSONAJE, generarFicha } from './ficha-personaje.js';
import { alCompletarEscenaIa, alFallarEscenaIa, ETAPA_ESCENA_IA, generarEscenaIa } from './escenas-ia.js';
import { crearAlCompletarClip, crearAlFallarClip, ETAPA_AVATAR_HABLADO, generarClip } from './avatar-hablado.js';
import { alCompletarPruebaVoz, alFallarPruebaVoz, alFallarVoz, crearAlCompletarVoz, ETAPA_VOZ_DISENADA, ETAPA_VOZ_DISENADA_PRUEBA, generarVoz } from './voz-disenada.js';
import { crearExtractor, TAREA_EXTRAER } from './material.js';
import { crearExportador } from './exportar.js';
import { crearProcesador, type TrabajoEnCola } from './procesar.js';
import { crearTranscriptor, TAREA_TRANSCRIBIR } from './transcribir.js';
import { crearGrabacion, crearLimpieza } from './grabacion.js';
import { crearExtraccionKit } from './kit.js';
import { crearPersonajes } from './personaje.js';
import { TAREA_PERSONAJE } from '@aptio/schema/personaje-ia';
import { TAREA_KIT } from '@aptio/schema/extraccion-kit';
import { TAREA_GRABACION, TAREA_LIMPIAR } from '@aptio/schema/grabacion';
import { generarMovimiento } from './movimiento.js';
import { borrarDocumentosVencidos, COLA_MANTENIMIENTO, PATRON_BORRADO, TAREA_BORRADO } from './retencion.js';
import { CADA_PRUEBAS_MS, revisarPruebas, TAREA_PRUEBAS } from './pruebas.js';
import { CADA_RECARGA_LLAVES_MS, crearRecargaLlaves } from './llaves.js';

// HU-1801 · Antes que nada, la bóveda de llaves sobre el entorno; luego se vuelve a leer cada minuto.
const llaves = crearRecargaLlaves(prisma);
await llaves.recargar();
const relojLlaves = setInterval(() => void llaves.recargar(), CADA_RECARGA_LLAVES_MS);
const redis = crearRedis();
// HU-1403 · Aviso por correo al llegar al límite de gasto (no detiene ni demora el trabajo).
configurarAvisoLimite(correoDesdeEntorno(process.env));
const procesar = crearProcesador({
  bd: prisma,
  redis,
  demoraMs: Number(process.env.SIMULADO_DEMORA_MS ?? 2000),
  modo: process.env.PROVEEDORES_MODO ?? 'simulado',
});

// Material del cliente (HU-0304): texto por página con OCR para las escaneadas.
const almacen = new Almacen();
const extraer = crearExtractor({ bd: prisma, redis, leer: (clave) => almacen.leer(clave), ocr: ocrTesseract });
// Video y audio del cliente (HU-0305): transcripción con marcas de tiempo.
const transcribir = crearTranscriptor({ bd: prisma, redis, leer: (clave) => almacen.leer(clave), medios: mediosFfmpeg, proveedor: transcriptorDesdeEntorno(process.env) });
// Generación de un proyecto (HU-0401): las 11 etapas en orden con el proveedor de texto del entorno.
// La etapa 6 (HU-0701) necesita la voz del entorno y el almacenamiento para guardar los audios.
// HU-2004 · Con Nano Banana Pro, las referencias del kit y la ilustración que se rehace van a fal como URL firmadas.
const ilustraciones = crearEtapaIlustraciones({
  generar: generadorImagenDesdeEntorno(process.env), subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime), urlFirmada: (clave) => almacen.urlDescarga(clave),
});
// SUP-458 · Eleven v4 no tiene velocidad de lectura: el ritmo de los cursos se aplica al audio con ffmpeg.
const sintetizar = conRitmo(sintetizadorDesdeEntorno(process.env), ritmoFfmpeg);
const vozEs = crearEtapaVoz({ sintetizar, subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime), enviar: correoDesdeEntorno(process.env) });
// La etapa 7 (HU-0702) lee cada audio y calcula su boca con Rhubarb (modo real) o por letras (simulado).
const boca = crearEtapaBoca({ calcular: calculadorBocasDesdeEntorno(process.env), leer: (clave) => almacen.leer(clave) });
// La etapa 8 (HU-0801) escribe un WebVTT por narración y lo guarda en el almacenamiento.
// HU-2008 · Con Eleven v4 siguen la voz palabra a palabra; el plan B transcribe el audio con Scribe v2 en fal (solo con FAL_KEY).
const subtitulos = crearEtapaSubtitulos({
  subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime),
  transcribir: async (clave, idioma) => transcribirScribe(await almacen.urlDescarga(clave), idioma, { cliente: clienteFalDesdeEntorno(process.env) }),
});
const generar = crearGenerador({
  bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()), ejecutores: { ...EJECUTORES, ILUSTRACIONES: ilustraciones, VOZ_ES: vozEs, BOCA: boca, SUBTITULOS: subtitulos, CONTROL_CALIDAD: controlCalidad,
    // SUP-461 · A pedido: el traductor de Idiomas y el exportador de Entrega (definidos más abajo; se llaman al correr).
    VERSION_EN: crearEtapaIngles({ traducir: (t) => traducir(t) }), PAQUETE: crearEtapaPaquete({ exportar: (t) => exportar(t) }) },
});
// La regeneración en cascada (HU-0503) corre las etapas 6, 7 y 8 de una sola pantalla, fuera de la generación.
const cascada = crearCascada({ bd: prisma, voz: vozEs, boca, subtitulos });
// Las propuestas de la IA (HU-0504) usan el mismo proveedor de texto que la generación.
const proponer = crearPropuestas({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// La corrección de la alineación (HU-1002, IA-17 v2) también.
const corregir = crearCorrecciones({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// El patrón de navegación recomendado o creado con IA (HU-1104, IA-14 v2).
const proponerPatron = crearPatrones({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// Las pausas del video propuestas desde la transcripción (HU-0903, IA-09 v2).
const proponerPausas = crearPausas({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// La animación con intención de una pantalla (HU-1819, IA-22).
const proponerAnimacion = crearAnimacion({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// Los gestos del personaje según la narración (HU-1825, IA-23).
const proponerGestos = crearGestos({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// El guion del video corto para redes (HU-1901, IA-24).
const proponerVideoCorto = crearVideoCorto({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
const traducir = crearTraductor({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// El control de calidad (HU-0505): reglas e IA-12 por lotes, con «✦ Revisar con IA» y en la etapa 10.
const revisarCalidad = crearRevisorCalidad({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// La exportación SCORM 1.2 (HU-1202) lee los recursos del almacenamiento y guarda el ZIP como recurso PAQUETE.
// HU-2009 · Las narraciones del paquete en MP3 mono de 64 kbps a -16 LUFS (ffmpeg en dos pasadas).
const exportar = crearExportador({ bd: prisma, redis, leer: (clave) => almacen.leer(clave), subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime), audioPaquete: audioPaqueteFfmpeg, imagenPaquete: imagenPaqueteSharp,
  // ADR-027 (fase 4, entrega 2) · La voz nueva de la historia narrada del video corto.
  historia: { sintetizar, calcularBocas: calculadorBocasDesdeEntorno(process.env) },
});
// El audio del cliente (HU-0704): la grabación como narración (cola voz) y la limpieza de ruido (cola media), con ffmpeg.
const grabacion = crearGrabacion({ bd: prisma, leer: (clave) => almacen.leer(clave), subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime), calcular: calculadorBocasDesdeEntorno(process.env) });
const limpiarAudio = crearLimpieza({ bd: prisma, leer: (clave) => almacen.leer(clave), subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime) });
// El kit propuesto desde un curso anterior o un manual de marca (HU-0206, IA-18 v2): lee el ZIP o el PDF sin ejecutar nada.
const extraerKit = crearExtraccionKit({ bd: prisma, redis, leer: (clave) => almacen.leer(clave), proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
// Los personajes propuestos desde el kit (HU-1827, IA-25), armados con piezas sobre la plantilla de Ana.
const proponerPersonajes = crearPersonajes({ bd: prisma, redis, proveedor: proveedorDesdeEntorno(process.env, () => proveedorSimulado()) });
const despachar = (trabajo: TrabajoEnCola) => {
  if (trabajo.data.tarea === TAREA_KIT && trabajo.data.kit) return extraerKit(trabajo);
  if (trabajo.data.tarea === TAREA_PERSONAJE && trabajo.data.personaje) return proponerPersonajes(trabajo);
  if (trabajo.data.tarea === TAREA_GRABACION && trabajo.data.grabacion) return grabacion(trabajo);
  if (trabajo.data.tarea === TAREA_LIMPIAR) return limpiarAudio(trabajo);
  if (trabajo.data.tarea === TAREA_EXPORTAR) return exportar(trabajo);
  if (trabajo.data.tarea === TAREA_EXTRAER) return extraer(trabajo);
  if (trabajo.data.tarea === TAREA_TRANSCRIBIR) return transcribir(trabajo);
  if (trabajo.data.tarea === TAREA_GENERAR) return generar(trabajo);
  if (trabajo.data.tarea === TAREA_CASCADA) return cascada(trabajo);
  if (trabajo.data.tarea === TAREA_PROPUESTA) return proponer(trabajo);
  if (trabajo.data.tarea === TAREA_CORRECCION && trabajo.data.propuesta) return corregir(trabajo);
  if (trabajo.data.tarea === TAREA_PATRON && trabajo.data.propuesta) return proponerPatron(trabajo);
  if (trabajo.data.tarea === TAREA_PAUSAS && trabajo.data.propuesta?.tipo === 'pausas-video') return proponerPausas(trabajo);
  if (trabajo.data.tarea === TAREA_ANIMACION && trabajo.data.propuesta?.tipo === TIPO_ANIMACION) return proponerAnimacion(trabajo);
  if (trabajo.data.tarea === TAREA_GESTOS && trabajo.data.propuesta?.tipo === TIPO_GESTOS) return proponerGestos(trabajo);
  if (trabajo.data.tarea === TAREA_VIDEO_CORTO && trabajo.data.propuesta?.tipo === TIPO_VIDEO_CORTO) return proponerVideoCorto(trabajo);
  if (trabajo.data.tarea === TAREA_TRADUCIR && trabajo.data.traduccion) return traducir(trabajo);
  if (trabajo.data.tarea === TAREA_CALIDAD && trabajo.data.calidad) return revisarCalidad(trabajo);
  return procesar(trabajo);
};

const trabajadores = COLAS.map(
  (cola) =>
    new Worker<DatosTrabajo>(cola, despachar, {
      connection: opcionesRedis(),
      prefix: prefijoColas(),
      concurrency: Number(process.env.WORKER_CONCURRENCIA ?? 2),
    }),
);

// Mantenimiento: borrado diario de documentos del cliente vencidos (HU-1404) y copia de seguridad diaria con su purga
// de 14 días (HU-1403). Fuera de COLAS: no son trabajos de IA. El worker procesa uno a la vez.
const mantenimiento = new Queue(COLA_MANTENIMIENTO, { connection: opcionesRedis(), prefix: prefijoColas() });
await mantenimiento.upsertJobScheduler(TAREA_BORRADO, { pattern: PATRON_BORRADO, tz: 'America/Lima' }, { name: TAREA_BORRADO });
await mantenimiento.upsertJobScheduler(TAREA_RESPALDO, { pattern: PATRON_RESPALDO, tz: 'America/Lima' }, { name: TAREA_RESPALDO, data: { origen: 'programado' } });
// HU-1502 · Cada 30 s publica las páginas del sitio programadas que ya llegaron a su hora (CP-111).
await mantenimiento.upsertJobScheduler(TAREA_PUBLICAR_PAGINAS, { every: CADA_PUBLICAR_PAGINAS_MS }, { name: TAREA_PUBLICAR_PAGINAS });
// HU-1508 · Encola el pre-render de una versión del sitio (un trabajo por versión).
const encolarPrerender = (numero: number) =>
  mantenimiento.add(TAREA_PRERENDER, { numero } satisfies DatosPrerender, { jobId: idPrerender(numero), removeOnComplete: true, removeOnFail: 100 });
// HU-1511 · Cada minuto revisa si toca leer WordPress (según la frecuencia elegida); si algo cambió, re-renderiza.
await mantenimiento.upsertJobScheduler(TAREA_BLOG, { every: CADA_BLOG_MS }, { name: TAREA_BLOG, data: {} satisfies DatosBlog });
// SUP-365 · Cada hora marca las pruebas vencidas y envía los recordatorios a 3 días y a 1 día.
await mantenimiento.upsertJobScheduler(TAREA_PRUEBAS, { every: CADA_PRUEBAS_MS }, { name: TAREA_PRUEBAS });
// HU-1712 · Cada 10 minutos consulta en el OSE real el estado de los comprobantes pendientes.
await mantenimiento.upsertJobScheduler(TAREA_CONSULTAR_COMPROBANTES, { every: CADA_CONSULTAR_COMPROBANTES_MS }, { name: TAREA_CONSULTAR_COMPROBANTES });
const depsComprobantes: DependenciasComprobantes = {
  // HU-1801 · Se arman en cada uso: el MIFACT_TOKEN guardado en Configuración › Llaves vale sin reiniciar.
  get proveedores() { return proveedoresOseDesdeEntorno(process.env); },
  subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime), enviar: correoDesdeEntorno(process.env),
};
// Al arrancar, la última versión que no quedó lista (anterior a la HU-1508 o con un trabajo perdido) se pre-renderiza.
const pendiente = await versionPendienteDePrerender(prisma);
if (pendiente !== null) await encolarPrerender(pendiente);
const mantenedor = new Worker(
  COLA_MANTENIMIENTO,
  async (job) => {
    if (job.name === TAREA_RESPALDO) return respaldar(job.data as DatosRespaldo);
    if (job.name === TAREA_PRERENDER) {
      const r = await prerenderizarVersion(prisma, almacen, (job.data as DatosPrerender).numero);
      if (r.estado === 'error') console.error(`[${COLA_MANTENIMIENTO}] el pre-render de la versión ${r.numero} falló: ${r.error}`);
      else if (r.estado === 'listo') console.log(`Sitio: versión ${r.numero} pre-renderizada (${r.archivos} archivos)${r.puntero ? ', ahora se sirve' : ''}`);
      return r;
    }
    if (job.name === TAREA_BLOG) {
      const r = await sincronizarBlog(prisma, almacen, job.data as DatosBlog);
      if (r.estado === 'error') console.error(`[${COLA_MANTENIMIENTO}] el blog no se pudo sincronizar: ${r.error}`);
      if (r.cambios) {
        const v = await ultimaVersion(prisma);
        if (v) await mantenimiento.add(TAREA_PRERENDER, { numero: v.numero } satisfies DatosPrerender, { jobId: idRehacerPrerender(v.numero), removeOnComplete: true, removeOnFail: 100 });
      }
      return r;
    }
    if (job.name === TAREA_PRUEBAS) {
      const r = await revisarPruebas(prisma, depsComprobantes.enviar);
      if (r.vencidas || r.avisos) console.log(`Pruebas: ${r.vencidas} vencidas y ${r.avisos} recordatorios enviados`);
      for (const e of r.errores) console.error(`[${COLA_MANTENIMIENTO}] el recordatorio de la prueba ${e}`);
      return r;
    }
    if (job.name === TAREA_CONSULTAR_COMPROBANTES) {
      const r = await consultarPendientes(prisma, depsComprobantes);
      if (r.resueltos) console.log(`Comprobantes: ${r.resueltos} de ${r.consultados} pendientes ya tienen respuesta de SUNAT`);
      for (const e of r.errores) console.error(`[${COLA_MANTENIMIENTO}] la consulta del comprobante ${e}`);
      return r;
    }
    if (job.name === TAREA_PUBLICAR_PAGINAS) {
      // HU-1505 · En producción no publica mientras haya datos ficticios visibles (RN-16-3).
      const ids = await publicarProgramadas(prisma, new Date(), entornoSitio(process.env.SITIO_ENTORNO));
      if (ids.length) {
        console.log(`Publicadas ${ids.length} páginas programadas del sitio`);
        const v = await ultimaVersion(prisma);
        if (v) await encolarPrerender(v.numero);
      }
      return { publicadas: ids.length };
    }
    const r = await borrarDocumentosVencidos(prisma, almacen);
    if (r.documentos > 0) console.log(`Borrados ${r.documentos} documentos vencidos de ${r.proyectos} proyectos`);
    // SUP-237 · Los leads sin actividad tras la retención se borran y las citas de esa antigüedad se anonimizan.
    const leads = await borrarLeadsVencidos(prisma);
    if (leads.leads || leads.citas) console.log(`Borrados ${leads.leads} leads y anonimizadas ${leads.citas} citas por retención`);
    return { ...r, leads };
  },
  // Dos a la vez: una copia de seguridad larga no debe atrasar la publicación programada (CP-111: antes del minuto).
  { connection: opcionesRedis(), prefix: prefijoColas(), concurrency: 2 },
);
mantenedor.on('failed', (job, err) => console.error(`[${COLA_MANTENIMIENTO}] ${job?.name ?? 'tarea'} falló: ${err.message}`));
// HU-1602 · Envío de los leads a los CRM y al webhook firmado, con 3 reintentos de espera creciente (CP-129).
const crm = crearTrabajadorCrm(prisma, { connection: opcionesRedis(), prefix: prefijoColas() });
crm.on('failed', (job, err) => console.error(`[${COLA_CRM}] el envío ${job?.data.envioId} no entró (intento ${job?.attemptsMade ?? '?'}): ${err.message}`));
// HU-1605 · Invitación, recordatorios (24 h y 1 h) y cancelación de las demos, con reintentos si falla el SMTP (CP-136).
const agenda = crearTrabajadorAgenda(prisma, correoDesdeEntorno(process.env), { sitioUrl: opcionesRenderDesdeEnv().sitioUrl, connection: opcionesRedis(), prefix: prefijoColas() });
agenda.on('failed', (job, err) => console.error(`[${COLA_AGENDA}] el aviso ${job?.data.aviso} de la cita ${job?.data.citaId} no salió (intento ${job?.attemptsMade ?? '?'}): ${err.message}`));
// HU-1703 · El correo de bienvenida de una suscripción pagada, con reintentos si falla el SMTP (CP-143).
// HU-1708 · …y la cobranza: la tarea periódica `renovar-suscripciones` y el comprobante de cada renovación cobrada.
const colaComprobantes = new Queue<DatosComprobante>(COLA_COMPROBANTES, { connection: opcionesRedis(), prefix: prefijoColas() });
const suscripciones = crearTrabajadorSuscripciones(prisma, correoDesdeEntorno(process.env), {
  connection: opcionesRedis(), prefix: prefijoColas(), encolarComprobante: (cobroId) => colaComprobantes.add(TAREA_EMITIR_COMPROBANTE, { cobroId }, opcionesTareaComprobante(cobroId)),
});
const colaSuscripciones = new Queue(COLA_SUSCRIPCIONES, { connection: opcionesRedis(), prefix: prefijoColas() });
await colaSuscripciones.upsertJobScheduler(TAREA_RENOVAR_SUSCRIPCIONES, { every: CADA_RENOVAR_MS }, { name: TAREA_RENOVAR_SUSCRIPCIONES, data: {} });
// HU-1706 · En la misma cola, el vencimiento de las suscripciones canceladas al fin del período.
suscripciones.on('failed', (job, err) => console.error(`[${COLA_SUSCRIPCIONES}] ${job?.name === TAREA_RENOVAR_SUSCRIPCIONES ? 'la cobranza periódica' : job && 'renovacionId' in job.data ? `el intento de la renovación ${job.data.renovacionId}` : job && 'suscripcionId' in job.data ? `el vencimiento de la suscripción ${job.data.suscripcionId}` : `la bienvenida de la solicitud ${job && 'solicitudId' in job.data ? job.data.solicitudId : '?'}`} falló (intento ${job?.attemptsMade ?? '?'}): ${err.message}`));
// HU-1707 · El comprobante SUNAT de cada cobro (y la nota de crédito de su reembolso) con el OSE elegido (DA-09).
const comprobantes = crearTrabajadorComprobantes(prisma, depsComprobantes, { connection: opcionesRedis(), prefix: prefijoColas() });
comprobantes.on('failed', (job, err) => console.error(`[${COLA_COMPROBANTES}] el comprobante ${job?.data.tipo ?? ''} del cobro ${job?.data.cobroId ?? '?'} falló (intento ${job?.attemptsMade ?? '?'}): ${err.message}`));

// HU-2002 (ADR-025) · Peticiones a fal: el resultado del webhook (lo encola la API), la consulta de respaldo cada minuto
// y los reenvíos tras un error temporal. Sin FAL_KEY, el cliente simulado completa al instante.
const colaFal = new Queue(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
const depsFal: DependenciasFal = {
  // HU-1801 · Se arma en cada uso: la FAL_KEY guardada en Configuración › Llaves vale sin reiniciar el worker.
  get cliente() { return clienteFalDesdeEntorno(process.env); },
  subir: (clave, cuerpo, mime) => almacen.subir(clave, cuerpo, mime),
  webhookUrl: process.env.FAL_WEBHOOK_URL || undefined,
  programarReenvio: async (peticionId, esperaMs) => void (await colaFal.add(TAREA_FAL_REENVIAR, { peticionId }, { delay: esperaMs, jobId: `fal-reenviar-${peticionId}-${Date.now()}`, removeOnComplete: { age: 24 * 3600 } })),
  // HU-2010 · Las piezas de la biblioteca de música y efectos.
  // HU-2013 · Las tomas de la ficha del personaje del cliente.
  // HU-2015 · Los clips hablados del personaje (si Pro falla, Standard).
  // HU-2016 · La voz diseñada y su prueba en Eleven v4.
  alCompletar: { [ETAPA_BIBLIOTECA_AUDIO]: alCompletarPieza, [ETAPA_FICHA_PERSONAJE]: crearAlCompletarToma(almacen, () => ({ ...depsFal, cliente: depsFal.cliente, urlFirmada: (clave) => almacen.urlDescarga(clave) })), [ETAPA_ESCENA_IA]: alCompletarEscenaIa, [ETAPA_AVATAR_HABLADO]: crearAlCompletarClip(almacen),
    [ETAPA_VOZ_DISENADA]: crearAlCompletarVoz(() => depsFal), [ETAPA_VOZ_DISENADA_PRUEBA]: alCompletarPruebaVoz },
  alFallar: { [ETAPA_BIBLIOTECA_AUDIO]: alFallarPieza, [ETAPA_FICHA_PERSONAJE]: alFallarToma, [ETAPA_ESCENA_IA]: alFallarEscenaIa, [ETAPA_AVATAR_HABLADO]: crearAlFallarClip(() => ({ ...depsFal, cliente: depsFal.cliente, urlFirmada: (clave) => almacen.urlDescarga(clave) })),
    [ETAPA_VOZ_DISENADA]: alFallarVoz, [ETAPA_VOZ_DISENADA_PRUEBA]: alFallarPruebaVoz },
};
await colaFal.upsertJobScheduler(TAREA_FAL_REVISAR, { every: CADA_FAL_REVISAR_MS }, { name: TAREA_FAL_REVISAR, data: {} });
// HU-2003 · Tarifas de fal cada día y conciliación con su uso cada lunes (sin FAL_KEY, quedan las de referencia).
await colaFal.upsertJobScheduler(TAREA_FAL_TARIFAS, { pattern: PATRON_FAL_TARIFAS, tz: 'America/Lima' }, { name: TAREA_FAL_TARIFAS, data: {} });
await colaFal.upsertJobScheduler(TAREA_FAL_CONCILIAR, { pattern: PATRON_FAL_CONCILIAR, tz: 'America/Lima' }, { name: TAREA_FAL_CONCILIAR, data: {} });
const correoFal = correoDesdeEntorno(process.env);
const trabajadorFal = crearTrabajadorFal(prisma, depsFal, {
  connection: opcionesRedis(), prefix: prefijoColas(),
  get tarifas() { return dependenciasTarifasDesdeEntorno(process.env, correoFal); },
  otras: {
    [TAREA_FAL_PIEZA_AUDIO]: (datos) => generarPiezaAudio(prisma, depsFal, (datos as DatosFalPiezaAudio).piezaId),
    [TAREA_FAL_FICHA_PERSONAJE]: (datos) => generarFicha(prisma, { ...depsFal, cliente: depsFal.cliente, urlFirmada: (clave) => almacen.urlDescarga(clave) }, (datos as DatosFalFichaPersonaje).fichaId),
    [TAREA_FAL_ESCENA_IA]: (datos) => generarEscenaIa(prisma, { ...depsFal, cliente: depsFal.cliente, urlFirmada: (clave) => almacen.urlDescarga(clave) }, (datos as DatosFalEscenaIa).escenaId),
    [TAREA_FAL_CLIP_AVATAR]: (datos) => generarClip(prisma, { ...depsFal, cliente: depsFal.cliente, urlFirmada: (clave) => almacen.urlDescarga(clave) }, (datos as DatosFalClipAvatar).clipId),
    [TAREA_MOVIMIENTO]: (datos) => generarMovimiento(prisma, { generar: generadorMovimientoDesdeEntorno(process.env), almacen }, (datos as DatosMovimiento).movimientoId),
    [TAREA_FAL_VOZ_DISENADA]: (datos) => generarVoz(prisma, depsFal, (datos as DatosFalVozDisenada).vozId),
  },
});
trabajadorFal.on('failed', (job, err) => console.error(`[${COLA_FAL}] ${job?.name ?? 'tarea'} falló: ${err.message}`));

async function respaldar(datos: DatosRespaldo) {
  const r = await crearRespaldo({
    prisma, almacen, databaseUrl: process.env.DATABASE_URL ?? '', bucketRespaldos: bucketRespaldosDesdeEnv(),
    origen: datos.origen ?? 'programado', solicitadoPorId: datos.solicitadoPorId ?? null,
  });
  if (r.estado === 'FALLIDO') console.error(`[${COLA_MANTENIMIENTO}] la copia de seguridad falló: ${r.error}`);
  else console.log(`Copia de seguridad ${r.ubicacion} lista: ${r.objetos} objetos, ${r.tamanoBytes} bytes`);
  const p = await purgarRespaldos({ prisma, almacen, bucketRespaldos: bucketRespaldosDesdeEnv() });
  if (p.carpetas) console.log(`Purgadas ${p.carpetas} copias de más de 14 días`);
  return { id: r.id, estado: r.estado };
}

for (const t of trabajadores) {
  t.on('failed', (job, err) => console.error(`[${t.name}] trabajo ${job?.data.trabajoId} falló: ${err.message}`));
}
console.log(`Worker escuchando las colas ${[...COLAS, COLA_MANTENIMIENTO, COLA_CRM, COLA_AGENDA, COLA_SUSCRIPCIONES, COLA_FAL].join(', ')} en ${opcionesRedis().host}:${opcionesRedis().port}`);

async function cerrar() {
  clearInterval(relojLlaves);
  await Promise.all([...trabajadores.map((t) => t.close()), mantenedor.close(), mantenimiento.close(), crm.close(), agenda.close(), suscripciones.close(), comprobantes.close(), colaComprobantes.close(), colaSuscripciones.close()]);
  await cerrarOcr();
  redis.disconnect();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);
