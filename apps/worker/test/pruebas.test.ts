// SUP-365 · Revisión horaria de las pruebas contra PostgreSQL real, con el SMTP simulado y el reloj fijo: el aviso a
// 3 días y a 1 día salen una sola vez cada uno, la prueba vencida pasa a VENCIDA con su auditoría y un correo que falla
// no frena a los demás ni se reintenta en cada vuelta.
import { prisma } from '@aptio/db';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Correo } from '../src/correo.js';
import { revisarPruebas } from '../src/pruebas.js';

const hayBase = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
const PID = process.pid;
const AHORA = new Date('2026-12-01T12:00:00Z');
const DIA = 86_400_000;
const PLANES = 'https://aptio.example/s/precios';
const orgs: string[] = [];

async function limpiar() {
  const ids = (await prisma.organizacion.findMany({ where: { slug: { startsWith: `pruebas-w-${PID}-` } }, select: { id: true } })).map((x) => x.id);
  await prisma.auditoria.deleteMany({ where: { organizacionId: { in: ids } } });
  await prisma.organizacion.deleteMany({ where: { id: { in: ids } } });
  orgs.length = 0;
}

async function prueba(faltaDias: number, extra: { estado?: 'ACTIVA' | 'CONVERTIDA' } = {}) {
  const n = orgs.length;
  const org = await prisma.organizacion.create({ data: { nombre: 'Prueba · Minera Andina', slug: `pruebas-w-${PID}-${n}-${Math.random().toString(36).slice(2, 8)}` } });
  orgs.push(org.id);
  const correo = `invitado-${org.slug}@worker.example`;
  await prisma.usuario.create({ data: { email: correo, nombre: `Ana ${n}`, rol: 'DISENADOR_INSTRUCCIONAL', organizacionId: org.id } });
  return prisma.pruebaGratuita.create({
    data: { organizacionId: org.id, correo, rol: 'DISENADOR_INSTRUCCIONAL', dias: 14, capsulas: 1, iniciaEn: new Date(AHORA.getTime() - 10 * DIA), venceEn: new Date(AHORA.getTime() + faltaDias * DIA), estado: extra.estado ?? 'ACTIVA' },
  });
}

describe.skipIf(!hayBase)('revisión de las pruebas (SUP-365)', () => {
  beforeEach(limpiar);
  afterAll(limpiar);

  it('avisa a 3 días y a 1 día una sola vez, y marca vencida la que pasó su fecha', async () => {
    const tres = await prueba(2.5);
    const uno = await prueba(0.5);
    const lejos = await prueba(9);
    const vencida = await prueba(-0.1);
    const convertida = await prueba(0.5, { estado: 'CONVERTIDA' });
    const enviados: Correo[] = [];
    const r = await revisarPruebas(prisma, async (c) => { enviados.push(c); }, AHORA, PLANES, orgs);
    expect(r).toEqual({ vencidas: 1, avisos: 2, errores: [] });
    expect(enviados.map((c) => [c.para, c.asunto]).sort()).toEqual([
      [tres.correo, 'Te quedan 3 días de prueba en Aptio SCORM'],
      [uno.correo, 'Tu prueba de Aptio SCORM termina mañana'],
    ].sort());
    expect(enviados[0]!.texto).toContain(PLANES);
    expect(await prisma.pruebaGratuita.findUniqueOrThrow({ where: { id: tres.id } })).toMatchObject({ aviso3DiasEn: AHORA, aviso1DiaEn: null });
    expect(await prisma.pruebaGratuita.findUniqueOrThrow({ where: { id: uno.id } })).toMatchObject({ aviso1DiaEn: AHORA });
    expect(await prisma.pruebaGratuita.findUniqueOrThrow({ where: { id: vencida.id } })).toMatchObject({ estado: 'VENCIDA' });
    expect(await prisma.auditoria.count({ where: { entidadId: vencida.id, accion: 'PRUEBA_VENCIDA' } })).toBe(1);
    expect(await prisma.pruebaGratuita.findUniqueOrThrow({ where: { id: lejos.id } })).toMatchObject({ estado: 'ACTIVA', aviso3DiasEn: null });
    expect(await prisma.pruebaGratuita.findUniqueOrThrow({ where: { id: convertida.id } })).toMatchObject({ estado: 'CONVERTIDA', aviso1DiaEn: null });

    // La vuelta siguiente no repite nada; dos días después, la de 3 días recibe el de 1 día.
    expect(await revisarPruebas(prisma, async (c) => { enviados.push(c); }, new Date(AHORA.getTime() + 3_600_000), PLANES, orgs)).toEqual({ vencidas: 0, avisos: 0, errores: [] });
    const despues = new Date(AHORA.getTime() + 2 * DIA);
    expect(await revisarPruebas(prisma, async (c) => { enviados.push(c); }, despues, PLANES, orgs)).toEqual({ vencidas: 1, avisos: 1, errores: [] });
    expect(enviados.at(-1)).toMatchObject({ para: tres.correo, asunto: 'Tu prueba de Aptio SCORM termina mañana' });
  });

  it('un correo que falla queda en errores, no frena al resto y no se reintenta', async () => {
    const a = await prueba(0.5);
    const b = await prueba(0.6);
    const enviar = async (c: Correo) => { if (c.para === a.correo) throw new Error('SMTP caído'); };
    const r = await revisarPruebas(prisma, enviar, AHORA, PLANES, orgs);
    expect(r.avisos).toBe(1);
    expect(r.errores).toEqual([`${a.id}: SMTP caído`]);
    expect(await prisma.pruebaGratuita.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ aviso1DiaEn: AHORA });
    expect((await revisarPruebas(prisma, enviar, AHORA, PLANES, orgs)).errores).toEqual([]);
  });
});
