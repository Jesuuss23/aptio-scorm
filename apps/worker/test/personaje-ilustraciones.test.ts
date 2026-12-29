// HU-2014 (ADR-025) · CP-259 · Ilustraciones con el personaje del cliente, contra PostgreSQL: con la ficha aprobada,
// IA-11 v3 recibe al personaje (la prueba fuerza su salida: la escena de p20 con el personaje) y las escenas que marca llevan como referencias su ficha (frente y en su escenario) y
// el escenario del kit (2 o 3 imágenes), con sus rasgos en el prompt y sin logos ni texto; íconos y demás siguen sin
// personas. Sin ficha aprobada nada lleva al personaje; con Recraft avisa que va sin él.
import { type ClienteFal, generarNanoBanana, type GeneradorImagen, type PedidoImagenProveedor, proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { DIRECCION_BASE, type IlustracionesCurso } from '@aptio/schema/ilustraciones';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EJECUTORES } from '../src/etapas/index.js';
import { crearEtapaIlustraciones } from '../src/etapas/ilustraciones.js';
import { baseLista, escenario, etapaDe } from './apoyo-generacion.js';

const png = await sharp({ create: { width: 2752, height: 1536, channels: 3, background: '#f4efe6' } }).png().toBuffer();
const URL_PNG = `data:image/png;base64,${png.toString('base64')}`;

/** La salida de IA-11 v3 para LOTO con el personaje en la escena de p20 (la exploración de la faja). */
const ia11ConPersonaje = () => JSON.stringify({
  pedidos: [['p05-img', 'An electrical control panel with a lightning warning symbol', false], ['p08-img', 'A pressurized hose and a tense spring with a warning sign', false],
    ['p16-img', 'A red padlock with a tag on a lever', false], ['p20-escena', 'The main character points at the conveyor belt panel in the plant', true], ['p30-img', 'A trophy with a star', false]]
    .map(([pedidoId, prompt, conPersonaje]) => ({ pedidoId, reutilizarRecursoId: null, prompt, formato: 'png', relacionAspecto: '16:9', alt: { es: String(prompt) }, decorativa: false, conPersonaje })),
});

function falDePrueba(): ClienteFal {
  const entradas: Record<string, unknown>[] = [];
  let n = 0;
  return {
    nombre: 'fal',
    async enviar(_e, input) { entradas.push(input); return { requestId: `req-pc-${++n}-${Math.random().toString(36).slice(2, 8)}` }; },
    async estado() { return 'COMPLETADA'; },
    async resultado(_e, id) {
      const i = Number(id.split('-')[2]) - 1;
      return { images: Array.from({ length: Number(entradas[i]!.num_images ?? 1) }, () => ({ url: URL_PNG, content_type: 'image/png', width: 2752, height: 1536 })) };
    },
  };
}

describe.skipIf(!baseLista && !process.env.CI)('etapa 5 con el personaje del cliente (HU-2014)', () => {
  const e = escenario('personajeilu');
  const subir = async () => undefined;
  const urlFirmada = async (clave: string) => `https://almacen.prueba/${clave}?firma=x`;
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const datosDe = async (generacionId: string) => ((await etapaDe(generacionId, 'ILUSTRACIONES')).detalle as unknown as { datos: IlustracionesCurso }).datos;
  const ids: Record<string, string> = {};
  const generador = () => {
    const pedidos: PedidoImagenProveedor[] = [];
    const cliente = falDePrueba();
    const g: GeneradorImagen = async (p) => (pedidos.push(p), generarNanoBanana(p, { cliente, intervaloMs: 0 }));
    return { g, pedidos };
  };
  const etapa = (g: GeneradorImagen) => ({ ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: g, subir, urlFirmada, esperaMs: 0 }) });
  const imagen = async (n: string) => (ids[n] = (await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, clienteId: e.ids.clienteId, tipo: 'IMAGEN', origen: 'SUBIDO', claveS3: `org/${e.ids.orgId}/${n}.png`, mime: 'image/png', bytes: 10, hash: 'x', nombre: `${n}.png` } })).id);
  const personaje = (fichaAprobada: boolean) => ({
    nombre: 'Presentadora', descripcionPrompt: 'Same woman: dark wavy hair, beige blazer, red lanyard with a blank ID badge.',
    referencias: [{ recursoId: ids.subida!, vista: 'frente' }], escenarioRecursoId: ids.oficina!, voz: null, logosComoCapa: true,
    derechos: { titular: 'Minera Andina', licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false, consentimientoRecursoId: null }, fichaAprobada,
  });
  const volver = async (generacionId: string, datos: object) => {
    const fila = await etapaDe(generacionId, 'ILUSTRACIONES');
    await prisma.generacionEtapa.update({ where: { id: fila.id }, data: { estado: 'EN_COLA', detalle: { texto: 'x', datos } as object } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
  };

  beforeAll(async () => {
    await e.crear();
    for (const n of ['estilo', 'subida', 'oficina', 'ficha-frente', 'ficha-plano', 'ficha-perfil', 'ficha-escenario']) await imagen(n);
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', nivelCalidad: 'estandar', tipografias: { titulos: 'Inter', textos: 'Inter' }, voces: {},
        paleta: { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#FFFFFF', texto: '#1A1A1A' },
        direccionArte: { ...DIRECCION_BASE, proveedor: 'nano-banana' },
        referenciasEstilo: [{ recursoId: ids.estilo, origen: 'cliente', licencia: 'Del cliente', activa: true }],
        personajeCliente: personaje(true),
      },
    });
    await prisma.fichaPersonaje.create({
      data: {
        organizacionId: e.ids.orgId, clienteId: e.ids.clienteId, estado: 'APROBADA', versionKit: 1, creadoPorId: e.ids.usuarioId, aprobadaPorId: e.ids.usuarioId, aprobadaEn: new Date(),
        tomas: { create: (['frente', 'plano_medio', 'perfil', 'escenario'] as const).map((toma) => ({ toma, estado: 'LISTA', prompt: 'x', recursoId: ids[`ficha-${toma === 'plano_medio' ? 'plano' : toma}`]! })) },
      },
    });
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: e.ids.orgId } });
    await prisma.fichaPersonaje.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  const url = (n: string) => `https://almacen.prueba/org/${e.ids.orgId}/${n}.png?firma=x`;

  it('CP-259 · con la ficha aprobada, las escenas que marca IA-11 llevan al personaje con su ficha y su escenario', async () => {
    const { generacionId } = await e.preparar();
    const ia = proveedorSimulado({ 'IA-11': [ia11ConPersonaje()] });
    const { g, pedidos } = generador();
    await e.correr(generacionId, ia, etapa(g));
    await volver(generacionId, { ...(await datosDe(generacionId)), muestraAprobada: true });
    const ia2 = proveedorSimulado({ 'IA-11': [ia11ConPersonaje()] });
    await e.correr(generacionId, ia2, etapa(g));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    // IA-11 v3 recibe al personaje (nombre y rasgos).
    const llamada = [...ia.llamadas, ...ia2.llamadas].find((l) => l.tarea === 'IA-11')!;
    expect(llamada.mensajes[0]!.texto).toMatch(/<personaje>\s*Presentadora: Same woman: dark wavy hair/);
    expect((await prisma.trabajoIA.findFirstOrThrow({ where: { generacionId, tarea: 'IA-11' } })).versionPrompt).toBe('IA-11.v3');

    const d = await datosDe(generacionId);
    const con = d.imagenes.filter((i) => i.conPersonaje);
    expect(con.map((i) => i.pedidoId)).toEqual(['p20-escena']);
    expect(con[0]!.referencias).toEqual([ids['ficha-frente'], ids['ficha-escenario'], ids.oficina]);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: con[0]!.recursoId } });
    expect(r.metadatos).toMatchObject({ conPersonaje: true, referencias: [ids['ficha-frente'], ids['ficha-escenario'], ids.oficina] });
    // Lo que llegó al proveedor: el personaje y su escenario; sus rasgos, el escenario pedido y sin logos.
    const p20 = pedidos.find((p) => p.referencias?.length === 3)!;
    expect(p20.referencias).toEqual([url('ficha-frente'), url('ficha-escenario'), url('oficina')]);
    expect(con[0]!.prompt).toContain('The main character must be the same person as in the reference images (same face, hair, clothes and proportions).');
    expect(con[0]!.prompt).toContain('Use the same setting as the reference scene, keeping its elements.');
    expect(con[0]!.prompt).toContain('Same woman: dark wavy hair, beige blazer');
    expect(con[0]!.prompt).toContain('No text, no letters, no numbers, no labels, no logos. The main character is the only person; any ID badge is blank.');
    // Las demás siguen sin personas y solo con el estilo.
    for (const x of d.imagenes.filter((i) => !i.conPersonaje && !i.reutilizada)) {
      expect(x.referencias).toEqual([ids.estilo]);
      expect(x.prompt).toContain('no people');
    }

    // Rehacer la del personaje lo conserva.
    await volver(generacionId, { ...d, pendientes: { rehacer: [{ pedidoId: 'p20-escena', indicacion: 'make her smile' }] } });
    const re = generador();
    await e.correr(generacionId, proveedorSimulado(), etapa(re.g));
    expect(re.pedidos).toHaveLength(1);
    expect(re.pedidos[0]!.referencias).toEqual([url('ficha-frente'), url('ficha-escenario'), url('oficina')]);
    expect(re.pedidos[0]!.prompt).toContain('Keep the main character exactly the same person as in the character references.');
    expect((await datosDe(generacionId)).imagenes.find((i) => i.pedidoId === 'p20-escena')).toMatchObject({ conPersonaje: true, rehechos: 1 });
  });

  it('CP-259 · sin ficha aprobada nada lleva al personaje; con Recraft avisa que va sin él', async () => {
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { personajeCliente: personaje(false) } });
    const { generacionId } = await e.preparar();
    const ia = proveedorSimulado({ 'IA-11': [ia11ConPersonaje()] });
    const { g, pedidos } = generador();
    await e.correr(generacionId, ia, etapa(g));
    expect(ia.llamadas.find((l) => l.tarea === 'IA-11')!.mensajes[0]!.texto).toMatch(/<personaje>\s*\(sin personaje del cliente\)/);
    expect((await datosDe(generacionId)).imagenes.some((i) => i.conPersonaje)).toBe(false);
    expect(pedidos.every((p) => p.referencias?.length === 1 && p.prompt.includes('no people'))).toBe(true);

    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { personajeCliente: personaje(true), direccionArte: { ...DIRECCION_BASE, proveedor: 'recraft' } } });
    const otra = await e.preparar();
    await e.correr(otra.generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: async () => { throw new Error('no se dibuja'); }, subir, urlFirmada, esperaMs: 0 }) });
    expect(JSON.stringify((await etapaDe(otra.generacionId, 'ILUSTRACIONES')).detalle)).toContain('El personaje del cliente solo se dibuja con Nano Banana Pro, Gemini 3 Pro Image o GPT Image: con recraft las ilustraciones van sin él');
  });
});
