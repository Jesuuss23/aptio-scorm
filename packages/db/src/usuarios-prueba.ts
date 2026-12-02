/**
 * SUP-368 · Usuarios de prueba (`pnpm usuarios:prueba`): uno por cada rol del sistema, para probar los permisos en un
 * entorno ya armado (local, pruebas o el VPS) sin pasar por la semilla, que borra los datos. Los de organización van en
 * una organización propia, «Organización de pruebas», con su «Cliente de pruebas» para el revisor; el superadmin, sin
 * organización. No borra ni cambia nada: un correo que ya existe se deja como está. La clave sale de
 * `USUARIOS_PRUEBA_CLAVE`; en producción es obligatoria, larga y distinta de la de desarrollo, y nunca se escribe en el
 * registro.
 */
import { Rol, type PrismaClient } from '@prisma/client';
import { hashearClave } from './clave.js';
import { CLAVE_DESARROLLO, LARGO_MINIMO_CLAVE_SEMILLA } from './semilla.js';

export const SLUG_ORGANIZACION_PRUEBAS = 'organizacion-de-pruebas';
export const NOMBRE_ORGANIZACION_PRUEBAS = 'Organización de pruebas';
export const NOMBRE_CLIENTE_PRUEBAS = 'Cliente de pruebas';

export interface UsuarioPrueba { rol: Rol; nombre: string; email: string }

/** Uno por rol, en el orden del menú de roles. */
export const USUARIOS_PRUEBA: UsuarioPrueba[] = [
  { rol: Rol.SUPERADMIN, nombre: 'Prueba Superadmin', email: 'prueba-superadmin@aptio.test' },
  { rol: Rol.ADMINISTRADOR, nombre: 'Prueba Administración', email: 'prueba-admin@aptio.test' },
  { rol: Rol.DISENADOR_INSTRUCCIONAL, nombre: 'Prueba Diseño instruccional', email: 'prueba-instruccional@aptio.test' },
  { rol: Rol.DISENADOR_GRAFICO, nombre: 'Prueba Diseño gráfico', email: 'prueba-grafico@aptio.test' },
  { rol: Rol.PRODUCTOR, nombre: 'Prueba Producción', email: 'prueba-productor@aptio.test' },
  { rol: Rol.REVISOR_CLIENTE, nombre: 'Prueba Revisión del cliente', email: 'prueba-revisor@aptio.test' },
];

/** Decide la clave de los usuarios de prueba; lanza un Error con el motivo si no se puede. */
export function claveUsuariosPrueba(e: { produccion: boolean; clave?: string | undefined }): { clave: string; aviso: string } {
  const clave = e.clave?.trim() ? e.clave : undefined;
  if (e.produccion) {
    if (!clave) throw new Error('En producción define USUARIOS_PRUEBA_CLAVE (no se usa la clave de desarrollo)');
    if (clave.length < LARGO_MINIMO_CLAVE_SEMILLA) throw new Error(`USUARIOS_PRUEBA_CLAVE debe tener al menos ${LARGO_MINIMO_CLAVE_SEMILLA} caracteres en producción`);
    if (clave === CLAVE_DESARROLLO) throw new Error('USUARIOS_PRUEBA_CLAVE no puede ser la clave de desarrollo');
  }
  return clave ? { clave, aviso: 'la de USUARIOS_PRUEBA_CLAVE (no se muestra)' } : { clave: CLAVE_DESARROLLO, aviso: `de desarrollo: ${CLAVE_DESARROLLO}` };
}

export interface ResultadoUsuarioPrueba extends UsuarioPrueba { creado: boolean }

/** Crea los usuarios de prueba que falten (y su organización y cliente). Se puede correr las veces que haga falta. */
export async function crearUsuariosPrueba(bd: PrismaClient, clave: string): Promise<ResultadoUsuarioPrueba[]> {
  const org = await bd.organizacion.upsert({
    where: { slug: SLUG_ORGANIZACION_PRUEBAS },
    create: { nombre: NOMBRE_ORGANIZACION_PRUEBAS, slug: SLUG_ORGANIZACION_PRUEBAS },
    update: {},
  });
  const cliente = (await bd.cliente.findFirst({ where: { organizacionId: org.id, nombre: NOMBRE_CLIENTE_PRUEBAS } }))
    ?? (await bd.cliente.create({ data: { organizacionId: org.id, nombre: NOMBRE_CLIENTE_PRUEBAS, idiomas: ['es', 'en'] } }));
  const hashClave = await hashearClave(clave);
  const resultado: ResultadoUsuarioPrueba[] = [];
  for (const u of USUARIOS_PRUEBA) {
    if (await bd.usuario.findUnique({ where: { email: u.email }, select: { id: true } })) {
      resultado.push({ ...u, creado: false });
      continue;
    }
    await bd.usuario.create({
      data: {
        ...u,
        hashClave,
        emailVerificado: true,
        organizacionId: u.rol === Rol.SUPERADMIN ? null : org.id,
        clienteId: u.rol === Rol.REVISOR_CLIENTE ? cliente.id : null,
      },
    });
    resultado.push({ ...u, creado: true });
  }
  return resultado;
}
