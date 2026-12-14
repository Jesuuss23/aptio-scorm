// HU-2003 (ADR-025) · CP-221 y CP-222 · Control de costo de fal contra PostgreSQL: tarifas diarias desde la API (una
// tarifa nueva cambia el costo previsto y el registrado sin tocar código; el cambio avisa), conciliación semanal con
// alerta sobre el 5 % y tope de IA del plan por curso y por video antes de enviar.
import { clienteFalSimulado, type TarifaLeidaFal, TARIFAS_FAL_REFERENCIA } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Correo } from '../src/correo.js';
import { enviarPeticionFal } from '../src/fal.js';
import { actualizarTarifasFal, conciliarFal, LimiteIaPlanSuperado, previstoPeticion, tarifasVigentesFal, vigilarLimitePlanIa } from '../src/tarifas-fal.js';

const baseLista = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const sufijo = randomUUID().slice(0, 8);
// Endpoints propios de la prueba: no tocan las tarifas reales que usan otras pruebas en paralelo.
const IMG = `prueba-${sufijo}/imagen`;
const VOZ = `prueba-${sufijo}/voz`;
const RARO = `prueba-${sufijo}/raro`;
/** El «ahora» de la conciliación: en el futuro, para no sumar peticiones de otras pruebas. */
const AHORA_CONCILIACION = new Date('2031-03-10T10:00:00Z');

describe.skipIf(!baseLista && !process.env.CI)('control de costo de fal (HU-2003)', () => {
  let orgId: string;
  let planId: string;
  let superId: string;
  const correos: Correo[] = [];
  const enviar = async (c: Correo) => { correos.push(c); };

  beforeAll(async () => {
    orgId = (await prisma.organizacion.create({ data: { nombre: 'Org tarifas', slug: `tarifas-${sufijo}` } })).id;
    planId = (await prisma.plan.create({ data: { slug: `plan-ia-${sufijo}`, nombre: 'Productora IA', precioMes: 1290, limiteIaCursoUsd: 1, limiteIaVideoUsd: 0.5 } })).id;
    await prisma.suscripcion.create({ data: { organizacionId: orgId, planId, ciclo: 'MENSUAL', precioPactadoSinIgv: 1290, inicioPeriodo: new Date('2026-12-01T00:00:00Z'), finPeriodo: new Date('2027-01-01T00:00:00Z'), pasarela: 'prueba' } });
    superId = (await prisma.usuario.create({ data: { nombre: 'Super tarifas', email: `super-${sufijo}@tarifas.test`, rol: 'SUPERADMIN', emailVerificado: true } })).id;
  });
  afterAll(async () => {
    await prisma.tarifaIA.deleteMany({ where: { endpoint: { startsWith: `prueba-${sufijo}/` } } });
    await prisma.peticionIA.deleteMany({ where: { OR: [{ organizacionId: orgId }, { endpoint: { startsWith: `prueba-${sufijo}/` } }] } });
    await prisma.auditoria.deleteMany({ where: { entidadId: { contains: `prueba-${sufijo}/` } } });
    await prisma.auditoria.deleteMany({ where: { accion: 'CONCILIACION_IA_DIFERENCIA', datos: { path: ['hasta'], equals: AHORA_CONCILIACION.toISOString() } } });
    await prisma.suscripcion.deleteMany({ where: { organizacionId: orgId } });
    await prisma.plan.delete({ where: { id: planId } });
    await prisma.organizacion.delete({ where: { id: orgId } });
    await prisma.usuario.delete({ where: { id: superId } });
  });

  it('CP-221 · sin FAL_KEY deja las tarifas de referencia; con la API guarda, y un cambio de precio se audita y avisa', async () => {
    const ref = await actualizarTarifasFal(prisma, {});
    expect(ref.fuente).toBe('referencia');
    const vigentes = await tarifasVigentesFal(prisma);
    for (const t of TARIFAS_FAL_REFERENCIA) expect(vigentes.find((v) => v.endpoint === t.endpoint)).toMatchObject({ unidad: t.unidad });

    let precios: TarifaLeidaFal[] = [
      { endpoint: IMG, unidadFal: 'image', unidad: 'imagen', precioUsd: 0.15, moneda: 'USD' },
      { endpoint: VOZ, unidadFal: '1k characters', unidad: 'mil_caracteres', precioUsd: 0.08, moneda: 'USD' },
    ];
    const pedidos: string[][] = [];
    const deps = { consultar: async (e: string[]) => { pedidos.push(e); return precios; }, endpoints: [IMG, VOZ, RARO], enviar };
    const primera = await actualizarTarifasFal(prisma, deps);
    expect(primera).toMatchObject({ fuente: 'api', revisadas: 2, unidadesDesconocidas: [] });
    expect(primera.cambios.map((c) => c.antes)).toEqual([null, null]);
    expect(pedidos[0]).toEqual([IMG, VOZ, RARO]);
    // La primera lectura no avisa.
    expect(correos).toHaveLength(0);
    const antes = previstoPeticion(IMG, { num_images: 2 }, await tarifasVigentesFal(prisma));
    expect(antes).toBe(0.3);

    precios = [{ ...precios[0]!, precioUsd: 0.2 }, precios[1]!, { endpoint: RARO, unidadFal: 'megapixel', unidad: null, precioUsd: 0.03, moneda: 'USD' }];
    const segunda = await actualizarTarifasFal(prisma, deps);
    expect(segunda.cambios.filter((c) => c.antes).map((c) => ({ e: c.endpoint, antes: c.antes!.precioUsd, despues: c.despues.precioUsd }))).toEqual([{ e: IMG, antes: 0.15, despues: 0.2 }]);
    expect(segunda.unidadesDesconocidas).toEqual([`${RARO} (megapixel)`]);
    // El previsto cambia sin tocar código; la tarifa con unidad desconocida no se usa.
    const vigentes2 = await tarifasVigentesFal(prisma);
    expect(previstoPeticion(IMG, { num_images: 2 }, vigentes2)).toBe(0.4);
    expect(vigentes2.some((t) => t.endpoint === RARO)).toBe(false);
    const audit = await prisma.auditoria.findMany({ where: { accion: 'TARIFA_IA_CAMBIADA', entidadId: `fal:${IMG}` } });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ organizacionId: null, datos: { endpoint: IMG, antes: { precioUsd: 0.15 }, despues: { precioUsd: 0.2 } } });
    const aviso = correos.find((c) => c.para === `super-${sufijo}@tarifas.test`)!;
    expect(aviso.asunto).toBe('Aptio SCORM · Cambiaron tarifas de fal');
    expect(aviso.texto).toContain(`${IMG}: US$ 0.15 por imagen → US$ 0.20 por imagen`);
    expect(aviso.texto).toContain(`${RARO} (megapixel): unidad de cobro que Aptio no reconoce`);
    // Sin cambios, no avisa otra vez.
    const n = correos.length;
    precios = precios.slice(0, 2);
    expect((await actualizarTarifasFal(prisma, deps)).cambios).toEqual([]);
    expect(correos.length).toBe(n);
  });

  it('CP-221 · la conciliación semanal avisa sobre el 5 % y calla por debajo', async () => {
    const ahora = AHORA_CONCILIACION;
    const inicio = new Date();
    const completa = (endpoint: string, costo: number, dias: number) => prisma.peticionIA.create({
      data: { plataforma: 'fal', etapa: 'x', endpoint, entrada: {}, estado: 'COMPLETADA', costoUsd: costo, completadaEn: new Date(ahora.getTime() - dias * 86_400_000) },
    });
    await completa(IMG, 4, 1);
    await completa(VOZ, 6, 3);
    await completa(IMG, 50, 9); // fuera de la semana
    expect(await conciliarFal(prisma, {})).toBeNull();
    const bien = await conciliarFal(prisma, { consultarUso: async () => new Map([[IMG, 4.1], [VOZ, 6.2]]), ahora: () => ahora, enviar });
    expect(bien).toMatchObject({ registradoUsd: 10, informadoUsd: 10.3, alerta: false });
    const n = correos.length;
    const mal = await conciliarFal(prisma, { consultarUso: async (desde, hasta) => { expect(hasta).toEqual(ahora); expect(desde).toEqual(new Date('2031-03-03T10:00:00Z')); return new Map([[IMG, 4], [VOZ, 7]]); }, ahora: () => ahora, enviar });
    expect(mal).toMatchObject({ registradoUsd: 10, informadoUsd: 11, alerta: true });
    expect(mal!.diferencia).toBeCloseTo(0.0909, 3);
    expect(mal!.porEndpoint).toEqual([{ endpoint: IMG, registradoUsd: 4, informadoUsd: 4 }, { endpoint: VOZ, registradoUsd: 6, informadoUsd: 7 }]);
    expect(await prisma.auditoria.count({ where: { accion: 'CONCILIACION_IA_DIFERENCIA', creadoEn: { gte: inicio }, datos: { path: ['hasta'], equals: ahora.toISOString() } } })).toBe(1);
    const aviso = correos.slice(n).find((c) => c.para === `super-${sufijo}@tarifas.test`)!;
    expect(aviso.asunto).toBe('Aptio SCORM · El gasto en fal no cuadra');
    expect(aviso.texto).toContain('una diferencia de 9.1 %');
  });

  it('CP-222 · el tope del plan detiene la petición antes de enviarla: por curso (con lo ya gastado) y por video', async () => {
    const proyectoId = randomUUID();
    const tarifas = [{ endpoint: IMG, unidad: 'imagen' as const, precioUsd: 0.4 }, { endpoint: VOZ, unidad: 'segundo' as const, precioUsd: 0.1 }];
    const cliente = clienteFalSimulado();
    const deps = { cliente, tarifas, subir: async () => undefined, descargar: async () => new Uint8Array([1]) };
    const pedir = (endpoint: string, entrada: Record<string, unknown>, esVideo = false) => enviarPeticionFal(prisma, deps, { etapa: 'x', endpoint, entrada, organizacionId: orgId, proyectoId, esVideo });
    // 0,4 + 0,4 = 0,8 ≤ 1; la tercera llevaría el curso a 1,2.
    expect((await pedir(IMG, { num_images: 1 })).estado).toBe('COMPLETADA');
    expect((await pedir(IMG, { num_images: 1 })).estado).toBe('COMPLETADA');
    const e = await pedir(IMG, { num_images: 1 }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(LimiteIaPlanSuperado);
    expect((e as LimiteIaPlanSuperado).datos).toEqual({ tipo: 'curso', limiteUsd: 1, gastadoUsd: 0.8, previstoUsd: 0.4 });
    expect((e as Error).message).toContain('tope de US$ 1.00 del plan Productora IA');
    expect(cliente.enviados).toHaveLength(2);
    expect(await prisma.peticionIA.count({ where: { proyectoId } })).toBe(2);
    // Un clip de 6 s a 0,1 por segundo (0,6) pasa el tope de 0,5 por video.
    const v = await vigilarLimitePlanIa(prisma, { organizacionId: orgId, esVideo: true, previstoUsd: 0.6 }).catch((x: unknown) => x);
    expect((v as LimiteIaPlanSuperado).datos.tipo).toBe('video');
    await expect(vigilarLimitePlanIa(prisma, { organizacionId: orgId, esVideo: true, previstoUsd: 0.5 })).resolves.toBeUndefined();
    // Sin tope en el plan, o sin suscripción, no limita.
    await prisma.plan.update({ where: { id: planId }, data: { limiteIaCursoUsd: null } });
    expect((await pedir(IMG, { num_images: 1 })).estado).toBe('COMPLETADA');
    await expect(vigilarLimitePlanIa(prisma, { organizacionId: randomUUID(), proyectoId, previstoUsd: 999 })).resolves.toBeUndefined();
  });
});
