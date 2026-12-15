// HU-2016 (ADR-025) · CP-266 · La voz diseñada contra PostgreSQL: el diseño va al diseñador de voces con la descripción,
// la muestra y el nombre; su muestra queda como audio del cliente y la voz guardada se prueba con una frase en Eleven v4;
// solo si esa prueba sale queda LISTA. Si Eleven v4 la rechaza, o fal no devuelve la voz guardada, queda en ERROR.
import { randomUUID } from 'node:crypto';
import { type ClienteFal, clienteFalSimulado, MODELO_ELEVEN_V4 } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { DESCRIPCION_VOZ_PERUANA, ENDPOINT_DISENO_VOZ, FRASE_PRUEBA_V4, TEXTO_MUESTRA_VOZ } from '@aptio/schema/voz-disenada';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DependenciasFal } from '../src/fal.js';
import {
  alCompletarPruebaVoz, alFallarPruebaVoz, alFallarVoz, crearAlCompletarVoz, ETAPA_VOZ_DISENADA, ETAPA_VOZ_DISENADA_PRUEBA, generarVoz, LICENCIA_VOZ_DISENADA,
} from '../src/voz-disenada.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const MP3 = Uint8Array.from([0xff, 0xfb, 0x90, 0x00, 1, 2, 3, 4]);

/** Un cliente simulado cuya salida del diseñador se puede cambiar (por ejemplo, sin `voice_id`). */
function clienteSin(campo: string): ClienteFal {
  const base = clienteFalSimulado();
  return {
    ...base,
    async resultado(endpoint, requestId) {
      const s = (await base.resultado(endpoint, requestId)) as Record<string, unknown>;
      if (endpoint === ENDPOINT_DISENO_VOZ) delete s[campo];
      return s;
    },
  };
}

describe.skipIf(!baseLista && !process.env.CI)('voz diseñada (HU-2016)', () => {
  let orgId = '';
  let clienteId = '';
  let usuarioId = '';
  const subidos = new Map<string, Uint8Array>();
  const deps = (cliente: ClienteFal): DependenciasFal => {
    const d: DependenciasFal = {
      cliente, subir: async (clave, cuerpo) => void subidos.set(clave, cuerpo), descargar: async () => MP3, vigilarPlan: false,
      alCompletar: { [ETAPA_VOZ_DISENADA]: crearAlCompletarVoz(() => d), [ETAPA_VOZ_DISENADA_PRUEBA]: alCompletarPruebaVoz },
      alFallar: { [ETAPA_VOZ_DISENADA]: alFallarVoz, [ETAPA_VOZ_DISENADA_PRUEBA]: alFallarPruebaVoz },
    };
    return d;
  };
  const voz = async (nombre = 'Lucía') => prisma.vozDisenada.create({
    data: { organizacionId: orgId, clienteId, nombre, descripcion: DESCRIPCION_VOZ_PERUANA, texto: TEXTO_MUESTRA_VOZ, costoEstimadoUsd: 0.025, creadoPorId: usuarioId },
  });

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org voz', slug: `voz-${randomUUID().slice(0, 8)}` } })).id;
    clienteId = (await prisma.cliente.create({ data: { organizacionId: orgId, nombre: 'Cliente voz' } })).id;
    usuarioId = (await prisma.usuario.create({ data: { nombre: 'dg', email: `voz-${randomUUID().slice(0, 8)}@prueba.test`, rol: 'DISENADOR_GRAFICO', organizacionId: orgId } })).id;
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: orgId } });
    await prisma.cliente.deleteMany({ where: { organizacionId: orgId } });
    await prisma.recurso.deleteMany({ where: { organizacionId: orgId } });
    await prisma.usuario.deleteMany({ where: { organizacionId: orgId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
  });

  it('CP-266 · se diseña, se prueba en Eleven v4 con la voz guardada y queda LISTA con su muestra y su prueba', async () => {
    const v = await voz();
    const cliente = clienteFalSimulado();
    expect(await generarVoz(prisma, deps(cliente), v.id)).toBe('LISTA');
    expect(cliente.enviados.map((e) => e.endpoint)).toEqual([ENDPOINT_DISENO_VOZ, MODELO_ELEVEN_V4]);
    expect(cliente.enviados[0]!.input).toMatchObject({ prompt: DESCRIPCION_VOZ_PERUANA, text: TEXTO_MUESTRA_VOZ, auto_generate_text: false, voice_name: 'Lucía' });
    expect(cliente.enviados[1]!.input).toMatchObject({ text: FRASE_PRUEBA_V4, voice: 'sim-voz-luc-a', language_code: 'es' });
    const lista = await prisma.vozDisenada.findUniqueOrThrow({ where: { id: v.id } });
    expect(lista).toMatchObject({ estado: 'LISTA', voiceId: 'sim-voz-luc-a', semilla: 42, motivo: null });
    expect(lista.peticionId && lista.pruebaPeticionId).toBeTruthy();
    const recursos = await prisma.recurso.findMany({ where: { id: { in: [lista.muestraRecursoId!, lista.pruebaRecursoId!] } }, orderBy: { creadoEn: 'asc' } });
    expect(recursos.map((r) => [r.tipo, r.clienteId, r.licencia, (r.metadatos as { tipo: string }).tipo])).toEqual([
      ['AUDIO', clienteId, LICENCIA_VOZ_DISENADA, 'muestra'], ['AUDIO', clienteId, LICENCIA_VOZ_DISENADA, 'prueba-v4'],
    ]);
    expect(recursos.every((r) => subidos.has(r.claveS3))).toBe(true);
    expect(recursos.map((r) => r.modelo)).toEqual([ENDPOINT_DISENO_VOZ, MODELO_ELEVEN_V4]);
    // Ya diseñada: no se envía otra vez.
    expect(await generarVoz(prisma, deps(cliente), v.id)).toBe('LISTA');
    expect(cliente.enviados).toHaveLength(2);
  });

  it('CP-266 · si Eleven v4 rechaza la voz, o fal no devuelve la voz guardada, queda en ERROR con el motivo', async () => {
    const rechazada = await voz('Rechazada');
    const cliente = clienteFalSimulado({ fallar: { [MODELO_ELEVEN_V4]: [Object.assign(new Error('voice not found'), { status: 422 })] } });
    expect(await generarVoz(prisma, deps(cliente), rechazada.id)).toBe('ERROR');
    const r = await prisma.vozDisenada.findUniqueOrThrow({ where: { id: rechazada.id } });
    expect(r.voiceId).toBe('sim-voz-rechazada');
    expect(r.motivo).toMatch(/Eleven v4.*voice not found/);
    expect(r.pruebaRecursoId).toBeNull();

    const sinVoz = await voz('Sin voz');
    expect(await generarVoz(prisma, deps(clienteSin('voice_id')), sinVoz.id)).toBe('ERROR');
    expect(await prisma.vozDisenada.findUniqueOrThrow({ where: { id: sinVoz.id } })).toMatchObject({ estado: 'ERROR', motivo: 'El diseñador no devolvió la voz guardada', voiceId: null });
  });
});
