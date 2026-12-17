// HU-1202 · Cola `export`, tarea EXPORTAR: arma el paquete SCORM 1.2 de una Exportacion que creó la API. Lee la versión
// del curso ligada a la exportación (RN-12-4), los archivos de sus recursos desde el almacenamiento y el kit del cliente;
// arma el ZIP con @aptio/exporters y lo guarda cifrado como recurso PAQUETE. El informe lista los recursos que faltan
// (advertencias, no bloquean). Si algo falla, la exportación queda en ERROR con el motivo.
// HU-1203 · Con formato HTML arma la carpeta autocontenida (sin manifiesto ni LMS) y la nombra `<proyecto>-html-v<n>.zip`.
// HU-1406 · Los créditos de IA salen de la procedencia de los recursos que lleva el paquete y del nombre de la
// organización que los revisó; el paquete mismo se registra con proveedor `aptio` (REQ-062, SUP-64).
// HU-0804 · Con `modoIdioma: 'mismo-paquete'` el paquete lleva español e inglés; los créditos van en español e incluyen
// los recursos de los dos idiomas.
// HU-1205 · Con formato KIT_GAMIFICACION arma el kit para el LMS del cliente (insignias SVG y PNG, plan y guía del LMS de
// `perfilLms`) con la paleta, la tipografía y el logo del kit de marca, y lo nombra `<proyecto>-kit-<lms>-v<n>.zip`.
// HU-1815 · Con formato SCORM12_DINAMICO publica el curso en el servidor (PublicacionDinamica, mismo token en cada
// publicación) y guarda el envoltorio que se sube al LMS: `<proyecto>-scorm12-dinamico-v<n>.zip`.
// HU-1816 · Con formato VIDEO arma el MP4 narrado desde los mismos archivos del paquete HTML (una captura por pantalla,
// su voz y los subtítulos, ADR-023) y lo guarda como `<proyecto>-video-v<n>.mp4`. No llama a ninguna IA.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { type EventoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import {
  armarContenido, armarCreditos, codigoReproductor, construirEnvoltorio, type ContenidoPaquete, construirHtml, construirKitGamificacion, construirScorm12, type EntradaScorm12, fuentesDelKit, LMS_KIT, type LmsKit,
  MIME_VIDEO, urlApiPublica, urlServidorDinamico,
} from '@aptio/exporters';
import { modoPersonajeDe, modoPersonajeEfectivo } from '@aptio/schema/modo-personaje';
import { animacionLista, cuadrosDeTomas } from '@aptio/schema/personaje-animado';
import { escenasDe } from '@aptio/schema/escenas-kit';
import { idsDescargables } from '@aptio/schema/descargables';
import type { CursoReproductor, KitReproductor } from '@aptio/player';
import type { Redis } from 'ioredis';
import { pngDesdeSvg } from './insignias.js';
import { conProcedencia, procedenciaPaquete } from './procedencia.js';
import type { TrabajoEnCola } from './procesar.js';
import { construirVideo, efectosDelVideo, type MezclaVideo, type OpcionesVideo, type VideoArmado } from './video.js';
import { NOMBRE_USO, type UsoEfecto } from '@aptio/schema/biblioteca-audio';
import { type CursoDoc } from '@aptio/schema/revision';
import { erroresGuionCorto, type Relacion, relacionEnNombre } from '@aptio/schema/video-corto';
import { AUDIO_PAQUETE, VERSION_AUDIO_PAQUETE } from './extraer/audio-paquete.js';
import { type DependenciasHistoria, narrarHistoria } from './video-historia.js';
import { claveImagenPaquete, comoWebp, convierteImagen } from './imagen-paquete.js';

export const MIME_ZIP = 'application/zip';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DependenciasExportar {
  bd: PrismaClient;
  redis: Redis;
  leer: (clave: string) => Promise<Uint8Array>;
  subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void>;
  /** El reproductor empaquetado; por defecto se arma una vez por proceso. */
  reproductor?: () => Promise<string>;
  /** HU-1205 · SVG → PNG de las insignias; por defecto, @resvg/resvg-js. */
  png?: (svg: string, lado: number) => Uint8Array | Promise<Uint8Array>;
  /** HU-1815 · La URL pública de la API que el envoltorio del SCORM dinámico llama; por defecto, `urlApiPublica()`. */
  api?: string;
  /** HU-1816 · Arma el MP4 desde el contenido del paquete HTML; por defecto, Chromium y ffmpeg (`construirVideo`). */
  video?: (contenido: ContenidoPaquete, progreso: (fraccion: number) => Promise<void>, corto?: OpcionesVideo['corto'], mezcla?: MezclaVideo) => Promise<VideoArmado>;
  /**
   * HU-2009 · La narración para el paquete (MP3 mono de 64 kbps a -16 LUFS; en el worker, `audioPaqueteFfmpeg`). Se hace
   * una vez por audio y queda guardada junto al original. Sin él, el audio va tal cual (pruebas).
   */
  audioPaquete?: (original: Uint8Array) => Promise<{ datos: Uint8Array; lufsOriginal: number | null }>;
  /**
   * ADR-027 (fase 4, entrega 2) · La voz y la boca para la historia narrada del video corto. Sin ella, un guion con
   * `voz: 'historia'` termina en error con el motivo.
   */
  historia?: DependenciasHistoria;
  /**
   * Piloto LOTO · La copia liviana de una imagen grande para el paquete (WebP de hasta 1920 px; en el worker,
   * `imagenPaqueteSharp`), o null para dejar la original. Sin ella, las imágenes van tal cual (pruebas).
   */
  imagenPaquete?: (original: Uint8Array) => Promise<Uint8Array | null>;
}

/** HU-2009 · Dónde queda guardada la narración del paquete, junto al original. */
export const claveAudioPaquete = (claveS3: string) => `${claveS3}.paquete-v${VERSION_AUDIO_PAQUETE}.mp3`;
const comoMp3 = (nombre: string) => nombre.replace(/\.[A-Za-z0-9]{1,5}$/, '') + '.mp3';

/** HU-1815 · Los recursos que el reproductor recibe como texto dentro de los datos: SVG del personaje y WebVTT. */
const esTextoEnDatos = (f: { tipo: string; mime: string; nombre: string }) =>
  f.mime === 'image/svg+xml' || f.mime === 'text/vtt' || f.tipo === 'SUBTITULO' || /\.(svg|vtt)$/i.test(f.nombre);

/**
 * Nombre del archivo que se descarga, sin tildes ni espacios: `<proyecto>-scorm12-v<versión>.zip`,
 * `<proyecto>-html-v<versión>.zip` o, con el kit de gamificación, `<proyecto>-kit-<lms>-v<versión>.zip`. El video narrado
 * (HU-1816) no es un ZIP: `<proyecto>-video-v<versión>.mp4`; el video corto (HU-1901) lleva su formato: `<proyecto>-corto-9x16-v<versión>.mp4`.
 */
export function nombrePaquete(proyecto: string, version: number, formato: string = 'SCORM12', lms = 'generico', relacion?: Relacion): string {
  const base = proyecto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'curso';
  if (formato === 'VIDEO') return `${base}-video-v${version}.mp4`;
  if (formato === 'VIDEO_CORTO') return `${base}-corto-${relacionEnNombre(relacion ?? '9:16')}-v${version}.mp4`;
  const tipo = formato === 'HTML' ? 'html' : formato === 'KIT_GAMIFICACION' ? `kit-${lms}` : formato === 'SCORM12_DINAMICO' ? 'scorm12-dinamico' : 'scorm12';
  return `${base}-${tipo}-v${version}.zip`;
}

const esLmsKit = (x: string): x is LmsKit => (LMS_KIT as readonly string[]).includes(x);

const videoPorDefecto: NonNullable<DependenciasExportar['video']> = (contenido, progreso, corto, mezcla) => construirVideo(contenido, { progreso, ...(corto ? { corto } : {}), ...(mezcla ? { mezcla } : {}) });

export function crearExportador({ bd, redis, leer, subir, reproductor = codigoReproductor, png = pngDesdeSvg, api = urlApiPublica(), video = videoPorDefecto, audioPaquete, historia, imagenPaquete }: DependenciasExportar) {
  return async function exportar(trabajo: TrabajoEnCola): Promise<{ recursoId: string }> {
    const { trabajoId: exportacionId, organizacionId, tarea } = trabajo.data;
    const emitir = (estado: EventoTrabajo['estado'], progreso: number, mensaje?: string) =>
      publicarEvento(redis, { tipo: 'estado', trabajoId: exportacionId, organizacionId, cola: 'export', tarea, estado, progreso, ...(mensaje ? { mensaje } : {}), en: new Date().toISOString() });

    // Siempre con la organización del trabajo: nunca se exporta el curso de otra.
    const exp = await bd.exportacion.findFirst({
      where: { id: exportacionId, organizacionId },
      include: { curso: { include: { proyecto: { include: { cliente: { include: { kit: true } } } } } } },
    });
    if (!exp) throw new Error(`La exportación ${exportacionId} no existe en la organización`);
    try {
      await bd.exportacion.update({ where: { id: exp.id }, data: { estado: 'EN_CURSO' } });
      await emitir('EN_CURSO', 0);

      const version = await bd.cursoVersion.findUnique({ where: { cursoId_version: { cursoId: exp.cursoId, version: exp.versionCurso } } });
      const documento = version?.documento ?? (exp.curso.version === exp.versionCurso ? exp.curso.documento : null);
      if (!documento) throw new Error(`No se encontró la versión ${exp.versionCurso} del curso`);
      const curso = documento as unknown as CursoReproductor;
      if (exp.formato === 'KIT_GAMIFICACION') {
        // HU-1205 · Kit de gamificación: insignias con la marca del cliente, plan y guía del LMS elegido.
        const proyecto = exp.curso.proyecto;
        const k = proyecto.cliente.kit;
        let logo: { datos: Uint8Array; mime: string } | null = null;
        if (k?.logoRecursoId) {
          const r = await bd.recurso.findFirst({ where: { id: k.logoRecursoId, organizacionId }, select: { claveS3: true, mime: true } });
          if (r) logo = { datos: await leer(r.claveS3), mime: r.mime };
        }
        const lms = esLmsKit(exp.perfilLms) ? exp.perfilLms : 'generico';
        const idioma = exp.modoIdioma === 'mismo-paquete' ? 'ambos' : curso.idiomas[0] === 'en' ? 'en' : 'es';
        const organizacion = await bd.organizacion.findUnique({ where: { id: organizacionId }, select: { nombre: true } });
        await emitir('EN_CURSO', 30);
        const kitArmado = await construirKitGamificacion({
          curso, lms, idioma, png, proyecto: proyecto.nombre, organizacion: organizacion?.nombre ?? '',
          marca: { nombreCliente: proyecto.cliente.nombre, paleta: (k?.paleta ?? null) as Record<string, string> | null, tipografias: (k?.tipografias ?? null) as { titulos?: string } | null, logo },
        });
        const recursoId = randomUUID();
        const claveS3 = `org/${organizacionId}/${proyecto.clienteId}/${recursoId}`;
        await subir(claveS3, kitArmado.zip, MIME_ZIP);
        const informe = { errores: [] as string[], advertencias: kitArmado.advertencias, idioma, lms, insignias: kitArmado.plan.insignias.length, archivos: kitArmado.archivos.length };
        await bd.$transaction([
          bd.recurso.create({
            data: conProcedencia({
              id: recursoId, organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id, tipo: 'PAQUETE', origen: 'GENERADO',
              claveS3, mime: MIME_ZIP, bytes: BigInt(kitArmado.zip.byteLength), hash: createHash('sha256').update(kitArmado.zip).digest('hex'),
              nombre: nombrePaquete(proyecto.nombre, exp.versionCurso, exp.formato, lms), ...procedenciaPaquete(exp.formato),
            }),
          }),
          bd.exportacion.update({ where: { id: exp.id }, data: { estado: 'COMPLETADO', bytes: BigInt(kitArmado.zip.byteLength), informe: informe as Prisma.InputJsonValue, recursoId, motivo: null } }),
        ]);
        await emitir('COMPLETADO', 100);
        return { recursoId };
      }

      /**
       * HU-1815 · Publica el curso para el SCORM dinámico (una publicación por curso y modo de idioma, con el mismo token
       * en cada publicación) y guarda el envoltorio como recurso PAQUETE. El envoltorio no cambia al volver a publicar.
       */
      const publicarDinamico = async (comun: EntradaScorm12, filas: { id: string; claveS3: string }[]) => {
        const proyecto = exp.curso.proyecto;
        const contenido = armarContenido({ ...comun, incluirDiagnostico: exp.incluirDiagnostico }, { fuentes: fuentesDelKit(comun.kit).familias.length > 0 });
        const claves = new Map(filas.map((f) => [f.id, f.claveS3]));
        const rutas = contenido.datos.rutas as Record<string, string>;
        const recursosPublicados = Object.fromEntries(Object.entries(rutas).map(([id, ruta]) => [ruta, claves.get(id)!]));
        const previa = await bd.publicacionDinamica.findUnique({ where: { cursoId_modoIdioma: { cursoId: exp.cursoId, modoIdioma: exp.modoIdioma } } });
        const token = previa?.token ?? randomBytes(32).toString('base64url');
        const sumativa = curso.seguimiento.criterioCompletado === 'sumativa';
        const envoltorio = await construirEnvoltorio({
          cursoId: curso.id, titulo: contenido.titulo, idioma: contenido.idioma, masteryscore: sumativa ? curso.seguimiento.notaMinima : null, servidor: urlServidorDinamico(token, api),
        });
        const recursoId = randomUUID();
        const claveS3 = `org/${organizacionId}/${proyecto.clienteId}/${recursoId}`;
        await subir(claveS3, envoltorio.zip, MIME_ZIP);
        const nombres = new Map(curso.recursos.map((r) => [r.id, r.nombre]));
        const informe = {
          errores: [] as string[],
          advertencias: contenido.faltantes.map((id) => `Falta el archivo de «${nombres.get(id) ?? id}»: el curso muestra su texto alternativo.`),
          recursosFaltantes: contenido.faltantes,
          idioma: contenido.idioma,
          idiomas: contenido.idiomas,
          archivos: envoltorio.archivos.length,
          servidor: urlServidorDinamico(token, api),
        };
        const publicacion = { versionCurso: exp.versionCurso, exportacionId: exp.id, datos: contenido.datos as Prisma.InputJsonValue, recursos: recursosPublicados, activa: true };
        await bd.$transaction([
          bd.publicacionDinamica.upsert({
            where: { cursoId_modoIdioma: { cursoId: exp.cursoId, modoIdioma: exp.modoIdioma } },
            create: { organizacionId, cursoId: exp.cursoId, modoIdioma: exp.modoIdioma, token, ...publicacion },
            update: publicacion,
          }),
          bd.recurso.create({
            data: conProcedencia({
              id: recursoId, organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id, tipo: 'PAQUETE', origen: 'GENERADO',
              claveS3, mime: MIME_ZIP, bytes: BigInt(envoltorio.zip.byteLength), hash: createHash('sha256').update(envoltorio.zip).digest('hex'),
              nombre: nombrePaquete(proyecto.nombre, exp.versionCurso, exp.formato), ...procedenciaPaquete(exp.formato),
            }),
          }),
          bd.exportacion.update({ where: { id: exp.id }, data: { estado: 'COMPLETADO', bytes: BigInt(envoltorio.zip.byteLength), informe: informe as Prisma.InputJsonValue, recursoId, motivo: null } }),
        ]);
        await emitir('COMPLETADO', 100);
        return { recursoId };
      };

      /**
       * HU-1816 · El video narrado: los archivos del paquete HTML (sin diagnóstico) pasan por el navegador y ffmpeg, y el
       * MP4 se guarda como recurso PAQUETE. El informe dice la duración, las pantallas y lo que se ve distinto que en el SCORM.
       */
      const guardarVideo = async (entrada: EntradaScorm12) => {
        const proyecto = exp.curso.proyecto;
        let comun = entrada;
        let contenido = armarContenido({ ...comun, incluirDiagnostico: false });
        // HU-1901 · El video corto: el guion revisado se vuelve a validar contra la versión exportada del curso.
        const corto = exp.formato === 'VIDEO_CORTO' ? exp.opciones as unknown as NonNullable<OpcionesVideo['corto']> | null : undefined;
        if (corto === null) throw new Error('La exportación no trae el guion del video corto');
        const idiomaVideo = contenido.idioma === 'en' ? 'en' as const : 'es' as const;
        let vozHistoria: { caracteres: number; costoUsd: number } | null = null;
        if (corto) {
          const errores = erroresGuionCorto(corto.guion, documento as unknown as CursoDoc, idiomaVideo);
          if (errores.length) throw new Error(`El guion del video corto no vale para esta versión del curso: ${errores[0]}`);
        }
        // ADR-027 (fase 4, entrega 2) · La historia narrada: cada pantalla del guion se dice con voz nueva antes de grabar.
        if (corto?.guion.voz === 'historia') {
          if (!historia) throw new Error('La voz nueva de la historia no está disponible en este entorno');
          await emitir('EN_CURSO', 52, 'Narrando la historia con voz nueva');
          const terminos = await bd.pronunciacionTermino.findMany({ where: { clienteId: proyecto.clienteId, idioma: idiomaVideo } });
          const narrada = await narrarHistoria(bd, historia, {
            organizacionId, proyectoId: proyecto.id, curso: comun.curso, guion: corto.guion, idioma: idiomaVideo,
            diccionario: terminos.map((t) => ({ idioma: idiomaVideo, escrito: t.escrito, pronunciado: t.pronunciado })),
          });
          comun = { ...comun, curso: narrada.curso, recursos: [...comun.recursos, ...narrada.recursos] };
          contenido = armarContenido({ ...comun, incluirDiagnostico: false });
          vozHistoria = { caracteres: narrada.caracteres, costoUsd: narrada.costoUsd };
        }
        // HU-2011 · La música elegida (una pista aprobada de la biblioteca) y los efectos aprobados que pide la plantilla.
        const avisosMezcla: string[] = [];
        const audioDe = async (pieza: { recursoId: string | null } | null): Promise<Uint8Array | null> => {
          const r = pieza?.recursoId ? await bd.recurso.findFirst({ where: { id: pieza.recursoId, organizacionId }, select: { claveS3: true } }) : null;
          return r ? await leer(r.claveS3).catch(() => null) : null;
        };
        const pedida = (exp.opciones as { musica?: { piezaId?: string | null } } | null)?.musica?.piezaId ?? null;
        const pista = pedida ? await bd.piezaAudio.findFirst({ where: { id: pedida, organizacionId, tipo: 'MUSICA', estado: 'APROBADA' } }) : null;
        const musica = await audioDe(pista);
        if (pedida && !musica) avisosMezcla.push('La música elegida ya no está aprobada o no se pudo leer: el video va sin música.');
        const efectoDe = async (uso: UsoEfecto | null) => {
          if (!uso) return null;
          const datos = await audioDe(await bd.piezaAudio.findFirst({ where: { organizacionId, tipo: 'EFECTO', uso, estado: 'APROBADA' }, orderBy: { aprobadaEn: 'desc' } }));
          if (!datos) avisosMezcla.push(`La biblioteca no tiene un efecto «${NOMBRE_USO[uso]}» aprobado: el video va sin ese efecto.`);
          return datos;
        };
        const pide = efectosDelVideo(corto ?? undefined);
        const mezcla: MezclaVideo = { musica, efectos: { transicion: await efectoDe(pide.transicion), tarjeta: await efectoDe(pide.tarjeta) } };
        const armado = await video(contenido, (f) => emitir('EN_CURSO', 50 + Math.round(f * 45)), corto, mezcla);
        const recursoId = randomUUID();
        const claveS3 = `org/${organizacionId}/${proyecto.clienteId}/${recursoId}`;
        await subir(claveS3, armado.mp4, MIME_VIDEO);
        const nombres = new Map(curso.recursos.map((r) => [r.id, r.nombre]));
        const informe = {
          errores: [] as string[],
          advertencias: [...contenido.faltantes.map((id) => `Falta el archivo de «${nombres.get(id) ?? id}»: el video muestra su texto alternativo.`), ...armado.advertencias, ...avisosMezcla],
          recursosFaltantes: contenido.faltantes,
          idioma: contenido.idioma,
          idiomas: contenido.idiomas,
          archivos: 1,
          duracionS: armado.plan.duracionS,
          pantallas: armado.plan.segmentos.filter((s) => !s.tarjeta).length,
          ...(corto ? { relacion: corto.relacion } : {}),
          // ADR-027 (fase 4, entrega 2) · Lo que costó la voz nueva de la historia.
          ...(vozHistoria ? { vozHistoria } : {}),
          // HU-2011 · El volumen final (null: silencio), la música y cuánto baja mientras se habla, y los efectos.
          audio: { lufs: armado.audio.lufs, picoDbtp: armado.audio.picoDbtp, musica: armado.audio.musica && pista ? pista.nombre : null, duckingDb: armado.audio.duckingDb, efectos: armado.audio.efectos },
        };
        await bd.$transaction([
          bd.recurso.create({
            data: conProcedencia({
              id: recursoId, organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id, tipo: 'PAQUETE', origen: 'GENERADO',
              claveS3, mime: MIME_VIDEO, bytes: BigInt(armado.mp4.byteLength), hash: createHash('sha256').update(armado.mp4).digest('hex'),
              nombre: nombrePaquete(proyecto.nombre, exp.versionCurso, exp.formato, 'generico', corto?.relacion), ...procedenciaPaquete(exp.formato),
            }),
          }),
          bd.exportacion.update({ where: { id: exp.id }, data: { estado: 'COMPLETADO', bytes: BigInt(armado.mp4.byteLength), informe: informe as Prisma.InputJsonValue, recursoId, motivo: null } }),
        ]);
        await emitir('COMPLETADO', 100);
        return { recursoId };
      };

      // Los recursos del curso son filas de Recurso (uuid); el material del cliente (documento) nunca va en el paquete.
      // ADR-028 · Las imágenes de las escenas del kit también van en el paquete.
      const escenasKit = escenasDe(exp.curso.proyecto.cliente.kit?.escenas);
      // Los documentos descargables para el alumno sí van.
      const descargables = idsDescargables(curso);
      // ADR-032 · Y los cuadros del personaje del cliente animado, si el kit lo usa y su ficha aprobada los tiene.
      const kitCliente = exp.curso.proyecto.cliente.kit;
      const fichaAprobada = (kitCliente?.personajeCliente as { fichaAprobada?: boolean } | null)?.fichaAprobada === true;
      const cuadrosKit = fichaAprobada && modoPersonajeDe(kitCliente?.modoPersonaje).modo === 'animado'
        ? cuadrosDeTomas(await bd.fichaPersonajeToma.findMany({ where: { ficha: { clienteId: exp.curso.proyecto.clienteId, estado: 'APROBADA' }, toma: { startsWith: 'anim_' } }, select: { toma: true, estado: true, recursoId: true } }))
        : {};
      const conAnimacion = animacionLista(cuadrosKit);
      const idsCuadros = conAnimacion ? Object.values(cuadrosKit) : [];
      const ids = [...curso.recursos.filter((r) => (r.tipo !== 'documento' || descargables.has(r.id)) && UUID.test(r.id)).map((r) => r.id), ...escenasKit.map((e) => e.recursoId).filter((id) => UUID.test(id)), ...idsCuadros];
      const filas = await bd.recurso.findMany({ where: { id: { in: ids }, organizacionId }, select: { id: true, nombre: true, claveS3: true, tipo: true, mime: true, proveedor: true, modelo: true, licencia: true } });
      // HU-1815 · El SCORM dinámico solo lee los SVG y los WebVTT, que van como texto en los datos; el resto lo sirve el
      // servidor desde el almacenamiento.
      const dinamico = exp.formato === 'SCORM12_DINAMICO';
      // HU-2009 · Las narraciones del paquete van en MP3 mono liviano y al mismo volumen. El video narrado no: su mezcla
      // se normaliza aparte (M5). Si un audio no se puede convertir, va el original y el informe lo dice.
      const conAudioPaquete = audioPaquete && exp.formato !== 'VIDEO' && exp.formato !== 'VIDEO_CORTO';
      const avisosAudio: string[] = [];
      const audioListo = new Map<string, { clave: string; nombre: string; datos: Uint8Array | null }>();
      const prepararAudio = async (f: { id: string; nombre: string; claveS3: string }, conDatos: boolean) => {
        const clave = claveAudioPaquete(f.claveS3);
        const guardado = await leer(clave).catch(() => null);
        if (guardado) return audioListo.set(f.id, { clave, nombre: comoMp3(f.nombre), datos: conDatos ? guardado : null });
        try {
          const r = await audioPaquete!(await leer(f.claveS3));
          await subir(clave, r.datos, 'audio/mpeg');
          audioListo.set(f.id, { clave, nombre: comoMp3(f.nombre), datos: conDatos ? r.datos : null });
        } catch (e) {
          avisosAudio.push(`La narración «${f.nombre}» va sin convertir a MP3 liviano: ${e instanceof Error ? e.message : String(e)}`);
        }
      };
      if (conAudioPaquete) {
        for (const f of filas.filter((x) => x.tipo === 'AUDIO')) await prepararAudio(f, !dinamico);
      }
      // Piloto LOTO · Las imágenes grandes (escenas del kit en 4K, ilustraciones pesadas) van en WebP de hasta 1920 px.
      // La copia se guarda junto a la original: la siguiente exportación la reutiliza. Si falla, va la original.
      const imagenLista = new Map<string, { clave: string; nombre: string; datos: Uint8Array | null }>();
      if (imagenPaquete) {
        for (const f of filas.filter((x) => convierteImagen(x))) {
          const clave = claveImagenPaquete(f.claveS3);
          const guardada = await leer(clave).catch(() => null);
          if (guardada) { imagenLista.set(f.id, { clave, nombre: comoWebp(f.nombre), datos: dinamico ? null : guardada }); continue; }
          try {
            const copia = await imagenPaquete(await leer(f.claveS3));
            if (!copia) continue;
            await subir(clave, copia, 'image/webp');
            imagenLista.set(f.id, { clave, nombre: comoWebp(f.nombre), datos: dinamico ? null : copia });
          } catch (e) {
            avisosAudio.push(`La imagen «${f.nombre}» va sin reducir: ${e instanceof Error ? e.message : String(e)}`);
          }
        }
      }
      const recursos = await Promise.all(filas.map(async (f) => {
        try {
          const audio = audioListo.get(f.id) ?? imagenLista.get(f.id);
          if (audio) return { id: f.id, nombre: audio.nombre, datos: audio.datos ?? new Uint8Array() };
          if (dinamico && !esTextoEnDatos(f)) return { id: f.id, nombre: f.nombre, datos: new Uint8Array() };
          return { id: f.id, nombre: f.nombre, datos: await leer(f.claveS3) };
        } catch (e) {
          throw new Error(`No se pudo leer el recurso «${f.nombre}»: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
        }
      }));
      await emitir('EN_CURSO', 50);

      const k = exp.curso.proyecto.cliente.kit;
      const kit: KitReproductor | undefined = k
        ? {
          paleta: k.paleta as KitReproductor['paleta'] & object, tipografias: k.tipografias as KitReproductor['tipografias'] & object, personaje: (k.personaje as { nombre?: string } | null)?.nombre ?? null,
          // ADR-027 · El paquete usa el modo del kit: con el personaje del cliente, sus clips a pantalla completa.
          modoPersonaje: modoPersonajeEfectivo(k.modoPersonaje, fichaAprobada, conAnimacion),
          ...(conAnimacion ? { personajeAnimado: { cuadros: Object.fromEntries(Object.entries(cuadrosKit).map(([c, recursoId]) => [c, { recursoId }])) } } : {}),
          ...(escenasKit.length ? { escenas: escenasKit.map((e) => ({ recursoId: e.recursoId, zona: e.zona, personaje: e.personaje })) } : {}),
        }
        : undefined;
      // Créditos con los recursos de los idiomas que van en el paquete (los de otro idioma no entran, SUP-49).
      const bilingue = exp.modoIdioma === 'mismo-paquete';
      const idioma = bilingue ? 'es' : curso.idiomas[0] ?? 'es';
      const idiomas: string[] = bilingue ? ['es', 'en'] : [idioma];
      const delIdioma = new Set(curso.recursos.filter((r) => { const i = (r as { idioma?: string }).idioma; return !i || idiomas.includes(i); }).map((r) => r.id));
      for (const e of escenasKit) delIdioma.add(e.recursoId);
      for (const id of idsCuadros) delIdioma.add(id);
      const organizacion = await bd.organizacion.findUnique({ where: { id: organizacionId }, select: { nombre: true } });
      const creditos = armarCreditos(filas.filter((f) => delIdioma.has(f.id)), organizacion?.nombre ?? '', idioma);
      const comun = { curso, recursos, reproductor: await reproductor(), creditos, modoIdioma: bilingue ? 'mismo-paquete' as const : 'unico' as const, ...(kit ? { kit } : {}) };
      const proyecto = exp.curso.proyecto;
      if (dinamico) return await publicarDinamico(comun, filas.map((f) => ({ ...f, claveS3: audioListo.get(f.id)?.clave ?? imagenLista.get(f.id)?.clave ?? f.claveS3 })));
      if (exp.formato === 'VIDEO' || exp.formato === 'VIDEO_CORTO') return await guardarVideo(comun);
      const paquete = exp.formato === 'HTML' ? await construirHtml(comun) : await construirScorm12({ ...comun, incluirDiagnostico: exp.incluirDiagnostico });

      const recursoId = randomUUID();
      const claveS3 = `org/${organizacionId}/${proyecto.clienteId}/${recursoId}`;
      await subir(claveS3, paquete.zip, MIME_ZIP);
      const nombres = new Map(curso.recursos.map((r) => [r.id, r.nombre]));
      const informe = {
        errores: [] as string[],
        advertencias: [...paquete.faltantes.map((id) => `Falta el archivo de «${nombres.get(id) ?? id}»: el paquete muestra su texto alternativo.`), ...avisosAudio],
        ...(conAudioPaquete ? { audio: { narraciones: audioListo.size, formato: `MP3 mono ${AUDIO_PAQUETE.kbps} kbps`, lufs: AUDIO_PAQUETE.lufs } } : {}),
        recursosFaltantes: paquete.faltantes,
        idioma: paquete.idioma,
        idiomas: paquete.idiomas,
        archivos: paquete.archivos.length,
      };
      await bd.$transaction([
        bd.recurso.create({
          data: conProcedencia({
            id: recursoId, organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id, tipo: 'PAQUETE', origen: 'GENERADO',
            claveS3, mime: MIME_ZIP, bytes: BigInt(paquete.zip.byteLength), hash: createHash('sha256').update(paquete.zip).digest('hex'),
            nombre: nombrePaquete(proyecto.nombre, exp.versionCurso, exp.formato), ...procedenciaPaquete(exp.formato),
          }),
        }),
        bd.exportacion.update({
          where: { id: exp.id },
          data: { estado: 'COMPLETADO', bytes: BigInt(paquete.zip.byteLength), informe: informe as Prisma.InputJsonValue, recursoId, motivo: null },
        }),
      ]);
      await emitir('COMPLETADO', 100);
      return { recursoId };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      await bd.exportacion.update({ where: { id: exp.id }, data: { estado: 'ERROR', motivo: mensaje } });
      await emitir('ERROR', 0, mensaje);
      throw e;
    }
  };
}
