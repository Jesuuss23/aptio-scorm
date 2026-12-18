// HU-2004 (ADR-025) · CP-226 · Ilustraciones con Nano Banana Pro y las referencias del kit, contra PostgreSQL: 16:9,
// el prompt base del anexo (sin texto), las referencias y las propuestas según el nivel, el PNG original guardado como
// evidencia y un WebP de 1920 × 1080 y menos de 200 KB en el curso, con proveedor, modelo, request_id, prompt,
// referencias y costo; la petición queda en el registro de fal y rehacer una edita solo esa con la ilustración actual.
import { type ClienteFal, generarNanoBanana, type GeneradorImagen, MODELO_NANO_BANANA, type PedidoImagenProveedor, proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { DIRECCION_BASE, type IlustracionesCurso } from '@aptio/schema/ilustraciones';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EJECUTORES } from '../src/etapas/index.js';
import { aWebpPaquete, crearEtapaIlustraciones, quitarFondoLiso } from '../src/etapas/ilustraciones.js';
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

describe('CP-226 · WebP del paquete', () => {
  it('convierte el PNG de 2K a 1920 × 1080 en WebP de menos de 200 KB', async () => {
    const w = await aWebpPaquete(pngFal);
    const m = await sharp(Buffer.from(w.datos)).metadata();
    expect([m.format, m.width, m.height]).toEqual(['webp', 1920, 1080]);
    expect(w.datos.byteLength).toBeLessThan(200 * 1024);
    expect((await sharp(Buffer.from((await aWebpPaquete(pngFal, '1:1')).datos)).metadata()).height).toBe(1920);
  });

  // CP-294 · Regla «Fondo liso del color de fondo del kit»: el fondo liso queda transparente, sin recuadro blanco.
  it('deja transparente el fondo liso unido al borde y conserva el motivo, también su blanco interior (CP-294)', async () => {
    const png = await sharp(Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#ffffff"/>'
      + '<circle cx="1000" cy="450" r="300" fill="#2E7D6B"/><circle cx="1000" cy="450" r="80" fill="#ffffff"/></svg>',
    )).png().toBuffer();
    const w = await aWebpPaquete(png);
    const { data, info } = await sharp(Buffer.from(w.datos)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const alfa = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect(info.channels).toBe(4);
    expect([alfa(5, 5), alfa(200, 540), alfa(1910, 1070)]).toEqual([0, 0, 0]);
    // El motivo y el blanco de su centro (no unido al borde) siguen opacos.
    expect(alfa(1200 * 1.2, 540)).toBe(255);
    expect(alfa(1200, 540)).toBe(255);
    expect(w.datos.byteLength).toBeLessThan(200 * 1024);
  });

  it('no toca una escena que llena el cuadro (borde variado) (CP-294)', () => {
    const ancho = 40;
    const alto = 20;
    const px = new Uint8Array(ancho * alto * 4);
    for (let i = 0; i < ancho * alto; i++) px.set([(i * 37) % 256, (i * 91) % 256, (i * 13) % 256, 255], i * 4);
    const antes = px.slice();
    expect(quitarFondoLiso(px, ancho, alto)).toBe(false);
    expect(px).toEqual(antes);
  });
});

describe.skipIf(!baseLista && !process.env.CI)('etapa 5 con Nano Banana Pro (HU-2004)', () => {
  const e = escenario('nanobanana');
  const subidos = new Map<string, Uint8Array>();
  const subir = async (clave: string, cuerpo: Uint8Array) => void subidos.set(clave, cuerpo);
  const urlFirmada = async (clave: string) => `https://almacen.prueba/${clave}?firma=x`;
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const datosDe = async (generacionId: string) => ((await etapaDe(generacionId, 'ILUSTRACIONES')).detalle as unknown as { datos: IlustracionesCurso }).datos;
  const refs: string[] = [];
  const generador = () => {
    const pedidos: PedidoImagenProveedor[] = [];
    const cliente = falDePrueba();
    const g: GeneradorImagen = async (p) => (pedidos.push(p), generarNanoBanana(p, { cliente, intervaloMs: 0 }));
    return { g, pedidos, cliente };
  };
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

  it('CP-226 · la muestra sale 16:9, sin texto, con las referencias y propuestas del nivel, WebP liviano y trazabilidad completa', async () => {
    const { generacionId } = await e.preparar();
    const { g, pedidos, cliente } = generador();
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    const d = await datosDe(generacionId);
    expect(d.imagenes.length).toBeGreaterThan(0);
    for (const p of pedidos) {
      expect(p).toMatchObject({ proveedor: 'nano-banana', formato: 'png', resolucion: '2K', variantes: 2 });
      expect(['16:9', '1:1']).toContain(p.relacionAspecto);
      // Nivel alto: hasta 3 referencias activas (las 3 activas del kit, no la inactiva).
      expect(p.referencias).toEqual([1, 2, 4].map((n) => `https://almacen.prueba/org/${e.ids.orgId}/ref-${n}.png?firma=x`));
      expect(p.prompt).toMatch(/^Create a new educational illustration in exactly the same visual style as the reference image/);
      expect(p.prompt).toContain('leave clean empty light beige space on the left for text');
      expect(p.prompt).toContain('Keep the same soil strip at the bottom as the reference.');
      expect(p.prompt).toContain('No text, no letters, no numbers, no labels, no people.');
    }
    expect(cliente.entradas.every((x) => x.aspect_ratio && x.resolution === '2K' && x.output_format === 'png')).toBe(true);
    const x = d.imagenes.find((i) => i.relacionAspecto === '16:9')!;
    expect(x).toMatchObject({ mime: 'image/webp', referencias: [refs[0], refs[1], refs[3]], costoUsd: 0.3, modelo: 'fal-ai/nano-banana-pro/edit' });
    expect(x.variantes).toHaveLength(2);
    expect(x.requestId).toMatch(/^req-nb-/);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: x.recursoId } });
    expect(r).toMatchObject({ mime: 'image/webp', tipo: 'IMAGEN', proveedor: 'nano-banana', modelo: MODELO_NANO_BANANA, licencia: 'Nano Banana Pro en fal.ai · uso comercial (plan de pago)' });
    expect(r.metadatos).toMatchObject({ requestId: x.requestId, original: `${r.claveS3}.original.png`, resolucion: '2K', referencias: [refs[0], refs[1], refs[3]], costoUsd: 0.15, ancho: 1920, alto: 1080 });
    expect(Number(r.bytes)).toBeLessThan(200 * 1024);
    const m = await sharp(Buffer.from(subidos.get(r.claveS3)!)).metadata();
    expect([m.format, m.width, m.height]).toEqual(['webp', 1920, 1080]);
    expect(Buffer.from(subidos.get(`${r.claveS3}.original.png`)!).equals(pngFal)).toBe(true);
    // La petición queda en el registro de fal con su costo (2 propuestas × US$ 0,15).
    const pet = await prisma.peticionIA.findUniqueOrThrow({ where: { requestId: x.requestId! } });
    expect(pet).toMatchObject({ estado: 'COMPLETADA', etapa: 'ilustraciones', endpoint: MODELO_NANO_BANANA, nivelCalidad: 'alto', proyectoId: expect.any(String) });
    expect(Number(pet.costoUsd)).toBe(0.3);
    expect(Number((await prisma.trabajoIA.findUniqueOrThrow({ where: { id: pet.trabajoIAId! } })).costoUsd)).toBe(0.3);
  });

  it('CP-226 · rehacer una ilustración edita la actual con la indicación y no toca las demás', async () => {
    const { generacionId } = await e.preparar();
    await e.correr(generacionId, proveedorSimulado(), etapa(generador().g));
    // Como la API: aprobar la muestra dibuja el lote; después, la decisión de rehacer una.
    const volver = async (datos: object) => {
      const fila = await etapaDe(generacionId, 'ILUSTRACIONES');
      await prisma.generacionEtapa.update({ where: { id: fila.id }, data: { estado: 'EN_COLA', detalle: { texto: 'x', datos } as object } });
      await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
    };
    await volver({ ...(await datosDe(generacionId)), muestraAprobada: true });
    await e.correr(generacionId, proveedorSimulado(), etapa(generador().g));
    const antes = await datosDe(generacionId);
    expect(antes.fase).toBe('lote');
    const [a, b] = antes.imagenes;
    await volver({ ...antes, pendientes: { rehacer: [{ pedidoId: a!.pedidoId, indicacion: 'make the padlock larger' }] } });
    const { g, pedidos } = generador();
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]!.editar).toBe(`https://almacen.prueba/${a!.original}?firma=x`);
    expect(pedidos[0]!.prompt).toBe('Edit the first image: make the padlock larger. Keep everything else, the same style and composition. No text, no letters, no numbers, no labels, no people.');
    const d = await datosDe(generacionId);
    const na = d.imagenes.find((i) => i.pedidoId === a!.pedidoId)!;
    expect(na.recursoId).not.toBe(a!.recursoId);
    expect(na).toMatchObject({ rehechos: 1, indicaciones: ['make the padlock larger'], mime: 'image/webp' });
    expect((await prisma.recurso.findUniqueOrThrow({ where: { id: na.recursoId } })).metadatos).toMatchObject({ editadaDe: a!.original });
    expect(d.imagenes.find((i) => i.pedidoId === b!.pedidoId)!.recursoId).toBe(b!.recursoId);
  });

  it('CP-226 y SUP-431 · sin referencias activas Nano Banana Pro dibuja solo con el texto y avisa; GPT Image se detiene', async () => {
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { referenciasEstilo: [] } });
    const { generacionId } = await e.preparar();
    const { g, pedidos, cliente } = generador();
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    const d = await datosDe(generacionId);
    expect(d.advertencias).toContain('El kit no tiene referencias de estilo: Nano Banana Pro dibuja solo con el texto y la serie puede salir menos pareja. Súbelas en Kit de marca › Referencias de estilo');
    expect(pedidos.length).toBeGreaterThan(0);
    for (const p of pedidos) {
      expect(p.referencias ?? []).toEqual([]);
      expect(p.prompt).toContain('Technique:');
    }
    // Texto a imagen: sin image_urls, y cada imagen se registra con ese endpoint.
    expect(cliente.entradas.every((x) => !('image_urls' in x))).toBe(true);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: d.imagenes[0]!.recursoId } });
    expect(r).toMatchObject({ proveedor: 'nano-banana', modelo: 'fal-ai/nano-banana-pro' });
    // CP-360 · La etapa lo dice por imagen: el modelo de solo texto y ninguna referencia (la vista lo avisa en cada una).
    expect(d.imagenes.every((x) => x.modelo === 'fal-ai/nano-banana-pro' && x.referencias?.length === 0)).toBe(true);

    // GPT Image elegido a mano sí necesita referencias.
    const kit = await prisma.kitMarca.findUniqueOrThrow({ where: { clienteId: e.ids.clienteId } });
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { direccionArte: { ...(kit.direccionArte as object), proveedor: 'gpt-image' } } });
    const otra = await e.preparar();
    await e.correr(otra.generacionId, proveedorSimulado(), etapa(generador().g));
    const f = await etapaDe(otra.generacionId, 'ILUSTRACIONES');
    expect(f.estado).toBe('ERROR');
    expect(JSON.stringify(f.detalle)).toContain('GPT Image necesita al menos una referencia de estilo activa en el kit del cliente');
  });
});
