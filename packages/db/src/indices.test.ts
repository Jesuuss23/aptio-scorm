// Cierre §6 · CP-365 · Las claves foráneas que se listan o se borran en cascada tienen índice en la base migrada
// (migración `20261218120000_indices_cierre`). Sin DATABASE_URL se omite.
import { PrismaClient } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';

const hayBase = Boolean(process.env.DATABASE_URL);
const bd = hayBase ? new PrismaClient() : null;

describe.skipIf(!hayBase && !process.env.CI)('CP-365 · índices de las claves foráneas', () => {
  afterAll(() => bd?.$disconnect());

  it('Curso, Generacion, Exportacion y MaterialFuente tienen índice por organización, proyecto o curso', async () => {
    const filas = await bd!.$queryRaw<{ tablename: string; indexdef: string }[]>`
      SELECT tablename, indexdef FROM pg_indexes WHERE schemaname = current_schema() AND tablename IN ('Curso', 'Generacion', 'Exportacion', 'MaterialFuente')`;
    const conIndice = (tabla: string, columna: string) => filas.some((f) => f.tablename === tabla && new RegExp(`\\("${columna}"[,)]`).test(f.indexdef));
    const esperados: [string, string][] = [
      ['Curso', 'proyectoId'], ['Curso', 'organizacionId'], ['Generacion', 'proyectoId'], ['Generacion', 'organizacionId'],
      ['Exportacion', 'cursoId'], ['Exportacion', 'organizacionId'], ['MaterialFuente', 'proyectoId'],
    ];
    expect(esperados.filter(([t, c]) => !conIndice(t, c))).toEqual([]);
  });
});
