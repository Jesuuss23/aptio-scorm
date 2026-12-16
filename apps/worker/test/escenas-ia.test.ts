// ADR-028 (entrega 2) · CP-302 · Una escena generada con IA contra PostgreSQL: va a Nano Banana Pro con las referencias
// de estilo activas del kit por URL firmada (o al endpoint de texto sin ellas); al completar, la imagen queda como
// recurso del cliente con su procedencia y la escena pasa a LISTA; un rechazo la deja en ERROR; no se envía dos veces.
import { randomUUID } from 'node:crypto';
import { type ClienteFal, clienteFalSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { LICENCIA_ESCENA_IA } from '@aptio/schema/escenas-ia';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { alCompletarEscenaIa, alFallarEscenaIa, ETAPA_ESCENA_IA, generarEscenaIa } from '../src/escenas-ia.js';
import type { DependenciasFal } from '../src/fal.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqP9fDwAEIgGXUjCqfwAAAABJRU5ErkJggg==', 'base64'));

describe.skipIf(!baseLista && !process.env.CI)('escenas del kit generadas con IA (ADR-028)', () => {
  let orgId = '';
  let clienteId = '';
  const ref = { activa: randomUUID(), inactiva: randomUUID() };
  const subidos = new Map<string, Uint8Array>();
  const deps = (cliente: ClienteFal) => ({
    cliente, subir: async (clave: string, cuerpo: Uint8Array) => void subidos.set(clave, cuerpo), descargar: async () => PNG,
    urlFirmada: async (clave: string) => `https://almacen.prueba/${clave}?firma=1`,
    alCompletar: { [ETAPA_ESCENA_IA]: alCompletarEscenaIa }, alFallar: { [ETAPA_ESCENA_IA]: alFallarEscenaIa },
  }) satisfies DependenciasFal & { urlFirmada: (c: string) => Promise<string> };
  const escena = async (resolucion = '2K') => prisma.escenaIa.create({
    data: { organizacionId: orgId, clienteId, descripcion: 'Oficina con pizarra', zona: { x: 30, y: 12, ancho: 62, alto: 66 }, personaje: 'izquierda', prompt: 'Scene: office.', resolucion },
  });

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org escenas', slug: `escenas-${randomUUID().slice(0, 8)}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Cliente escenas' } })).id;
    for (const id of Object.values(ref)) {
      await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'SUBIDO', claveS3: `org/${orgId}/${clienteId}/${id}`, mime: 'image/png', bytes: 10n, hash: id, nombre: `${id}.png` } });
    }
    await prisma.kitMarca.create({
      data: {
        clienteId, estilo: 'Corporativo', voces: {}, paleta: {}, tipografias: {}, version: 1,
        referenciasEstilo: [{ recursoId: ref.activa, origen: 'cliente', licencia: 'Del cliente', activa: true }, { recursoId: ref.inactiva, origen: 'cliente', licencia: 'Del cliente', activa: false }],
      },
    });
  });
  afterAll(async () => {
    await prisma.escenaIa.deleteMany({ where: { organizacionId: orgId } });
    await prisma.peticionIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-302 · va a Nano Banana Pro con la referencia activa y queda LISTA como recurso del cliente', async () => {
    const e = await escena('4K');
    const cliente = clienteFalSimulado();
    expect(await generarEscenaIa(prisma, deps(cliente), e.id)).toBe('LISTA');
    expect(cliente.enviados).toHaveLength(1);
    expect(cliente.enviados[0]).toMatchObject({ endpoint: 'fal-ai/nano-banana-pro/edit', input: { prompt: 'Scene: office.', aspect_ratio: '16:9', resolution: '4K', num_images: 1 } });
    expect((cliente.enviados[0]!.input as { image_urls: string[] }).image_urls).toEqual([`https://almacen.prueba/org/${orgId}/${clienteId}/${ref.activa}?firma=1`]);
    const lista = await prisma.escenaIa.findUniqueOrThrow({ where: { id: e.id } });
    expect(lista.recursoId).toBeTruthy();
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: lista.recursoId! } });
    expect(r).toMatchObject({ tipo: 'IMAGEN', origen: 'GENERADO', clienteId, proveedor: 'fal', modelo: 'fal-ai/nano-banana-pro/edit', licencia: LICENCIA_ESCENA_IA });
    expect(r.metadatos).toMatchObject({ escenaIaId: e.id });
    expect(subidos.has(r.claveS3)).toBe(true);
    // Ya enviada: no se manda otra vez.
    expect(await generarEscenaIa(prisma, deps(cliente), e.id)).toBe('LISTA');
    expect(cliente.enviados).toHaveLength(1);
  });

  it('CP-302 · sin referencias activas usa el endpoint de texto; si fal la rechaza queda en ERROR con el motivo', async () => {
    await prisma.kitMarca.update({ where: { clienteId }, data: { referenciasEstilo: [] } });
    const cliente = clienteFalSimulado({ fallar: { 'fal-ai/nano-banana-pro': [Object.assign(new Error('content policy violation'), { status: 422 })] } });
    const e = await escena();
    expect(await generarEscenaIa(prisma, deps(cliente), e.id)).toBe('ERROR');
    expect((await prisma.escenaIa.findUniqueOrThrow({ where: { id: e.id } })).motivo).toContain('content policy violation');
  });
});
