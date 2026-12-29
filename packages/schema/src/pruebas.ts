/**
 * Usuarios de prueba (SUP-365). El superadmin invita un correo con cualquier rol de organización: se crea una
 * organización de prueba con datos de ejemplo y el usuario entra con su invitación. El superadmin elige los días, las
 * cápsulas propias de toda la prueba y si puede descargar lo exportado. Al vencer, la organización queda en solo
 * lectura con su trabajo guardado; si se suscribe con el mismo correo, la suscripción queda en esa organización.
 * Lo usan la API, el worker y la consola web.
 */
import { esTextoPlano, type ErrorCampo } from './sitio-contenido.js';

/** Roles que puede tener el invitado: los de una organización (el superadmin no se prueba). */
export const ROLES_PRUEBA = ['ADMINISTRADOR', 'DISENADOR_INSTRUCCIONAL', 'DISENADOR_GRAFICO', 'PRODUCTOR', 'REVISOR_CLIENTE'] as const;
export type RolPrueba = (typeof ROLES_PRUEBA)[number];

export const NOMBRE_ROL_PRUEBA: Record<RolPrueba, string> = {
  ADMINISTRADOR: 'Administración', DISENADOR_INSTRUCCIONAL: 'Diseño instruccional', DISENADOR_GRAFICO: 'Diseño gráfico', PRODUCTOR: 'Producción', REVISOR_CLIENTE: 'Revisión del cliente',
};

export const PRUEBA_POR_DEFECTO = { dias: 14, capsulas: 1, permiteDescarga: false } as const;
export const LIMITES_PRUEBA = { diasMin: 1, diasMax: 60, capsulasMin: 0, capsulasMax: 10, nombre: 120, empresa: 120, correo: 254, extensionMax: 30 } as const;
/** Días antes del vencimiento en que sale cada recordatorio por correo. */
export const AVISOS_PRUEBA = [3, 1] as const;
export const DIA_MS = 86_400_000;

export interface InvitacionPrueba {
  correo: string;
  nombre: string;
  empresa: string;
  rol: RolPrueba;
  dias: number;
  capsulas: number;
  permiteDescarga: boolean;
}

const CORREO = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const unaLinea = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
export const esRolPrueba = (v: unknown): v is RolPrueba => typeof v === 'string' && (ROLES_PRUEBA as readonly string[]).includes(v);

/** La invitación del panel: correo, nombre, empresa y rol obligatorios; días, cápsulas y descarga con sus valores por defecto. */
export function validarInvitacionPrueba(entrada: unknown): { ok: true; datos: InvitacionPrueba } | { ok: false; errores: ErrorCampo[] } {
  const e = obj(entrada);
  const errores: ErrorCampo[] = [];
  const correo = unaLinea(e.correo).toLowerCase();
  if (!correo) errores.push({ campo: 'correo', mensaje: 'Escribe el correo' });
  else if (correo.length > LIMITES_PRUEBA.correo || !CORREO.test(correo)) errores.push({ campo: 'correo', mensaje: 'El correo no es válido' });
  const texto = (campo: 'nombre' | 'empresa', etiqueta: string): string => {
    const t = unaLinea(e[campo]);
    if (!t) errores.push({ campo, mensaje: `Escribe ${etiqueta}` });
    else if (t.length > LIMITES_PRUEBA[campo]) errores.push({ campo, mensaje: `Hasta ${LIMITES_PRUEBA[campo]} caracteres` });
    else if (!esTextoPlano(t)) errores.push({ campo, mensaje: 'Solo texto, sin etiquetas HTML' });
    return t;
  };
  const nombre = texto('nombre', 'el nombre');
  const empresa = texto('empresa', 'la empresa');
  if (!esRolPrueba(e.rol)) errores.push({ campo: 'rol', mensaje: 'Elige el rol' });
  const entero = (campo: 'dias' | 'capsulas', min: number, max: number, defecto: number, etiqueta: string): number => {
    const v = e[campo];
    if (v === undefined || v === null || v === '') return defecto;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) errores.push({ campo, mensaje: `${etiqueta} va de ${min} a ${max}` });
    return typeof v === 'number' ? v : defecto;
  };
  const dias = entero('dias', LIMITES_PRUEBA.diasMin, LIMITES_PRUEBA.diasMax, PRUEBA_POR_DEFECTO.dias, 'La prueba');
  const capsulas = entero('capsulas', LIMITES_PRUEBA.capsulasMin, LIMITES_PRUEBA.capsulasMax, PRUEBA_POR_DEFECTO.capsulas, 'Las cápsulas');
  if (e.permiteDescarga !== undefined && typeof e.permiteDescarga !== 'boolean') errores.push({ campo: 'permiteDescarga', mensaje: 'Debe ser sí o no' });
  const permiteDescarga = typeof e.permiteDescarga === 'boolean' ? e.permiteDescarga : PRUEBA_POR_DEFECTO.permiteDescarga;
  return errores.length ? { ok: false, errores } : { ok: true, datos: { correo, nombre, empresa, rol: e.rol as RolPrueba, dias, capsulas, permiteDescarga } };
}

/** Días que suma «Extender» a una prueba (desde hoy si ya venció). */
export function validarExtension(v: unknown): { ok: true; dias: number } | { ok: false; errores: ErrorCampo[] } {
  const d = obj(v).dias;
  return typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= LIMITES_PRUEBA.extensionMax
    ? { ok: true, dias: d }
    : { ok: false, errores: [{ campo: 'dias', mensaje: `Extiende de 1 a ${LIMITES_PRUEBA.extensionMax} días` }] };
}

export const venceEnDesde = (inicio: Date, dias: number): Date => new Date(inicio.getTime() + dias * DIA_MS);

export interface FilaPrueba { estado: 'ACTIVA' | 'VENCIDA' | 'CONVERTIDA'; venceEn: Date; capsulas: number; permiteDescarga: boolean }

/** ¿Está vencida? La fila puede seguir ACTIVA hasta que el worker la marque: manda la fecha. */
export const pruebaVencida = (p: Pick<FilaPrueba, 'estado' | 'venceEn'>, ahora: Date): boolean =>
  p.estado === 'VENCIDA' || (p.estado === 'ACTIVA' && p.venceEn.getTime() <= ahora.getTime());

/** Días que quedan, redondeados hacia arriba (el último día cuenta como 1); 0 si venció. */
export const diasRestantes = (venceEn: Date, ahora: Date): number => Math.max(0, Math.ceil((venceEn.getTime() - ahora.getTime()) / DIA_MS));

export interface EstadoPruebaPublico {
  activa: boolean;
  vencida: boolean;
  diasRestantes: number;
  venceEn: string;
  capsulas: number;
  usadas: number;
  disponibles: number;
  permiteDescarga: boolean;
  /** «Te quedan 9 días y 1 cápsula de prueba.» */
  mensaje: string;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que ve la organización en su medidor: días y cápsulas que le quedan, siempre a la vista desde el primer día. */
export function estadoPrueba(p: FilaPrueba, usadas: number, ahora: Date): EstadoPruebaPublico {
  const vencida = pruebaVencida(p, ahora);
  const dias = vencida ? 0 : diasRestantes(p.venceEn, ahora);
  const disponibles = Math.max(0, p.capsulas - usadas);
  const mensaje = vencida
    ? 'Tu prueba terminó. Tu trabajo sigue guardado: suscríbete para continuar donde lo dejaste.'
    : disponibles === 0
      ? `Usaste tu${p.capsulas === 1 ? '' : 's'} ${plural(p.capsulas, 'cápsula', 'cápsulas')} de prueba. Te ${dias === 1 ? 'queda' : 'quedan'} ${plural(dias, 'día', 'días')} para revisarla y suscribirte sin perder nada.`
      : `Te ${dias === 1 ? 'queda' : 'quedan'} ${plural(dias, 'día', 'días')} y ${plural(disponibles, 'cápsula', 'cápsulas')} de prueba.`;
  return { activa: p.estado === 'ACTIVA' && !vencida, vencida, diasRestantes: dias, venceEn: p.venceEn.toISOString(), capsulas: p.capsulas, usadas, disponibles, permiteDescarga: p.permiteDescarga, mensaje };
}

/** El recordatorio que toca mandar ahora (a 3 días y a 1 día), o null. Uno por vez y nunca dos veces el mismo. */
export function avisoPendiente(p: Pick<FilaPrueba, 'estado' | 'venceEn'> & { aviso3DiasEn: Date | null; aviso1DiaEn: Date | null }, ahora: Date): 3 | 1 | null {
  if (p.estado !== 'ACTIVA' || pruebaVencida(p, ahora)) return null;
  const faltaMs = p.venceEn.getTime() - ahora.getTime();
  if (faltaMs <= DIA_MS && !p.aviso1DiaEn) return 1;
  if (faltaMs <= 3 * DIA_MS && faltaMs > DIA_MS && !p.aviso3DiasEn) return 3;
  return null;
}

/** El texto del recordatorio por correo. */
export function textoAvisoPrueba(nombre: string, dias: 3 | 1, enlacePlanes: string): { asunto: string; texto: string; enlaces: { texto: string; url: string }[] } {
  return {
    asunto: dias === 1 ? 'Tu prueba de Aptio SCORM termina mañana' : 'Te quedan 3 días de prueba en Aptio SCORM',
    texto: `Hola ${nombre}:\n\n${dias === 1 ? 'Tu prueba termina mañana' : 'Te quedan 3 días de prueba'}. Lo que creaste queda guardado: si te suscribes con este mismo correo, sigues en tu cuenta sin empezar de cero.\n\nVer los planes: ${enlacePlanes}`,
    enlaces: [{ texto: 'Ver los planes', url: enlacePlanes }],
  };
}

/** Nombre corto para la organización de prueba: «Prueba · Empresa». */
export const nombreOrganizacionPrueba = (empresa: string): string => `Prueba · ${empresa}`.slice(0, 120);
