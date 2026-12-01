// Puesta a punto del panel superadmin (`pnpm plataforma:inicial`): el contenido de partida valida contra las reglas de
// cada módulo, entra oculto o apagado, cada módulo se carga solo si está vacío y una segunda corrida no toca nada. Usa
// su propia base temporal (no toca la de desarrollo); necesita PostgreSQL con permiso para crear bases; sin
// DATABASE_URL se omite la parte con base.
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  cargarPlataformaInicial, erroresPlataformaInicial, FUENTES_INICIALES, POPUPS_INICIALES, PREGUNTAS_IA_INICIALES, RAPIDAS_INICIALES, TIPOS_REUNION_INICIALES,
} from './plataforma-inicial.js';
import { ELEMENTOS_INICIALES, PAGINAS_INICIALES } from './sitio-inicial.js';

const ejecutar = promisify(execFile);
const URL_BASE = process.env.DATABASE_URL;
const PAQUETE = join(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = (n: string) => join(PAQUETE, 'node_modules', '.bin', n);
const BASE = `aptio_plataforma_inicial_${process.pid}_${Date.now().toString(36)}`;
const urlDe = (nombre: string) => {
  const u = new URL(URL_BASE!);
  u.pathname = `/${nombre}`;
  return u.toString();
};

describe('contenido de partida del panel superadmin', () => {
  it('valida contra las reglas del chatbot, los popups, el agendador y el SEO para IA', () => {
    expect(erroresPlataformaInicial()).toEqual([]);
  });

  it('no inventa datos de negocio: los popups no son ficticios y nacen ocultos, y el chatbot tiene las tres acciones', () => {
    expect(POPUPS_INICIALES.every((p) => !p.visible && !p.ficticio)).toBe(true);
    expect(new Set(RAPIDAS_INICIALES.map((r) => r.accion))).toEqual(new Set(['consulta_ia', 'agendar_demo', 'hablar_persona']));
    expect(FUENTES_INICIALES.every((f) => !/S\/\s?\d|\d+\s*(soles|USD)|\bRUC\b/.test(f.contenido))).toBe(true);
  });
});

describe.skipIf(!URL_BASE)('cargar la puesta a punto (pnpm plataforma:inicial)', () => {
  let admin: PrismaClient;
  let bd: PrismaClient;

  beforeAll(async () => {
    admin = new PrismaClient();
    await admin.$executeRawUnsafe(`CREATE DATABASE "${BASE}"`);
    await ejecutar(BIN('prisma'), ['migrate', 'deploy'], { cwd: PAQUETE, env: { ...process.env, DATABASE_URL: urlDe(BASE) } });
    bd = new PrismaClient({ datasourceUrl: urlDe(BASE) });
  }, 120_000);

  afterAll(async () => {
    await bd?.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${BASE}" WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('en un entorno vacío carga cada módulo, oculto o apagado', async () => {
    const r = await cargarPlataformaInicial(bd);
    expect(r.sitio).toMatchObject({ cargado: true, paginas: PAGINAS_INICIALES.length, elementos: ELEMENTOS_INICIALES.length });
    expect(r.chatbot).toEqual({ cargado: true, cantidad: RAPIDAS_INICIALES.length + FUENTES_INICIALES.length });
    expect(r.popups).toEqual({ cargado: true, cantidad: POPUPS_INICIALES.length });
    expect(r.agenda).toEqual({ cargado: true, cantidad: TIPOS_REUNION_INICIALES.length });
    expect(r.seoIa).toEqual({ cargado: true, cantidad: PREGUNTAS_IA_INICIALES.length });

    const rapidas = await bd.sitioChatRapida.findMany({ orderBy: { orden: 'asc' } });
    expect(rapidas.map((x) => x.orden)).toEqual(rapidas.map((_, i) => i));
    expect(await bd.sitioChatbot.findUnique({ where: { id: 'chatbot' } })).toBeNull();
    expect(await bd.sitioPopup.count({ where: { visible: true } })).toBe(0);
    expect(await bd.agendaTipo.count({ where: { visible: true } })).toBe(0);
    expect(await bd.agendaAjustes.findUniqueOrThrow({ where: { id: 'agenda' } })).toMatchObject({ anticipacionHoras: 4, horizonteDias: 30 });
    const preguntas = await bd.sitioPreguntaIa.findMany();
    expect(preguntas.map((p) => p.pregunta).sort()).toEqual([...PREGUNTAS_IA_INICIALES].sort());
  });

  it('una segunda corrida no toca nada', async () => {
    const antes = await Promise.all([bd.sitioChatRapida.count(), bd.sitioChatFuente.count(), bd.sitioPopup.count(), bd.agendaTipo.count(), bd.sitioPreguntaIa.count()]);
    const r = await cargarPlataformaInicial(bd);
    expect([r.sitio.cargado, r.chatbot.cargado, r.popups.cargado, r.agenda.cargado, r.seoIa.cargado]).toEqual([false, false, false, false, false]);
    expect(await Promise.all([bd.sitioChatRapida.count(), bd.sitioChatFuente.count(), bd.sitioPopup.count(), bd.agendaTipo.count(), bd.sitioPreguntaIa.count()])).toEqual(antes);
  });

  it('cada módulo es independiente: si el superadmin vació los popups, solo vuelven los popups', async () => {
    await bd.sitioPopup.deleteMany();
    const r = await cargarPlataformaInicial(bd);
    expect(r.popups).toEqual({ cargado: true, cantidad: POPUPS_INICIALES.length });
    expect([r.sitio.cargado, r.chatbot.cargado, r.agenda.cargado, r.seoIa.cargado]).toEqual([false, false, false, false]);
  });

  it('el comando sale con 0 y dice qué falta configurar', async () => {
    const r = await ejecutar(BIN('tsx'), ['prisma/plataforma-inicial.ts'], { cwd: PAQUETE, env: { ...process.env, DATABASE_URL: urlDe(BASE) } });
    expect(r.stdout).toContain('Puesta a punto del panel superadmin');
    expect(r.stdout).toContain('Falta: las llaves de los servicios');
  });
});
