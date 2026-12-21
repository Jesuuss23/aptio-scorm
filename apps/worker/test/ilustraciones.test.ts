// HU-1805 y HU-1808 (ADR-018) · Etapa 5 «Ilustraciones»: muestra con la dirección de arte, lote después de aprobarla,
// rehacer la muestra con indicaciones sin cobrar el lote, imágenes en el curso y pantallas editadas a mano sin tocar.
// PostgreSQL real; la IA de texto y las imágenes son las simuladas y el almacenamiento, un mapa.
import { type GeneradorImagen, imagenSimulada, type PedidoImagenProveedor, proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { esCursoValido } from '@aptio/schema';
import { DIRECCION_BASE, type IlustracionesCurso, TAMANO_MUESTRA } from '@aptio/schema/ilustraciones';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EJECUTORES } from '../src/etapas/index.js';
import { crearEtapaIlustraciones, notasDeIndicaciones } from '../src/etapas/ilustraciones.js';
import { baseLista, escenario, etapaDe } from './apoyo-generacion.js';

type Bloque = { id: string; tipo: string; recursoId?: string; interaccion?: { tipo?: string; datos?: { imagenId?: string } } };
type Doc = { modulos: { capsulas: { pantallas: { id: string; estado: string; bloques: Bloque[] }[] }[] }[]; recursos: { id: string; tipo: string; origen: string }[] };
const pantallas = (d: Doc) => d.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));

describe('notas del director de arte', () => {
  it('las indicaciones al rehacer la muestra pasan como notas de una línea', () => {
    expect(notasDeIndicaciones({ indicaciones: { quitar: [{ ref: 'p05', texto: 'el rayo\namarillo' }], comentario: 'Más contraste' } })).toEqual([
      'Remove [p05]: el rayo amarillo', 'Note: Más contraste',
    ]);
  });
});

describe.skipIf(!baseLista && !process.env.CI)('etapa 5 en el generador', () => {
  const e = escenario('ilustraciones');
  beforeAll(e.crear);
  afterAll(e.borrar);

  const subidos = new Map<string, number>();
  const subir = async (clave: string, cuerpo: Uint8Array) => void subidos.set(clave, cuerpo.byteLength);
  const contar = () => {
    const pedidos: PedidoImagenProveedor[] = [];
    const g: GeneradorImagen = async (p) => (pedidos.push(p), imagenSimulada(p));
    return { g, pedidos };
  };
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const datosDe = async (generacionId: string) => ((await etapaDe(generacionId, 'ILUSTRACIONES')).detalle as unknown as { datos: IlustracionesCurso }).datos;
  /** Lo que hace la API al aprobar la muestra (`aprobarMuestra`): la etapa vuelve a la cola con la marca. */
  const aprobarMuestra = async (generacionId: string) => {
    const etapa = await etapaDe(generacionId, 'ILUSTRACIONES');
    const datos = (etapa.detalle as unknown as { datos: IlustracionesCurso }).datos;
    await prisma.generacionEtapa.update({ where: { id: etapa.id }, data: { estado: 'EN_COLA', detalle: { texto: 'Muestra aprobada', datos: { ...datos, muestraAprobada: true } } as object } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
  };

  it('HU-1805 · primero dibuja una muestra con un estilo común, sin tocar el curso', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    const { g, pedidos } = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: g, subir, esperaMs: 0 }) });
    const etapa = await etapaDe(generacionId, 'ILUSTRACIONES');
    expect(etapa.estado).toBe('COMPLETADO');
    const d = (etapa.detalle as unknown as { texto: string; datos: IlustracionesCurso }).datos;
    expect(d.fase).toBe('muestra');
    expect(d.total).toBeGreaterThan(TAMANO_MUESTRA);
    expect(d.muestraIds).toHaveLength(TAMANO_MUESTRA);
    // Pantallas distintas: la muestra se reparte por el curso.
    expect(new Set(d.imagenes.map((x) => x.pantallaId)).size).toBe(TAMANO_MUESTRA);
    expect(pedidos).toHaveLength(TAMANO_MUESTRA);
    // Sin kit: el estilo base, avisado. SUP-431: con Nano Banana Pro por fal.ai, el proveedor por defecto, y sin
    // referencias de estilo, el estilo va en el texto del prompt y se avisa.
    expect(d.origenDireccion).toBe('base');
    expect(d.advertencias[0]).toMatch(/no tiene kit/);
    expect(d.advertencias).toContain('El kit no tiene referencias de estilo: Nano Banana Pro dibuja solo con el texto y la serie puede salir menos pareja. Súbelas en Kit de marca › Referencias de estilo');
    // ADR-018: todas comparten la técnica, la luz, el escenario, la paleta exacta y las reglas.
    for (const p of pedidos) {
      expect(p.prompt).toContain(`Technique: ${DIRECCION_BASE.tecnica}`);
      expect(p.prompt).toContain(`Recurring setting: ${DIRECCION_BASE.escenario}`);
      expect(p.prompt).toContain(d.paleta.primario);
      expect(p.prompt).toContain('Sin texto, letras ni números dentro de la imagen');
      expect(p.fondo).toBe(d.paleta.fondo);
      expect(p.proveedor).toBe('nano-banana');
      expect(p).toMatchObject({ formato: 'png', relacionAspecto: expect.stringMatching(/^(16:9|1:1)$/) });
      expect(p.referencias ?? []).toEqual([]);
    }
    // ADR-010: cada imagen es un recurso con proveedor, modelo y licencia; y un TrabajoIA de tipo IMAGEN.
    const recursos = await prisma.recurso.findMany({ where: { id: { in: d.imagenes.map((x) => x.recursoId) } } });
    expect(recursos).toHaveLength(TAMANO_MUESTRA);
    expect(recursos.every((r) => r.origen === 'GENERADO' && r.tipo === 'IMAGEN' && r.proveedor === 'simulado' && r.modelo && r.licencia && subidos.has(r.claveS3))).toBe(true);
    expect(await prisma.trabajoIA.count({ where: { generacionId, tipo: 'IMAGEN', tarea: 'IMAGEN', imagenes: 1 } })).toBe(TAMANO_MUESTRA);
    expect((await prisma.trabajoIA.findFirstOrThrow({ where: { generacionId, tarea: 'IA-11' } })).versionPrompt).toBe('IA-11.v3');
    // El curso no cambia con la muestra.
    const doc = (await prisma.curso.findUniqueOrThrow({ where: { proyectoId } })).documento as unknown as Doc;
    expect(pantallas(doc).flatMap((p) => p.bloques).some((b) => b.tipo === 'imagen')).toBe(false);
  });

  it('HU-1805 · rehacer la muestra con indicaciones dibuja otra muestra con las notas y no toca el lote', async () => {
    const { generacionId } = await e.preparar();
    const primero = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: primero.g, subir, esperaMs: 0 }) });
    const antes = await datosDe(generacionId);
    // Lo que hace la API al rehacer: ronda REHACER y la etapa a la cola con su propuesta anterior.
    const etapa = await etapaDe(generacionId, 'ILUSTRACIONES');
    await prisma.revisionEtapa.create({ data: { etapaId: etapa.id, ronda: 1, decision: 'REHACER', indicaciones: { comentario: 'Menos saturado, más luz' }, autorId: e.ids.usuarioId } });
    await prisma.generacionEtapa.update({ where: { id: etapa.id }, data: { estado: 'EN_COLA' } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });

    const segundo = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: segundo.g, subir, esperaMs: 0 }) });
    const d = await datosDe(generacionId);
    expect(d.fase).toBe('muestra');
    expect(d.notas).toEqual(['Note: Menos saturado, más luz']);
    // Solo la muestra se vuelve a dibujar (SUP-380: no se cobra el lote).
    expect(segundo.pedidos).toHaveLength(TAMANO_MUESTRA);
    expect(segundo.pedidos.every((p) => p.prompt.includes('Art director notes: Note: Menos saturado, más luz'))).toBe(true);
    expect(d.imagenes.map((x) => x.recursoId)).not.toEqual(antes.imagenes.map((x) => x.recursoId));
    expect(await prisma.trabajoIA.count({ where: { generacionId, tipo: 'IMAGEN' } })).toBe(2 * TAMANO_MUESTRA);
  });

  it('HU-1805 · aprobada la muestra, dibuja solo el resto y pone las imágenes en el curso', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    const muestra = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: muestra.g, subir, esperaMs: 0 }) });
    const deMuestra = await datosDe(generacionId);

    // HU-1822 · Una pantalla editada a mano que pide imagen no se toca.
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    const doc = structuredClone(curso.documento) as unknown as Doc;
    const editada = pantallas(doc).find((p) => p.id === deMuestra.imagenes[0]!.pantallaId)!;
    editada.estado = 'borrador';
    await prisma.curso.update({ where: { id: curso.id }, data: { documento: doc as object, version: { increment: 1 } } });

    await aprobarMuestra(generacionId);
    const lote = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: lote.g, subir, esperaMs: 0 }) });
    const d = await datosDe(generacionId);
    expect(d.fase).toBe('lote');
    expect(d.imagenes).toHaveLength(d.total);
    // Las de la muestra se conservan: solo se pagan las que faltaban.
    expect(lote.pedidos).toHaveLength(d.total - TAMANO_MUESTRA);
    for (const x of deMuestra.imagenes) expect(d.imagenes.find((y) => y.pedidoId === x.pedidoId)?.recursoId).toBe(x.recursoId);
    expect(d.sinTocar).toEqual([editada.id]);

    const final = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(esCursoValido(final.documento)).toBe(true);
    const fd = final.documento as unknown as Doc;
    const ids = new Set(fd.recursos.map((r) => r.id));
    for (const x of d.imagenes.filter((y) => y.pantallaId !== editada.id)) {
      const p = pantallas(fd).find((y) => y.id === x.pantallaId)!;
      const bloque = p.bloques.find((b) => b.id === x.pedidoId && b.tipo === 'imagen');
      const exploracion = p.bloques.find((b) => b.interaccion?.datos?.imagenId === x.recursoId);
      expect(bloque?.recursoId ?? exploracion?.interaccion?.datos?.imagenId).toBe(x.recursoId);
      // SUP-470 · Sin «Fondo libre para el texto» en el kit, la imagen va como siempre.
      expect((bloque as { comoFondo?: boolean } | undefined)?.comoFondo).toBeUndefined();
      expect(ids.has(x.recursoId)).toBe(true);
    }
    expect(pantallas(fd).find((p) => p.id === editada.id)!.bloques.some((b) => b.tipo === 'imagen')).toBe(false);
    // Ningún marcador provisional de escena queda en los recursos (no se podría exportar).
    expect(fd.recursos.some((r) => r.id.endsWith('-escena'))).toBe(false);
    expect(await prisma.cursoVersion.count({ where: { cursoId: final.id, motivo: 'ilustraciones' } })).toBe(1);
  });

  /** Lo que hace la API al decidir por imagen (`decidirImagenes`): la etapa vuelve a la cola con las decisiones. */
  const decidir = async (generacionId: string, pendientes: NonNullable<IlustracionesCurso['pendientes']>) => {
    const etapa = await etapaDe(generacionId, 'ILUSTRACIONES');
    const datos = (etapa.detalle as unknown as { datos: IlustracionesCurso }).datos;
    await prisma.generacionEtapa.update({ where: { id: etapa.id }, data: { estado: 'EN_COLA', detalle: { texto: 'Decisiones', datos: { ...datos, pendientes } } as object } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
  };

  it('HU-1807 y HU-1806 · rehacer una imagen cobra solo esa (con sus variantes), reemplazar usa la biblioteca y elegir no llama al proveedor', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: contar().g, subir, esperaMs: 0 }) });
    await aprobarMuestra(generacionId);
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: contar().g, subir, esperaMs: 0 }) });
    const lote = await datosDe(generacionId);
    const [a, b, c] = lote.imagenes;
    const deBiblioteca = await prisma.recurso.create({
      data: { organizacionId: e.ids.orgId, clienteId: e.ids.clienteId, tipo: 'SVG', origen: 'BIBLIOTECA', claveS3: `bib/${generacionId}`, mime: 'image/svg+xml', bytes: 10, hash: 'x', nombre: 'tablero.svg' },
    });
    const imagenesAntes = await prisma.trabajoIA.count({ where: { generacionId, tipo: 'IMAGEN' } });

    await decidir(generacionId, { rehacer: [{ pedidoId: a!.pedidoId, indicacion: 'Que el operario use casco amarillo', variantes: 3 }], reemplazar: [{ pedidoId: b!.pedidoId, recursoId: deBiblioteca.id }] });
    const rehecha = contar();
    // SUP-431 · Con Nano Banana Pro (por defecto) rehacer edita la ilustración actual, que va firmada como primera imagen.
    const urlFirmada = async (clave: string) => `https://almacen.prueba/${clave}`;
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: rehecha.g, subir, urlFirmada, esperaMs: 0 }) });
    const d = await datosDe(generacionId);
    // Una sola llamada al proveedor, con 3 variantes; nada de IA-11 de nuevo.
    expect(rehecha.pedidos).toHaveLength(1);
    expect(rehecha.pedidos[0]).toMatchObject({ variantes: 3 });
    expect(rehecha.pedidos[0]!.prompt).toContain('Edit the first image: Que el operario use casco amarillo');
    expect(rehecha.pedidos[0]!.editar).toMatch(/^https:\/\/almacen\.prueba\//);
    expect(await prisma.trabajoIA.count({ where: { generacionId, tipo: 'IMAGEN' } })).toBe(imagenesAntes + 1);
    expect(await prisma.trabajoIA.count({ where: { generacionId, tipo: 'IMAGEN', imagenes: 3 } })).toBe(1);
    expect(await prisma.trabajoIA.count({ where: { generacionId, tarea: 'IA-11' } })).toBe(2);
    const na = d.imagenes.find((x) => x.pedidoId === a!.pedidoId)!;
    expect(na).toMatchObject({ rehechos: 1, indicaciones: ['Que el operario use casco amarillo'], reutilizada: false });
    expect(na.variantes).toHaveLength(3);
    expect(na.recursoId).toBe(na.variantes![0]!.recursoId);
    expect(na.recursoId).not.toBe(a!.recursoId);
    expect(d.imagenes.find((x) => x.pedidoId === b!.pedidoId)).toMatchObject({ recursoId: deBiblioteca.id, reutilizada: true });
    // Las demás no cambian y no quedan decisiones pendientes.
    expect(d.imagenes.find((x) => x.pedidoId === c!.pedidoId)!.recursoId).toBe(c!.recursoId);
    expect(d.pendientes).toBeUndefined();
    let fd = (await prisma.curso.findUniqueOrThrow({ where: { proyectoId } })).documento as unknown as Doc;
    const usa = (doc: Doc, recursoId: string) => pantallas(doc).flatMap((p) => p.bloques).some((x) => x.recursoId === recursoId || x.interaccion?.datos?.imagenId === recursoId);
    expect(usa(fd, na.recursoId) && usa(fd, deBiblioteca.id)).toBe(true);
    expect(usa(fd, a!.recursoId) || usa(fd, b!.recursoId)).toBe(false);
    expect(fd.recursos.find((r) => r.id === deBiblioteca.id)?.origen).toBe('biblioteca');

    // Elegir otra variante: no llama al proveedor ni cobra.
    const otra = na.variantes![2]!.recursoId;
    await decidir(generacionId, { elegir: [{ pedidoId: a!.pedidoId, recursoId: otra }] });
    const eleccion = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: eleccion.g, subir, esperaMs: 0 }) });
    expect(eleccion.pedidos).toHaveLength(0);
    expect(await prisma.trabajoIA.count({ where: { generacionId, tipo: 'IMAGEN' } })).toBe(imagenesAntes + 1);
    expect((await datosDe(generacionId)).imagenes.find((x) => x.pedidoId === a!.pedidoId)!.recursoId).toBe(otra);
    fd = (await prisma.curso.findUniqueOrThrow({ where: { proyectoId } })).documento as unknown as Doc;
    expect(esCursoValido(fd)).toBe(true);
    expect(usa(fd, otra)).toBe(true);
    expect(usa(fd, na.recursoId)).toBe(false);
    expect(fd.recursos.some((r) => r.id === na.recursoId)).toBe(false);
  });

  it('HU-1807 · un recurso que ya no es del cliente deja la etapa en error sin cobrar', async () => {
    const { generacionId } = await e.preparar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: contar().g, subir, esperaMs: 0 }) });
    await aprobarMuestra(generacionId);
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: contar().g, subir, esperaMs: 0 }) });
    const lote = await datosDe(generacionId);
    await decidir(generacionId, { reemplazar: [{ pedidoId: lote.imagenes[0]!.pedidoId, recursoId: '00000000-0000-0000-0000-000000000000' }] });
    const otra = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: otra.g, subir, esperaMs: 0 }) });
    const etapa = await etapaDe(generacionId, 'ILUSTRACIONES');
    expect(etapa.estado).toBe('ERROR');
    expect((etapa.detalle as { texto: string }).texto).toMatch(/ya no está en la biblioteca/);
    expect(otra.pedidos).toHaveLength(0);
  });

  it('HU-1808 · con una dirección guardada en el kit, el curso la usa', async () => {
    const direccionArte = { tecnica: 'Acuarela digital suave', luz: 'Luz de atardecer', escenario: 'Mina a tajo abierto', reglas: ['Sin personas reconocibles'], proveedor: 'recraft' };
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', paleta: { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033' },
        tipografias: { titulos: 'Montserrat', textos: 'Inter' }, voces: { es: { proveedor: 'google', voz: 'es-US-Neural2-A' } }, direccionArte,
      },
    });
    const { generacionId } = await e.preparar();
    const { g, pedidos } = contar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: g, subir, esperaMs: 0 }) });
    const d = await datosDe(generacionId);
    expect(d.origenDireccion).toBe('kit');
    expect(d.direccion).toEqual(direccionArte);
    expect(pedidos.every((p) => p.prompt.includes('Technique: Acuarela digital suave') && p.prompt.includes('#F2A900'))).toBe(true);
    await prisma.kitMarca.delete({ where: { clienteId: e.ids.clienteId } });
  });

  it('SUP-470 (CP-387) · con «Fondo libre para el texto» en el kit, las ilustraciones principales van como fondo de su pantalla', async () => {
    const direccionArte = { tecnica: 'Ilustración pintada con textura', luz: 'Luz cálida', escenario: 'Planta industrial', reglas: [], proveedor: 'nano-banana', fondo: 'warm cream #F5F7FA' };
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', paleta: { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033' },
        tipografias: { titulos: 'Montserrat', textos: 'Inter' }, voces: { es: { proveedor: 'google', voz: 'es-US-Neural2-A' } }, direccionArte,
      },
    });
    const { generacionId, proyectoId } = await e.preparar();
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: contar().g, subir, esperaMs: 0 }) });
    await aprobarMuestra(generacionId);
    await e.correr(generacionId, proveedorSimulado(), { ...hasta4, ILUSTRACIONES: crearEtapaIlustraciones({ generar: contar().g, subir, esperaMs: 0 }) });
    const d = await datosDe(generacionId);
    const final = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(esCursoValido(final.documento)).toBe(true);
    const bloques = pantallas(final.documento as unknown as Doc).flatMap((p) => p.bloques).filter((b) => b.tipo === 'imagen') as unknown as { id: string; comoFondo?: boolean }[];
    expect(bloques.length).toBeGreaterThan(0);
    for (const b of bloques) {
      const uso = d.imagenes.find((x) => x.pedidoId === b.id)!.uso;
      expect(b.comoFondo, `${b.id} (${uso})`).toBe(uso === 'principal' || uso === 'fondo' ? true : undefined);
    }
    expect(bloques.some((b) => b.comoFondo)).toBe(true);
    await prisma.kitMarca.delete({ where: { clienteId: e.ids.clienteId } });
  });
});
