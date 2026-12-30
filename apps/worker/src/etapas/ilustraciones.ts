// HU-1805 (ADR-018) · Etapa 5 «Ilustraciones»: dibuja los pedidos de imagen de las pantallas con una dirección de arte
// común (técnica, luz, escenario recurrente, paleta exacta del kit y reglas). Corre en dos fases:
// 1. Muestra: unas pocas imágenes repartidas por el curso (SUP-380). La etapa queda en revisión; rechazarla con
//    indicaciones rehace solo la muestra, con las indicaciones como notas del director de arte, y no cobra el lote.
// 2. Lote: al aprobar la muestra la API vuelve a encolar la etapa (`muestraAprobada`) y se dibuja el resto; las de la
//    muestra se conservan. Las imágenes entran al curso como bloques `imagen` (la escena de una exploración, INT-06, en
//    su interacción); una pantalla editada a mano no se toca (HU-1822).
// Cada imagen queda como Recurso con proveedor, modelo y licencia (ADR-010) y como TrabajoIA de tipo IMAGEN, con el
// límite de gasto revisado antes de cada una. IA-11 v2 escribe el sujeto y la escena; el estilo común lo agrega el código.
// HU-1808 · La dirección sale del curso, del kit o se deriva de su estilo (`direccionDelCurso`).
// HU-2014 (ADR-025) · Con el personaje del cliente y su ficha aprobada, IA-11 v3 marca las imágenes donde aparece y
// a esas van como referencias la ficha (frente y en su escenario) y el escenario del kit (o, sin él, la primera de
// estilo): 2 o 3 imágenes, como pide la especificación, con sus rasgos en el prompt. Sin ficha aprobada no se dibuja con el personaje. El logo nunca lo dibuja la IA: es capa de la plantilla.
import { createHash, randomUUID } from 'node:crypto';
import { costoFal, costoGeminiImage, costoGptImage, costoImagen, type GeneradorImagen, type ImagenGenerada, ImagenNoDisponible, licenciaImagen, MODELO_NANO_BANANA, neutralizar, PREVISTO_GEMINI_IMAGE_USD, PREVISTO_GPT_IMAGE_USD, type RelacionAspecto } from '@aptio/ai';
import type { Prisma } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import { numerarIndicaciones, type PantallaCompuesta, type PantallasCurso } from '@aptio/schema/generacion';
import {
  type DecisionesImagenes, type DireccionArte, direccionDelCurso, elegirMuestra, estiloComun, type IlustracionesCurso, type ImagenIlustracion, MAX_REHECHOS_IMAGEN, type OrigenDireccion,
  type PedidoIlustracion, pedidosDelCurso, type RepartoColor, textoIlustraciones,
} from '@aptio/schema/ilustraciones';
import type { Paleta } from '@aptio/schema/marca';
import { CATALOGO_CALIDAD } from '@aptio/schema/nivel-calidad';
import { puedeUsarPersonaje } from '@aptio/schema/ficha-personaje';
import type { PersonajeKit } from '@aptio/schema/personaje-kit';
import { ANCHO_WEBP_PAQUETE, esProveedorRico, PESO_MAX_WEBP, promptNanoBanana, promptRehacerNanoBanana, referenciasActivas, respaldoDe } from '@aptio/schema/ilustraciones';
import sharp from 'sharp';
import { vigilarLimite } from '../conexiones.js';
import { nivelDelContexto } from '../ia.js';
import { previstoPeticion, tarifasVigentesFal, vigilarLimitePlanIa } from '../tarifas-fal.js';
import { type ContextoEtapa, type EjecutorEtapa, GeneracionCancelada } from '../generar.js';
import { conProcedencia } from '../procedencia.js';
import { enParalelo } from './voz.js';
import { coloresConRol, medirProporciones, normalizarPaletaSvg, rasterizarSvg, repartoMedio, revisarSerie } from './vectorial/index.js';

/** Imágenes que se piden a la vez. */
export const EN_PARALELO_IMAGEN = 3;
/** Intentos por imagen antes de dejar la etapa en error (las ya listas se conservan). */
export const INTENTOS_IMAGEN = 3;
/** Pedidos por llamada a IA-11 (máximo del esquema de salida). */
export const PEDIDOS_POR_LLAMADA = 40;

export interface DependenciasIlustraciones {
  generar: GeneradorImagen;
  subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void>;
  /** HU-2004 · URL firmada de un objeto del almacén: las referencias del kit y la ilustración que se rehace van así a fal. */
  urlFirmada?: (clave: string) => Promise<string>;
  /** Espera entre intentos (en las pruebas, 0). */
  esperaMs?: number;
  /** HU-2005 · Pasar al proveedor de respaldo cuando el principal sigue fallando (por defecto, sí). */
  respaldo?: boolean;
}

/**
 * HU-2004 · El WebP del paquete: 1920 px de ancho en la proporción pedida y menos de 200 KB, bajando la calidad
 * de 80 a 50 si hace falta. El PNG original queda aparte como evidencia (ADR-010).
 */
export async function aWebpPaquete(png: Uint8Array, relacion: RelacionAspecto = '16:9'): Promise<{ datos: Uint8Array; ancho: number; alto: number; calidad: number }> {
  // La proporción pedida se respeta siempre: 2752 × 1536 (casi 16:9) se recorta al centro a 1920 × 1080.
  const [a, b] = relacion.split(':').map(Number) as [number, number];
  const ancho = a >= b ? ANCHO_WEBP_PAQUETE : Math.round((ANCHO_WEBP_PAQUETE * a) / b);
  const alto = Math.round((ancho * b) / a);
  // El fondo liso que rodea al motivo queda transparente, para que la imagen se apoye sobre el fondo de cada pantalla
  // (claro u oscuro) sin un recuadro de otro color.
  const { data: crudo, info: dim } = await sharp(png).resize({ width: ancho, height: alto, fit: 'cover' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const pixeles = new Uint8Array(crudo.buffer, crudo.byteOffset, crudo.byteLength);
  quitarFondoLiso(pixeles, dim.width, dim.height);
  const base = sharp(Buffer.from(pixeles), { raw: { width: dim.width, height: dim.height, channels: 4 } });
  let ultimo: { datos: Uint8Array; ancho: number; alto: number; calidad: number } | undefined;
  for (const calidad of [80, 70, 60, 50]) {
    const { data, info } = await base.clone().webp({ quality: calidad, alphaQuality: 90 }).toBuffer({ resolveWithObject: true });
    ultimo = { datos: new Uint8Array(data), ancho: info.width, alto: info.height, calidad };
    if (data.byteLength <= PESO_MAX_WEBP) break;
  }
  return ultimo!;
}

/** Distancia de color (el mayor canal) bajo la cual un píxel es parte del fondo liso. */
const TOLERANCIA_FONDO = 18;
/** Parte del borde que debe ser del mismo color para tratarlo como fondo liso (el suelo puede ocupar el borde inferior). */
const BORDE_LISO_MIN = 0.6;

/**
 * Regla de la dirección de arte «Fondo liso del color de fondo del kit»: si el borde de la imagen es mayormente de un
 * solo color, ese fondo (lo unido al borde) queda transparente, con el contorno suavizado. Una escena que llena el
 * cuadro, con un borde variado, no se toca. Trabaja sobre RGBA en el lugar; devuelve si quitó el fondo.
 */
export function quitarFondoLiso(px: Uint8Array, ancho: number, alto: number): boolean {
  const borde: number[] = [];
  for (let x = 0; x < ancho; x++) borde.push(x, (alto - 1) * ancho + x);
  for (let y = 1; y < alto - 1; y++) borde.push(y * ancho, y * ancho + ancho - 1);
  // El color del fondo: la mediana de cada canal en el borde.
  const mediana = (c: number) => {
    const v = borde.map((i) => px[i * 4 + c]!).sort((a, b) => a - b);
    return v[v.length >> 1]!;
  };
  const ref = [mediana(0), mediana(1), mediana(2)] as const;
  const distancia = (i: number) => Math.max(Math.abs(px[i * 4]! - ref[0]), Math.abs(px[i * 4 + 1]! - ref[1]), Math.abs(px[i * 4 + 2]! - ref[2]));
  const lisos = borde.filter((i) => px[i * 4 + 3]! > 0 && distancia(i) <= TOLERANCIA_FONDO);
  if (lisos.length < borde.length * BORDE_LISO_MIN) return false;
  // Relleno desde el borde: solo el fondo unido al borde, nunca un blanco dentro del motivo.
  const fondo = new Uint8Array(ancho * alto);
  const pila = lisos.slice();
  for (const i of pila) fondo[i] = 1;
  while (pila.length) {
    const i = pila.pop()!;
    const x = i % ancho;
    for (const j of [x > 0 ? i - 1 : -1, x < ancho - 1 ? i + 1 : -1, i - ancho, i + ancho]) {
      if (j < 0 || j >= fondo.length || fondo[j]) continue;
      if (distancia(j) <= TOLERANCIA_FONDO) {
        fondo[j] = 1;
        pila.push(j);
      }
    }
  }
  for (let i = 0; i < fondo.length; i++) {
    if (fondo[i]) {
      px[i * 4 + 3] = 0;
      continue;
    }
    // Contorno: el píxel del motivo que toca el fondo y se le parece queda semitransparente (sin halo).
    const x = i % ancho;
    const tocaFondo = (x > 0 && fondo[i - 1]) || (x < ancho - 1 && fondo[i + 1]) || fondo[i - ancho] || fondo[i + ancho];
    if (tocaFondo) {
      const d = distancia(i);
      if (d < TOLERANCIA_FONDO * 3) px[i * 4 + 3] = Math.round((px[i * 4 + 3]! * (d - TOLERANCIA_FONDO)) / (TOLERANCIA_FONDO * 2));
    }
  }
  return true;
}

type SalidaIa11 = {
  pedidos: {
    pedidoId: string; reutilizarRecursoId: string | null; prompt: string; evitar?: string; formato: 'svg' | 'png'; relacionAspecto: RelacionAspecto;
    alt?: { es?: string; en?: string }; decorativa: boolean; conPersonaje?: boolean;
  }[];
};

type BloqueDoc = { id: string; tipo: string; recursoId?: string; decorativa?: boolean; alt?: { es?: string }; interaccion?: { tipo?: string; datos?: Record<string, unknown> } };
type PantallaDoc = { id: string; estado?: string; bloques: BloqueDoc[] };
type RecursoDoc = { id: string; tipo: string; origen: string; nombre: string; mime: string };
type CursoDoc = { modulos: { capsulas: { pantallas: PantallaDoc[] }[] }[]; recursos: RecursoDoc[] };

const pantallasDe = (d: CursoDoc) => d.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
const extension = (mime: string) => (mime === 'image/svg+xml' ? 'svg' : mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png');

/** Las indicaciones del diseñador al rehacer, como notas en una línea cada una (datos neutralizados). */
export function notasDeIndicaciones(ctx: Pick<ContextoEtapa, 'indicaciones'>): string[] {
  const prefijo = { conservar: 'Keep', quitar: 'Remove', agregar: 'Add', contenidoAdicional: 'Context', comentario: 'Note' } as const;
  return numerarIndicaciones(ctx.indicaciones).map((x) => `${prefijo[x.campo]}${x.ref ? ` [${x.ref}]` : ''}: ${neutralizar(x.texto).replace(/[\r\n]+/g, ' ')}`);
}

/** Prompt cuando IA-11 no devolvió el pedido: sujeto y escena desde la descripción de IA-15 (en español; el estilo va aparte). */
export const promptLocal = (p: PedidoIlustracion) => `${p.uso === 'icono' ? 'Simple icon of' : 'Illustration of'}: ${p.descripcion.replace(/[\r\n]+/g, ' ')}`;

/**
 * SUP-485 · En una exploración, los puntos se ubican antes de dibujar: el dibujo recibe dónde va cada cosa (en % desde la
 * izquierda y desde arriba) para que el punto caiga sobre lo que nombra.
 */
export function composicionDePuntos(pantalla: Pick<PantallaCompuesta, 'actividad'> | undefined): string {
  if (pantalla?.actividad?.tipo !== 'INT-06') return '';
  const puntos = (pantalla.actividad.interaccion?.datos as { puntos?: { x: number; y: number; titulo?: { es?: string } }[] } | undefined)?.puntos ?? [];
  const lugares = puntos.filter((x) => x.titulo?.es).map((x) => `"${neutralizar(x.titulo!.es!).replace(/[\r\n"]+/g, ' ')}" centered at ${Math.round(x.x)}% from the left and ${Math.round(x.y)}% from the top`);
  return lugares.length ? ` Composition, fill the whole frame edge to edge and place each element exactly here (do not write any text or labels): ${lugares.join('; ')}.` : '';
}

export function crearEtapaIlustraciones({ generar, subir, urlFirmada, esperaMs = 1000, respaldo: conRespaldo = true }: DependenciasIlustraciones): EjecutorEtapa {
  return async (ctx: ContextoEtapa) => {
    const pantallasEtapa = ctx.anteriores.PANTALLAS as PantallasCurso | undefined;
    if (!pantallasEtapa?.pantallas) throw new Error('Falta la etapa 4 (Pantallas con el kit): las ilustraciones salen de sus pedidos de imagen');
    const proyecto = await ctx.bd.proyecto.findFirstOrThrow({
      where: { id: ctx.proyectoId, organizacionId: ctx.organizacionId },
      select: { id: true, clienteId: true, cliente: { select: { kit: { select: { estilo: true, paleta: true, direccionArte: true, logoRecursoId: true, personaje: true, referenciasEstilo: true, personajeCliente: true } } } } },
    });
    const kit = proyecto.cliente.kit;
    const curso = await ctx.bd.curso.findUnique({ where: { proyectoId: proyecto.id } });
    if (!curso) throw new Error('Falta el curso: la etapa 4 (Pantallas con el kit) debe terminar antes');

    const previo = (ctx.anterior ?? ctx.parcial) as IlustracionesCurso | undefined;
    const pedidos = pedidosDelCurso(pantallasEtapa.pantallas);
    // Fase: el lote solo después de aprobar la muestra; rehacer con indicaciones vuelve siempre a una muestra nueva.
    const lote = !ctx.indicaciones && (previo?.fase === 'lote' || (previo?.fase === 'muestra' && previo.muestraAprobada === true));
    const elegida = previo?.direccion && previo.origenDireccion
      ? { direccion: previo.direccion, origen: previo.origenDireccion }
      : direccionDelCurso(ctx.parametros.direccionArte, kit);
    const direccion: DireccionArte = elegida.direccion;
    const origenDireccion: OrigenDireccion = elegida.origen;
    // La paleta con la que se compusieron las pantallas: la del kit o la del estilo base.
    const paleta: Paleta = (kit?.paleta as Paleta | undefined) ?? pantallasEtapa.kit.paleta;
    // Regla «Fondo liso del color de fondo del kit»: sin un fondo propio en la dirección, el del kit (antes, blanco).
    const fondoKit = `plain flat ${paleta.fondo}`;
    const notas = ctx.indicaciones ? [...(previo?.notas ?? []), ...notasDeIndicaciones(ctx)].slice(-12) : (previo?.notas ?? []);
    const muestraIds = lote && previo?.muestraIds?.length ? previo.muestraIds.filter((id) => pedidos.some((p) => p.pedidoId === id)) : elegirMuestra(pedidos);
    const objetivo = lote ? pedidos : pedidos.filter((p) => muestraIds.includes(p.pedidoId));

    const advertencias: string[] = [];
    if (!kit) advertencias.push('El cliente no tiene kit: las ilustraciones usan la dirección y los colores del estilo base');
    else if (origenDireccion === 'derivada') advertencias.push('La dirección de arte se propuso desde el estilo del kit: al aprobar la muestra queda guardada en el kit');

    // Lo ya dibujado que sigue valiendo: en el lote, la muestra aprobada y lo que avanzó; en una muestra que se continúa
    // (sin indicaciones), lo que ya estaba. Rehacer la muestra la dibuja de nuevo.
    const listas = new Map<string, ImagenIlustracion>();
    if (previo && !ctx.indicaciones) {
      for (const x of previo.imagenes ?? []) if (objetivo.some((p) => p.pedidoId === x.pedidoId)) listas.set(x.pedidoId, x);
    }
    let simulada = previo && !ctx.indicaciones ? previo.simulada : false;
    const datos = (): IlustracionesCurso => {
      // HU-2006 · Recraft: cada imagen se compara con el reparto de color de la muestra (aprobada, en el lote) y se marca
      // para el revisor si se aleja; no bloquea (ADR-017).
      const imagenes = objetivo.flatMap((p) => listas.get(p.pedidoId) ?? []);
      const deLaMuestra = imagenes.filter((x) => muestraIds.includes(x.pedidoId) && x.proporciones).map((x) => x.proporciones!);
      const referencia: RepartoColor | undefined = lote ? (previo?.repartoReferencia ?? repartoMedio(deLaMuestra)) : repartoMedio(deLaMuestra);
      const marcas = revisarSerie(referencia, imagenes.map((x) => ({ id: x.pedidoId, ...(x.proporciones ? { proporciones: x.proporciones } : {}) })));
      return {
        fase: lote ? 'lote' : 'muestra', direccion, origenDireccion, paleta, notas, total: pedidos.length, muestraIds,
        imagenes: imagenes.map(({ revisarColor: _r, ...x }) => (marcas.has(x.pedidoId) ? { ...x, revisarColor: marcas.get(x.pedidoId)! } : x)),
        simulada, advertencias: [...advertencias, ...(fueraDePaleta.size ? [`Recraft usó ${fueraDePaleta.size === 1 ? 'un color' : `${fueraDePaleta.size} colores`} fuera de la paleta (${[...fueraDePaleta].slice(0, 5).join(', ')}): se ${fueraDePaleta.size === 1 ? 'llevó' : 'llevaron'} al color del kit más cercano`] : [])],
        ...(lote && referencia ? { repartoReferencia: referencia } : {}),
      };
    };
    const fueraDePaleta = new Set<string>();
    const coloresKit = coloresConRol(paleta);

    if (!pedidos.length) {
      const d: IlustracionesCurso = { ...datos(), fase: 'lote' };
      return { texto: 'Ninguna pantalla pide imágenes', datos: d };
    }

    // HU-1807 · Decisiones por imagen que dejó la API: se aplican sobre el lote y se van quitando a medida que se cumplen
    // (si la etapa se corta, al continuar no se vuelve a cobrar lo que ya se rehízo).
    let quedan: DecisionesImagenes | undefined = lote && !ctx.indicaciones && previo?.pendientes ? structuredClone(previo.pendientes) : undefined;
    const hayDecisiones = () => Boolean(quedan && ((quedan.rehacer?.length ?? 0) + (quedan.reemplazar?.length ?? 0) + (quedan.elegir?.length ?? 0)));
    const conPendientes = (): IlustracionesCurso => ({ ...datos(), ...(quedan && hayDecisiones() ? { pendientes: quedan } : {}) });

    const faltan = objetivo.filter((p) => !listas.has(p.pedidoId));
    let cola = ctx.avance(textoIlustraciones(datos(), false), conPendientes());
    const avisar = () => (cola = cola.then(() => ctx.avance(textoIlustraciones(datos(), false), conPendientes())));
    const estilo = estiloComun(direccion, paleta, notas);

    // HU-2004 (ADR-025) · Nano Banana Pro: el estilo lo fijan las referencias del kit (según el nivel: cuántas, cuántas
    // propuestas por pantalla y la resolución); el prompt es el base del anexo con el asunto de IA-11. HU-2005: GPT Image
    // en OpenAI usa lo mismo, como principal elegido en el kit o como respaldo automático del otro.
    const fal = esProveedorRico(direccion.proveedor);
    let respaldo = conRespaldo ? respaldoDe(direccion.proveedor) : null;
    const nivelCalidad = await nivelDelContexto(ctx.bd, { organizacionId: ctx.organizacionId, proyectoId: proyecto.id });
    const nivel = CATALOGO_CALIDAD[nivelCalidad].ilustraciones;
    const referencias: { recursoId: string; claveS3: string }[] = [];
    if (fal) {
      const activas = referenciasActivas(kit?.referenciasEstilo).slice(0, nivel.referencias);
      const filas = activas.length ? await ctx.bd.recurso.findMany({ where: { id: { in: activas.map((r) => r.recursoId) }, organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId }, select: { id: true, claveS3: true } }) : [];
      for (const r of activas) {
        const f = filas.find((x) => x.id === r.recursoId);
        if (f) referencias.push({ recursoId: f.id, claveS3: f.claveS3 });
      }
      // SUP-431 · Nano Banana Pro es el proveedor por defecto y también dibuja sin referencias (texto a imagen): la serie
      // sale menos pareja, así que se avisa. GPT Image sí las necesita, como principal o como respaldo.
      if (!referencias.length) {
        if (direccion.proveedor === 'gpt-image') throw new Error('GPT Image necesita al menos una referencia de estilo activa en el kit del cliente: súbela en Kit de marca › Referencias de estilo');
        advertencias.push(`El kit no tiene referencias de estilo: ${direccion.proveedor === 'gemini-image' ? 'Gemini 3 Pro Image' : 'Nano Banana Pro'} dibuja solo con el texto y la serie puede salir menos pareja. Súbelas en Kit de marca › Referencias de estilo`);
        respaldo = null;
      }
      if (referencias.length && !urlFirmada) throw new Error('El worker no puede firmar las URLs de las referencias del kit');
    }
    /** URL firmada de un objeto del almacén (la ilustración que se rehace); sin firmador no se puede enviar a fal. */
    const firmar = (clave: string) => {
      if (!urlFirmada) throw new Error('El worker no puede firmar las URLs de las referencias del kit');
      return urlFirmada(clave);
    };
    // HU-2014 · El personaje del cliente: solo con la ficha aprobada y un proveedor con referencias.
    const personajeCliente = kit?.personajeCliente as PersonajeKit | null | undefined;
    const refsPersonaje: { recursoId: string; claveS3: string }[] = [];
    let escenarioPersonaje = false;
    if (personajeCliente && puedeUsarPersonaje(personajeCliente)) {
      if (!fal) advertencias.push(`El personaje del cliente solo se dibuja con Nano Banana Pro, Gemini 3 Pro Image o GPT Image: con ${direccion.proveedor} las ilustraciones van sin él`);
      else {
        const ficha = await ctx.bd.fichaPersonaje.findFirst({ where: { clienteId: proyecto.clienteId, estado: 'APROBADA' }, orderBy: { aprobadaEn: 'desc' }, include: { tomas: true } });
        const tomaDe = (t: string) => ficha?.tomas.find((x) => x.toma === t && x.estado === 'LISTA')?.recursoId;
        const ids = [tomaDe('frente'), tomaDe('escenario'), personajeCliente.escenarioRecursoId].filter((x): x is string => Boolean(x));
        const filas = ids.length ? await ctx.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId }, select: { id: true, claveS3: true } }) : [];
        for (const id of ids.slice(0, 2)) {
          const f = filas.find((x) => x.id === id);
          if (f) refsPersonaje.push({ recursoId: f.id, claveS3: f.claveS3 });
        }
        const escena = filas.find((x) => x.id === personajeCliente.escenarioRecursoId);
        if (refsPersonaje.length) {
          escenarioPersonaje = Boolean(escena) || Boolean(tomaDe('escenario'));
          if (escena && !refsPersonaje.some((r) => r.recursoId === escena.id)) refsPersonaje.push({ recursoId: escena.id, claveS3: escena.claveS3 });
          else if (referencias[0]) refsPersonaje.push(referencias[0]);
        }
        if (!refsPersonaje.length) advertencias.push('No se encontraron las imágenes de la ficha aprobada del personaje del cliente: las ilustraciones van sin él');
      }
      if (!fal || !refsPersonaje.length) await avisar();
    }
    const rasgosPersonaje = refsPersonaje.length && personajeCliente ? personajeCliente.descripcionPrompt.replace(/[\r\n]+/g, ' ').trim() : '';
    /** Con el personaje: su ficha y su escenario (o la primera de estilo) en lugar de las referencias de estilo. */
    const refsDe = (conPersonaje?: boolean) => (conPersonaje ? refsPersonaje : referencias);
    const urlsReferencias = async (conPersonaje?: boolean) => Promise.all(refsDe(conPersonaje).map((r) => urlFirmada!(r.claveS3)));
    const personajeEnPrompt = (conPersonaje?: boolean) => (conPersonaje ? { personaje: { rasgos: rasgosPersonaje, conEscenario: escenarioPersonaje } } : {});
    const tarifas = fal ? await tarifasVigentesFal(ctx.bd) : [];

    /** Una llamada al proveedor (con sus variantes), con reintentos, costo, TrabajoIA y un Recurso por imagen. */
    const dibujar = async (p: Pick<PedidoIlustracion, 'pedidoId'>, pedido: { prompt: string; evitar?: string; formato: 'svg' | 'png'; relacionAspecto: RelacionAspecto; alt: string; variantes?: number; editarClave?: string; conPersonaje?: boolean }) => {
      let imagen: ImagenGenerada | undefined;
      let ultimoError = '';
      let costo = 0;
      let trabajoId: string | undefined;
      let motivoRespaldo: string | undefined;
      // HU-2005 · Primero el principal con sus reintentos; si sigue sin responder, el respaldo con los suyos.
      for (const proveedor of [direccion.proveedor, ...(respaldo ? [respaldo] : [])]) {
      if (imagen) break;
      if (proveedor !== direccion.proveedor) motivoRespaldo = ultimoError;
      for (let intento = 1; intento <= INTENTOS_IMAGEN && !imagen; intento++) {
        await ctx.comprobar();
        await vigilarLimite(ctx.bd, ctx.organizacionId, 'IMAGEN', { proyectoId: proyecto.id, generacionId: ctx.generacionId || null });
        if (fal) {
          // HU-2003 · El tope de IA del plan, con el costo previsto según las tarifas vigentes.
          const previstoUsd = proveedor === 'gpt-image'
            ? PREVISTO_GPT_IMAGE_USD * (pedido.variantes ?? 1)
            : proveedor === 'gemini-image' ? PREVISTO_GEMINI_IMAGE_USD[nivel.resolucion] * (pedido.variantes ?? 1)
            : previstoPeticion(MODELO_NANO_BANANA, { num_images: pedido.variantes ?? 1, resolution: nivel.resolucion }, tarifas);
          await vigilarLimitePlanIa(ctx.bd, { organizacionId: ctx.organizacionId, proyectoId: proyecto.id, previstoUsd });
        }
        const inicio = Date.now();
        try {
          imagen = await generar({
            prompt: pedido.prompt, ...(pedido.evitar ? { evitar: pedido.evitar } : {}), formato: pedido.formato, relacionAspecto: pedido.relacionAspecto, proveedor,
            colores: [paleta.primario, paleta.secundario, paleta.acento, paleta.texto], fondo: paleta.fondo, ...(pedido.variantes && pedido.variantes > 1 ? { variantes: pedido.variantes } : {}),
            ...(fal ? { referencias: await urlsReferencias(pedido.conPersonaje), resolucion: nivel.resolucion, ...(pedido.editarClave ? { editar: await firmar(pedido.editarClave) } : {}) } : {}),
          });
          const cantidad = 1 + (imagen.extras?.length ?? 0);
          costo = imagen.fal
            ? (costoFal(imagen.fal.endpoint, imagen.fal.entrada, { images: Array.from({ length: cantidad }) }, tarifas) ?? 0)
            : imagen.openai ? costoGptImage(imagen.openai.tokens) : imagen.google ? costoGeminiImage(imagen.google) : costoImagen(pedido.formato, imagen.proveedor, cantidad);
          if (imagen.simulada) costo = 0;
          trabajoId = randomUUID();
          await ctx.bd.trabajoIA.create({
            data: {
              id: trabajoId, organizacionId: ctx.organizacionId, proyectoId: proyecto.id, generacionId: ctx.generacionId || null, tarea: 'IMAGEN', tipo: 'IMAGEN',
              proveedor: imagen.proveedor, modelo: imagen.modelo, imagenes: cantidad, costoUsd: costo, estado: 'COMPLETADO', intentos: intento, duracionMs: Date.now() - inicio,
            },
          });
          await ctx.gastar(costo);
        } catch (err) {
          if (err instanceof GeneracionCancelada) throw err;
          ultimoError = err instanceof Error ? err.message : String(err);
          if (!(err instanceof ImagenNoDisponible)) throw err;
          if (intento < INTENTOS_IMAGEN && esperaMs) await new Promise((r) => setTimeout(r, esperaMs * intento));
        }
      }
      }
      if (!imagen) throw new Error(`La imagen ${p.pedidoId} falló ${INTENTOS_IMAGEN} veces${respaldo ? ` y también su respaldo (${respaldo})` : ''}: ${ultimoError}`);
      if (imagen.simulada) simulada = true;
      const variantes: { recursoId: string; mime: string; original?: string; proporciones?: RepartoColor }[] = [];
      for (const [i, generado] of [imagen.datos, ...(imagen.extras ?? [])].entries()) {
        const recursoId = randomUUID();
        const claveS3 = `org/${ctx.organizacionId}/${proyecto.clienteId}/${recursoId}`;
        // HU-2004 · De fal llega un PNG: se guarda como evidencia y al curso va el WebP de 1920 px.
        let cuerpo = generado;
        let mime = imagen.mime;
        let original: string | undefined;
        let medidas: { ancho: number; alto: number; calidad: number } | undefined;
        let vector: { proporciones: RepartoColor; ajustados: number; fueraDePaleta: string[]; c2pa: string; tonos: string } | undefined;
        if (!fal && mime === 'image/svg+xml' && direccion.proveedor === 'recraft') {
          // HU-2006 · El SVG del proveedor queda intacto como evidencia (con su C2PA); al curso va el normalizado a los
          // colores exactos del kit, con su reparto de color medido a 256 px.
          original = `${claveS3}.original.svg`;
          await subir(original, generado, mime);
          const tonos = direccion.tonos ?? 'aplanar';
          const n = normalizarPaletaSvg(new TextDecoder().decode(generado), coloresKit, { tonos });
          cuerpo = new TextEncoder().encode(n.svg);
          const raster = await rasterizarSvg(n.svg);
          vector = { proporciones: medirProporciones(raster.pixeles, coloresKit, n.mapaRoles), ajustados: n.cambios.filter((c) => c.clase !== 'exacto').length, fueraDePaleta: n.fueraDePaleta, c2pa: n.c2pa, tonos };
          for (const f of n.fueraDePaleta) fueraDePaleta.add(f);
        } else if (fal) {
          original = `${claveS3}.original.png`;
          await subir(original, generado, imagen.mime);
          const w = await aWebpPaquete(generado, pedido.relacionAspecto);
          cuerpo = w.datos;
          mime = 'image/webp';
          medidas = { ancho: w.ancho, alto: w.alto, calidad: w.calidad };
        }
        await subir(claveS3, cuerpo, mime);
        await ctx.bd.recurso.create({
          data: conProcedencia({
            id: recursoId, organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id,
            tipo: mime === 'image/svg+xml' ? 'SVG' : 'IMAGEN', origen: 'GENERADO', claveS3, mime, bytes: BigInt(cuerpo.byteLength),
            hash: createHash('sha256').update(cuerpo).digest('hex'), nombre: `${p.pedidoId}${i ? `-v${i + 1}` : ''}.${extension(mime)}`, alt: { es: pedido.alt },
            proveedor: imagen.proveedor, modelo: imagen.modelo, licencia: licenciaImagen(imagen.simulada ? 'simulado' : imagen.proveedor),
            metadatos: {
              prompt: pedido.prompt, pedidoId: p.pedidoId, formato: pedido.formato, relacionAspecto: pedido.relacionAspecto, ...(i ? { variante: i + 1 } : {}),
              ...(fal ? {
                ...(imagen.fal ? { requestId: imagen.fal.requestId, resolucion: imagen.fal.entrada.resolution } : {}),
                ...(imagen.openai ? { plataforma: 'openai', tamano: imagen.openai.tamano, tokens: imagen.openai.tokens }
                  : imagen.google ? { plataforma: 'google', resolucion: imagen.google.resolucion, tokens: imagen.google.tokens } : { plataforma: 'fal' }),
                ...(motivoRespaldo !== undefined ? { respaldo: { de: direccion.proveedor, motivo: motivoRespaldo.slice(0, 500) } } : {}),
                original, referencias: refsDe(pedido.conPersonaje).map((r) => r.recursoId), ...(pedido.conPersonaje ? { conPersonaje: true } : {}),
                costoUsd: Math.round((costo / (1 + (imagen.extras?.length ?? 0))) * 10_000) / 10_000, ...medidas, ...(pedido.editarClave ? { editadaDe: pedido.editarClave } : {}),
              } : {}),
              ...(vector ? { original, proporciones: vector.proporciones, paleta: { tonos: vector.tonos, ajustados: vector.ajustados, fueraDePaleta: vector.fueraDePaleta, c2pa: vector.c2pa } } : {}),
            } as Prisma.InputJsonValue,
          }),
        });
        variantes.push({ recursoId, mime, ...(original ? { original } : {}), ...(vector ? { proporciones: vector.proporciones } : {}) });
      }
      if (imagen.fal) {
        // La petición queda en el registro de fal: es lo que suma la conciliación semanal (HU-2003).
        await ctx.bd.peticionIA.create({
          data: {
            plataforma: 'fal', etapa: 'ilustraciones', endpoint: imagen.fal.endpoint, requestId: imagen.fal.requestId, estado: 'COMPLETADA',
            organizacionId: ctx.organizacionId, proyectoId: proyecto.id, trabajoIAId: trabajoId ?? null, nivelCalidad,
            // Las URLs firmadas no se guardan (caducan y no deben quedar en la base); sin referencias no hay ninguna.
            entrada: { ...imagen.fal.entrada, ...(Array.isArray(imagen.fal.entrada.image_urls) ? { image_urls: `${imagen.fal.entrada.image_urls.length} imágenes firmadas` } : {}) } as Prisma.InputJsonValue,
            referencia: { pedidoId: p.pedidoId, recursos: variantes.map((v) => v.recursoId) } as Prisma.InputJsonValue,
            archivos: variantes.map((v) => ({ clave: v.original, recursoId: v.recursoId })) as Prisma.InputJsonValue,
            costoUsd: costo, costoEsEstimado: true, enviadaEn: new Date(), completadaEn: new Date(),
          },
        });
      }
      return {
        recursoId: variantes[0]!.recursoId, mime: variantes[0]!.mime, costo, variantes: variantes.map(({ recursoId, mime }) => ({ recursoId, mime })), original: variantes[0]!.original,
        requestId: imagen.fal?.requestId, proveedor: imagen.proveedor, modelo: imagen.modelo, proporciones: variantes[0]!.proporciones, ...(motivoRespaldo !== undefined ? { respaldo: true } : {}),
      };
    };

    if (quedan) {
      // Reemplazar por una de la biblioteca: solo si el recurso sigue siendo del cliente (no se cobra, SUP-383).
      const ids = (quedan.reemplazar ?? []).map((r) => r.recursoId);
      const validos = ids.length
        ? await ctx.bd.recurso.findMany({ where: { id: { in: ids }, organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId, tipo: { in: ['IMAGEN', 'SVG'] } }, select: { id: true, mime: true } })
        : [];
      for (const r of quedan.reemplazar ?? []) {
        const x = listas.get(r.pedidoId);
        const rec = validos.find((v) => v.id === r.recursoId);
        if (!rec) throw new Error(`El recurso ${r.recursoId} ya no está en la biblioteca del cliente: elige otro para ${r.pedidoId}`);
        if (!x) continue;
        const { variantes: _v, ...resto } = x;
        listas.set(r.pedidoId, { ...resto, recursoId: rec.id, mime: rec.mime, prompt: 'reutilizar', reutilizada: true });
      }
      // Elegir otra variante: ya está generada, no llama al proveedor (SUP-382).
      for (const e of quedan.elegir ?? []) {
        const x = listas.get(e.pedidoId);
        const v = x?.variantes?.find((y) => y.recursoId === e.recursoId);
        if (x && v) {
          // HU-2006 · El reparto de color de la variante elegida (lo guardó su recurso).
          const { proporciones: _q, ...resto } = x;
          const m = (await ctx.bd.recurso.findUnique({ where: { id: v.recursoId }, select: { metadatos: true } }))?.metadatos as { proporciones?: RepartoColor } | null;
          listas.set(e.pedidoId, { ...resto, recursoId: v.recursoId, mime: v.mime, ...(m?.proporciones ? { proporciones: m.proporciones } : {}) });
        }
      }
      quedan = { ...(quedan.rehacer?.length ? { rehacer: quedan.rehacer } : {}) };
      await avisar();
      // Rehacer con su indicación: solo esas llaman al proveedor y suman al límite del mes (ADR-019).
      await enParalelo([...(quedan.rehacer ?? [])], EN_PARALELO_IMAGEN, async (r) => {
        const x = listas.get(r.pedidoId);
        const pedido = pedidos.find((p) => p.pedidoId === r.pedidoId);
        if (!x || !pedido) return;
        const indicaciones = [...(x.indicaciones ?? []), r.indicacion.trim()].slice(-MAX_REHECHOS_IMAGEN);
        const sujeto = x.sujeto ?? promptLocal(pedido);
        const cambios = indicaciones.map((t) => neutralizar(t).replace(/[\r\n]+/g, ' ')).join('; ');
        // HU-2004 · Con Nano Banana Pro se edita la ilustración actual (va como primera imagen) con la indicación del revisor.
        const editarClave = fal && !x.reutilizada ? (x.original ?? (await ctx.bd.recurso.findUnique({ where: { id: x.recursoId }, select: { claveS3: true } }))?.claveS3) : undefined;
        const conPersonaje = Boolean(x.conPersonaje && refsPersonaje.length);
        const prompt = editarClave ? promptRehacerNanoBanana(indicaciones, { conPersonaje }) : fal && refsDe(conPersonaje).length ? promptNanoBanana({ asunto: `${sujeto}. Requested changes: ${cambios}`, fondo: direccion.fondo || fondoKit, suelo: direccion.suelo, notas, ...personajeEnPrompt(conPersonaje) }) : `${sujeto}. Requested changes: ${cambios}. ${estilo}`;
        const formato = fal ? 'png' : x.mime === 'image/svg+xml' ? 'svg' : 'png';
        const relacionAspecto: RelacionAspecto = fal ? (x.uso === 'icono' ? '1:1' : '16:9') : (x.relacionAspecto ?? (x.uso === 'icono' ? '1:1' : '4:3'));
        const d = await dibujar(x, { prompt, formato, relacionAspecto, alt: x.alt, variantes: r.variantes ?? 1, ...(editarClave ? { editarClave } : {}), ...(conPersonaje ? { conPersonaje } : {}) });
        const { variantes: _v, original: _o, requestId: _r, modelo: _m, referencias: _f, respaldo: _p, proporciones: _q, conPersonaje: _c, ...resto } = x;
        listas.set(r.pedidoId, {
          ...resto, recursoId: d.recursoId, mime: d.mime, prompt, sujeto, relacionAspecto, reutilizada: false, rehechos: (x.rehechos ?? 0) + 1, indicaciones,
          costoUsd: Math.round((x.costoUsd + d.costo) * 10_000) / 10_000, ...(d.variantes.length > 1 ? { variantes: d.variantes } : {}),
          ...(d.original ? { original: d.original } : {}), ...(fal ? { referencias: refsDe(conPersonaje).map((y) => y.recursoId) } : {}), ...(conPersonaje ? { conPersonaje: true } : {}), ...(d.requestId ? { requestId: d.requestId } : {}), ...(d.modelo ? { modelo: d.modelo } : {}), ...(d.respaldo ? { respaldo: d.proveedor } : {}), ...(d.proporciones ? { proporciones: d.proporciones } : {}),
        });
        quedan = { rehacer: (quedan?.rehacer ?? []).filter((y) => y.pedidoId !== r.pedidoId) };
        await avisar();
      });
      quedan = undefined;
    }

    // Biblioteca del cliente (sin el logo ni el personaje, y sin lo generado para este mismo curso).
    const excluidos = [kit?.logoRecursoId, (kit?.personaje as { recursoId?: string } | null)?.recursoId].filter((x): x is string => Boolean(x));
    const biblioteca = faltan.length ? await ctx.bd.recurso.findMany({
      where: {
        organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId, tipo: { in: ['IMAGEN', 'SVG'] }, origen: { in: ['SUBIDO', 'BIBLIOTECA', 'GENERADO'] },
        NOT: [{ proyectoId: proyecto.id }, { id: { in: excluidos } }],
      },
      orderBy: { creadoEn: 'desc' }, take: 60, select: { id: true, nombre: true, alt: true, mime: true },
    }) : [];
    const enBiblioteca = new Map(biblioteca.map((r) => [r.id, r]));

    // IA-11 v3: sujeto, escena, formato y alt de cada pedido pendiente, en lotes de 40.
    const salida = new Map<string, SalidaIa11['pedidos'][number]>();
    for (let i = 0; i < faltan.length; i += PEDIDOS_POR_LLAMADA) {
      const parte = faltan.slice(i, i + PEDIDOS_POR_LLAMADA);
      const r = await ctx.ia<SalidaIa11>('IA-11', {
        direccion: { tecnica: direccion.tecnica, luz: direccion.luz, escenario: direccion.escenario, reglas: direccion.reglas.join('; ') },
        paleta: Object.entries(paleta).map(([rol, hex]) => `${rol} ${hex}`).join(', '),
        notas: notas.join('\n') || '(sin notas)',
        personaje: rasgosPersonaje ? `${neutralizar(personajeCliente!.nombre)}: ${neutralizar(rasgosPersonaje)}` : '(sin personaje del cliente)',
        biblioteca: biblioteca.length
          ? biblioteca.map((b) => `- ${b.id}: ${neutralizar((b.alt as { es?: string } | null)?.es ?? b.nombre).replace(/[\r\n]+/g, ' ')}`).join('\n')
          : '(vacía)',
        pedidos: parte.map((p) => `- ${p.pedidoId} · pantalla ${p.pantallaId} · ${p.uso}: ${neutralizar(p.descripcion).replace(/[\r\n]+/g, ' ')}`).join('\n'),
      }, { version: 'v3' });
      for (const x of r.datos.pedidos) salida.set(x.pedidoId, x);
    }

    await enParalelo(faltan, EN_PARALELO_IMAGEN, async (p) => {
      const ia = salida.get(p.pedidoId);
      const alt = ia?.alt?.es?.trim() || p.descripcion;
      const decorativa = ia?.decorativa ?? p.uso === 'fondo';
      // Reutilizar solo si el recurso está de verdad en la biblioteca del cliente.
      const reutilizado = ia?.reutilizarRecursoId ? enBiblioteca.get(ia.reutilizarRecursoId) : undefined;
      if (reutilizado) {
        listas.set(p.pedidoId, {
          pedidoId: p.pedidoId, pantallaId: p.pantallaId, uso: p.uso, descripcion: p.descripcion, recursoId: reutilizado.id, mime: reutilizado.mime,
          prompt: 'reutilizar', alt, decorativa, reutilizada: true, costoUsd: 0,
        });
        await avisar();
        return;
      }
      const sujeto = `${ia && ia.prompt.trim() !== 'reutilizar' ? ia.prompt.trim() : promptLocal(p)}${p.uso === 'escena' ? composicionDePuntos(pantallasEtapa.pantallas.find((x) => x.id === p.pantallaId)) : ''}`;
      // HU-2004 · Nano Banana Pro: el prompt base del anexo, 16:9 (1:1 en íconos), PNG y las propuestas que da el nivel.
      // HU-2014 · El personaje solo en escenas y principales que IA-11 marcó, con la ficha aprobada.
      const conPersonaje = Boolean(fal && refsPersonaje.length && ia?.conPersonaje && (p.uso === 'principal' || p.uso === 'escena'));
      // SUP-431 · Sin referencias, el prompt de Nano Banana Pro lleva el estilo de la dirección de arte en texto.
      const prompt = fal && refsDe(conPersonaje).length ? promptNanoBanana({ asunto: sujeto, fondo: direccion.fondo || fondoKit, suelo: direccion.suelo, notas, ...personajeEnPrompt(conPersonaje) }) : `${sujeto}. ${estilo}`;
      const formato = fal ? 'png' : (ia?.formato ?? 'svg');
      const relacionAspecto: RelacionAspecto = fal ? (p.uso === 'icono' ? '1:1' : '16:9') : (ia?.relacionAspecto ?? (p.uso === 'icono' ? '1:1' : '4:3'));
      const d = await dibujar(p, { prompt, ...(ia?.evitar && !fal ? { evitar: ia.evitar } : {}), formato, relacionAspecto, alt, ...(fal && nivel.propuestas > 1 ? { variantes: nivel.propuestas } : {}), ...(conPersonaje ? { conPersonaje } : {}) });
      listas.set(p.pedidoId, {
        pedidoId: p.pedidoId, pantallaId: p.pantallaId, uso: p.uso, descripcion: p.descripcion, recursoId: d.recursoId, mime: d.mime, prompt, sujeto, relacionAspecto,
        alt, decorativa, reutilizada: false, costoUsd: d.costo, ...(d.variantes.length > 1 ? { variantes: d.variantes } : {}),
        ...(d.original ? { original: d.original } : {}), ...(fal ? { referencias: refsDe(conPersonaje).map((y) => y.recursoId) } : {}), ...(conPersonaje ? { conPersonaje: true } : {}), ...(d.requestId ? { requestId: d.requestId } : {}), ...(d.modelo ? { modelo: d.modelo } : {}), ...(d.respaldo ? { respaldo: d.proveedor } : {}), ...(d.proporciones ? { proporciones: d.proporciones } : {}),
      });
      await avisar();
    });
    await cola;

    if (!lote) return { texto: textoIlustraciones(datos(), true), datos: datos() };

    // SUP-470 · Con «Fondo libre para el texto» en el kit, la ilustración principal deja la izquierda despejada: va de fondo.
    const sinTocar = await llevarAlCurso(ctx, curso.id, [...listas.values()], previo?.imagenes ?? [], fal && Boolean(direccion.fondo?.trim()));
    if (sinTocar.length) advertencias.push(`${sinTocar.join(', ')} ${sinTocar.length === 1 ? 'se editó' : 'se editaron'} a mano: sus imágenes quedan en la etapa y no se agregan solas`);
    const final: IlustracionesCurso = { ...datos(), ...(sinTocar.length ? { sinTocar } : {}) };
    return { texto: textoIlustraciones(final, true), datos: final };
  };
}

/**
 * Pone cada imagen en su pantalla: la escena de una exploración (INT-06) en su interacción y las demás como bloque
 * `imagen` con id del pedido. Una pantalla editada a mano no cambia (HU-1822). Devuelve las pantallas que no se tocaron.
 */
async function llevarAlCurso(ctx: ContextoEtapa, cursoId: string, imagenes: ImagenIlustracion[], anteriores: ImagenIlustracion[], comoFondo = false): Promise<string[]> {
  for (let intento = 0; intento < 3; intento++) {
    const actual = await ctx.bd.curso.findUniqueOrThrow({ where: { id: cursoId } });
    const doc = structuredClone(actual.documento) as unknown as CursoDoc;
    const sinTocar = new Set<string>();
    const usados = new Set<string>();
    const previoDe = new Map(anteriores.map((x) => [x.pedidoId, x.recursoId]));
    const porPantalla = new Map<string, ImagenIlustracion[]>();
    for (const x of imagenes) porPantalla.set(x.pantallaId, [...(porPantalla.get(x.pantallaId) ?? []), x]);
    const marcadores = new Set<string>();
    for (const p of pantallasDe(doc)) {
      const suyas = porPantalla.get(p.id);
      if (!suyas?.length) continue;
      if (p.estado && p.estado !== 'propuesta-ia') {
        sinTocar.add(p.id);
        // Lo que ya tenía de una corrida anterior sigue en el curso.
        for (const b of p.bloques) if (b.tipo === 'imagen' && b.recursoId) usados.add(b.recursoId);
        continue;
      }
      for (const x of suyas) {
        const exploracion = p.bloques.find((b) => b.tipo === 'interaccion' && b.interaccion?.tipo === 'INT-06' && [x.pedidoId, previoDe.get(x.pedidoId)].includes(b.interaccion.datos?.imagenId as string));
        if (exploracion?.interaccion?.datos) {
          // La escena se registró con un id provisional (`<pantalla>-escena`); ahora apunta al recurso real.
          marcadores.add(x.pedidoId);
          exploracion.interaccion.datos.imagenId = x.recursoId;
        } else {
          const bloque = { id: x.pedidoId, tipo: 'imagen', recursoId: x.recursoId, decorativa: x.decorativa, ...(x.decorativa ? {} : { alt: { es: x.alt } }), ...(comoFondo && (x.uso === 'principal' || x.uso === 'fondo') ? { comoFondo: true } : {}) };
          const i = p.bloques.findIndex((b) => b.id === x.pedidoId);
          if (i >= 0) p.bloques[i] = bloque;
          else p.bloques.push(bloque);
        }
        usados.add(x.recursoId);
      }
    }
    // Recursos: fuera los marcadores provisionales y las imágenes de corridas anteriores que ya no se usan.
    const previos = new Set(anteriores.map((x) => x.recursoId));
    doc.recursos = doc.recursos.filter((r) => !marcadores.has(r.id) && !(previos.has(r.id) && !usados.has(r.id)));
    for (const x of imagenes) {
      if (!usados.has(x.recursoId) || doc.recursos.some((r) => r.id === x.recursoId)) continue;
      doc.recursos.push({
        id: x.recursoId, tipo: x.mime === 'image/svg+xml' ? 'svg' : 'imagen', origen: x.reutilizada ? 'biblioteca' : 'generado',
        nombre: `${x.pedidoId}.${extension(x.mime)}`, mime: x.mime,
      });
    }
    const v = validarCurso(doc);
    if (!v.valido) throw new Error(`El curso con las ilustraciones no valida: ${v.errores.slice(0, 3).join('; ')}`);
    const guardado = await ctx.bd.$transaction(async (tx) => {
      const r = await tx.curso.updateMany({ where: { id: cursoId, version: actual.version }, data: { documento: doc as unknown as Prisma.InputJsonValue, version: actual.version + 1 } });
      if (!r.count) return false;
      await tx.cursoVersion.create({ data: { cursoId, version: actual.version + 1, documento: doc as unknown as Prisma.InputJsonValue, motivo: 'ilustraciones' } });
      return true;
    });
    if (guardado) return [...sinTocar];
  }
  throw new Error('El curso cambió muchas veces mientras se guardaban las ilustraciones; continúa la generación para reintentar');
}
