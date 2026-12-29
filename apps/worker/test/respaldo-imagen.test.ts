// HU-2005 (ADR-025) · CP-230 · Respaldo automático de ilustraciones contra PostgreSQL: si Nano Banana Pro sigue sin
// responder tras sus reintentos, la imagen sale de GPT Image en OpenAI con el mismo prompt y las mismas referencias, y
// la trazabilidad lo registra (proveedor, modelo, plataforma, motivo y costo por tokens); un rechazo de contenido no
// pasa al respaldo, y elegir GPT Image como principal en el kit es configuración.
import { type ClienteFal, costoGeminiImage, costoGptImage, generarNanoBanana, type GeneradorImagen, type ImagenGenerada, ImagenNoDisponible, MODELO_GEMINI_IMAGE, MODELO_GPT_IMAGE, type PedidoImagenProveedor, proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { DIRECCION_BASE, type IlustracionesCurso } from '@aptio/schema/ilustraciones';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EJECUTORES } from '../src/etapas/index.js';
import { crearEtapaIlustraciones } from '../src/etapas/ilustraciones.js';
import { baseLista, escenario, etapaDe } from './apoyo-generacion.js';

/** Un PNG de 2752 × 1536 como los que devuelve Nano Banana Pro en 2K (con formas, para que pese algo). */
const pngFal = await sharp(Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="2752" height="1536"><rect width="2752" height="1536" fill="#f4efe6"/>'
  + '<circle cx="1800" cy="700" r="420" fill="#2E7D6B"/><rect x="1300" y="1100" width="1300" height="300" fill="#8a5a2b"/>'
  + '<path d="M0 1400 Q 1376 1250 2752 1400 L2752 1536 L0 1536 Z" fill="#6b4423"/></svg>',
)).png().toBuffer();
const URL_PNG = `data:image/png;base64,${pngFal.toString('base64')}`;

/** El cliente de fal de la prueba: se llama «fal» (para que se cobre como real) y devuelve el PNG de 2K. */
function falDePrueba(): ClienteFal & { entradas: Record<string, unknown>[] } {
  const entradas: Record<string, unknown>[] = [];
  let n = 0;
  return {
    nombre: 'fal', entradas,
    async enviar(_e, input) { entradas.push(input); return { requestId: `req-nb-${++n}-${Math.random().toString(36).slice(2, 8)}` }; },
    async estado() { return 'COMPLETADA'; },
    async resultado(_e, id) {
      const i = Number(id.split('-')[2]) - 1;
      return { images: Array.from({ length: Number(entradas[i]!.num_images ?? 1) }, () => ({ url: URL_PNG, content_type: 'image/png', width: 2752, height: 1536 })) };
    },
  };
}

describe.skipIf(!baseLista && !process.env.CI)('respaldo de ilustraciones (HU-2005)', () => {
  const e = escenario('respaldoimg');
  const subidos = new Map<string, Uint8Array>();
  const subir = async (clave: string, cuerpo: Uint8Array) => void subidos.set(clave, cuerpo);
  const urlFirmada = async (clave: string) => `https://almacen.prueba/${clave}?firma=x`;
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const datosDe = async (generacionId: string) => ((await etapaDe(generacionId, 'ILUSTRACIONES')).detalle as unknown as { datos: IlustracionesCurso }).datos;
  const refs: string[] = [];
  /** OpenAI de la prueba: el PNG de 2K en base64 con sus tokens de uso. */
  const gpt = (p: PedidoImagenProveedor): ImagenGenerada => ({
    datos: new Uint8Array(pngFal), mime: 'image/png', proveedor: 'gpt-image', modelo: MODELO_GPT_IMAGE, simulada: false,
    extras: Array.from({ length: (p.variantes ?? 1) - 1 }, () => new Uint8Array(pngFal)), openai: { tamano: '1536x1024', tokens: { entrada: 2000, salida: 6000 } },
  });
  /** fal caído (o con el error que se pida) y OpenAI respondiendo. */
  const generador = (fallaFal: () => Error = () => new ImagenNoDisponible('Nano Banana Pro no respondió: 503 Service Unavailable')) => {
    const pedidos: PedidoImagenProveedor[] = [];
    const cliente = falDePrueba();
    const g: GeneradorImagen = async (p) => {
      pedidos.push(p);
      if (p.proveedor === 'gpt-image') return gpt(p);
      throw fallaFal();
    };
    return { g, pedidos, cliente };
  };
  void generarNanoBanana;
  const etapa = (g: GeneradorImagen) => ({ ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: g, subir, urlFirmada, esperaMs: 0 }) });

  beforeAll(async () => {
    await e.crear();
    for (const n of [1, 2, 3, 4]) {
      refs.push((await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, clienteId: e.ids.clienteId, tipo: 'IMAGEN', origen: 'SUBIDO', claveS3: `org/${e.ids.orgId}/ref-${n}.png`, mime: 'image/png', bytes: 10, hash: 'x', nombre: `referencia-${n}.png` } })).id);
    }
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', nivelCalidad: 'alto', tipografias: { titulos: 'Inter', textos: 'Inter' }, voces: {},
        paleta: { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#FFFFFF', texto: '#1A1A1A' },
        direccionArte: { ...DIRECCION_BASE, proveedor: 'nano-banana', fondo: 'light beige', suelo: 'soil' },
        referenciasEstilo: [
          { recursoId: refs[0], origen: 'cliente', licencia: 'Del cliente', activa: true },
          { recursoId: refs[1], origen: 'cliente', licencia: 'Del cliente', activa: true },
          { recursoId: refs[2], origen: 'aprobada', licencia: 'Ilustración generada para el cliente (fal)', activa: false },
          { recursoId: refs[3], origen: 'cliente', licencia: 'Del cliente', activa: true },
        ],
      },
    });
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: e.ids.orgId } });
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  it('CP-230 · con fal caído tras los reintentos, la ilustración sale de GPT Image y la trazabilidad lo registra', async () => {
    const { generacionId } = await e.preparar();
    const { g, pedidos } = generador();
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    const d = await datosDe(generacionId);
    // Por cada imagen: 3 intentos en Nano Banana Pro y 1 en el respaldo, con el mismo prompt y las mismas referencias.
    const porPrompt = new Map<string, PedidoImagenProveedor[]>();
    for (const p of pedidos) porPrompt.set(p.prompt, [...(porPrompt.get(p.prompt) ?? []), p]);
    for (const lista of porPrompt.values()) {
      expect(lista.map((p) => p.proveedor)).toEqual(['nano-banana', 'nano-banana', 'nano-banana', 'gpt-image']);
      expect(lista[3]!.referencias).toEqual(lista[0]!.referencias);
      expect(lista[3]!.referencias).toHaveLength(3);
    }
    const costo = costoGptImage({ entrada: 2000, salida: 6000 });
    const x = d.imagenes.find((i) => i.relacionAspecto === '16:9')!;
    expect(x).toMatchObject({ mime: 'image/webp', respaldo: 'gpt-image', referencias: [refs[0], refs[1], refs[3]], costoUsd: costo });
    expect(x.requestId).toBeUndefined();
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: x.recursoId } });
    expect(r).toMatchObject({ mime: 'image/webp', proveedor: 'gpt-image', modelo: MODELO_GPT_IMAGE, licencia: 'GPT Image en OpenAI · uso comercial (plan de pago)' });
    expect(r.metadatos).toMatchObject({
      plataforma: 'openai', tamano: '1536x1024', tokens: { entrada: 2000, salida: 6000 }, original: `${r.claveS3}.original.png`, ancho: 1920, alto: 1080,
      respaldo: { de: 'nano-banana', motivo: 'Nano Banana Pro no respondió: 503 Service Unavailable' },
    });
    // No es una petición de fal: la conciliación de fal no la cuenta; el trabajo lleva su costo por tokens.
    expect(await prisma.peticionIA.count({ where: { proyectoId: (await prisma.generacion.findUniqueOrThrow({ where: { id: generacionId } })).proyectoId } })).toBe(0);
    const t = await prisma.trabajoIA.findFirstOrThrow({ where: { generacionId, tipo: 'IMAGEN', proveedor: 'gpt-image' } });
    // Los tokens son de la llamada entera (las 2 propuestas).
    expect(Number(t.costoUsd)).toBe(costo);
  });

  it('CP-230 · un rechazo de contenido no pasa al respaldo', async () => {
    const { generacionId } = await e.preparar();
    const { g, pedidos } = generador(() => new Error('El filtro de contenido de Nano Banana Pro rechazó la ilustración: revisa el asunto'));
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    const f = await etapaDe(generacionId, 'ILUSTRACIONES');
    expect(f.estado).toBe('ERROR');
    expect(JSON.stringify(f.detalle)).toContain('El filtro de contenido de Nano Banana Pro rechazó la ilustración');
    expect(pedidos.some((p) => p.proveedor === 'gpt-image')).toBe(false);
  });

  it('CP-230 · GPT Image como principal en el kit es configuración: se usa sin pasar por fal', async () => {
    const kit = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId: e.ids.clienteId } });
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { direccionArte: { ...(kit.direccionArte as object), proveedor: 'gpt-image' } } });
    const { generacionId } = await e.preparar();
    const { g, pedidos } = generador();
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    expect(pedidos.length).toBeGreaterThan(0);
    expect(pedidos.every((p) => p.proveedor === 'gpt-image' && p.relacionAspecto !== '4:3')).toBe(true);
    const d = await datosDe(generacionId);
    expect(d.imagenes.every((i) => i.respaldo === undefined && i.mime === 'image/webp')).toBe(true);
  });

  /** HU-2019 · Google de la prueba: el PNG de 2K con sus tokens. */
  const google = { resolucion: '2K' as const, tokens: { entrada: 3000, salida: 3000, imagen: 2240 } };
  const gemini = (p: PedidoImagenProveedor): ImagenGenerada => ({
    datos: new Uint8Array(pngFal), mime: 'image/png', proveedor: 'gemini-image', modelo: MODELO_GEMINI_IMAGE, simulada: false,
    extras: Array.from({ length: (p.variantes ?? 1) - 1 }, () => new Uint8Array(pngFal)), google,
  });
  const elegirGemini = async (referenciasEstilo?: []) => {
    const kit = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId: e.ids.clienteId } });
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { direccionArte: { ...(kit.direccionArte as object), proveedor: 'gemini-image' }, ...(referenciasEstilo ? { referenciasEstilo } : {}) } });
  };

  it('CP-394 y CP-400 · con Gemini directo en Google: WebP, licencia, tokens y costo, sin petición a fal y con el fondo en el prompt', async () => {
    await elegirGemini();
    const { generacionId } = await e.preparar();
    const pedidos: PedidoImagenProveedor[] = [];
    await e.correr(generacionId, proveedorSimulado(), etapa(async (p) => (pedidos.push(p), gemini(p))));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    expect(pedidos.every((p) => p.proveedor === 'gemini-image' && p.formato === 'png' && p.referencias?.length === 3 && p.prompt.includes('light beige') && p.prompt.includes('soil'))).toBe(true);
    const x = (await datosDe(generacionId)).imagenes[0]!;
    const costo = costoGeminiImage(google);
    expect(x).toMatchObject({ mime: 'image/webp', costoUsd: costo });
    expect(x.respaldo).toBeUndefined();
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: x.recursoId } });
    expect(r).toMatchObject({ proveedor: 'gemini-image', modelo: MODELO_GEMINI_IMAGE, licencia: 'Gemini 3 Pro Image en Google · uso comercial (plan de pago)' });
    expect(r.metadatos).toMatchObject({ plataforma: 'google', resolucion: '2K', tokens: google.tokens, original: `${r.claveS3}.original.png` });
    const t = await prisma.trabajoIA.findFirstOrThrow({ where: { generacionId, tipo: 'IMAGEN' } });
    expect(t.proveedor).toBe('gemini-image');
    expect(Number(t.costoUsd)).toBe(costo);
    expect(await prisma.peticionIA.count({ where: { trabajoIAId: t.id } })).toBe(0);
  });

  it('CP-398 · con la cuota de Google agotada, tras los reintentos la ilustración sale de GPT Image', async () => {
    await elegirGemini();
    const { generacionId } = await e.preparar();
    const pedidos: PedidoImagenProveedor[] = [];
    await e.correr(generacionId, proveedorSimulado(), etapa(async (p) => {
      pedidos.push(p);
      if (p.proveedor === 'gpt-image') return gpt(p);
      throw new ImagenNoDisponible('Se agotó la cuota de Google para Gemini 3 Pro Image (429)');
    }));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    const primero = pedidos.filter((p) => p.prompt === pedidos[0]!.prompt).map((p) => p.proveedor);
    expect(primero).toEqual(['gemini-image', 'gemini-image', 'gemini-image', 'gpt-image']);
    expect((await datosDe(generacionId)).imagenes[0]).toMatchObject({ respaldo: 'gpt-image' });
  });

  it('CP-395 · sin referencias de estilo, Gemini dibuja con el texto y el aviso lo nombra', async () => {
    await elegirGemini([]);
    const { generacionId } = await e.preparar();
    await e.correr(generacionId, proveedorSimulado(), etapa(async (p) => gemini(p)));
    const f = await etapaDe(generacionId, 'ILUSTRACIONES');
    expect(f.estado).toBe('COMPLETADO');
    expect(JSON.stringify(f.detalle)).toContain('Gemini 3 Pro Image dibuja solo con el texto');
  });
});
