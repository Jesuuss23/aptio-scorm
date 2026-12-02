// SUP-367 · Configuración › Superadmins simulada con las mismas reglas que la API: invitar (409 si el correo ya existe),
// reenviar la invitación solo antes de crear la clave, desactivar o reactivar, y nadie se desactiva a sí mismo.
type Respuesta = { status: number; body?: unknown };
interface Fila { id: string; email: string; nombre: string; activo: boolean; claveCreada: boolean; segundoFactor: boolean; ultimoIngreso: string | null; creadoEn: string }

export function crearSuperadminsSim(actual: { id: string; email: string; nombre: string }) {
  let n = 0;
  const filas: Fila[] = [
    { id: actual.id, email: actual.email, nombre: actual.nombre, activo: true, claveCreada: true, segundoFactor: true, ultimoIngreso: '2026-12-01T14:00:00.000Z', creadoEn: '2026-01-10T15:00:00.000Z' },
    { id: '00000000-0000-4000-8000-0000000005a2', email: 'operaciones@aulaseducativas.test', nombre: 'Operaciones Plataforma', activo: true, claveCreada: true, segundoFactor: true, ultimoIngreso: '2026-11-28T16:30:00.000Z', creadoEn: '2026-03-02T15:00:00.000Z' },
  ];
  const dto = (f: Fila) => ({ ...f, actual: f.id === actual.id });
  const lista = () => [...filas].sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre)).map(dto);

  function panel(ruta: string, metodo: string, cuerpo: Record<string, unknown>): Respuesta | null {
    if (ruta === '/configuracion/superadmins' && metodo === 'GET') return { status: 200, body: lista() };
    if (ruta === '/configuracion/superadmins' && metodo === 'POST') {
      const email = String(cuerpo.email ?? '').trim().toLowerCase();
      const nombre = String(cuerpo.nombre ?? '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || nombre.length < 2) return { status: 422, body: { codigo: 'NO_VALIDO', mensaje: 'Datos no válidos' } };
      if (filas.some((f) => f.email === email) || email === 'admin@aulaseducativas.test') return { status: 409, body: { codigo: 'CORREO_EN_USO', mensaje: 'Ya existe un usuario con ese correo' } };
      const f: Fila = { id: `00000000-0000-4000-8000-0000000005b${++n}`, email, nombre, activo: true, claveCreada: false, segundoFactor: false, ultimoIngreso: null, creadoEn: new Date().toISOString() };
      filas.push(f);
      return { status: 201, body: dto(f) };
    }
    const m = ruta.match(/^\/configuracion\/superadmins\/([0-9a-f-]{36})(\/invitacion)?$/);
    if (!m) return null;
    const f = filas.find((x) => x.id === m[1]);
    if (!f) return { status: 404, body: { codigo: 'NO_ENCONTRADO', mensaje: 'Superadmin no encontrado' } };
    if (m[2] && metodo === 'POST') {
      if (f.claveCreada) return { status: 409, body: { codigo: 'CLAVE_CREADA', mensaje: 'Ya creó su clave' } };
      return { status: 204 };
    }
    if (!m[2] && metodo === 'PATCH') {
      if (f.id === actual.id && cuerpo.activo === false) return { status: 422, body: { codigo: 'NO_VALIDO', mensaje: 'No puedes desactivarte a ti mismo' } };
      f.activo = Boolean(cuerpo.activo);
      return { status: 200, body: dto(f) };
    }
    return null;
  }
  return { panel };
}
