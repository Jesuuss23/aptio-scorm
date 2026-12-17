// SUP-453 (piloto LOTO, F5) · La barra de pasos del proyecto: Material → Generar → Revisar → Idiomas → Entregar, con lo
// hecho, el paso que sigue y adónde ir. Lógica pura, sin DOM ni red.
import type { EstadoProyecto } from '@aptio/schema/proyecto';

export type EstadoPaso = 'hecho' | 'siguiente' | 'pendiente';
export type Paso = { id: 'material' | 'generar' | 'revisar' | 'idiomas' | 'entregar'; nombre: string; estado: EstadoPaso; href: string; ayuda: string };

export function pasosProyecto(p: {
  id: string; estado: EstadoProyecto; avance: { aprobadas: number; total: number }; idiomas: readonly string[]; materialListo: boolean;
}): Paso[] {
  const base = `/proyectos/${p.id}`;
  const entregado = p.estado === 'ENTREGADO';
  const generado = p.avance.total > 0 && p.estado !== 'GENERANDO';
  const hechos: Record<Paso['id'], boolean> = {
    material: p.materialListo || p.avance.total > 0,
    generar: generado,
    revisar: generado && p.avance.aprobadas === p.avance.total,
    idiomas: entregado,
    entregar: entregado,
  };
  const lista: Omit<Paso, 'estado'>[] = [
    { id: 'material', nombre: 'Material', href: '#paso-material', ayuda: 'Sube el documento del cliente o escribe el tema.' },
    { id: 'generar', nombre: 'Generar', href: '#paso-generar', ayuda: 'La IA arma el SCORM completo; revisa cada etapa.' },
    { id: 'revisar', nombre: 'Revisar', href: `${base}/revision`, ayuda: 'Corrige y aprueba cada pantalla.' },
    ...(p.idiomas.includes('en') ? [{ id: 'idiomas' as const, nombre: 'Idiomas', href: `${base}/idiomas`, ayuda: 'Traduce y revisa el inglés, y genera su voz.' }] : []),
    { id: 'entregar', nombre: 'Entregar', href: `${base}/entrega`, ayuda: 'Valida y exporta el paquete para el LMS.' },
  ];
  let siguiente = false;
  return lista.map((x) => {
    if (hechos[x.id]) return { ...x, estado: 'hecho' };
    if (!siguiente) {
      siguiente = true;
      return { ...x, estado: 'siguiente' };
    }
    return { ...x, estado: 'pendiente' };
  });
}
