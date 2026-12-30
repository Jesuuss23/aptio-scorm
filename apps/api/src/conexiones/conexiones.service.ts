import { Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { ConfigProveedor, Prisma } from '@aptio/db';
import {
  MODELO_ELEVEN_V4, MODELO_ELEVENLABS, MODELO_GEMINI_POR_DEFECTO, MODELO_OPENAI_POR_DEFECTO, MODELO_POR_DEFECTO, probarAnthropic, probarGemini, probarOpenAI, sintetizarElevenLabs, sintetizarGoogle,
  modeloVigente, variableGemini, variableOpenAI,
} from '@aptio/ai';
import {
  CONEXIONES, type DefinicionConexion, definicionConexion, inicioMesLima, modelosDe, type TareaConexion, tareaDeRuta, type VocesConexion,
} from '@aptio/schema/conexiones';
import { direccionDelCurso } from '@aptio/schema/ilustraciones';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import { organizacionDe } from '../comun/organizacion.js';
import type { UsuarioSesion } from '../comun/roles.js';
import type { ConexionEntradaDto, ConexionesIADto, ConexionIADto, ProveedorPorKitDto, PruebaProveedorDto, UsoProveedorDto } from './conexiones.dto.js';

const modo = () => ((process.env.PROVEEDORES_MODO ?? 'simulado') === 'simulado' ? 'simulado' : 'real');
/** Variable de modelo del entorno por tarea de texto, como en los prompts. */
const VARIABLE_MODELO: Partial<Record<TareaConexion, string>> = {
  TEXTO: 'ANTHROPIC_MODEL_TEXTO', PANTALLAS: 'ANTHROPIC_MODEL_PANTALLAS', TRADUCCION: 'ANTHROPIC_MODEL_RAPIDO', CALIDAD: 'ANTHROPIC_MODEL_RAPIDO',
};
const VOZ_PRUEBA = { es: 'es-US-Neural2-A', en: 'en-US-Neural2-F' } as const;
const redondear = (usd: number) => Math.round(usd * 10_000) / 10_000;
/** Lo usado en el mes por proveedor y modelo, de mayor a menor gasto (y, a igual gasto, por trabajos). */
const usoDe = (grupos: { proveedor: string; modelo: string; _sum: { costoUsd: unknown }; _count: { _all: number } }[]): UsoProveedorDto[] =>
  grupos
    .map((g) => ({ proveedor: g.proveedor, modelo: g.modelo, trabajos: g._count._all, costoUsd: redondear(Number(g._sum.costoUsd ?? 0)) }))
    .sort((a, b) => b.costoUsd - a.costoUsd || b.trabajos - a.trabajos);

/**
 * HU-1304 · Conexiones IA por organización (M13). Las claves viven solo en variables de entorno: aquí se informa si
 * existen, nunca su valor (RN-13-3). El worker lee estas filas en cada trabajo (CP-099) y aplica el límite (CP-100).
 */
@Injectable()
export class ConexionesService {
  private readonly registro = new Logger('ConexionesIA');
  constructor(private readonly baseDatos: BaseDatosService) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  private tarea(valor: string): TareaConexion {
    const t = tareaDeRuta(valor);
    if (!t) throw new NotFoundException({ codigo: 'TAREA_NO_EXISTE', mensaje: `La tarea ${valor} no es de la lista de Conexiones IA` });
    return t;
  }

  private claveConfigurada(d: DefinicionConexion, proveedor: string): boolean {
    const variable = d.opciones.find((o) => o.proveedor === proveedor)?.variableClave;
    return variable ? Boolean(process.env[variable]) : !d.opciones.find((o) => o.proveedor === proveedor)?.proximamente;
  }

  /** Modelo del entorno para el proveedor: ANTHROPIC_MODEL_* para Claude, OPENAI_MODEL_* para ChatGPT (ADR-014), GEMINI_MODEL_* para Gemini (ADR-015). */
  private modeloPorDefecto(d: DefinicionConexion, proveedor: string): string {
    const variable = VARIABLE_MODELO[d.tarea];
    if (proveedor === 'openai') return (variable && process.env[variableOpenAI(variable)]) || MODELO_OPENAI_POR_DEFECTO;
    if (proveedor === 'gemini') return modeloVigente((variable && process.env[variableGemini(variable)]) || MODELO_GEMINI_POR_DEFECTO);
    if (proveedor === 'elevenlabs') return MODELO_ELEVENLABS;
    if (proveedor === 'eleven-v4') return MODELO_ELEVEN_V4;
    return variable ? process.env[variable] || MODELO_POR_DEFECTO : (d.opciones.find((o) => o.proveedor === proveedor)?.modeloPorDefecto ?? d.modeloPorDefecto);
  }

  /**
   * CP-413 · El proveedor de las ilustraciones lo decide la dirección de arte de cada kit (la misma regla que usa el
   * worker), no esta tabla: los clientes activos por proveedor, del más usado al menos usado. Las demás tareas, null.
   */
  private async porKit(tarea: TareaConexion, organizacionId: string): Promise<ProveedorPorKitDto[] | null> {
    if (tarea !== 'IMAGEN') return null;
    const kits = await this.bd.kitMarca.findMany({
      where: { cliente: { organizacionId, activo: true } }, select: { estilo: true, direccionArte: true, cliente: { select: { nombre: true } } }, orderBy: { cliente: { nombre: 'asc' } },
    });
    const grupos = new Map<string, string[]>();
    for (const k of kits) {
      const { proveedor } = direccionDelCurso(null, k).direccion;
      grupos.set(proveedor, [...(grupos.get(proveedor) ?? []), k.cliente.nombre]);
    }
    return [...grupos].map(([proveedor, clientes]) => ({ proveedor, clientes })).sort((a, b) => b.clientes.length - a.clientes.length);
  }

  private aDto(d: DefinicionConexion, fila: ConfigProveedor | undefined, gasto: number, usadoMes: UsoProveedorDto[] = [], porKit: ProveedorPorKitDto[] | null = null): ConexionIADto {
    const proveedor = fila?.proveedor ?? d.proveedorPorDefecto;
    // SUP-433 · Un modelo retirado por el proveedor se muestra ya cambiado por su reemplazo.
    const modelo = fila?.modelo ? modeloVigente(fila.modelo) : this.modeloPorDefecto(d, proveedor);
    const limite = fila?.limiteGastoMensualUsd == null ? null : Number(fila.limiteGastoMensualUsd);
    const voces = d.tarea === 'VOZ' ? (((fila?.parametros as { voces?: VocesConexion } | null)?.voces ?? {}) as VocesConexion) : null;
    return {
      tarea: d.tarea, nombre: d.nombre, proveedor, modelo,
      opciones: d.opciones.map((o) => ({ proveedor: o.proveedor, nombre: o.nombre, ...(o.proximamente ? { proximamente: true } : {}), ...(o.modelos ? { modelos: o.modelos } : {}) })),
      modelos: modelosDe(d, proveedor), fijo: d.fijo, voces, claveConfigurada: porKit?.length ? porKit.every((k) => this.claveConfigurada(d, k.proveedor)) : this.claveConfigurada(d, proveedor), costoEstimadoScormUsd: d.costoEstimadoScorm,
      gastoMesUsd: redondear(gasto), limiteGastoMensualUsd: limite, limiteAlcanzado: limite !== null && gasto >= limite,
      configurada: Boolean(fila), actualizadoEn: fila?.actualizadoEn.toISOString() ?? null, usadoMes, porKit,
    };
  }

  async listar(u: UsuarioSesion, ahora = new Date()): Promise<ConexionesIADto> {
    const organizacionId = organizacionDe(u);
    const desde = inicioMesLima(ahora);
    const [filas, gastos, porKit] = await Promise.all([
      this.bd.configProveedor.findMany({ where: { organizacionId } }),
      // Cierre 4.4 · Por proveedor y modelo: la tabla dice con qué se trabajó de verdad, no solo lo que está elegido.
      this.bd.trabajoIA.groupBy({ by: ['tipo', 'proveedor', 'modelo'], where: { organizacionId, creadoEn: { gte: desde } }, _sum: { costoUsd: true }, _count: { _all: true } }),
      this.porKit('IMAGEN', organizacionId),
    ]);
    const gastoDe = (t: TareaConexion) => gastos.filter((g) => g.tipo === t).reduce((n, g) => n + Number(g._sum.costoUsd ?? 0), 0);
    const conexiones = CONEXIONES.map((d) => this.aDto(d, filas.find((f) => f.tarea === d.tarea), gastoDe(d.tarea), usoDe(gastos.filter((g) => g.tipo === d.tarea)), d.tarea === 'IMAGEN' ? porKit : null));
    const limites = conexiones.flatMap((c) => (c.limiteGastoMensualUsd === null ? [] : [c.limiteGastoMensualUsd]));
    const lima = new Date(desde.getTime());
    return {
      mes: `${lima.getUTCFullYear()}-${String(lima.getUTCMonth() + 1).padStart(2, '0')}`, modo: modo(),
      gastoMesUsd: redondear(gastos.reduce((n, g) => n + Number(g._sum.costoUsd ?? 0), 0)),
      limiteTotalUsd: limites.length ? redondear(limites.reduce((a, b) => a + b, 0)) : null,
      conexiones,
    };
  }

  async guardar(u: UsuarioSesion, valor: string, dto: ConexionEntradaDto): Promise<ConexionIADto> {
    const organizacionId = organizacionDe(u);
    const tarea = this.tarea(valor);
    const d = definicionConexion(tarea);
    const actual = await this.bd.configProveedor.findUnique({ where: { organizacionId_tarea: { organizacionId, tarea } } });
    const proveedor = dto.proveedor ?? actual?.proveedor ?? d.proveedorPorDefecto;
    const opcion = d.opciones.find((o) => o.proveedor === proveedor);
    if (!opcion || (opcion.proximamente && proveedor !== d.proveedorPorDefecto)) {
      throw new UnprocessableEntityException({ codigo: 'PROVEEDOR_NO_VALIDO', mensaje: opcion ? `${opcion.nombre} llega próximamente` : `${proveedor} no es un proveedor de ${d.nombre}` });
    }
    const cambiaProveedor = proveedor !== (actual?.proveedor ?? d.proveedorPorDefecto);
    const porDefecto = this.modeloPorDefecto(d, proveedor);
    const modelo = dto.modelo ?? (cambiaProveedor ? porDefecto : actual?.modelo ? modeloVigente(actual.modelo) : porDefecto);
    // Los modelos de texto deben tener tarifa registrada y ser del proveedor elegido: sin ella el worker no puede calcular el costo.
    const modelos = modelosDe(d, proveedor);
    if (modelos.length && !modelos.includes(modelo)) {
      throw new UnprocessableEntityException({ codigo: 'MODELO_NO_VALIDO', mensaje: `${modelo} no es un modelo de ${opcion.nombre} con tarifa registrada; elige ${modelos.join(', ')}` });
    }
    const vocesAntes = ((actual?.parametros as { voces?: VocesConexion } | null)?.voces ?? {}) as VocesConexion;
    const voces: VocesConexion = { ...vocesAntes, ...(dto.voces?.es ? { es: dto.voces.es.trim() } : {}), ...(dto.voces?.en ? { en: dto.voces.en.trim() } : {}) };
    if (tarea !== 'VOZ' && dto.voces) throw new UnprocessableEntityException({ codigo: 'NO_VALIDO', mensaje: 'Solo la voz tiene voces por idioma' });
    const limite = dto.limiteGastoMensualUsd === undefined ? (actual?.limiteGastoMensualUsd ?? null) : dto.limiteGastoMensualUsd;
    const datos = {
      proveedor, modelo, limiteGastoMensualUsd: limite,
      ...(tarea === 'VOZ' ? { parametros: { voces } as Prisma.InputJsonValue } : {}),
    };
    const fila = await this.bd.configProveedor.upsert({
      where: { organizacionId_tarea: { organizacionId, tarea } },
      create: { organizacionId, tarea, ...datos },
      update: datos,
    });
    await this.bd.auditoria.create({
      data: {
        organizacionId, usuarioId: u.id, accion: 'CONEXION_IA_GUARDADA', entidad: 'ConfigProveedor', entidadId: fila.id,
        datos: {
          tarea, proveedor, modelo, limiteGastoMensualUsd: limite === null ? null : Number(limite),
          ...(actual ? { antes: { proveedor: actual.proveedor, modelo: actual.modelo, limiteGastoMensualUsd: actual.limiteGastoMensualUsd === null ? null : Number(actual.limiteGastoMensualUsd) } } : {}),
        },
      },
    });
    const usos = await this.bd.trabajoIA.groupBy({ by: ['proveedor', 'modelo'], where: { organizacionId, tipo: tarea, creadoEn: { gte: inicioMesLima(new Date()) } }, _sum: { costoUsd: true }, _count: { _all: true } });
    return this.aDto(d, fila, usos.reduce((n, g) => n + Number(g._sum.costoUsd ?? 0), 0), usoDe(usos), await this.porKit(tarea, organizacionId));
  }

  /** Llamada mínima al proveedor activo; no se registra en TrabajoIA ni cuesta en modo simulado. */
  async probar(u: UsuarioSesion, valor: string): Promise<PruebaProveedorDto> {
    const organizacionId = organizacionDe(u);
    const tarea = this.tarea(valor);
    const d = definicionConexion(tarea);
    const fila = await this.bd.configProveedor.findUnique({ where: { organizacionId_tarea: { organizacionId, tarea } } });
    const conexion = this.aDto(d, fila ?? undefined, 0);
    // CP-413 · En Ilustraciones se prueban los proveedores que usan los kits: el primero que falla es la respuesta.
    const enKits = (await this.porKit(tarea, organizacionId)) ?? [];
    if (enKits.length === 0) return this.probarConexion(tarea, d, conexion);
    const pruebas: PruebaProveedorDto[] = [];
    for (const { proveedor } of enKits) {
      const modelo = this.modeloPorDefecto(d, proveedor);
      const prueba = await this.probarConexion(tarea, d, { ...conexion, proveedor, modelo, claveConfigurada: this.claveConfigurada(d, proveedor) });
      if (!prueba.ok) return prueba;
      pruebas.push(prueba);
    }
    return { ...pruebas[0]!, mensaje: [...new Set(pruebas.map((p) => p.mensaje))].join('; '), latenciaMs: pruebas.reduce((n, p) => n + p.latenciaMs, 0) };
  }

  private async probarConexion(tarea: TareaConexion, d: DefinicionConexion, c: ConexionIADto): Promise<PruebaProveedorDto> {
    const inicio = Date.now();
    const fin = (ok: boolean, mensaje: string, m: 'simulado' | 'real' = 'real'): PruebaProveedorDto => ({ ok, modo: m, proveedor: c.proveedor, modelo: c.modelo, mensaje, latenciaMs: Date.now() - inicio });
    if (modo() === 'simulado') return fin(true, 'simulado, OK', 'simulado');
    const variable = d.opciones.find((o) => o.proveedor === c.proveedor)?.variableClave;
    const clave = variable ? process.env[variable] : undefined;
    if (variable && !clave) return fin(false, `Falta la clave: define ${variable} en el entorno del servidor`);
    try {
      if (c.proveedor === 'anthropic') {
        const r = await probarAnthropic({ apiKey: clave!, modelo: c.modelo });
        return fin(true, `Claude respondió con ${r.modelo}`);
      }
      if (c.proveedor === 'openai') {
        await probarOpenAI({ apiKey: clave! });
        return fin(true, 'OpenAI aceptó la llave');
      }
      if (c.proveedor === 'gemini' || c.proveedor === 'gemini-image') {
        await probarGemini({ apiKey: clave! });
        return fin(true, 'Gemini aceptó la llave');
      }
      // Eleven v4 va por la cola de fal y cobra por caracteres: no hay llamada mínima sin costo; la voz se oye en el kit.
      if (c.proveedor === 'eleven-v4') return fin(true, 'La llave de fal está configurada; escucha la voz en Kit de marca › Voces');
      if (tarea === 'VOZ') {
        const pedido = { ssml: 'Hola', idioma: 'es' as const, voz: c.voces?.es ?? VOZ_PRUEBA.es, modelo: c.modelo };
        const audio = c.proveedor === 'elevenlabs'
          ? await sintetizarElevenLabs({ ...pedido, voz: c.voces?.es ?? '' }, { apiKey: clave! })
          : await sintetizarGoogle(pedido, { apiKey: clave! });
        return fin(true, `${c.opciones.find((o) => o.proveedor === c.proveedor)?.nombre} respondió (${audio.audio.byteLength} bytes de audio)`);
      }
      return fin(c.claveConfigurada, c.claveConfigurada ? 'Sin llamada de prueba para esta tarea: está configurada' : 'Esta tarea todavía no tiene proveedor');
    } catch (e) {
      // El mensaje de los clientes solo trae el estado HTTP: nunca la clave.
      const mensaje = e instanceof Error ? e.message : 'El proveedor no respondió';
      this.registro.warn(`Prueba de ${tarea} con ${c.proveedor} falló: ${mensaje}`);
      return fin(false, mensaje);
    }
  }
}
