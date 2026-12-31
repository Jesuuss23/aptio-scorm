// HU-0406 · Etapa 4 «Pantallas con el kit» (IA-15 v2): cada pantalla del guion sale con una disposición del kit y sus
// campos, sin HTML. Se componen hasta 4 a la vez y cada una lista se guarda como avance para verla en Producción sin
// esperar al resto (CP-043). Cada pantalla con actividad pide además sus datos a IA-07 (HU-0407, CP-044). Al terminar
// se arma el documento del curso con los bloques y se valida (CP-042). Al continuar una etapa 4 cancelada o
// interrumpida, las pantallas ya compuestas cuya huella no cambió se reutilizan: no se piden de nuevo ni se pagan.
import { createHash } from 'node:crypto';
import { actividadCoherente } from '@aptio/schema/calidad';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import { conservarRetoques } from '@aptio/schema/retoques';
import { hashNarracion, neutralizar, textoSeguro } from '@aptio/ai';
import { type Prisma, recalcularReglas } from '@aptio/db';
import { validarCurso, VERSION_ESQUEMA } from '@aptio/schema';
import {
  type CamposPantalla, DISPOSICION_DE_ACTIVIDAD, DISPOSICIONES_DE_JUEGO, type EstructuraCurso, type GuionCurso, type PantallaCompuesta, type PedidoImagen,
  indicacionesDePantalla, indicacionesParaPrompt, type PantallaGuion, type PantallasCurso, lineaItemPantalla, pantallasARehacer, pantallasCitadas, repeticionesSeguidas,
  narracionCompleta, type ResumenMaterial,
} from '@aptio/schema/generacion';
import { type Disposicion, KIT_INICIAL, modelosParaGenerar, type Paleta, type RolColor } from '@aptio/schema/marca';
import type { ContextoEtapa, EjecutorEtapa } from '../generar.js';
import { FICHAS_INTERACCION, interaccionDe, modoDe, revisarActividad, type SalidaIa07 } from './actividades.js';

/** v3 (ADR-017, fase 3): al rehacer con indicaciones reciben la composición o los datos anteriores de la pantalla. */
export const VERSION_PROMPT = 'v3';
export const VERSION_PROMPT_ACTIVIDAD = 'v3';
/** Pantallas que se componen a la vez (cada una es una llamada corta a la IA). */
export const EN_PARALELO = 4;
const FONDOS_PRIMARIO: readonly Disposicion[] = ['portada', 'seccion', 'cierre'];

type SalidaIa = Omit<PantallaCompuesta, 'orden' | 'capsulaId' | 'titulo'> & { pantallaId: string; actividad?: { tipo: string } };
type Bloque = Record<string, unknown>;
type Origen = { tipo: 'documento' | 'ia' | 'manual'; documentoId?: string; paginas?: number[]; revisado: boolean };

/**
 * QA 2026-12-31 · El título que ven el alumno (en la barra) y el LMS (en el manifiesto). El nombre del proyecto suele ser
 * interno («V5», «LOTO v2»): si tiene menos de 3 palabras y el curso es de un solo módulo, va el título del módulo.
 */
export function tituloDelCurso(nombreProyecto: string, modulos: readonly { titulo: { es?: string } }[]): string {
  const palabras = (t: string | undefined) => (t?.trim() ? t.trim().split(/\s+/).length : 0);
  const delModulo = modulos.length === 1 ? modulos[0]!.titulo.es?.trim() : undefined;
  return palabras(nombreProyecto) < 3 && delModulo && palabras(delModulo) >= 3 ? delModulo : nombreProyecto;
}

/** Reglas propias además del esquema (solo con un proveedor real: el simulado responde siempre el caso LOTO). */
export function revisarPantalla(p: { pantalla: Pick<PantallaGuion, 'id' | 'actividad'>; permitidas: readonly string[]; vecinas: string[] }) {
  return (datos: unknown): string[] => {
    const s = datos as SalidaIa;
    const errores: string[] = [];
    if (s.pantallaId !== p.pantalla.id) errores.push(`pantallaId debe ser "${p.pantalla.id}"`);
    if (!p.permitidas.includes(s.disposicion)) errores.push(`La disposición ${s.disposicion} no está en el kit: usa una de ${p.permitidas.join(', ')}`);
    const pedida = p.pantalla.actividad ? DISPOSICION_DE_ACTIVIDAD[p.pantalla.actividad.tipo] : undefined;
    if (p.pantalla.actividad) {
      if (pedida && s.disposicion !== pedida) errores.push(`La actividad ${p.pantalla.actividad.tipo} del guion va con la disposición ${pedida}`);
      if (s.actividad?.tipo !== p.pantalla.actividad.tipo) errores.push(`actividad.tipo debe ser ${p.pantalla.actividad.tipo}, la del guion`);
    } else if (DISPOSICIONES_DE_JUEGO.includes(s.disposicion)) {
      errores.push(`La pantalla no tiene actividad en el guion: no uses la disposición ${s.disposicion}`);
    }
    if (p.vecinas.length === 2 && p.vecinas.every((v) => v === s.disposicion)) {
      errores.push(`Las dos pantallas anteriores ya usan ${s.disposicion}: elige otra disposición`);
    }
    if (s.fondo === 'primario' && !FONDOS_PRIMARIO.includes(s.disposicion)) errores.push('El fondo primario es solo para portada, sección y cierre');
    const { opciones, correcta } = s.campos;
    if (correcta !== undefined) {
      const tope = s.disposicion === 'vf' ? 2 : (opciones?.length ?? 0);
      if (correcta >= tope) errores.push(`correcta (${correcta}) no es una opción de la pantalla`);
    }
    return errores;
  };
}

/** Item de lista en una línea: «Eléctrica: Tableros y motores», o «Identificar las fuentes…» si sigue en minúscula. */
const lineaItem = lineaItemPantalla;

/**
 * Bloques del curso desde los campos de IA-15 (reglas de casos/loto/README.md): cada campo es un texto con su rol e id
 * `<pantalla>-<campo>`, el personaje un bloque propio y la actividad, con los datos de IA-07, un bloque `interaccion`
 * (la situación, la pregunta o la afirmación de IA-15 ya van dentro de ella). Las imágenes las agrega la etapa 5; el
 * video, solo si el proyecto tiene uno del cliente.
 */
export function bloquesDe(
  p: Pick<PantallaCompuesta, 'id' | 'disposicion' | 'campos' | 'personaje' | 'actividad'>,
  origen: Origen,
  extra: { personajeRecursoId: string | null; videoRecursoId: string | null },
): Bloque[] {
  const c: CamposPantalla = p.campos;
  const bloques: Bloque[] = [];
  const texto = (rol: string, contenido: string | undefined, sufijo: string) => {
    if (contenido?.trim()) bloques.push({ id: `${p.id}-${sufijo}`, tipo: 'texto', rol, contenido: { es: contenido.trim() }, origen });
  };
  texto('titulo', c.titulo, 'titulo');
  texto('subtitulo', c.subtitulo, 'subtitulo');
  if (c.numero) texto('subtitulo', `Parte ${c.numero}`, 'numero');
  texto('destacado', c.datoGrande, 'dato-grande');
  texto('cuerpo', c.texto, 'texto');
  texto('cuerpo', c.burbuja, 'burbuja');
  texto('destacado', c.dato, 'dato');
  (c.items ?? []).forEach((it, i) => texto('cuerpo', lineaItem(it), `item-${i + 1}`));
  if (p.personaje && extra.personajeRecursoId) {
    bloques.push({ id: `${p.id}-personaje`, tipo: 'personaje', recursoId: extra.personajeRecursoId, pose: p.personaje.pose, lado: p.personaje.lado });
  }
  if (p.actividad?.interaccion) {
    bloques.push({ id: `${p.id}-actividad`, tipo: 'interaccion', interaccion: { tipo: p.actividad.tipo, ...p.actividad.interaccion } });
  }
  if (p.disposicion === 'video' && extra.videoRecursoId) {
    bloques.push({ id: `${p.id}-video`, tipo: 'video', recursoId: extra.videoRecursoId, marcadores: [], reglas: { impedirAdelantar: true, porcentajeMinimo: 90 } });
  }
  return bloques;
}

/** Tipo de pantalla del curso según la estructura (como el caso LOTO: la actividad es interactiva). */
function tipoCurso(tipo: string, disposicion: Disposicion): 'portada' | 'contenido' | 'interactiva' | 'evaluacion' | 'video' | 'cierre' {
  if (disposicion === 'video') return 'video';
  if (tipo === 'portada' || tipo === 'cierre' || tipo === 'evaluacion') return tipo;
  return tipo === 'actividad' ? 'interactiva' : 'contenido';
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function textoPantallas(listas: number, total: number, terminado: boolean, actividades = 0, reutilizadas = 0, rehecha = false, editadas = 0): string {
  const aMano = editadas ? ` (${plural(editadas, 'editada a mano y conservada', 'editadas a mano y conservadas')})` : '';
  const previas = !reutilizadas ? ''
    : rehecha ? ` · ${reutilizadas} sin cambios, como en la propuesta anterior${aMano}`
    : ` · ${reutilizadas} ${reutilizadas === 1 ? 'reutilizada' : 'reutilizadas'} del intento anterior`;
  if (!terminado) return `${listas} de ${total} pantallas listas${previas}`;
  const conDatos = actividades ? ` · ${plural(actividades, 'actividad', 'actividades')} con sus datos` : '';
  return `${plural(total, 'pantalla armada', 'pantallas armadas')} con el kit${conDatos}${previas} · curso validado`;
}

/** Corre `trabajo` sobre la lista con a lo más `n` a la vez, en orden de llegada. */
async function enParalelo<T>(lista: T[], n: number, trabajo: (x: T, i: number) => Promise<void>): Promise<void> {
  let siguiente = 0;
  const hilo = async () => {
    while (siguiente < lista.length) {
      const i = siguiente++;
      await trabajo(lista[i]!, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, hilo));
}

/**
 * SUP-485 · Una exploración (INT-06) siempre tiene una escena que dibujar: la que IA-15 pidió como «escena», su imagen
 * principal si la llamó de otro modo o, si no pidió ninguna, el texto alternativo de la actividad. Sin esto la imagen se
 * dibujaba suelta y la actividad quedaba con el marco vacío.
 */
export function pedidosDeExploracion(pantallaId: string, pedidos: readonly PedidoImagen[], datos?: Record<string, unknown>): PedidoImagen[] {
  const id = `${pantallaId}-escena`;
  const elegido = pedidos.find((x) => x.uso === 'escena') ?? pedidos.find((x) => x.uso === 'principal') ?? pedidos.find((x) => x.uso === 'fondo');
  if (elegido) return pedidos.map((x) => (x === elegido ? { ...x, id, uso: 'escena' } : x));
  const alt = (datos?.alt as { es?: string } | undefined)?.es?.trim();
  return alt ? [...pedidos, { id, uso: 'escena', descripcion: alt.slice(0, 240) }] : [...pedidos];
}

export const componerPantallas: EjecutorEtapa = async (ctx: ContextoEtapa) => {
  const estructura = ctx.anteriores.OBJETIVOS_ESTRUCTURA as EstructuraCurso | undefined;
  const guion = ctx.anteriores.STORYBOARD_GUION as GuionCurso | undefined;
  if (!estructura) throw new Error('Falta el resultado de la etapa 2 (Objetivos y estructura)');
  if (!guion) throw new Error('Falta el resultado de la etapa 3 (Storyboard y guion)');
  const resumen = (ctx.anteriores.RESUMEN_MATERIAL as ResumenMaterial | undefined) ?? { documentos: [], ideas: [] };

  const proyecto = await ctx.bd.proyecto.findFirstOrThrow({
    where: { id: ctx.proyectoId, organizacionId: ctx.organizacionId },
    include: {
      cliente: { include: { glosario: { orderBy: { termino: 'asc' } }, kit: { include: { pantallasModelo: { where: { activa: true } } } } } },
      materiales: { where: { estado: 'listo' }, orderBy: { creadoEn: 'asc' } },
    },
  });
  const kit = proyecto.cliente.kit;
  const paleta = (kit?.paleta as Paleta | undefined) ?? KIT_INICIAL.paleta;
  const tipografias = (kit?.tipografias as PantallasCurso['kit']['tipografias'] | undefined) ?? KIT_INICIAL.tipografias;
  const voz = ((kit?.voces as Record<string, { proveedor: string; voz: string; velocidad?: number }> | undefined)?.es) ?? KIT_INICIAL.voces.es;
  const delKit = kit?.personaje as { recursoId?: string; nombre?: string; poses?: string[] } | null | undefined;
  const personaje = delKit?.recursoId ? { recursoId: delKit.recursoId, nombre: delKit.nombre ?? 'Personaje', poses: delKit.poses ?? [] } : null;

  // Recursos del cliente que el curso referencia: los documentos (trazabilidad), el video y el personaje.
  const ids = [...proyecto.materiales.map((m) => m.recursoId), personaje?.recursoId].filter((x): x is string => Boolean(x));
  const recursosBd = await ctx.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId: ctx.organizacionId } });
  const recursoDe = (id: string | null | undefined) => recursosBd.find((r) => r.id === id);
  const video = proyecto.materiales.find((m) => m.tipo === 'VIDEO' && recursoDe(m.recursoId));

  // Por disposición, el primer modelo activo del cliente o el del estilo base (CP-025, CP-026). Sin video del cliente no
  // se ofrece la disposición video.
  const modelos: PantallasCurso['modelos'] = {};
  for (const m of modelosParaGenerar(kit?.pantallasModelo ?? [])) modelos[m.disposicion] ??= m.definicion;
  const plantillas = new Map<string, string>();
  for (const m of modelosParaGenerar(kit?.pantallasModelo ?? [])) if (!plantillas.has(m.disposicion)) plantillas.set(m.disposicion, m.modeloId ?? `base-${m.disposicion}`);
  const permitidas = (Object.keys(modelos) as Disposicion[]).filter((d) => d !== 'video' || video);

  const kitNombre = proyecto.cliente.nombre;
  const objetivos = new Map(estructura.objetivos.map((o) => [o.id, o]));
  const deEstructura = new Map(estructura.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas.map((p) => [p.id, p]))));
  const ideas = new Map(resumen.ideas.map((x) => [x.id, x]));
  // SUP-475 · También al rehacer sobre un guion anterior: «Ordena…» con tarjetas se compone como ordenar pasos.
  const coherente = (p: PantallaGuion): PantallaGuion => (p.actividad
    ? { ...p, actividad: { ...p.actividad, tipo: actividadCoherente(p.actividad.tipo, deEstructura.get(p.id)?.tipo ?? p.tipo, [p.titulo, p.actividad.consigna]) } } : p);
  const lista = guion.capsulas.flatMap((c) => c.pantallas.map((p) => ({ capsulaId: c.id, p: coherente(p) })));
  const listas: (PantallaCompuesta | undefined)[] = new Array(lista.length);
  const glosario = proyecto.cliente.glosario.map((t) => ({ termino: t.termino, traduccion: t.traduccion, noTraducir: t.noTraducir }));
  const huellas: Record<string, string> = {};
  for (const [i, { capsulaId, p }] of lista.entries()) {
    const e = deEstructura.get(p.id);
    huellas[p.id] = huellaPantalla({
      versiones: [VERSION_PROMPT, VERSION_PROMPT_ACTIVIDAD], proveedor: ctx.proveedor, cliente: proyecto.cliente.nombre, glosario,
      permitidas, personaje, orden: i + 1, capsulaId, pantalla: p, tipo: e?.tipo ?? null,
      objetivos: p.objetivoIds.map((id) => objetivos.get(id)?.texto ?? null), todosObjetivos: estructura.objetivos.map((o) => [o.id, o.texto, o.verbo]),
      fragmentos: (e?.fragmentoIds ?? []).map((id) => ideas.get(id) ?? null),
    });
  }
  // Lo que ya estaba compuesto en el intento anterior y sigue pidiendo lo mismo: se reutiliza tal cual.
  const previas = new Map((reutilizables(ctx.parcial)).filter((x) => x.huella === huellas[x.pantalla.id]).map((x) => [x.pantalla.id, x.pantalla]));
  for (const [i, { p }] of lista.entries()) {
    const previa = previas.get(p.id);
    if (previa) listas[i] = previa;
  }
  // ADR-017 · Fase 3: al rehacer con indicaciones se recomponen solo las pantallas que tocan (las citadas o todas si hay
  // una indicación general); las demás quedan como en la propuesta anterior.
  const previoRedo = ctx.indicaciones ? (ctx.anterior as Partial<PantallasCurso> | undefined) : undefined;
  const idsPantallas = lista.map((x) => x.p.id);
  const aRehacer = ctx.indicaciones ? pantallasARehacer(ctx.indicaciones, idsPantallas) : new Set<string>();
  // HU-1822 · Lo editado a mano en el editor (la pantalla dejó de ser «propuesta-ia») no se recompone por una indicación
  // general: solo si una indicación la cita por su id. Al armar el curso se conserva tal como quedó.
  const cursoPrevio = ctx.indicaciones ? await ctx.bd.curso.findUnique({ where: { proyectoId: proyecto.id }, select: { documento: true } }) : null;
  const editadas = new Set(cursoPrevio ? pantallasDe(cursoPrevio.documento as unknown as CursoDoc).filter((p) => p.estado !== 'propuesta-ia' && idsPantallas.includes(p.id)).map((p) => p.id) : []);
  const citadas = ctx.indicaciones ? pantallasCitadas(ctx.indicaciones, idsPantallas) : new Set<string>();
  for (const id of editadas) if (!citadas.has(id)) aRehacer.delete(id);
  const conservadas = [...editadas].filter((id) => !aRehacer.has(id));
  const anteriorDe = new Map((previoRedo?.pantallas ?? []).map((x) => [x.id, x]));
  if (ctx.indicaciones) {
    for (const [i, { p }] of lista.entries()) {
      const previa = anteriorDe.get(p.id);
      listas[i] = previa && !aRehacer.has(p.id) ? previa : undefined;
    }
  }
  /** Variables de revisión de una pantalla para IA-15 e IA-07 (neutralizadas: pueden traer texto del cliente). */
  const revisionDe = (id: string, anterior: unknown) => {
    if (!ctx.indicaciones || !aRehacer.has(id)) return { indicaciones: '(ninguna)', propuestaAnterior: '(ninguna)' };
    return {
      indicaciones: neutralizar(indicacionesParaPrompt(indicacionesDePantalla(ctx.indicaciones, id, idsPantallas))),
      propuestaAnterior: anterior === undefined ? '(ninguna)' : neutralizar(JSON.stringify(anterior)),
    };
  };
  const reutilizadas = listas.filter(Boolean).length;
  const datos = (): PantallasCurso => ({
    total: lista.length,
    kit: { nombre: kitNombre, paleta, tipografias, personaje: personaje?.nombre ?? null },
    modelos,
    pantallas: listas.filter((x): x is PantallaCompuesta => Boolean(x)),
    advertencias: [],
    huellas: Object.fromEntries(listas.filter((x): x is PantallaCompuesta => Boolean(x)).map((x) => [x.id, huellas[x.id]!])),
    ...(conservadas.length ? { editadasAMano: conservadas } : {}),
  });

  // Los avances se guardan uno detrás de otro: así uno viejo nunca pisa a uno más nuevo.
  let cola = ctx.avance(textoPantallas(reutilizadas, lista.length, false, 0, reutilizadas, Boolean(ctx.indicaciones), conservadas.length), datos());
  const avisar = () => {
    cola = cola.then(() => {
      const d = datos();
      return ctx.avance(textoPantallas(d.pantallas.length, lista.length, false, 0, reutilizadas, Boolean(ctx.indicaciones), conservadas.length), d);
    });
    return cola;
  };

  /** IA-07 para una pantalla con actividad: el reto final es sumativo y lo demás formativo. */
  const datosActividad = async (p: PantallaGuion) => {
    const tipo = p.actividad!.tipo;
    const e = deEstructura.get(p.id);
    const modo = modoDe(e?.tipo ?? p.tipo, tipo);
    const usadas = (e?.fragmentoIds ?? []).flatMap((id) => ideas.get(id) ?? []);
    const r = await ctx.ia<SalidaIa07>('IA-07', {
      cliente: { nombre: proyecto.cliente.nombre },
      glosario,
      pantalla: { id: p.id }, tipo, modo,
      nombreInteraccion: FICHAS_INTERACCION[tipo]?.nombre ?? tipo,
      fichaInteraccion: FICHAS_INTERACCION[tipo]?.ficha ?? null,
      objetivos: estructura.objetivos.map((o) => `${o.id} · ${textoSeguro(o.texto.es ?? o.verbo)}`).join('\n'),
      guion: JSON.stringify({ id: p.id, titulo: textoSeguro(p.titulo), textoPantalla: textoSeguro(p.textoPantalla), narracion: textoSeguro(p.narracion), consigna: textoSeguro(p.actividad!.consigna) }, null, 2),
      fragmentos: usadas.map((x) => `${x.id} · documento ${x.materialId} · p. ${x.paginas.join(', ')} · ${textoSeguro(x.texto)}`).join('\n') || null,
      ...revisionDe(p.id, anteriorDe.get(p.id)?.actividad?.interaccion),
    }, {
      version: VERSION_PROMPT_ACTIVIDAD,
      ...(ctx.proveedor !== 'simulado' ? { validarExtra: revisarActividad({ pantallaId: p.id, tipo, modo, objetivoIds: [...objetivos.keys()] }) } : {}),
    });
    return interaccionDe(p.id, r.datos);
  };

  const faltan = lista.map((x, i) => ({ ...x, i })).filter((x) => !listas[x.i]);
  await enParalelo(faltan, EN_PARALELO, async ({ capsulaId, p, i }) => {
    const vecinas = [listas[i - 2], listas[i - 1]].filter((x) => x && x.capsulaId === capsulaId).map((x) => x!.disposicion);
    const objetivo = p.objetivoIds.map((id) => objetivos.get(id)?.texto.es).filter(Boolean).join(' · ');
    const r = await ctx.ia<SalidaIa>('IA-15', {
      cliente: { nombre: proyecto.cliente.nombre },
      glosario,
      kit: { nombre: textoSeguro(kitNombre), disposiciones: permitidas.join(', ') },
      personaje: personaje ? `${textoSeguro(personaje.nombre)} (poses: ${(personaje.poses.length ? personaje.poses : ['explicando', 'advirtiendo', 'celebrando', 'pensando', 'neutral']).join(', ')})` : 'sin personaje: no incluyas el campo personaje',
      objetivo: objetivo || null,
      disposicionesVecinas: vecinas.length ? vecinas.join(', ') : '(ninguna todavía)',
      pantalla: { id: p.id },
      guion: JSON.stringify({
        id: p.id, tipo: p.tipo, titulo: textoSeguro(p.titulo), textoPantalla: textoSeguro(p.textoPantalla), narracion: textoSeguro(p.narracion),
        visual: textoSeguro(p.visual), ...(p.actividad ? { actividad: { tipo: p.actividad.tipo, consigna: textoSeguro(p.actividad.consigna) } } : {}),
      }, null, 2),
      ...revisionDe(p.id, sinActividad(anteriorDe.get(p.id))),
    }, {
      version: VERSION_PROMPT,
      ...(ctx.proveedor !== 'simulado' ? { validarExtra: revisarPantalla({ pantalla: p, permitidas, vecinas }) } : {}),
    });
    const { pantallaId: _id, actividad: _a, personaje: pose, ...salida } = r.datos;
    // La actividad es la del guion, con sus datos de IA-07 (HU-0407).
    const actividad = p.actividad ? { ...p.actividad, interaccion: await datosActividad(p) } : undefined;
    // En exploración, la escena que pidió IA-15 es la imagen de la actividad: lleva su id para la etapa de ilustraciones.
    const pedidosImagen = actividad?.tipo === 'INT-06'
      ? pedidosDeExploracion(p.id, salida.pedidosImagen, actividad.interaccion?.datos as Record<string, unknown> | undefined)
      : salida.pedidosImagen;
    // El personaje solo si el kit tiene uno.
    listas[i] = {
      ...salida, pedidosImagen, id: p.id, orden: i + 1, capsulaId, titulo: p.titulo,
      ...(personaje && pose ? { personaje: pose } : {}),
      ...(actividad ? { actividad } : {}),
    };
    await avisar();
  });
  await cola;

  const pantallas = listas as PantallaCompuesta[];
  const advertencias = repeticionesSeguidas(pantallas).map((t) => `${t.ids.join(', ')} usan seguidas la disposición ${t.disposicion}`);
  if (proyecto.cliente.kit === null) advertencias.unshift('El cliente no tiene kit: las pantallas usan los colores y modelos del estilo base');

  // ---- Documento del curso (CP-042) ----
  const porId = new Map(pantallas.map((x) => [x.id, x]));
  const guionDe = new Map(guion.capsulas.flatMap((c) => c.pantallas.map((p) => [p.id, p])));
  const recursos: Record<string, unknown>[] = [];
  const agregarRecurso = (r: Record<string, unknown>) => {
    if (!recursos.some((x) => x.id === r.id)) recursos.push(r);
  };
  const origenDe = (p: PantallaGuion): Origen => {
    const d = p.origen.tipo === 'documento' ? resumen.documentos.find((x) => x.materialId === p.origen.documentoId) : undefined;
    const material = d ? proyecto.materiales.find((m) => m.id === d.materialId) : undefined;
    if (!d || !material) return { tipo: p.origen.tipo === 'documento' ? 'ia' : p.origen.tipo, revisado: false };
    const rec = recursoDe(material.recursoId);
    agregarRecurso({ id: d.materialId, tipo: 'documento', origen: 'cliente', nombre: d.nombre, mime: rec?.mime ?? 'application/pdf' });
    return { tipo: 'documento', documentoId: d.materialId, paginas: p.origen.paginas ?? [], revisado: false };
  };
  if (personaje) {
    agregarRecurso({ id: personaje.recursoId, tipo: 'svg', origen: 'biblioteca', nombre: recursoDe(personaje.recursoId)?.nombre ?? 'personaje.svg', mime: 'image/svg+xml' });
  }
  // La escena de cada exploración: se registra ahora y la dibuja la etapa de ilustraciones.
  for (const x of pantallas.filter((y) => y.actividad?.tipo === 'INT-06')) {
    agregarRecurso({ id: `${x.id}-escena`, tipo: 'imagen', origen: 'generado', nombre: `${x.id}-escena.png`, mime: 'image/png' });
  }
  if (video) {
    const rec = recursoDe(video.recursoId)!;
    agregarRecurso({ id: rec.id, tipo: 'video', origen: 'cliente', nombre: rec.nombre, mime: rec.mime });
  }

  const modulos = estructura.modulos.map((m) => ({
    id: m.id, titulo: soloEs(m.titulo, proyecto.nombre),
    capsulas: m.capsulas.map((c) => ({
      id: c.id, titulo: soloEs(c.titulo, proyecto.nombre), objetivoIds: c.objetivoIds, duracionEstimadaMin: c.duracionEstimadaMin,
      pantallas: c.pantallas.flatMap((e) => {
        const x = porId.get(e.id);
        const g = guionDe.get(e.id);
        if (!x || !g) return [];
        const bloques = bloquesDe(x, origenDe(g), { personajeRecursoId: personaje?.recursoId ?? null, videoRecursoId: video?.recursoId ?? null });
        const conPersonaje = bloques.some((b) => b.tipo === 'personaje');
        return [{
          id: x.id, titulo: { es: g.titulo }, tipo: tipoCurso(e.tipo, x.disposicion),
          ...(e.objetivoIds.length ? { objetivoIds: e.objetivoIds } : {}),
          plantilla: plantillas.get(x.disposicion)!, estado: 'propuesta-ia', obligatoria: true, bloques,
          // ADR-033 · El personaje dice la narración y, después, la información adicional del guion.
          ...(narracionCompleta(g) ? { narracion: narracion(narracionCompleta(g), voz, conPersonaje ? `${x.id}-personaje` : undefined) } : {}),
          disposicion: x.disposicion, fondo: x.fondo as RolColor,
        }];
      }),
    })),
  }));

  const conDatos = pantallas.filter((x) => x.actividad?.interaccion);
  const sumativa = conDatos.some((x) => x.actividad!.interaccion!.modo === 'sumativa');
  const ahora = new Date().toISOString();
  const documento = {
    versionEsquema: VERSION_ESQUEMA,
    id: `curso-${proyecto.id}`,
    metadatos: {
      titulo: { es: tituloDelCurso(proyecto.nombre, modulos) }, cliente: { id: proyecto.cliente.id, nombre: proyecto.cliente.nombre }, publico: proyecto.publico ?? '',
      duracionEstimadaMin: modulos.flatMap((m) => m.capsulas).reduce((n, c) => n + c.duracionEstimadaMin, 0), autor: 'Generador Aptio', creado: ahora, actualizado: ahora,
    },
    idiomas: ['es'], modoIdioma: 'unico', kitMarcaId: kit?.id ?? 'estilo-base',
    objetivos: estructura.objetivos.map((o) => ({ id: o.id, texto: soloEs(o.texto, o.verbo), nivelBloom: o.nivelBloom })),
    modulos,
    // Con un reto final sumativo, la nota define el completado; sin él, basta recorrer las pantallas obligatorias.
    seguimiento: { criterioCompletado: sumativa ? 'sumativa' : 'pantallas-obligatorias', notaMinima: 70, intentosMaximos: null, notaReportada: 'mejor' },
    recursos,
  };
  // HU-0604 · Generar de nuevo cambia el contenido, no los retoques del editor: cada pantalla que sigue con su id
  // conserva sus extras, y sus ajustes si mantiene la disposición (RN-06-3, SUP-43).
  const anterior = await ctx.bd.curso.findUnique({ where: { proyectoId: proyecto.id }, select: { documento: true } });
  if (anterior) {
    const viejas = new Map(pantallasDe(anterior.documento as unknown as CursoDoc).map((p) => [p.id, p]));
    for (const p of pantallasDe(documento as unknown as CursoDoc)) {
      const vieja = viejas.get(p.id);
      if (vieja) conservarRetoques(vieja, p);
    }
    // HU-1822 · Al rehacer con indicaciones, la pantalla editada a mano que no se citó queda tal como estaba en el curso.
    if (conservadas.length) {
      for (const m of (documento as unknown as CursoDoc).modulos) {
        for (const c of m.capsulas) c.pantallas = c.pantallas.map((p) => (conservadas.includes(p.id) && viejas.has(p.id) ? structuredClone(viejas.get(p.id)!) : p));
      }
    }
  }
  const v = validarCurso(documento);
  if (!v.valido) throw new Error(`El curso armado no valida: ${v.errores.slice(0, 3).join('; ')}`);

  // Generar de nuevo reemplaza el documento; la versión anterior queda en el historial.
  const curso = await ctx.bd.$transaction(async (tx) => {
    const previo = await tx.curso.findUnique({ where: { proyectoId: proyecto.id } });
    const c = previo
      ? await tx.curso.update({ where: { id: previo.id }, data: { documento: documento as Prisma.InputJsonValue, versionEsquema: VERSION_ESQUEMA, version: { increment: 1 } } })
      : await tx.curso.create({ data: { organizacionId: ctx.organizacionId, proyectoId: proyecto.id, versionEsquema: VERSION_ESQUEMA, documento: documento as Prisma.InputJsonValue } });
    await tx.cursoVersion.create({ data: { cursoId: c.id, version: c.version, documento: documento as Prisma.InputJsonValue, motivo: 'generación' } });
    // HU-0501: las observaciones por reglas se calculan de nuevo con el curso nuevo; las demás se conservan.
    await recalcularReglas(tx, c.id, documento);
    return c;
  });

  const final: PantallasCurso = { ...datos(), pantallas, advertencias, curso: { id: curso.id, version: curso.version } };
  return { texto: textoPantallas(pantallas.length, lista.length, true, conDatos.length, reutilizadas, Boolean(ctx.indicaciones), conservadas.length), datos: final };
};

/** La composición anterior sin los datos de la actividad (esos van a IA-07). */
function sinActividad(p: PantallaCompuesta | undefined) {
  if (!p) return undefined;
  const { actividad: _a, ...resto } = p;
  return resto;
}

/** Huella estable de lo que pide una pantalla: si cambia el guion, el kit, los objetivos o el prompt, se compone de nuevo. */
export function huellaPantalla(entrada: unknown): string {
  return createHash('sha256').update(JSON.stringify(entrada)).digest('hex').slice(0, 32);
}

/** Las pantallas del avance anterior que traen su huella (un avance sin huellas no se reutiliza). */
function reutilizables(parcial: unknown): { pantalla: PantallaCompuesta; huella: string }[] {
  const d = parcial as Partial<PantallasCurso> | null | undefined;
  if (!d || !Array.isArray(d.pantallas) || !d.huellas || typeof d.huellas !== 'object') return [];
  return d.pantallas.flatMap((p) => (p && typeof p.id === 'string' && typeof d.huellas![p.id] === 'string' ? [{ pantalla: p, huella: d.huellas![p.id]! }] : []));
}

function soloEs(t: { es?: string; en?: string }, respaldo: string): { es: string } {
  return { es: t.es?.trim() || t.en?.trim() || respaldo };
}

/** Narración pendiente de voz (la genera la etapa 6): el hash liga el audio al texto y a la voz del kit. */
function narracion(texto: string, voz: { proveedor: string; voz: string; velocidad?: number }, personajeBloqueId?: string) {
  const velocidad = voz.velocidad ?? 1;
  const hashTexto = hashNarracion(texto, voz.voz, velocidad);
  return {
    texto: { es: texto },
    ...(personajeBloqueId ? { personajeBloqueId } : {}),
    porIdioma: { es: { estado: 'pendiente', voz: { proveedor: voz.proveedor, voz: voz.voz, velocidad }, hashTexto } },
  };
}
