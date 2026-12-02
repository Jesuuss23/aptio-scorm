// SUP-368 · Usuarios de prueba (`pnpm usuarios:prueba`): uno por rol, la clave obligatoria en producción, la organización y
// el cliente propios, el superadmin sin organización, y una segunda corrida que no toca nada (ni la clave de quien ya
// existía). Usa su propia base temporal; sin DATABASE_URL se omite la parte con base.
import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PrismaClient, Rol } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { verificarClave } from './clave.js';
import { CLAVE_DESARROLLO } from './semilla.js';
import { claveUsuariosPrueba, crearUsuariosPrueba, NOMBRE_CLIENTE_PRUEBAS, SLUG_ORGANIZACION_PRUEBAS, USUARIOS_PRUEBA } from './usuarios-prueba.js';

const ejecutar = promisify(execFile);
const URL_BASE = process.env.DATABASE_URL;
const PAQUETE = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = `aptio_usuarios_prueba_${process.pid}_${Date.now().toString(36)}`;
const urlDe = (nombre: string) => {
  const u = new URL(URL_BASE!);
  u.pathname = `/${nombre}`;
  return u.toString();
};

describe('usuarios de prueba', () => {
  it('hay uno por cada rol del sistema, con correos distintos', () => {
    expect(USUARIOS_PRUEBA.map((u) => u.rol).sort()).toEqual(Object.values(Rol).sort());
    expect(new Set(USUARIOS_PRUEBA.map((u) => u.email)).size).toBe(USUARIOS_PRUEBA.length);
  });

  it('fuera de producción usa la clave de desarrollo; en producción exige una propia y larga', () => {
    expect(claveUsuariosPrueba({ produccion: false })).toEqual({ clave: CLAVE_DESARROLLO, aviso: `de desarrollo: ${CLAVE_DESARROLLO}` });
    expect(claveUsuariosPrueba({ produccion: false, clave: 'otra' }).clave).toBe('otra');
    expect(() => claveUsuariosPrueba({ produccion: true })).toThrow('define USUARIOS_PRUEBA_CLAVE');
    expect(() => claveUsuariosPrueba({ produccion: true, clave: 'corta' })).toThrow('al menos 16');
    expect(() => claveUsuariosPrueba({ produccion: true, clave: CLAVE_DESARROLLO })).toThrow('no puede ser la clave de desarrollo');
    const propia = claveUsuariosPrueba({ produccion: true, clave: 'una-clave-propia-y-larga' });
    expect(propia.aviso).not.toContain('una-clave-propia');
  });
});

describe.skipIf(!URL_BASE)('crear los usuarios de prueba (pnpm usuarios:prueba)', () => {
  let admin: PrismaClient;
  let bd: PrismaClient;

  beforeAll(async () => {
    admin = new PrismaClient();
    await admin.$executeRawUnsafe(`CREATE DATABASE "${BASE}"`);
    await ejecutar(join(PAQUETE, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], { cwd: PAQUETE, env: { ...process.env, DATABASE_URL: urlDe(BASE) } });
    bd = new PrismaClient({ datasourceUrl: urlDe(BASE) });
  }, 120_000);

  afterAll(async () => {
    await bd?.$disconnect();
    await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${BASE}" WITH (FORCE)`);
    await admin.$disconnect();
  });

  it('crea uno por rol: el superadmin sin organización y el revisor ligado al cliente de pruebas', async () => {
    // Un correo que ya existe (con otra clave) se deja como está.
    const previo = await bd.usuario.create({ data: { nombre: 'Ya estaba', email: 'prueba-grafico@aptio.test', rol: Rol.PRODUCTOR, hashClave: 'sin-cambiar' } });
    const r = await crearUsuariosPrueba(bd, 'clave-de-los-usuarios-de-prueba');
    expect(r.filter((u) => !u.creado).map((u) => u.email)).toEqual(['prueba-grafico@aptio.test']);
    expect(await bd.usuario.findUniqueOrThrow({ where: { id: previo.id } })).toMatchObject({ nombre: 'Ya estaba', rol: Rol.PRODUCTOR, hashClave: 'sin-cambiar' });

    const org = await bd.organizacion.findUniqueOrThrow({ where: { slug: SLUG_ORGANIZACION_PRUEBAS } });
    const cliente = await bd.cliente.findFirstOrThrow({ where: { organizacionId: org.id } });
    expect(cliente.nombre).toBe(NOMBRE_CLIENTE_PRUEBAS);
    const sup = await bd.usuario.findUniqueOrThrow({ where: { email: 'prueba-superadmin@aptio.test' } });
    expect(sup).toMatchObject({ rol: Rol.SUPERADMIN, organizacionId: null, clienteId: null, activo: true, emailVerificado: true });
    expect(await verificarClave(sup.hashClave!, 'clave-de-los-usuarios-de-prueba')).toBe(true);
    expect(await bd.usuario.findUniqueOrThrow({ where: { email: 'prueba-revisor@aptio.test' } })).toMatchObject({ rol: Rol.REVISOR_CLIENTE, organizacionId: org.id, clienteId: cliente.id });
    expect(await bd.usuario.findUniqueOrThrow({ where: { email: 'prueba-admin@aptio.test' } })).toMatchObject({ rol: Rol.ADMINISTRADOR, organizacionId: org.id, clienteId: null });
  });

  it('una segunda corrida no crea ni cambia nada', async () => {
    const antes = await bd.usuario.findMany({ orderBy: { email: 'asc' } });
    const r = await crearUsuariosPrueba(bd, 'otra-clave-distinta-de-la-primera');
    expect(r.every((u) => !u.creado)).toBe(true);
    expect(await bd.usuario.findMany({ orderBy: { email: 'asc' } })).toEqual(antes);
    expect(await bd.organizacion.count({ where: { slug: SLUG_ORGANIZACION_PRUEBAS } })).toBe(1);
    expect(await bd.cliente.count()).toBe(1);
  });
});
