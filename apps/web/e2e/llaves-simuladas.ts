// HU-1801 · Configuración › Llaves simulada con el mismo catálogo y validación que la API (@aptio/schema/llaves): guardar
// una vez (409 si ya está), nunca devolver el valor, eliminar (vuelve la del .env) y «Probar» en modo simulado.
import { SECCIONES_LLAVES, servicioPorCodigo, validarLlave, VARIABLES_LLAVES } from '@aptio/schema/llaves';

type Respuesta = { status: number; body?: unknown };
/** Las variables que el servidor simulado tiene en su .env, y si la bóveda está disponible. */
export interface LlavesSitioSim { entorno?: string[]; disponible?: boolean }

export function crearLlavesSim(o: LlavesSitioSim = {}) {
  const entorno = new Set(o.entorno ?? []);
  const disponible = o.disponible ?? true;
  const boveda = new Map<string, { guardadaEn: string; prueba: { en: string; ok: boolean; mensaje: string } | null }>();
  const lista = () => ({
    boveda: { disponible, modo: disponible ? 'clave' : null },
    secciones: SECCIONES_LLAVES.map((s) => ({
      codigo: s.codigo, nombre: s.nombre,
      servicios: s.servicios.map((x) => ({
        codigo: x.codigo, nombre: x.nombre, enlace: x.enlace, probar: x.probar,
        llaves: x.llaves.map((l) => {
          const f = boveda.get(l.variable);
          return {
            variable: l.variable, etiqueta: l.etiqueta, ...(l.formato ? { formato: l.formato } : {}), origen: f ? 'boveda' : entorno.has(l.variable) ? 'entorno' : null,
            guardadaEn: f?.guardadaEn ?? null, guardadaPor: f ? 'Super Admin' : null, prueba: f?.prueba ?? null,
          };
        }),
      })),
    })),
  });

  function panel(ruta: string, metodo: string, cuerpo: Record<string, unknown>): Respuesta | null {
    if (ruta === '/configuracion/llaves' && metodo === 'GET') return { status: 200, body: lista() };
    const p = ruta.match(/^\/configuracion\/llaves\/servicios\/([a-z0-9-]+)\/probar$/);
    if (p && metodo === 'POST') {
      const s = servicioPorCodigo(p[1]!);
      if (!s) return { status: 404, body: { codigo: 'NO_ENCONTRADO', mensaje: 'Ese servicio no está en el catálogo' } };
      if (!s.probar) return { status: 200, body: { ok: true, modo: 'real', mensaje: `${s.nombre} no tiene una prueba automática: la verás funcionar al usarla` } };
      const faltan = s.llaves.filter((l) => !boveda.has(l.variable) && !entorno.has(l.variable)).map((l) => l.variable);
      const r = faltan.length && s.codigo !== 'stripe'
        ? { ok: false, modo: 'real', mensaje: `Falta ${faltan.join(', ')}: guárdala en esta sección o en el .env del servidor` }
        : { ok: true, modo: 'simulado', mensaje: 'Modo simulado: no se llamó al proveedor' };
      for (const l of s.llaves) {
        const f = boveda.get(l.variable);
        if (f) f.prueba = { en: new Date().toISOString(), ok: r.ok, mensaje: r.mensaje };
      }
      return { status: 200, body: r };
    }
    const m = ruta.match(/^\/configuracion\/llaves\/([A-Z0-9_]+)$/);
    if (!m) return null;
    const variable = m[1]!;
    if (!VARIABLES_LLAVES.includes(variable)) return { status: 404, body: { codigo: 'NO_ENCONTRADO', mensaje: 'Esa llave no está en el catálogo' } };
    if (metodo === 'PUT') {
      const v = validarLlave(variable, cuerpo);
      if (!v.ok) return { status: 422, body: { codigo: 'NO_VALIDO', mensaje: v.errores.map((e) => e.mensaje).join('. '), detalles: v.errores } };
      if (!disponible) return { status: 503, body: { codigo: 'BOVEDA_NO_DISPONIBLE', mensaje: 'La bóveda no está disponible en este servidor' } };
      if (boveda.has(variable)) return { status: 409, body: { codigo: 'LLAVE_GUARDADA', mensaje: 'Esa llave ya está guardada: para cambiarla, elimínala y guarda la nueva' } };
      boveda.set(variable, { guardadaEn: new Date().toISOString(), prueba: null });
      return { status: 204 };
    }
    if (metodo === 'DELETE') {
      if (!boveda.delete(variable)) return { status: 404, body: { codigo: 'NO_ENCONTRADO', mensaje: 'Esa llave no está guardada en la bóveda' } };
      return { status: 204 };
    }
    return null;
  }
  return { panel, boveda };
}
