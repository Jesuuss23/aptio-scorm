// HU-0701 · Etapa 6 «Voz en español»: cada pantalla con narración se dice con la voz del kit y el diccionario de
// pronunciación del cliente. El audio se guarda cifrado en el almacenamiento con su duración real y la narración
// queda «Lista» (CP-071). Hasta 4 a la vez y cada una lista se ve en Producción sin esperar al resto.
// Continuar no paga otra vez: una narración ya lista con el mismo hash (texto, voz, velocidad y diccionario) se reusa.
// HU-0703 · Regenerar (`parametros.regenerarVoz`) decide por el hash (RN-07-1): una marcada «Por regenerar» que en
// realidad no cambió vuelve a «Lista» sin costo; `pantallaIds` limita a esas pantallas y `forzar` pide una toma nueva.
// HU-0608 · Con un audio nuevo, cada elemento anclado a una palabra toma el segundo de esa palabra en la voz nueva
// (RN-06-8, CP-067); si la voz no la tiene, conserva su segundo y queda la observación «Revisar tiempo».
// HU-0804 · Con `regenerarVoz.idioma: 'en'` dice el inglés de cada pantalla narrada que ya lo tiene, con `kit.voces.en`
// o, sin ella, `en-US-Neural2-F` a la velocidad del español, y el diccionario del cliente en inglés. Guarda
// `porIdioma.en`, la Narracion en inglés y `pNN-en.mp3`; el español no se toca. Las anclas siguen la voz en español.
// HU-0704 · Una pista que es una grabación del cliente (`voz.proveedor: 'cliente'`) no se dice con la voz de la IA ni
// se cuenta aquí: conserva su audio, su boca, sus subtítulos y su recurso en el curso.
// HU-1304 · El proveedor de voz es el de la conexión de la organización (leída en cada generación, CP-099): la voz del
// kit se usa si es de ese proveedor; si no, la voz por idioma de la conexión. Un audio ya listo no se rehace por cambiar
// de proveedor (RN-13-2). El límite de gasto se revisa antes de cada síntesis (CP-100).
// HU-2007 (ADR-025) · Con Eleven v4 (fal) en el kit, la voz es la del kit sin importar la conexión (la cuenta de fal es
// de Aptio) y se prueba en orden: principal, respaldo y último recurso. Si una no existe (su dueño la retiró), todo el
// curso se vuelve a decir con la siguiente para no mezclar voces; queda en la auditoría y se avisa al administrador.
import { createHash, randomUUID } from 'node:crypto';
import { type AudioVoz, costoVoz, duracionAudio, hashNarracion, licenciaVoz, type Sintetizador, VozNoDisponible, VozRetirada } from '@aptio/ai';
import { Prisma } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import { duracionLegible, type NarracionLista, type VozCurso } from '@aptio/schema/generacion';
import { ajustesAnimacion, animacionBase, aplicarAnimacion, elementosAnimables, type PantallaAnimable, tieneAnimacion } from '@aptio/schema/animacion';
import { marcasPalabra, mensajeRevisarTiempo, ORIGEN_REVISAR_TIEMPO, recalcularAnclas } from '@aptio/schema/tiempos';
import { esGrabacion } from '@aptio/schema/grabacion';
import { aplicarPronunciacion, cadenaDeVoces, type TerminoPronunciacion, type VozKit } from '@aptio/schema/voz';
import { avisarSinBloquear, type EnviarCorreo } from '../correo.js';
import { conProcedencia } from '../procedencia.js';
import { conexionDe, vigilarLimite } from '../conexiones.js';
import type { VocesConexion } from '@aptio/schema/conexiones';
import { type ContextoEtapa, type EjecutorEtapa, GeneracionCancelada } from '../generar.js';

/** Narraciones que se sintetizan a la vez. */
export const EN_PARALELO = 4;
/** Intentos por narración antes de dejar la etapa en error (los audios ya listos se conservan). */
export const INTENTOS_VOZ = 3;
/** Proveedores de voz con ejecutor hoy (decisión 8: Google por defecto; ElevenLabs desde HU-1304; Azure después). */
export const PROVEEDORES_VOZ = ['google', 'elevenlabs', 'eleven-v4'];

type VozDoc = { proveedor: string; voz: string; velocidad?: number };
type AudioDoc = { estado: string; voz: VozDoc; hashTexto: string; recursoAudioId?: string; duracionMs?: number; bocas?: unknown; subtitulosId?: string };
type PantallaDoc = {
  id: string; titulo: { es?: string; en?: string }; narracion?: { texto: { es?: string; en?: string }; porIdioma: { es?: AudioDoc; en?: AudioDoc } };
  ajustes?: Record<string, { retardoS?: number; anclaPalabra?: number }>;
};
type RecursoDoc = { id: string; tipo: string; idioma?: string };
type CursoDoc = { modulos: { capsulas: { pantallas: PantallaDoc[] }[] }[]; recursos: RecursoDoc[] };

/** Lo que pide `POST /cursos/{id}/narraciones/regenerar` (se guarda en los parámetros de la generación). */
export interface RegenerarVoz {
  pantallaIds?: string[];
  forzar?: boolean;
  /** HU-0804 · Idioma de la voz, la boca y los subtítulos; por defecto, español. */
  idioma?: IdiomaVoz;
}

export type IdiomaVoz = 'es' | 'en';
/** HU-0804 · Voz en inglés cuando el kit no tiene una (Google, GA). */
export const VOZ_INGLES_PREDETERMINADA = 'en-US-Neural2-F';
/** El idioma que pide la regeneración (español si no pide ninguno). */
export const idiomaDe = (ctx: Pick<ContextoEtapa, 'parametros'>): IdiomaVoz => ((ctx.parametros.regenerarVoz as RegenerarVoz | undefined)?.idioma === 'en' ? 'en' : 'es');
export const NOMBRE_IDIOMA: Record<IdiomaVoz, string> = { es: 'español', en: 'inglés' };

export interface DependenciasVoz {
  sintetizar: Sintetizador;
  subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void>;
  /** Espera entre intentos (en las pruebas, 0). */
  esperaMs?: number;
  /** HU-2007 · Aviso por correo al administrador cuando una voz del kit ya no está disponible. */
  enviar?: EnviarCorreo | null;
}

/** HU-2007 · Como `enParalelo`, pero al primer error deja de tomar trabajos, espera a los que están en curso y lo lanza. */
async function enParaleloDetenible<T>(lista: T[], n: number, trabajo: (x: T) => Promise<void>): Promise<void> {
  let siguiente = 0;
  let fallo: { error: unknown } | undefined;
  const hilo = async () => {
    while (!fallo && siguiente < lista.length) {
      try {
        await trabajo(lista[siguiente++]!);
      } catch (error) {
        fallo ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, hilo));
  if (fallo) throw fallo.error;
}

const pantallasDe = (d: CursoDoc) => d.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
const extension = (mime: string) => (mime === 'audio/mpeg' ? 'mp3' : 'wav');
/** HU-2007 · El fin del último carácter de los tiempos de Eleven v4, en ms (null si no hay). */
function finDeTiempos(tiempos: unknown[] | undefined): number | null {
  const fines = (tiempos ?? []).flatMap((b) => ((b as { character_end_times_seconds?: number[] }).character_end_times_seconds ?? []));
  return fines.length ? Math.round(Math.max(...fines) * 1000) : null;
}

export async function enParalelo<T>(lista: T[], n: number, trabajo: (x: T) => Promise<void>): Promise<void> {
  let siguiente = 0;
  const hilo = async () => {
    while (siguiente < lista.length) await trabajo(lista[siguiente++]!);
  };
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, hilo));
}

export function textoVoz(listas: number, total: number, terminado: boolean, duracionMs = 0, voz = '', idioma: IdiomaVoz = 'es'): string {
  const en = idioma === 'en' ? ' en inglés' : '';
  if (!terminado) return `${listas} de ${total} narraciones${en} listas`;
  return `${total} ${total === 1 ? 'narración' : 'narraciones'}${en} ${total === 1 ? 'lista' : 'listas'} · ${duracionLegible(duracionMs)} de audio${voz ? ` · voz ${voz}` : ''}`;
}

export function crearEtapaVoz({ sintetizar, subir, esperaMs = 1000, enviar }: DependenciasVoz): EjecutorEtapa {
  return async (ctx: ContextoEtapa) => {
    const idioma = idiomaDe(ctx);
    const proyecto = await ctx.bd.proyecto.findFirstOrThrow({
      where: { id: ctx.proyectoId, organizacionId: ctx.organizacionId },
      select: { id: true, clienteId: true, cliente: { select: { pronunciacion: { where: { idioma } }, kit: { select: { voces: true } } } } },
    });
    const curso = await ctx.bd.curso.findUnique({ where: { proyectoId: proyecto.id } });
    if (!curso) throw new Error('Falta el curso: la etapa 4 (Pantallas con el kit) debe terminar antes');
    const diccionario: TerminoPronunciacion[] = proyecto.cliente.pronunciacion.map((t) => ({ idioma, escrito: t.escrito, pronunciado: t.pronunciado }));
    const vozKit = (proyecto.cliente.kit?.voces as Partial<Record<IdiomaVoz, VozDoc>> | null | undefined)?.en;
    // HU-2007 · La cadena de voces de Eleven v4 del kit para este idioma (vacía con otro proveedor).
    const vozKitIdioma = (proyecto.cliente.kit?.voces as Partial<Record<IdiomaVoz, VozKit>> | null | undefined)?.[idioma];
    const cadena = vozKitIdioma?.proveedor === 'eleven-v4' ? cadenaDeVoces(vozKitIdioma) : [];
    let indiceVoz = 0;
    const retiradas: { voz: string; motivo: string }[] = [];
    /** Con Eleven v4, la voz vigente de la cadena reemplaza a cualquiera de la cadena (todo el curso con la misma). */
    const enCadena = (v: VozDoc): VozDoc => (v.proveedor === 'eleven-v4' && cadena.includes(v.voz) ? { ...v, voz: cadena[indiceVoz]! } : v);
    // La conexión de voz de la organización, leída ahora: el cambio aplica a la siguiente generación sin reiniciar.
    const conexion = await conexionDe(ctx.bd, ctx.organizacionId, 'VOZ');
    const activo = conexion?.proveedor;
    const vocesConexion = ((conexion?.parametros as { voces?: VocesConexion } | null)?.voces ?? {}) as VocesConexion;
    /** La voz del curso si es del proveedor activo; si no, la de la conexión para el idioma. */
    const conProveedorActivo = (v: VozDoc): VozDoc => {
      if (!activo || v.proveedor === activo || v.proveedor === 'eleven-v4') return v;
      const propia = vocesConexion[idioma];
      if (!propia) throw new Error(`Falta la voz en ${NOMBRE_IDIOMA[idioma]} de ${activo} en Empresa › Conexiones IA`);
      return { proveedor: activo, voz: propia, velocidad: v.velocidad ?? 1 };
    };

    // En inglés: solo las pantallas narradas que ya tienen su inglés (las demás se listan en Idiomas).
    const conNarracion = pantallasDe(curso.documento as unknown as CursoDoc).filter((p) => p.narracion?.texto[idioma]?.trim() && p.narracion.porIdioma.es && !esGrabacion(p.narracion.porIdioma[idioma]));
    /** La voz de la pantalla: la del curso o, en inglés sin voz todavía, la del kit o la predeterminada a la velocidad del español. */
    const vozDe = (p: PantallaDoc): VozDoc => {
      const propia = p.narracion!.porIdioma[idioma]?.voz;
      if (propia) return propia;
      const es = p.narracion!.porIdioma.es!.voz;
      return vozKit?.voz ? { proveedor: vozKit.proveedor ?? 'google', voz: vozKit.voz, velocidad: vozKit.velocidad ?? es.velocidad ?? 1 } : { proveedor: 'google', voz: VOZ_INGLES_PREDETERMINADA, velocidad: es.velocidad ?? 1 };
    };
    const previas = new Map(
      (await ctx.bd.narracion.findMany({ where: { cursoId: curso.id, idioma, estado: { in: ['ACTUALIZADA', 'DESACTUALIZADA'] }, audioRecursoId: { not: null } } })).map((n) => [n.pantallaId, n]),
    );
    const pedido = (ctx.parametros.regenerarVoz ?? {}) as RegenerarVoz;
    const solo = pedido.pantallaIds?.length ? new Set(pedido.pantallaIds) : null;

    const listas = new Map<string, NarracionLista & { recursoId: string; hash: string; mime: string; velocidad: number; proveedor: string }>();
    let simulada = false;
    const datos = (): VozCurso => ({
      total: conNarracion.length, cursoId: curso.id, simulada,
      narraciones: conNarracion.flatMap((p) => {
        const n = listas.get(p.id);
        return n ? [{ pantallaId: n.pantallaId, titulo: n.titulo, texto: n.texto, duracionMs: n.duracionMs, voz: n.voz, pronunciados: n.pronunciados }] : [];
      }),
    });
    // Los avances se encadenan para que no se pisen entre hilos.
    let cola = ctx.avance(textoVoz(0, conNarracion.length, false, 0, '', idioma), datos());
    const avisar = () => (cola = cola.then(() => ctx.avance(textoVoz(listas.size, conNarracion.length, false, 0, '', idioma), datos())));

    const narrar = async (p: PantallaDoc) => {
      const texto = p.narracion!.texto[idioma]!.trim();
      const vozCurso = enCadena(vozDe(p));
      const { ssml, aplicados, dicho, rangos } = aplicarPronunciacion(texto, diccionario, idioma);
      // HU-2008 · Los rangos del diccionario sobre el texto que se envía a la voz (sin los espacios del borde).
      const corrido = dicho.length - dicho.trimStart().length;
      const rangosEnviados = rangos.map((r) => ({ ...r, desde: r.desde - corrido, hasta: r.hasta - corrido }));
      const usados = diccionario.filter((t) => aplicados.includes(t.escrito.trim()));
      const hashCurso = hashNarracion(texto, vozCurso.voz, vozCurso.velocidad ?? 1, usados);
      // Continuar: lo que ya se dijo igual no se paga otra vez. Fuera de las pantallas pedidas, el audio queda como está.
      const previa = previas.get(p.id);
      const fuera = solo !== null && !solo.has(p.id);
      const forzada = !fuera && solo !== null && pedido.forzar === true;
      // Lo ya dicho con la voz del curso se conserva (RN-13-2); lo que se dice ahora usa el proveedor activo.
      const conserva = fuera || (!!previa?.audioRecursoId && previa.textoHash === hashCurso && !forzada);
      const voz = conserva ? vozCurso : conProveedorActivo(vozCurso);
      const velocidad = voz.velocidad ?? 1;
      const hash = conserva ? hashCurso : hashNarracion(texto, voz.voz, velocidad, usados);
      const base = { pantallaId: p.id, titulo: p.titulo[idioma] ?? p.titulo.es ?? p.id, texto, voz: voz.voz, velocidad, proveedor: voz.proveedor, pronunciados: aplicados, hash };
      if (previa?.audioRecursoId && (fuera || (previa.textoHash === hash && !forzada))) {
        const r = await ctx.bd.recurso.findUnique({ where: { id: previa.audioRecursoId }, select: { duracionMs: true, proveedor: true, mime: true } });
        if (r?.duracionMs) {
          if (r.proveedor === 'simulado') simulada = true;
          // Marcada «Por regenerar» sin que cambiara nada de lo que se dice: vuelve a «Lista» sin pagar (RN-07-1).
          if (!fuera && previa.estado === 'DESACTUALIZADA') await ctx.bd.narracion.update({ where: { id: previa.id }, data: { estado: 'ACTUALIZADA' } });
          listas.set(p.id, { ...base, ...(fuera ? { hash: previa.textoHash } : {}), duracionMs: r.duracionMs, recursoId: previa.audioRecursoId, mime: r.mime });
          await avisar();
          return;
        }
      }
      if (fuera) return;
      if (!PROVEEDORES_VOZ.includes(voz.proveedor)) {
        throw new Error(`La voz de ${voz.proveedor} todavía no está disponible: elige Google o ElevenLabs en Empresa › Conexiones IA`);
      }

      let audio: AudioVoz | undefined;
      let ultimoError = '';
      let trabajoId: string | undefined;
      for (let intento = 1; intento <= INTENTOS_VOZ && !audio; intento++) {
        await ctx.comprobar();
        await vigilarLimite(ctx.bd, ctx.organizacionId, 'VOZ', { proyectoId: proyecto.id, generacionId: ctx.generacionId || null });
        const inicio = Date.now();
        try {
          audio = await sintetizar({ ssml, idioma, voz: voz.voz, velocidad, proveedor: voz.proveedor, ...(activo === voz.proveedor && conexion?.modelo && voz.proveedor === 'elevenlabs' ? { modelo: conexion.modelo } : {}) });
          const costo = audio.simulada ? 0 : costoVoz(audio.caracteres, audio.modelo, audio.proveedor);
          trabajoId = randomUUID();
          await ctx.bd.trabajoIA.create({
            data: {
              id: trabajoId,
              organizacionId: ctx.organizacionId, proyectoId: proyecto.id, generacionId: ctx.generacionId || null, tarea: 'VOZ', tipo: 'VOZ',
              proveedor: audio.proveedor, modelo: audio.modelo, caracteres: audio.caracteres, costoUsd: costo, estado: 'COMPLETADO',
              intentos: intento, duracionMs: Date.now() - inicio,
            },
          });
          await ctx.gastar(costo);
        } catch (err) {
          if (err instanceof GeneracionCancelada || err instanceof VozRetirada) throw err;
          ultimoError = err instanceof Error ? err.message : String(err);
          if (!(err instanceof VozNoDisponible)) throw err;
          if (intento < INTENTOS_VOZ && esperaMs) await new Promise((r) => setTimeout(r, esperaMs * intento));
        }
      }
      if (!audio) {
        await ctx.bd.narracion.upsert({
          where: { cursoId_pantallaId_idioma: { cursoId: curso.id, pantallaId: p.id, idioma } },
          create: { cursoId: curso.id, pantallaId: p.id, idioma, textoHash: hash, origen: 'tts', voz: voz.voz, velocidad, estado: 'ERROR' },
          update: { textoHash: hash, estado: 'ERROR' },
        });
        throw new Error(`La voz de la pantalla ${p.id} falló ${INTENTOS_VOZ} veces: ${ultimoError}`);
      }
      if (audio.simulada) simulada = true;
      // Eleven v4 trae los tiempos por carácter: el fin del último es la duración si el archivo no la da.
      const duracionMs = duracionAudio(audio.audio, audio.mime) ?? finDeTiempos(audio.tiempos);
      if (!duracionMs) throw new Error(`El audio de la pantalla ${p.id} no tiene un formato reconocible (${audio.mime})`);

      const recursoId = randomUUID();
      const claveS3 = `org/${ctx.organizacionId}/${proyecto.clienteId}/${recursoId}`;
      await subir(claveS3, audio.audio, audio.mime);
      await ctx.bd.$transaction([
        ctx.bd.recurso.create({
          data: conProcedencia({
            id: recursoId, organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id, tipo: 'AUDIO', origen: 'GENERADO',
            claveS3, mime: audio.mime, bytes: BigInt(audio.audio.byteLength), duracionMs, hash: createHash('sha256').update(audio.audio).digest('hex'),
            nombre: `${p.id}-${idioma}.${extension(audio.mime)}`, proveedor: audio.proveedor, modelo: audio.modelo,
            licencia: licenciaVoz(audio.simulada ? 'simulado' : audio.proveedor),
            // HU-2007 · Eleven v4: la voz usada, la petición de fal y los tiempos por carácter. HU-2008 · Con el texto enviado y
            // los rangos del diccionario, para que los subtítulos sigan la voz palabra a palabra y muestren lo escrito.
            ...(audio.fal ? { metadatos: { voz: voz.voz, velocidad, requestId: audio.fal.requestId, ...(retiradas.length ? { vozRetirada: retiradas.map((r) => r.voz) } : {}), ...(audio.tiempos ? { tiempos: audio.tiempos, texto: String(audio.fal.entrada.text ?? ''), rangos: rangosEnviados } : {}) } as Prisma.InputJsonValue } : {}),
          }),
        }),
        // La petición queda en el registro de fal: la suma la conciliación semanal (HU-2003).
        ...(audio.fal ? [ctx.bd.peticionIA.create({
          data: {
            plataforma: 'fal', etapa: 'voz', endpoint: audio.fal.endpoint, requestId: audio.fal.requestId, estado: 'COMPLETADA', organizacionId: ctx.organizacionId,
            proyectoId: proyecto.id, trabajoIAId: trabajoId ?? null, entrada: { ...audio.fal.entrada, text: `${audio.caracteres} caracteres` } as Prisma.InputJsonValue,
            referencia: { pantallaId: p.id, idioma, recursoId } as Prisma.InputJsonValue, archivos: [{ clave: claveS3, recursoId }] as Prisma.InputJsonValue,
            costoUsd: audio.simulada ? 0 : costoVoz(audio.caracteres, audio.modelo, audio.proveedor), costoEsEstimado: true, enviadaEn: new Date(), completadaEn: new Date(),
          },
        })] : []),
        ctx.bd.narracion.upsert({
          where: { cursoId_pantallaId_idioma: { cursoId: curso.id, pantallaId: p.id, idioma } },
          create: { cursoId: curso.id, pantallaId: p.id, idioma, textoHash: hash, origen: 'tts', voz: voz.voz, velocidad, audioRecursoId: recursoId, estado: 'ACTUALIZADA' },
          // Un audio nuevo deja sin boca ni subtítulos a la narración: las etapas 7 y 8 los rehacen (HU-0702, HU-0801).
          update: { textoHash: hash, origen: 'tts', voz: voz.voz, velocidad, audioRecursoId: recursoId, bocas: Prisma.DbNull, subtituloRecursoId: null, estado: 'ACTUALIZADA' },
        }),
      ]);
      listas.set(p.id, { ...base, duracionMs, recursoId, mime: audio.mime });
      await avisar();
    };
    // HU-2007 · Si la voz vigente no existe, se pasa a la siguiente de la cadena y se vuelve a decir todo el curso.
    for (;;) {
      try {
        await enParaleloDetenible(conNarracion, EN_PARALELO, narrar);
        break;
      } catch (err) {
        if (!(err instanceof VozRetirada) || indiceVoz >= cadena.length - 1) throw err;
        const caida = cadena[indiceVoz]!;
        retiradas.push({ voz: caida, motivo: err.message });
        indiceVoz++;
        for (const [k, n] of listas) if (n.proveedor === 'eleven-v4' && n.voz === caida) listas.delete(k);
      }
    }
    await cola;
    if (retiradas.length) {
      const usada = cadena[indiceVoz]!;
      await ctx.bd.auditoria.createMany({
        data: retiradas.map((r) => ({ organizacionId: ctx.organizacionId, accion: 'VOZ_RETIRADA', entidad: 'Proyecto', entidadId: proyecto.id, datos: { voz: r.voz, usada, idioma, motivo: r.motivo.slice(0, 500) } })),
      });
      const admins = enviar ? await ctx.bd.usuario.findMany({ where: { organizacionId: ctx.organizacionId, rol: 'ADMINISTRADOR', activo: true }, select: { email: true } }) : [];
      if (enviar) await avisarSinBloquear(enviar, admins.map((a) => ({
        para: a.email, asunto: 'Aptio SCORM · Una voz del kit ya no está disponible',
        texto: `Hola:\n\nLa voz ${retiradas.map((r) => r.voz).join(', ')} del kit no está disponible en ElevenLabs (su dueño pudo retirarla). El curso se narró completo con la voz ${usada}.\n\nReemplázala en Kit de marca › Voz para que los próximos cursos no tengan que cambiar de voz.`,
      })), 'la voz retirada');
    }

    // El documento del curso recibe cada audio. Si alguien guardó el curso mientras tanto, se vuelve a leer; una
    // pantalla cuyo texto cambió entretanto no recibe el audio viejo (queda por regenerar, HU-0703).
    for (let intento = 0; intento < 3; intento++) {
      const actual = await ctx.bd.curso.findUniqueOrThrow({ where: { id: curso.id } });
      const doc = structuredClone(actual.documento) as unknown as CursoDoc;
      const usados = new Set<string>();
      const sinAncla: { pantallaId: string; id: string }[] = [];
      for (const p of pantallasDe(doc)) {
        const n = listas.get(p.id);
        if (!n || !p.narracion?.porIdioma.es || esGrabacion(p.narracion.porIdioma[idioma]) || p.narracion.texto[idioma]?.trim() !== n.texto) continue;
        // En inglés, la primera voz crea su pista en el curso.
        const es = (p.narracion.porIdioma[idioma] ??= { estado: 'pendiente', voz: { proveedor: n.proveedor, voz: n.voz, velocidad: n.velocidad }, hashTexto: n.hash });
        // Con otro audio, la boca y los subtítulos anteriores ya no sirven (los rehacen las etapas 7 y 8) y la narración
        // vuelve a «pendiente»: el esquema exige audio, boca y subtítulos para «generado».
        if (es.recursoAudioId !== n.recursoId) {
          delete es.bocas;
          delete es.subtitulosId;
          es.estado = 'pendiente';
          // Los tiempos de la pantalla siguen la voz en español (HU-0608).
          if (idioma === 'es') for (const id of recalcularAnclas(p.ajustes, marcasPalabra(n.texto, n.duracionMs))) sinAncla.push({ pantallaId: p.id, id });
        }
        es.voz = { proveedor: n.proveedor, voz: n.voz, velocidad: n.velocidad };
        es.recursoAudioId = n.recursoId;
        es.duracionMs = n.duracionMs;
        es.hashTexto = n.hash;
        usados.add(n.recursoId);
        // QA 2026-12-31 · Lo que se ve sigue a la voz desde la primera generación: cada elemento entra cuando la narración
        // lo nombra. Solo en pantallas sin tiempos ni entradas (no pisa retoques ni una animación de IA-22)
        // y, si se pidió regenerar unas pantallas, solo en esas.
        if (idioma === 'es' && (!solo || solo.has(p.id))) animarSiFalta(p, marcasPalabra(n.texto, n.duracionMs));
      }
      // El audio de una grabación del cliente se queda en el curso (HU-0704).
      const grabados = new Set(pantallasDe(doc).flatMap((p) => {
        const pista = p.narracion?.porIdioma[idioma];
        return esGrabacion(pista) && pista?.recursoAudioId ? [pista.recursoAudioId] : [];
      }));
      const otros = doc.recursos.filter((r) => !(r.tipo === 'audio' && r.idioma === idioma) || grabados.has(r.id));
      doc.recursos = [
        ...otros,
        ...[...listas.values()].filter((n) => usados.has(n.recursoId)).map((n) => ({
          id: n.recursoId, tipo: 'audio', origen: 'generado', nombre: `${n.pantallaId}-${idioma}.${extension(n.mime)}`, mime: n.mime, idioma,
        })),
      ];
      const v = validarCurso(doc);
      if (!v.valido) throw new Error(`El curso con la voz no valida: ${v.errores.slice(0, 3).join('; ')}`);
      const guardado = await ctx.bd.$transaction(async (tx) => {
        const r = await tx.curso.updateMany({ where: { id: curso.id, version: actual.version }, data: { documento: doc as unknown as Prisma.InputJsonValue, version: actual.version + 1 } });
        if (!r.count) return false;
        await tx.cursoVersion.create({ data: { cursoId: curso.id, version: actual.version + 1, documento: doc as unknown as Prisma.InputJsonValue, motivo: 'voz' } });
        if (sinAncla.length) {
          await tx.observacion.createMany({
            data: sinAncla.map((x) => ({ cursoId: curso.id, pantallaId: x.pantallaId, tipo: 'CALIDAD' as const, severidad: 'aviso', mensaje: mensajeRevisarTiempo(x.id), origen: ORIGEN_REVISAR_TIEMPO })),
          });
        }
        return true;
      });
      if (guardado) break;
      if (intento === 2) throw new Error('El curso cambió muchas veces mientras se guardaba la voz; continúa la generación para reintentar');
    }

    const total = [...listas.values()].reduce((n, x) => n + x.duracionMs, 0);
    const voces = [...new Set([...listas.values()].map((n) => n.voz))].join(', ');
    const aviso = retiradas.length ? ` · la voz ${retiradas.map((r) => r.voz).join(', ')} no estaba disponible: se usó ${cadena[indiceVoz]}` : '';
    return { texto: `${textoVoz(listas.size, conNarracion.length, true, total, voces, idioma)}${aviso}`, datos: { ...datos(), ...(idioma === 'en' ? { idioma } : {}) } };
  };
}

/** Pone la animación base (`animacionBase`) en una pantalla que todavía no tiene tiempos, entradas ni transición. */
export function animarSiFalta(p: unknown, marcas: ReturnType<typeof marcasPalabra>): boolean {
  const pantalla = p as PantallaAnimable & { tipo?: string; disposicion?: string; transicion?: string; ajustes?: Record<string, Record<string, unknown>> };
  if (tieneAnimacion(pantalla as Parameters<typeof tieneAnimacion>[0])) return false;
  const base = animacionBase(pantalla, marcas);
  if (!base) return false;
  const ids = new Set(elementosAnimables(pantalla).map((e) => e.id));
  pantalla.ajustes = aplicarAnimacion(pantalla.ajustes, ajustesAnimacion(base, marcas), ids).ajustes;
  pantalla.transicion = base.transicion;
  return true;
}
