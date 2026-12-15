// HU-2006 (ADR-025) · CP-233 · Estilo vectorial opcional con Recraft, contra PostgreSQL: el SVG del proveedor queda
// intacto como evidencia y al curso va el normalizado (colores exactos del kit, sin C2PA, sin deformarse en 16:9), con su
// reparto de color; los colores fuera de paleta quedan como observación y la imagen que se aleja del reparto de la
// muestra se marca para el revisor. Aprobada la muestra, su reparto es la referencia del lote.
import { type GeneradorImagen, type PedidoImagenProveedor, proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { DIRECCION_BASE, type IlustracionesCurso } from '@aptio/schema/ilustraciones';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EJECUTORES } from '../src/etapas/index.js';
import { crearEtapaIlustraciones } from '../src/etapas/ilustraciones.js';
import { baseLista, escenario, etapaDe } from './apoyo-generacion.js';

const KIT = { primario: '#14467F', secundario: '#14467F', acento: '#E2762D', fondo: '#F6F1E7', texto: '#2E3A46' };

/** Un SVG como los de Recraft: colores parecidos al kit, un casi negro, manifiesto C2PA y `preserveAspectRatio="none"`. */
function svgRecraft(reparto: { estructura: number; acento: number; detalle: number }): string {
  const banda = (y: number, alto: number, color: string) => `<rect x="0" y="${y}" width="2048" height="${alto}" fill="${color}"/>`;
  const e = Math.round(1170 * reparto.estructura);
  const a = Math.round(1170 * reparto.acento);
  const d = Math.round(1170 * reparto.detalle);
  return `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:c2pa="http://c2pa.org/manifest" viewBox="0 0 2048 1170" width="2048" height="1170" preserveAspectRatio="none">`
    + '<metadata><c2pa:manifest>firma-del-proveedor</c2pa:manifest></metadata>'
    + banda(0, 1170, 'rgb(245,243,238)') + banda(0, e, 'rgb(22,74,138)') + banda(e, a, 'rgb(233,120,42)') + banda(e + a, d, 'rgb(25,25,26)') + '</svg>';
}
const NORMAL = { estructura: 0.3, acento: 0.1, detalle: 0.05 };
const INVERTIDA = { estructura: 0.15, acento: 0.5, detalle: 0.05 };

describe.skipIf(!baseLista && !process.env.CI)('ilustraciones con Recraft en SVG (HU-2006)', () => {
  const e = escenario('recraftsvg');
  const subidos = new Map<string, Uint8Array>();
  const subir = async (clave: string, cuerpo: Uint8Array) => void subidos.set(clave, cuerpo);
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const datosDe = async (generacionId: string) => ((await etapaDe(generacionId, 'ILUSTRACIONES')).detalle as unknown as { datos: IlustracionesCurso }).datos;
  /** Recraft de la prueba: la segunda imagen invierte el reparto (el acento ocupa la mitad). */
  const recraft = (invertirLa = 2) => {
    const pedidos: PedidoImagenProveedor[] = [];
    const g: GeneradorImagen = async (p) => {
      pedidos.push(p);
      const svg = svgRecraft(pedidos.length === invertirLa ? INVERTIDA : NORMAL);
      return { datos: new TextEncoder().encode(svg), mime: 'image/svg+xml', proveedor: 'recraft', modelo: 'recraftv3', simulada: false };
    };
    return { g, pedidos };
  };
  const etapa = (g: GeneradorImagen) => ({ ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: g, subir, esperaMs: 0 }) });

  beforeAll(async () => {
    await e.crear();
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', tipografias: { titulos: 'Inter', textos: 'Inter' }, voces: {}, paleta: KIT,
        direccionArte: { ...DIRECCION_BASE, proveedor: 'recraft' },
      },
    });
  });
  afterAll(async () => {
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  it('CP-233 · el SVG va al curso con los colores exactos del kit, el original queda y la imagen que se aleja se marca', async () => {
    const { generacionId } = await e.preparar();
    const { g, pedidos } = recraft();
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    expect((await etapaDe(generacionId, 'ILUSTRACIONES')).estado).toBe('COMPLETADO');
    const d = await datosDe(generacionId);
    expect(d.imagenes.length).toBeGreaterThanOrEqual(3);
    for (const x of d.imagenes) {
      const r = await prisma.recurso.findUniqueOrThrow({ where: { id: x.recursoId } });
      const svg = new TextDecoder().decode(subidos.get(r.claveS3)!);
      // Solo los colores exactos del kit; sin el manifiesto que ya no valida; recorta en vez de deformarse.
      expect(new Set([...svg.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]))).toEqual(new Set(['#F6F1E7', '#14467F', '#E2762D', '#2E3A46']));
      expect(svg).not.toContain('c2pa');
      expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
      // El original del proveedor, intacto.
      expect(x.original).toBe(`${r.claveS3}.original.svg`);
      expect(new TextDecoder().decode(subidos.get(x.original!)!)).toContain('<c2pa:manifest>firma-del-proveedor</c2pa:manifest>');
      expect(r.metadatos).toMatchObject({ original: x.original, paleta: { tonos: 'aplanar', fueraDePaleta: ['#19191A'], c2pa: 'retirado' } });
      expect(x.proporciones).toEqual((r.metadatos as { proporciones: unknown }).proporciones);
    }
    const invertida = d.imagenes.find((x) => x.prompt === pedidos[1]!.prompt)!;
    expect(invertida.proporciones!.acento).toBeCloseTo(0.5, 1);
    expect(invertida.revisarColor![0]).toMatch(/^Reparto de color distinto a la muestra \(distancia 0\.\d\d > 0\.15\); el mayor cambio es acento/);
    expect(d.imagenes.filter((x) => x.revisarColor)).toHaveLength(1);
    expect(d.advertencias).toContain('Recraft usó un color fuera de la paleta (#19191A): se llevó al color del kit más cercano');

    // Aprobada la muestra, su reparto medio es la referencia del lote y las imágenes nuevas que la siguen no se marcan.
    const fila = await etapaDe(generacionId, 'ILUSTRACIONES');
    await prisma.generacionEtapa.update({ where: { id: fila.id }, data: { estado: 'EN_COLA', detalle: { texto: 'x', datos: { ...d, muestraAprobada: true } } as object } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
    await e.correr(generacionId, proveedorSimulado(), etapa(recraft(0).g));
    const lote = await datosDe(generacionId);
    expect(lote.fase).toBe('lote');
    expect(lote.repartoReferencia).toBeDefined();
    expect(lote.repartoReferencia!.acento).toBeGreaterThan(0.15);
    expect(lote.imagenes.filter((x) => !d.muestraIds.includes(x.pedidoId)).every((x) => x.proporciones && !x.revisarColor)).toBe(true);
  });

  it('CP-233 · en modo «derivar» las sombras conservan su luminosidad con el matiz del kit', async () => {
    await prisma.kitMarca.update({ where: { clienteId: e.ids.clienteId }, data: { direccionArte: { ...DIRECCION_BASE, proveedor: 'recraft', tonos: 'derivar' } } });
    const { generacionId } = await e.preparar();
    const g: GeneradorImagen = async () => ({
      datos: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="#F6F1E7"/><rect width="60" height="20" fill="rgb(129,157,192)"/><rect y="20" width="30" height="10" fill="#14467F"/></svg>'),
      mime: 'image/svg+xml', proveedor: 'recraft', modelo: 'recraftv3', simulada: false,
    });
    await e.correr(generacionId, proveedorSimulado(), etapa(g));
    const x = (await datosDe(generacionId)).imagenes[0]!;
    const svg = new TextDecoder().decode(subidos.get((await prisma.recurso.findUniqueOrThrow({ where: { id: x.recursoId } })).claveS3)!);
    const fills = [...svg.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]);
    // El azul claro no se aplana a un color del kit: es un tono derivado del azul del kit.
    expect(fills[1]).not.toBe('#14467F');
    expect(fills[1]).not.toBe('#F6F1E7');
    expect((await prisma.recurso.findUniqueOrThrow({ where: { id: x.recursoId } })).metadatos).toMatchObject({ paleta: { tonos: 'derivar' } });
  });
});
