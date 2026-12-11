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
import { createHash, randomUUID } from 'node:crypto';
import { costoImagen, type GeneradorImagen, type ImagenGenerada, ImagenNoDisponible, licenciaImagen, neutralizar, type RelacionAspecto } from '@aptio/ai';
import type { Prisma } from '@aptio/db';
import { validarCurso } from '@aptio/schema';
import { numerarIndicaciones, type PantallasCurso } from '@aptio/schema/generacion';
import {
  type DecisionesImagenes, type DireccionArte, direccionDelCurso, elegirMuestra, estiloComun, type IlustracionesCurso, type ImagenIlustracion, MAX_REHECHOS_IMAGEN, type OrigenDireccion,
  type PedidoIlustracion, pedidosDelCurso, textoIlustraciones,
} from '@aptio/schema/ilustraciones';
import type { Paleta } from '@aptio/schema/marca';
import { vigilarLimite } from '../conexiones.js';
import { type ContextoEtapa, type EjecutorEtapa, GeneracionCancelada } from '../generar.js';
import { conProcedencia } from '../procedencia.js';
import { enParalelo } from './voz.js';

/** Imágenes que se piden a la vez. */
export const EN_PARALELO_IMAGEN = 3;
/** Intentos por imagen antes de dejar la etapa en error (las ya listas se conservan). */
export const INTENTOS_IMAGEN = 3;
/** Pedidos por llamada a IA-11 (máximo del esquema de salida). */
export const PEDIDOS_POR_LLAMADA = 40;

export interface DependenciasIlustraciones {
  generar: GeneradorImagen;
  subir: (clave: string, cuerpo: Uint8Array, mime: string) => Promise<void>;
  /** Espera entre intentos (en las pruebas, 0). */
  esperaMs?: number;
}

type SalidaIa11 = {
  pedidos: {
    pedidoId: string; reutilizarRecursoId: string | null; prompt: string; evitar?: string; formato: 'svg' | 'png'; relacionAspecto: RelacionAspecto;
    alt?: { es?: string; en?: string }; decorativa: boolean;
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

export function crearEtapaIlustraciones({ generar, subir, esperaMs = 1000 }: DependenciasIlustraciones): EjecutorEtapa {
  return async (ctx: ContextoEtapa) => {
    const pantallasEtapa = ctx.anteriores.PANTALLAS as PantallasCurso | undefined;
    if (!pantallasEtapa?.pantallas) throw new Error('Falta la etapa 4 (Pantallas con el kit): las ilustraciones salen de sus pedidos de imagen');
    const proyecto = await ctx.bd.proyecto.findFirstOrThrow({
      where: { id: ctx.proyectoId, organizacionId: ctx.organizacionId },
      select: { id: true, clienteId: true, cliente: { select: { kit: { select: { estilo: true, paleta: true, direccionArte: true, logoRecursoId: true, personaje: true } } } } },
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
    const datos = (): IlustracionesCurso => ({
      fase: lote ? 'lote' : 'muestra', direccion, origenDireccion, paleta, notas, total: pedidos.length, muestraIds,
      imagenes: objetivo.flatMap((p) => listas.get(p.pedidoId) ?? []), simulada, advertencias,
    });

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

    /** Una llamada al proveedor (con sus variantes), con reintentos, costo, TrabajoIA y un Recurso por imagen. */
    const dibujar = async (p: Pick<PedidoIlustracion, 'pedidoId'>, pedido: { prompt: string; evitar?: string; formato: 'svg' | 'png'; relacionAspecto: RelacionAspecto; alt: string; variantes?: number }) => {
      let imagen: ImagenGenerada | undefined;
      let ultimoError = '';
      let costo = 0;
      for (let intento = 1; intento <= INTENTOS_IMAGEN && !imagen; intento++) {
        await ctx.comprobar();
        await vigilarLimite(ctx.bd, ctx.organizacionId, 'IMAGEN', { proyectoId: proyecto.id, generacionId: ctx.generacionId || null });
        const inicio = Date.now();
        try {
          imagen = await generar({
            prompt: pedido.prompt, ...(pedido.evitar ? { evitar: pedido.evitar } : {}), formato: pedido.formato, relacionAspecto: pedido.relacionAspecto, proveedor: direccion.proveedor,
            colores: [paleta.primario, paleta.secundario, paleta.acento, paleta.texto], fondo: paleta.fondo, ...(pedido.variantes && pedido.variantes > 1 ? { variantes: pedido.variantes } : {}),
          });
          const cantidad = 1 + (imagen.extras?.length ?? 0);
          costo = costoImagen(pedido.formato, imagen.proveedor, cantidad);
          await ctx.bd.trabajoIA.create({
            data: {
              organizacionId: ctx.organizacionId, proyectoId: proyecto.id, generacionId: ctx.generacionId || null, tarea: 'IMAGEN', tipo: 'IMAGEN',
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
      if (!imagen) throw new Error(`La imagen ${p.pedidoId} falló ${INTENTOS_IMAGEN} veces: ${ultimoError}`);
      if (imagen.simulada) simulada = true;
      const variantes: { recursoId: string; mime: string }[] = [];
      for (const [i, cuerpo] of [imagen.datos, ...(imagen.extras ?? [])].entries()) {
        const recursoId = randomUUID();
        const claveS3 = `org/${ctx.organizacionId}/${proyecto.clienteId}/${recursoId}`;
        await subir(claveS3, cuerpo, imagen.mime);
        await ctx.bd.recurso.create({
          data: conProcedencia({
            id: recursoId, organizacionId: ctx.organizacionId, clienteId: proyecto.clienteId, proyectoId: proyecto.id,
            tipo: imagen.mime === 'image/svg+xml' ? 'SVG' : 'IMAGEN', origen: 'GENERADO', claveS3, mime: imagen.mime, bytes: BigInt(cuerpo.byteLength),
            hash: createHash('sha256').update(cuerpo).digest('hex'), nombre: `${p.pedidoId}${i ? `-v${i + 1}` : ''}.${extension(imagen.mime)}`, alt: { es: pedido.alt },
            proveedor: imagen.proveedor, modelo: imagen.modelo, licencia: licenciaImagen(imagen.simulada ? 'simulado' : imagen.proveedor),
            metadatos: { prompt: pedido.prompt, pedidoId: p.pedidoId, formato: pedido.formato, relacionAspecto: pedido.relacionAspecto, ...(i ? { variante: i + 1 } : {}) } as Prisma.InputJsonValue,
          }),
        });
        variantes.push({ recursoId, mime: imagen.mime });
      }
      return { recursoId: variantes[0]!.recursoId, mime: imagen.mime, costo, variantes };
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
        if (x && v) listas.set(e.pedidoId, { ...x, recursoId: v.recursoId, mime: v.mime });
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
        const prompt = `${sujeto}. Requested changes: ${cambios}. ${estilo}`;
        const formato = x.mime === 'image/svg+xml' ? 'svg' : 'png';
        const relacionAspecto: RelacionAspecto = x.relacionAspecto ?? (x.uso === 'icono' ? '1:1' : '4:3');
        const d = await dibujar(x, { prompt, formato, relacionAspecto, alt: x.alt, variantes: r.variantes ?? 1 });
        const { variantes: _v, ...resto } = x;
        listas.set(r.pedidoId, {
          ...resto, recursoId: d.recursoId, mime: d.mime, prompt, sujeto, relacionAspecto, reutilizada: false, rehechos: (x.rehechos ?? 0) + 1, indicaciones,
          costoUsd: Math.round((x.costoUsd + d.costo) * 100) / 100, ...(d.variantes.length > 1 ? { variantes: d.variantes } : {}),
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

    // IA-11 v2: sujeto, escena, formato y alt de cada pedido pendiente, en lotes de 40.
    const salida = new Map<string, SalidaIa11['pedidos'][number]>();
    for (let i = 0; i < faltan.length; i += PEDIDOS_POR_LLAMADA) {
      const parte = faltan.slice(i, i + PEDIDOS_POR_LLAMADA);
      const r = await ctx.ia<SalidaIa11>('IA-11', {
        direccion: { tecnica: direccion.tecnica, luz: direccion.luz, escenario: direccion.escenario, reglas: direccion.reglas.join('; ') },
        paleta: Object.entries(paleta).map(([rol, hex]) => `${rol} ${hex}`).join(', '),
        notas: notas.join('\n') || '(sin notas)',
        biblioteca: biblioteca.length
          ? biblioteca.map((b) => `- ${b.id}: ${neutralizar((b.alt as { es?: string } | null)?.es ?? b.nombre).replace(/[\r\n]+/g, ' ')}`).join('\n')
          : '(vacía)',
        pedidos: parte.map((p) => `- ${p.pedidoId} · pantalla ${p.pantallaId} · ${p.uso}: ${neutralizar(p.descripcion).replace(/[\r\n]+/g, ' ')}`).join('\n'),
      }, { version: 'v2' });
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
      const sujeto = ia && ia.prompt.trim() !== 'reutilizar' ? ia.prompt.trim() : promptLocal(p);
      const prompt = `${sujeto}. ${estilo}`;
      const formato = ia?.formato ?? 'svg';
      const relacionAspecto: RelacionAspecto = ia?.relacionAspecto ?? (p.uso === 'icono' ? '1:1' : '4:3');
      const d = await dibujar(p, { prompt, ...(ia?.evitar ? { evitar: ia.evitar } : {}), formato, relacionAspecto, alt });
      listas.set(p.pedidoId, {
        pedidoId: p.pedidoId, pantallaId: p.pantallaId, uso: p.uso, descripcion: p.descripcion, recursoId: d.recursoId, mime: d.mime, prompt, sujeto, relacionAspecto,
        alt, decorativa, reutilizada: false, costoUsd: d.costo,
      });
      await avisar();
    });
    await cola;

    if (!lote) return { texto: textoIlustraciones(datos(), true), datos: datos() };

    const sinTocar = await llevarAlCurso(ctx, curso.id, [...listas.values()], previo?.imagenes ?? []);
    if (sinTocar.length) advertencias.push(`${sinTocar.join(', ')} ${sinTocar.length === 1 ? 'se editó' : 'se editaron'} a mano: sus imágenes quedan en la etapa y no se agregan solas`);
    const final: IlustracionesCurso = { ...datos(), ...(sinTocar.length ? { sinTocar } : {}) };
    return { texto: textoIlustraciones(final, true), datos: final };
  };
}

/**
 * Pone cada imagen en su pantalla: la escena de una exploración (INT-06) en su interacción y las demás como bloque
 * `imagen` con id del pedido. Una pantalla editada a mano no cambia (HU-1822). Devuelve las pantallas que no se tocaron.
 */
async function llevarAlCurso(ctx: ContextoEtapa, cursoId: string, imagenes: ImagenIlustracion[], anteriores: ImagenIlustracion[]): Promise<string[]> {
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
          const bloque = { id: x.pedidoId, tipo: 'imagen', recursoId: x.recursoId, decorativa: x.decorativa, ...(x.decorativa ? {} : { alt: { es: x.alt } }) };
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
