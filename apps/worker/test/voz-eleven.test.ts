// HU-2007 (ADR-025) · CP-236 · Voz Eleven v4 por fal contra PostgreSQL: LOTO se narra con la voz del kit y los
// parámetros probados (estabilidad, similitud, velocidad, idioma, tiempos, normalización, MP3); cada narración queda
// en el registro de fal con su costo. Con la principal retirada, todo el curso sale con la de respaldo, queda en la
// auditoría y el administrador recibe el aviso.
import { type ClienteFal, MODELO_ELEVEN_V4, type PedidoVoz, proveedorSimulado, type Sintetizador, sintetizarElevenV4 } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { VOCES_APTIO } from '@aptio/schema/voz';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Correo } from '../src/correo.js';
import { EJECUTORES } from '../src/etapas/index.js';
import { crearEtapaVoz } from '../src/etapas/voz.js';
import { baseLista, escenario, etapaDe } from './apoyo-generacion.js';

/** fal de la prueba: se llama «fal» (para que se cobre), devuelve un MP3 y los tiempos por carácter; rechaza las voces retiradas. */
function falDePrueba(retiradas: string[] = []): ClienteFal & { entradas: Record<string, unknown>[] } {
  const entradas: Record<string, unknown>[] = [];
  return {
    nombre: 'fal', entradas,
    async enviar(_e, input) {
      if (retiradas.includes(String(input.voice))) throw Object.assign(new Error(`Voice ${String(input.voice)} not found`), { status: 422 });
      entradas.push(input);
      return { requestId: `req-voz-${entradas.length}-${Math.random().toString(36).slice(2, 8)}` };
    },
    async estado() { return 'COMPLETADA'; },
    async resultado(_e, id) {
      const texto = String(entradas[Number(id.split('-')[2]) - 1]!.text);
      return {
        audio: { url: 'data:audio/mpeg;base64,SUQz', content_type: 'audio/mpeg', file_name: 'output.mp3' },
        timestamps: [{ characters: [...texto], character_start_times_seconds: [...texto].map((_, i) => i * 0.06), character_end_times_seconds: [...texto].map((_, i) => (i + 1) * 0.06) }],
      };
    },
  };
}

describe.skipIf(!baseLista && !process.env.CI)('voz Eleven v4 (HU-2007)', () => {
  const e = escenario('vozeleven');
  const subir = async () => undefined;
  const correos: Correo[] = [];
  const enviar = async (c: Correo) => void correos.push(c);
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const sintetizador = (cliente: ClienteFal) => {
    const pedidos: PedidoVoz[] = [];
    const s: Sintetizador = async (p) => (pedidos.push(p), sintetizarElevenV4(p, { cliente, intervaloMs: 0, descargar: async () => new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]) }));
    return { s, pedidos };
  };

  beforeAll(async () => {
    await e.crear();
    await prisma.usuario.create({ data: { nombre: 'admin', email: `admin-vozeleven-${Date.now()}@prueba.test`, rol: 'ADMINISTRADOR', organizacionId: e.ids.orgId } });
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', tipografias: { titulos: 'Inter', textos: 'Inter' },
        paleta: { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#FFFFFF', texto: '#1A1A1A' },
        voces: { es: { proveedor: 'eleven-v4', voz: VOCES_APTIO.principal.id, nombre: VOCES_APTIO.principal.nombre, respaldo: VOCES_APTIO.respaldo.id, ultimoRecurso: VOCES_APTIO.ultimoRecurso.id, velocidad: 0.9, velocidadVideos: 1 } },
      },
    });
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: e.ids.orgId } });
    await prisma.auditoria.deleteMany({ where: { organizacionId: e.ids.orgId } });
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  it('CP-236 · LOTO se narra con la voz principal del kit y los parámetros probados', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    const cliente = falDePrueba();
    const { s, pedidos } = sintetizador(cliente);
    expect(await e.correr(generacionId, proveedorSimulado(), { ...hasta4, VOZ_ES: crearEtapaVoz({ sintetizar: s, subir, esperaMs: 0, enviar }) })).toEqual({ estado: 'COMPLETADO' });
    expect(pedidos.length).toBeGreaterThan(0);
    expect(pedidos.every((p) => p.proveedor === 'eleven-v4' && p.voz === VOCES_APTIO.principal.id && p.velocidad === 0.9)).toBe(true);
    expect(cliente.entradas[0]).toMatchObject({
      voice: VOCES_APTIO.principal.id, stability: 0.5, similarity_boost: 0.75, speed: 0.9, language_code: 'es', timestamps: true,
      apply_text_normalization: 'auto', output_format: 'mp3_44100_128', enable_safety_checker: true,
    });
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    const filas = await prisma.narracion.findMany({ where: { cursoId: curso.id } });
    expect(filas.every((n) => n.voz === VOCES_APTIO.principal.id && n.estado === 'ACTUALIZADA')).toBe(true);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: filas[0]!.audioRecursoId! } });
    expect(r).toMatchObject({ proveedor: 'eleven-v4', modelo: MODELO_ELEVEN_V4, licencia: 'ElevenLabs Eleven v4 en fal.ai · uso comercial (plan de pago)', mime: 'audio/mpeg' });
    // Sin duración en el archivo, la dan los tiempos de Eleven v4 (el fin del último carácter).
    const texto = String(cliente.entradas.find((x) => x.text)!.text);
    expect(r.duracionMs).toBeGreaterThan(0);
    expect((r.metadatos as { tiempos: unknown[]; voz: string }).voz).toBe(VOCES_APTIO.principal.id);
    expect((r.metadatos as { tiempos: unknown[] }).tiempos).toHaveLength(1);
    // Cada narración queda en el registro de fal con US$ 0,08 por cada 1.000 caracteres.
    const peticiones = await prisma.peticionIA.findMany({ where: { proyectoId, etapa: 'voz' } });
    expect(peticiones).toHaveLength(filas.length);
    const p = peticiones.find((x) => (x.entrada as { text: string }).text === `${texto.length} caracteres`)!;
    // El registro de fal guarda 4 decimales.
    expect(Number(p.costoUsd)).toBeCloseTo((texto.length / 1000) * 0.08, 4);
    expect((await etapaDe(generacionId, 'VOZ_ES')).detalle).toMatchObject({ texto: expect.stringContaining(`voz ${VOCES_APTIO.principal.id}`) });
    expect(correos).toHaveLength(0);
  });

  it('CP-236 · con la principal retirada, todo el curso sale con la de respaldo y se avisa al administrador', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    const cliente = falDePrueba([VOCES_APTIO.principal.id]);
    const { s } = sintetizador(cliente);
    expect(await e.correr(generacionId, proveedorSimulado(), { ...hasta4, VOZ_ES: crearEtapaVoz({ sintetizar: s, subir, esperaMs: 0, enviar }) })).toEqual({ estado: 'COMPLETADO' });
    expect(cliente.entradas.every((x) => x.voice === VOCES_APTIO.respaldo.id)).toBe(true);
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    const filas = await prisma.narracion.findMany({ where: { cursoId: curso.id } });
    expect(new Set(filas.map((n) => n.voz))).toEqual(new Set([VOCES_APTIO.respaldo.id]));
    const doc = JSON.stringify(curso.documento);
    expect(doc).not.toContain(VOCES_APTIO.principal.id);
    const a = await prisma.auditoria.findFirstOrThrow({ where: { organizacionId: e.ids.orgId, accion: 'VOZ_RETIRADA' } });
    expect(a.datos).toMatchObject({ voz: VOCES_APTIO.principal.id, usada: VOCES_APTIO.respaldo.id, idioma: 'es' });
    expect(correos).toHaveLength(1);
    expect(correos[0]!.asunto).toBe('Aptio SCORM · Una voz del kit ya no está disponible');
    expect(correos[0]!.texto).toContain(`El curso se narró completo con la voz ${VOCES_APTIO.respaldo.id}`);
    expect((await etapaDe(generacionId, 'VOZ_ES')).detalle).toMatchObject({ texto: expect.stringContaining(`la voz ${VOCES_APTIO.principal.id} no estaba disponible: se usó ${VOCES_APTIO.respaldo.id}`) });
  });

  it('CP-236 · sin ninguna voz disponible la etapa se detiene con el error de la última', async () => {
    const { generacionId } = await e.preparar();
    const { s } = sintetizador(falDePrueba([VOCES_APTIO.principal.id, VOCES_APTIO.respaldo.id, VOCES_APTIO.ultimoRecurso.id]));
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, VOZ_ES: crearEtapaVoz({ sintetizar: s, subir, esperaMs: 0, enviar }) });
    const f = await etapaDe(generacionId, 'VOZ_ES');
    expect(f.estado).toBe('ERROR');
    expect(JSON.stringify(f.detalle)).toContain('La voz Aria no está disponible');
  });
});
