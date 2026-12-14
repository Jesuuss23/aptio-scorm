// HU-2002 (ADR-025) · CP-218 · Peticiones a fal contra PostgreSQL real: el simulado completa en el acto y copia los
// archivos a nuestro almacén con su costo; el webhook es idempotente; un error temporal queda en REINTENTO y se reenvía;
// el contenido rechazado va a revisión; la consulta de respaldo recupera lo que el webhook no trajo.
import { type ClienteFal, clienteFalSimulado, salidaSimuladaFal } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DependenciasFal, enviarPeticionFal, procesarWebhookFal, reenviarPeticionFal, revisarPendientesFal } from '../src/fal.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const IMAGEN = 'fal-ai/nano-banana-pro';
/** Como el ApiError del SDK: un Error con `status`. */
const errorHttp = (status: number, message: string) => Object.assign(new Error(message), { status });

/** Un cliente «real» de mentira: encola y espera el webhook (no completa en el acto como el simulado). */
function clienteConWebhook(o: { fallar?: Error[]; estado?: 'EN_COLA' | 'COMPLETADA' } = {}): ClienteFal & { enviados: string[] } {
  const enviados: string[] = [];
  return {
    nombre: 'fal', enviados,
    async enviar() {
      const e = o.fallar?.shift();
      if (e) throw e;
      const id = `req-${randomUUID()}`;
      enviados.push(id);
      return { requestId: id };
    },
    async estado() { return o.estado ?? 'EN_COLA'; },
    async resultado(endpoint) { return salidaSimuladaFal(endpoint, {}); },
  };
}

describe.skipIf(!baseLista && !process.env.CI)('peticiones a fal (HU-2002)', () => {
  let orgId: string;
  const subidos = new Map<string, { bytes: number; mime: string }>();
  const base = (cliente: ClienteFal, extra: Partial<DependenciasFal> = {}): DependenciasFal => ({
    cliente, subir: async (clave, cuerpo, mime) => { subidos.set(clave, { bytes: cuerpo.length, mime }); },
    descargar: async () => new Uint8Array([1, 2, 3]), ...extra,
  });
  const webhook = (requestId: string, cuerpo: Record<string, unknown>) => JSON.stringify({ request_id: requestId, gateway_request_id: requestId, ...cuerpo });

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org fal', slug: `fal-${randomUUID().slice(0, 8)}` } })).id;
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.trabajoIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-218 · con el simulado se completa en el acto: archivos copiados, costo y aviso a la etapa', async () => {
    const trabajo = await prisma.trabajoIA.create({ data: { organizacionId: orgId, tarea: 'IA-26', tipo: 'IMAGEN', proveedor: 'fal', modelo: IMAGEN } });
    const avisos: string[] = [];
    const p = await enviarPeticionFal(prisma, base(clienteFalSimulado(), { alCompletar: { ilustracion: async (_bd, x, archivos) => { avisos.push(`${x.id}:${archivos.length}`); } } }), {
      etapa: 'ilustracion', endpoint: IMAGEN, entrada: { prompt: 'Un casco', num_images: 2 }, organizacionId: orgId, trabajoIAId: trabajo.id, nivelCalidad: 'alto',
    });
    expect(p).toMatchObject({ estado: 'COMPLETADA', plataforma: 'fal', nivelCalidad: 'alto', costoEsEstimado: true });
    expect(Number(p.costoUsd)).toBe(0.3);
    const archivos = p.archivos as { clave: string; mime: string }[];
    expect(archivos.map((a) => a.clave)).toEqual([`ia/${orgId}/fal/${p.id}/1.png`, `ia/${orgId}/fal/${p.id}/2.png`]);
    expect(subidos.get(archivos[0]!.clave)).toEqual({ bytes: 3, mime: 'image/png' });
    expect(avisos).toEqual([`${p.id}:2`]);
    expect(Number((await prisma.trabajoIA.findUniqueOrThrow({ where: { id: trabajo.id } })).costoUsd)).toBe(0.3);
  });

  it('CP-218 · el webhook completa la petición una sola vez aunque llegue repetido; un request_id ajeno se ignora', async () => {
    const cliente = clienteConWebhook();
    let avisos = 0;
    const deps = base(cliente, { webhookUrl: 'https://api.ejemplo.test/api/v1/webhooks/fal', alCompletar: { voz: async () => { avisos++; } } });
    const p = await enviarPeticionFal(prisma, deps, { etapa: 'voz', endpoint: 'elevenlabs/tts/eleven-v4', entrada: { text: 'a'.repeat(1000) }, organizacionId: orgId });
    expect(p.estado).toBe('ENVIADA');
    const cuerpo = webhook(p.requestId!, { status: 'OK', payload: salidaSimuladaFal('elevenlabs/tts/eleven-v4', { text: 'hola' }) });
    const [a, b] = await Promise.all([procesarWebhookFal(prisma, deps, cuerpo), procesarWebhookFal(prisma, deps, cuerpo)]);
    expect([a!.estado, b!.estado].sort()).toContain('COMPLETADA');
    expect((await procesarWebhookFal(prisma, deps, cuerpo))!.estado).toBe('COMPLETADA');
    expect(avisos).toBe(1);
    const hecha = await prisma.peticionIA.findUniqueOrThrow({ where: { id: p.id } });
    expect(Number(hecha.costoUsd)).toBe(0.08);
    expect((hecha.archivos as { clave: string }[])[0]!.clave).toMatch(/\/1\.mp3$/);
    expect(await procesarWebhookFal(prisma, deps, webhook('req-ajeno', { status: 'OK', payload: {} }))).toBeNull();
    await expect(procesarWebhookFal(prisma, deps, 'basura')).rejects.toThrow('forma esperada');
  });

  it('CP-218 · un 503 al enviar queda en REINTENTO con su espera; el reenvío lo manda; agotados, pasa al respaldo', async () => {
    const programados: number[] = [];
    const fallos: string[] = [];
    const cliente = clienteConWebhook({ fallar: [errorHttp(503, 'Service Unavailable'), errorHttp(503, 'Service Unavailable')] });
    const deps = base(cliente, { programarReenvio: async (_id, ms) => { programados.push(ms); }, alFallar: { ilustracion: async (_bd, _p, m) => { fallos.push(m.accion); } } });
    const p = await enviarPeticionFal(prisma, deps, { etapa: 'ilustracion', endpoint: IMAGEN, entrada: { prompt: 'x' }, organizacionId: orgId });
    expect(p).toMatchObject({ estado: 'REINTENTO', reintentos: 1, tipoError: 'temporal' });
    const r2 = await reenviarPeticionFal(prisma, deps, p.id);
    expect(r2).toMatchObject({ estado: 'REINTENTO', reintentos: 2 });
    const r3 = await reenviarPeticionFal(prisma, deps, p.id);
    expect(r3).toMatchObject({ estado: 'ENVIADA', error: null });
    expect(programados).toEqual([30_000, 120_000]);
    // Una petición que ya no está en REINTENTO no se reenvía.
    expect((await reenviarPeticionFal(prisma, deps, p.id))!.estado).toBe('ENVIADA');
    expect(cliente.enviados).toHaveLength(1);

    const agotado = clienteConWebhook({ fallar: [errorHttp(500, 'x')] });
    const q = await prisma.peticionIA.create({ data: { plataforma: 'fal', etapa: 'ilustracion', endpoint: IMAGEN, entrada: {}, organizacionId: orgId, estado: 'REINTENTO', reintentos: 2 } });
    expect((await reenviarPeticionFal(prisma, base(agotado, { alFallar: deps.alFallar! }), q.id))).toMatchObject({ estado: 'FALLIDA', tipoError: 'temporal' });
    expect(fallos).toEqual(['respaldo']);
  });

  it('CP-218 · el contenido rechazado en el webhook va a revisión humana, sin reintento', async () => {
    const fallos: string[] = [];
    const deps = base(clienteConWebhook(), { alFallar: { ilustracion: async (_bd, _p, m) => { fallos.push(`${m.tipo}:${m.accion}`); } } });
    const p = await enviarPeticionFal(prisma, deps, { etapa: 'ilustracion', endpoint: IMAGEN, entrada: { prompt: 'x' }, organizacionId: orgId });
    const r = await procesarWebhookFal(prisma, deps, webhook(p.requestId!, { status: 'ERROR', error: 'Invalid status code: 422', payload: { detail: [{ type: 'content_policy_violation' }] } }));
    expect(r).toMatchObject({ estado: 'REVISION', tipoError: 'contenido', reintentos: 0 });
    expect(fallos).toEqual(['contenido:revision']);
  });

  it('CP-218 · la consulta de respaldo recupera lo terminado tras 5 min (20 en video) y no toca lo reciente', async () => {
    const ahora = new Date('2026-12-14T12:00:00Z');
    const crear = (min: number, esVideo = false) => prisma.peticionIA.create({
      data: { plataforma: 'fal', etapa: 'x', endpoint: esVideo ? 'fal-ai/kling-video/ai-avatar/v2/pro' : IMAGEN, entrada: {}, organizacionId: orgId, estado: 'ENVIADA', esVideo, requestId: `req-${randomUUID()}`, enviadaEn: new Date(ahora.getTime() - min * 60_000) },
    });
    const vieja = await crear(6);
    const reciente = await crear(2);
    const videoReciente = await crear(10, true);
    const videoViejo = await crear(25, true);
    const r = await revisarPendientesFal(prisma, base(clienteConWebhook({ estado: 'COMPLETADA' }), { ahora: () => ahora }));
    expect(r.completadas).toBeGreaterThanOrEqual(2);
    const estados = await prisma.peticionIA.findMany({ where: { id: { in: [vieja.id, reciente.id, videoReciente.id, videoViejo.id] } } });
    const de = (id: string) => estados.find((e) => e.id === id)!.estado;
    expect([de(vieja.id), de(reciente.id), de(videoReciente.id), de(videoViejo.id)]).toEqual(['COMPLETADA', 'ENVIADA', 'ENVIADA', 'COMPLETADA']);
  });

  it('CP-218 · si no se pudo copiar un archivo vuelve a ENVIADA para reintentar antes de que caduque', async () => {
    const deps = base(clienteConWebhook(), { descargar: async () => { throw new Error('404 del CDN'); } });
    const p = await enviarPeticionFal(prisma, deps, { etapa: 'x', endpoint: IMAGEN, entrada: {}, organizacionId: orgId });
    await expect(procesarWebhookFal(prisma, deps, webhook(p.requestId!, { status: 'OK', payload: { images: [{ url: 'https://v3.fal.media/x.png', content_type: 'image/png' }] } }))).rejects.toThrow('404');
    expect(await prisma.peticionIA.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({ estado: 'ENVIADA', error: expect.stringContaining('No se copiaron') });
  });
});
