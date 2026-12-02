// `pnpm usuarios:prueba`: crea un usuario de prueba por cada rol (superadmin, administración, diseño instruccional, diseño
// gráfico, producción y revisión del cliente). No borra ni cambia nada; un correo que ya existe se deja como está. La
// clave sale de USUARIOS_PRUEBA_CLAVE (obligatoria en producción) y no se escribe en el registro.
import { PrismaClient } from '@prisma/client';
import { claveUsuariosPrueba, crearUsuariosPrueba, NOMBRE_CLIENTE_PRUEBAS, NOMBRE_ORGANIZACION_PRUEBAS } from '../src/usuarios-prueba.js';

const bd = new PrismaClient();
try {
  const { clave, aviso } = claveUsuariosPrueba({ produccion: process.env.NODE_ENV === 'production', clave: process.env.USUARIOS_PRUEBA_CLAVE });
  const r = await crearUsuariosPrueba(bd, clave);
  console.log(`Usuarios de prueba (organización «${NOMBRE_ORGANIZACION_PRUEBAS}»; el revisor, del cliente «${NOMBRE_CLIENTE_PRUEBAS}»):`);
  for (const u of r) console.log(`- ${u.rol.padEnd(23)} ${u.email.padEnd(34)} ${u.creado ? 'creado' : 'ya existía: no se tocó'}`);
  console.log(`Clave de los creados: ${aviso}.`);
  console.log('El superadmin configura su aplicación de autenticación en su primer ingreso.');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await bd.$disconnect();
}
