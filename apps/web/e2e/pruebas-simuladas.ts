// SUP-365 · Usuarios de prueba simulados, con las mismas reglas que la API (@aptio/schema/pruebas): Ventas › Pruebas del
// superadmin (invitar con días, cápsulas y descarga, extender, correo repetido) y el medidor de la organización, con la
// solo lectura al vencer (403 PRUEBA_VENCIDA) y la descarga cerrada (403 PRUEBA_SIN_DESCARGA).
import { DIA_MS, estadoPrueba, nombreOrganizacionPrueba, validarExtension, validarInvitacionPrueba, type RolPrueba } from '@aptio/schema/pruebas';

type Respuesta = { status: number; body?: unknown };
/** La prueba de la organización con sesión: días que quedan (negativo = vencida), cápsulas y las usadas. */
export interface PruebaOrgSim { diasRestantes: number; capsulas: number; usadas: number; permiteDescarga?: boolean }

interface FilaSim {
  id: string; organizacionId: string; organizacion: string; correo: string; nombre: string; rol: RolPrueba; dias: number; capsulas: number; usadas: number; permiteDescarga: boolean;
  estado: 'ACTIVA' | 'VENCIDA' | 'CONVERTIDA'; iniciaEn: Date; venceEn: Date; ingreso: boolean;
}

const PERMITIDAS = [/^\/auth\//, /^\/cursos\/[^/]+\/(validar|exportaciones)$/, /^\/organizacion\/suscripcion(\/|$)/];
const id = (n: number) => `00000000-0000-4000-9600-${String(n).padStart(12, '0')}`;

export function crearPruebasSim(org: PruebaOrgSim | undefined, correosEnUso: () => string[]) {
  const ahora = () => new Date();
  const fila = (n: number, d: Partial<FilaSim> & Pick<FilaSim, 'correo' | 'nombre' | 'rol'>, faltan: number, dias = 14): FilaSim => ({
    id: id(n), organizacionId: id(100 + n), organizacion: nombreOrganizacionPrueba('Minera Andina'), dias, capsulas: 1, usadas: 0, permiteDescarga: false, estado: 'ACTIVA',
    iniciaEn: new Date(Date.now() - (dias - faltan) * DIA_MS), venceEn: new Date(Date.now() + faltan * DIA_MS), ingreso: true, ...d,
  });
  const filas: FilaSim[] = [
    fila(1, { correo: 'lucia@minera-andina.pe', nombre: 'Lucía Rojas', rol: 'DISENADOR_INSTRUCCIONAL', usadas: 1 }, 9.5),
    fila(2, { correo: 'carlos@banco-sur.pe', nombre: 'Carlos Vega', rol: 'ADMINISTRADOR', organizacion: nombreOrganizacionPrueba('Banco Sur'), capsulas: 2, ingreso: false }, -1.5, 7),
    fila(3, { correo: 'rosa@retail-plus.pe', nombre: 'Rosa Díaz', rol: 'PRODUCTOR', organizacion: nombreOrganizacionPrueba('Retail Plus'), estado: 'CONVERTIDA', usadas: 1 }, -10),
  ];
  let secuencia = 10;
  const estadoDe = (f: FilaSim) => (f.estado === 'ACTIVA' && f.venceEn <= ahora() ? 'VENCIDA' : f.estado);
  const dto = (f: FilaSim) => {
    const estado = estadoDe(f);
    return {
      ...f, estado, iniciaEn: f.iniciaEn.toISOString(), venceEn: f.venceEn.toISOString(), diasRestantes: estado === 'ACTIVA' ? Math.max(0, Math.ceil((f.venceEn.getTime() - Date.now()) / DIA_MS)) : 0,
    };
  };
  const noValido = (errores: { campo: string; mensaje: string }[]): Respuesta => ({ status: 422, body: { codigo: 'NO_VALIDO', mensaje: errores.map((e) => e.mensaje).join('. '), detalles: errores } });

  function panel(ruta: string, metodo: string, cuerpo: Record<string, unknown>): Respuesta | null {
    if (ruta === '/ventas/pruebas' && metodo === 'GET') return { status: 200, body: { pruebas: filas.map(dto) } };
    if (ruta === '/ventas/pruebas' && metodo === 'POST') {
      const v = validarInvitacionPrueba(cuerpo);
      if (!v.ok) return noValido(v.errores);
      const d = v.datos;
      if (correosEnUso().includes(d.correo) || filas.some((f) => f.correo === d.correo)) return { status: 409, body: { codigo: 'CORREO_EN_USO', mensaje: 'Ese correo ya tiene una cuenta en Aptio SCORM' } };
      const n = ++secuencia;
      const f: FilaSim = {
        id: id(n), organizacionId: id(100 + n), organizacion: nombreOrganizacionPrueba(d.empresa), correo: d.correo, nombre: d.nombre, rol: d.rol, dias: d.dias, capsulas: d.capsulas, usadas: 0,
        permiteDescarga: d.permiteDescarga, estado: 'ACTIVA', iniciaEn: ahora(), venceEn: new Date(Date.now() + d.dias * DIA_MS), ingreso: false,
      };
      filas.unshift(f);
      return { status: 201, body: dto(f) };
    }
    const m = ruta.match(/^\/ventas\/pruebas\/([0-9a-f-]{36})\/extender$/);
    if (m && metodo === 'POST') {
      const v = validarExtension(cuerpo);
      if (!v.ok) return noValido(v.errores);
      const f = filas.find((x) => x.id === m[1]);
      if (!f) return { status: 404, body: { codigo: 'NO_ENCONTRADO', mensaje: 'La prueba no existe' } };
      if (f.estado === 'CONVERTIDA') return { status: 422, body: { codigo: 'PRUEBA_CONVERTIDA', mensaje: 'Esa organización ya se suscribió: no hay prueba que extender' } };
      f.venceEn = new Date(Math.max(f.venceEn.getTime(), Date.now()) + v.dias * DIA_MS);
      f.dias += v.dias;
      f.estado = 'ACTIVA';
      return { status: 200, body: dto(f) };
    }
    return null;
  }

  const filaOrg = org ? { estado: 'ACTIVA' as const, venceEn: new Date(Date.now() + org.diasRestantes * DIA_MS), capsulas: org.capsulas, permiteDescarga: org.permiteDescarga ?? false } : null;
  const vencida = () => Boolean(filaOrg && filaOrg.venceEn <= ahora());
  /** `GET /organizacion/prueba`. */
  const medidor = (): Respuesta => ({ status: 200, body: { prueba: filaOrg ? { ...estadoPrueba(filaOrg, org!.usadas, ahora()), planes: '/s/precios' } : null } });
  /** La solo lectura de la prueba vencida y la descarga cerrada, antes que el resto de las rutas. */
  function bloqueo(ruta: string, metodo: string): Respuesta | null {
    if (!filaOrg || metodo === 'GET') return null;
    if (/^\/cursos\/[^/]+\/exportaciones$/.test(ruta) && !filaOrg.permiteDescarga) {
      return { status: 403, body: { codigo: 'PRUEBA_SIN_DESCARGA', mensaje: 'En tu prueba puedes ver la cápsula en la vista previa; para descargar el paquete, suscríbete con este mismo correo.' } };
    }
    if (!vencida() || PERMITIDAS.some((x) => x.test(ruta))) return null;
    return {
      status: 403, body: {
        codigo: 'PRUEBA_VENCIDA', mensaje: 'Tu prueba terminó y la cuenta quedó en solo lectura. Tu trabajo sigue guardado: suscríbete con este mismo correo para continuar donde lo dejaste.', detalles: [{ planes: '/s/precios' }],
      },
    };
  }
  return { panel, medidor, bloqueo, filas };
}
