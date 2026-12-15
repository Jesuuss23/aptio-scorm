// HU-2010 (ADR-025) · CP-243 · Piezas de la biblioteca de música y efectos contra PostgreSQL: la pieza se envía a fal con
// las instrucciones guardadas; al completar, su audio queda como recurso con modelo, prompt, petición y licencia, y la
// pieza pasa a PROPUESTA con su costo; un rechazo la deja en ERROR con el motivo; no se envía dos veces.
import { randomUUID } from 'node:crypto';
import { type ClienteFal, clienteFalSimulado, salidaSimuladaFal } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { alCompletarPieza, alFallarPieza, ETAPA_BIBLIOTECA_AUDIO, generarPiezaAudio } from '../src/biblioteca-audio.js';
import { type DependenciasFal, procesarWebhookFal } from '../src/fal.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);

describe.skipIf(!baseLista && !process.env.CI)('biblioteca de música y efectos (HU-2010)', () => {
  let orgId = '';
  let usuarioId = '';
  const subidos = new Map<string, Uint8Array>();
  const deps = (cliente: ClienteFal): DependenciasFal => ({
    cliente, subir: async (clave, cuerpo) => void subidos.set(clave, cuerpo), descargar: async () => new Uint8Array([0x49, 0x44, 0x33, 4, 0]),
    alCompletar: { [ETAPA_BIBLIOTECA_AUDIO]: alCompletarPieza }, alFallar: { [ETAPA_BIBLIOTECA_AUDIO]: alFallarPieza },
  });
  const pieza = (datos: Partial<{ tipo: string; modelo: string; tono: string | null; uso: string; endpoint: string; prompt: string; duracionSeg: number }> = {}) => prisma.piezaAudio.create({
    data: {
      organizacionId: orgId, creadoPorId: usuarioId, tipo: 'MUSICA', modelo: 'minimax-music', tono: 'corporativo', nombre: 'Corporativo · MiniMax Music 2.0',
      endpoint: 'fal-ai/minimax-music/v2', prompt: 'Corporate instrumental background music, no vocals. warm', duracionSeg: 90, ...datos,
    },
  });

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org audio', slug: `audio-${randomUUID().slice(0, 8)}` } })).id;
    usuarioId = (await prisma.usuario.create({ data: { nombre: 'admin', email: `audio-${randomUUID().slice(0, 8)}@prueba.test`, rol: 'ADMINISTRADOR', organizacionId: orgId } })).id;
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-243 · la música se genera con su prompt, queda como recurso con su ficha y pasa a PROPUESTA', async () => {
    const p = await pieza();
    const cliente = clienteFalSimulado();
    await generarPiezaAudio(prisma, deps(cliente), p.id);
    expect(await prisma.piezaAudio.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'PROPUESTA', motivo: null });
    expect(cliente.enviados[0]).toMatchObject({ endpoint: 'fal-ai/minimax-music/v2', input: { prompt: 'Corporate instrumental background music, no vocals. warm', lyrics_prompt: '[instrumental]' } });
    const lista = await prisma.piezaAudio.findUniqueOrThrow({ where: { id: p.id } });
    expect(lista).toMatchObject({ estado: 'PROPUESTA', requestId: cliente.enviados[0]!.requestId });
    expect(Number(lista.costoUsd)).toBe(0.03);
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: lista.recursoId! } });
    expect(r).toMatchObject({ tipo: 'AUDIO', origen: 'GENERADO', proveedor: 'fal', modelo: 'fal-ai/minimax-music/v2', licencia: 'MiniMax Music 2.0 en fal.ai · uso comercial (plan de pago)', duracionMs: 90_000, clienteId: null });
    expect(r.metadatos).toMatchObject({ prompt: lista.prompt, requestId: lista.requestId, piezaId: p.id });
    expect(subidos.has(r.claveS3)).toBe(true);
    const peticion = await prisma.peticionIA.findUniqueOrThrow({ where: { id: lista.peticionId! } });
    expect(peticion).toMatchObject({ etapa: ETAPA_BIBLIOTECA_AUDIO, estado: 'COMPLETADA', organizacionId: orgId });
    // Ya enviada: no se manda otra vez.
    expect(await generarPiezaAudio(prisma, deps(cliente), p.id)).toBe('PROPUESTA');
    expect(cliente.enviados).toHaveLength(1);
  });

  it('CP-243 · el efecto se cobra por segundo y espera el webhook de fal', async () => {
    const p = await pieza({ tipo: 'EFECTO', modelo: 'sound-effects', tono: null, uso: 'pop', endpoint: 'fal-ai/elevenlabs/sound-effects/v2', prompt: 'Short soft pop sound', duracionSeg: 2 });
    let requestId = '';
    const cliente: ClienteFal = {
      nombre: 'fal',
      async enviar() { requestId = `req-${randomUUID()}`; return { requestId }; },
      async estado() { return 'EN_COLA'; },
      async resultado(endpoint) { return salidaSimuladaFal(endpoint, {}); },
    };
    expect(await generarPiezaAudio(prisma, deps(cliente), p.id)).toBe('GENERANDO');
    await procesarWebhookFal(prisma, deps(cliente), JSON.stringify({ request_id: requestId, status: 'OK', payload: { audio: { url: 'https://fal.media/x.mp3', content_type: 'audio/mpeg' } } }));
    const lista = await prisma.piezaAudio.findUniqueOrThrow({ where: { id: p.id } });
    expect(lista.estado).toBe('PROPUESTA');
    expect(Number(lista.costoUsd)).toBe(0.004);
  });

  it('CP-243 · si fal rechaza el contenido, la pieza queda en ERROR con el motivo', async () => {
    const p = await pieza({ tono: 'alegre' });
    const cliente = clienteFalSimulado({ fallar: { 'fal-ai/minimax-music/v2': [Object.assign(new Error('content policy violation'), { status: 422 })] } });
    expect(await generarPiezaAudio(prisma, deps(cliente), p.id)).toBe('ERROR');
    expect((await prisma.piezaAudio.findUniqueOrThrow({ where: { id: p.id } })).motivo).toContain('content policy violation');
  });
});
