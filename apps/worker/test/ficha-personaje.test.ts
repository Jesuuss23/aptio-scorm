// HU-2013 (ADR-025) · CP-255 · Las tomas de la ficha del personaje contra PostgreSQL: cada toma va a Nano Banana Pro con
// las referencias del personaje (y el escenario en el plano medio y en su escenario) por URL firmada; al completar las 4,
// cada imagen queda como recurso del cliente con su procedencia y la ficha pasa a PROPUESTA; un rechazo deja la toma en
// ERROR y la ficha en ERROR; no se envía dos veces.
import { randomUUID } from 'node:crypto';
import { type ClienteFal, clienteFalSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { promptToma, TOMA_VERDE, TOMAS_FICHA } from '@aptio/schema/ficha-personaje';
import type { PersonajeKit } from '@aptio/schema/personaje-kit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DependenciasFal } from '../src/fal.js';
import { alCompletarToma, alFallarToma, ETAPA_FICHA_PERSONAJE, generarFicha, LICENCIA_FICHA } from '../src/ficha-personaje.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqP9fDwAEIgGXUjCqfwAAAABJRU5ErkJggg==', 'base64'));

describe.skipIf(!baseLista && !process.env.CI)('ficha del personaje del cliente (HU-2013)', () => {
  let orgId = '';
  let clienteId = '';
  let usuarioId = '';
  const ids = { frente: randomUUID(), perfil: randomUUID(), escena: randomUUID() };
  const subidos = new Map<string, Uint8Array>();
  const deps = (cliente: ClienteFal) => ({
    cliente, subir: async (clave: string, cuerpo: Uint8Array) => void subidos.set(clave, cuerpo), descargar: async () => PNG,
    urlFirmada: async (clave: string) => `https://almacen.prueba/${clave}?firma=1`,
    alCompletar: { [ETAPA_FICHA_PERSONAJE]: alCompletarToma }, alFallar: { [ETAPA_FICHA_PERSONAJE]: alFallarToma },
  }) satisfies DependenciasFal & { urlFirmada: (c: string) => Promise<string> };
  const personaje = (): PersonajeKit => ({
    nombre: 'Presentadora', descripcionPrompt: 'Same woman: dark wavy hair, beige blazer.', referencias: [{ recursoId: ids.frente, vista: 'frente' }, { recursoId: ids.perfil, vista: 'perfil' }],
    escenarioRecursoId: ids.escena, voz: null, logosComoCapa: true, derechos: { titular: 'Cliente', licencia: 'propio', basadoEnPersonaReal: false }, fichaAprobada: false,
  });
  const ficha = async () => prisma.fichaPersonaje.create({
    data: {
      organizacionId: orgId, clienteId, versionKit: 2, creadoPorId: usuarioId,
      tomas: { create: TOMAS_FICHA.map((toma) => ({ toma, prompt: promptToma(toma, personaje(), toma === 'plano_medio' || toma === 'escenario') })) },
    },
  });

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org ficha', slug: `ficha-${randomUUID().slice(0, 8)}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Cliente ficha' } })).id;
    usuarioId = (await prisma.usuario.create({ data: { nombre: 'di', email: `ficha-${randomUUID().slice(0, 8)}@prueba.test`, rol: 'DISENADOR_INSTRUCCIONAL', organizacionId: orgId } })).id;
    for (const id of Object.values(ids)) {
      await prisma.recurso.create({ data: { id, organizacionId: orgId, clienteId, tipo: 'IMAGEN', origen: 'SUBIDO', claveS3: `org/${orgId}/${clienteId}/${id}`, mime: 'image/png', bytes: 10n, hash: id, nombre: `${id}.png` } });
    }
    await prisma.kitMarca.create({ data: { clienteId, estilo: 'Plano', voces: {}, paleta: {}, tipografias: {}, personajeCliente: personaje() as never, version: 2 } });
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-255 · las 4 tomas van a Nano Banana Pro con sus referencias y la ficha queda PROPUESTA', async () => {
    const f = await ficha();
    const cliente = clienteFalSimulado();
    expect(await generarFicha(prisma, deps(cliente), f.id)).toBe('PROPUESTA');
    expect(cliente.enviados).toHaveLength(4);
    const porToma = Object.fromEntries(cliente.enviados.map((e, i) => [TOMAS_FICHA[i], e]));
    expect(porToma.frente).toMatchObject({ endpoint: 'fal-ai/nano-banana-pro/edit', input: { aspect_ratio: '3:4', resolution: '2K', num_images: 1 } });
    expect((porToma.frente!.input as { image_urls: string[] }).image_urls).toEqual([`https://almacen.prueba/org/${orgId}/${clienteId}/${ids.frente}?firma=1`, `https://almacen.prueba/org/${orgId}/${clienteId}/${ids.perfil}?firma=1`]);
    // El plano medio y el escenario llevan además el escenario del kit, y el prompt lo pide.
    expect((porToma.plano_medio!.input as { image_urls: string[] }).image_urls).toHaveLength(3);
    expect((porToma.plano_medio!.input as { prompt: string }).prompt).toContain('mouth closed');
    expect((porToma.escenario!.input as { prompt: string }).prompt).toContain('same setting as the setting reference');
    const tomas = await prisma.fichaPersonajeToma.findMany({ where: { fichaId: f.id } });
    expect(tomas.every((t) => t.estado === 'LISTA' && t.recursoId)).toBe(true);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: tomas.find((t) => t.toma === 'plano_medio')!.recursoId! } });
    expect(r).toMatchObject({ tipo: 'IMAGEN', origen: 'GENERADO', clienteId, proveedor: 'fal', modelo: 'fal-ai/nano-banana-pro/edit', licencia: LICENCIA_FICHA });
    expect(r.metadatos).toMatchObject({ fichaId: f.id, toma: 'plano_medio' });
    expect(subidos.has(r.claveS3)).toBe(true);
    // Ya enviada: no se manda otra vez.
    expect(await generarFicha(prisma, deps(cliente), f.id)).toBe('PROPUESTA');
    expect(cliente.enviados).toHaveLength(4);
  });

  it('CP-255 · si fal rechaza una toma, la toma y la ficha quedan en ERROR con el motivo', async () => {
    const f = await ficha();
    const cliente = clienteFalSimulado({ fallar: { 'fal-ai/nano-banana-pro/edit': [Object.assign(new Error('content policy violation'), { status: 422 })] } });
    expect(await generarFicha(prisma, deps(cliente), f.id)).toBe('ERROR');
    const tomas = await prisma.fichaPersonajeToma.findMany({ where: { fichaId: f.id }, orderBy: { toma: 'asc' } });
    expect(tomas.filter((t) => t.estado === 'ERROR')).toHaveLength(1);
    expect(tomas.find((t) => t.estado === 'ERROR')!.motivo).toContain('content policy violation');
  });

  it('ADR-031 (CP-342) · la toma sobre verde de una ficha aprobada se genera sola y la ficha sigue aprobada', async () => {
    const f = await ficha();
    await prisma.fichaPersonajeToma.updateMany({ where: { fichaId: f.id }, data: { estado: 'LISTA', peticionId: randomUUID() } });
    await prisma.fichaPersonaje.update({ where: { id: f.id }, data: { estado: 'APROBADA' } });
    await prisma.fichaPersonajeToma.create({ data: { fichaId: f.id, toma: TOMA_VERDE, prompt: promptToma(TOMA_VERDE, personaje(), false) } });
    const cliente = clienteFalSimulado();
    expect(await generarFicha(prisma, deps(cliente), f.id)).toBe('APROBADA');
    expect(cliente.enviados).toHaveLength(1);
    expect(cliente.enviados[0]!.input).toMatchObject({ aspect_ratio: '16:9' });
    expect((cliente.enviados[0]!.input as { prompt: string }).prompt).toContain('green');
    const verde = await prisma.fichaPersonajeToma.findFirstOrThrow({ where: { fichaId: f.id, toma: TOMA_VERDE } });
    expect(verde.estado).toBe('LISTA');
    expect(verde.recursoId).toBeTruthy();
  });
});
