// SUP-452 · «Ir a corregir»: a dónde lleva un aviso para arreglarlo. Lógica pura, sin DOM ni red.
// - Una observación de Control de calidad lleva a Idiomas (lo del inglés), a Alineación (una actividad sin objetivo) o
//   al editor, sobre la pantalla y el elemento exactos (la ruta `/…/pantallas/k/bloques/n` da el bloque).
// - Un archivo que falta en el paquete lleva a la primera pantalla que lo usa, con ese elemento elegido.

type BloqueMin = { id: string; tipo?: string };
type PantallaMin = { id: string; bloques: BloqueMin[]; extras?: { id: string }[] };
export type Destino = { href: string; texto: string };

/** La URL del editor sobre una pantalla y, si se sabe, el elemento que hay que corregir. */
export const urlEditor = (proyectoId: string, pantallaId: string, elementoId?: string | null) =>
  `/proyectos/${proyectoId}/editor?pantalla=${encodeURIComponent(pantallaId)}${elementoId ? `&elemento=${encodeURIComponent(elementoId)}` : ''}`;

/** El bloque al que apunta la ruta de una observación (`…/bloques/n…`), si la pantalla lo tiene. */
export function bloqueDeRuta(ruta: string | null | undefined, pantalla: PantallaMin | undefined): string | null {
  const n = ruta?.match(/\/bloques\/(\d+)/)?.[1];
  if (n === undefined || !pantalla) return null;
  return pantalla.bloques[Number(n)]?.id ?? null;
}

export function destinoObservacion(
  proyectoId: string,
  o: { pantallaId: string | null; tipo: string; categoria?: string | null; mensaje: string; ruta?: string | null },
  pantalla?: PantallaMin,
): Destino | null {
  if (o.tipo === 'IDIOMA' || /en Idiomas\b/.test(o.mensaje)) return { href: `/proyectos/${proyectoId}/idiomas`, texto: 'Ir a Idiomas' };
  if (o.categoria === 'alineacion' || o.tipo === 'ALINEACION') return { href: `/proyectos/${proyectoId}/alineacion`, texto: 'Ir a Alineación' };
  if (!o.pantallaId) return null;
  return { href: urlEditor(proyectoId, o.pantallaId, bloqueDeRuta(o.ruta, pantalla)), texto: 'Ir a corregir' };
}

/** La primera pantalla (y su elemento) que usa el recurso: un bloque o un extra con ese `recursoId`. */
export function usoDeRecurso(pantallas: readonly PantallaMin[], recursoId: string): { pantallaId: string; elementoId: string } | null {
  const usa = (x: unknown) => JSON.stringify(x).includes(`"recursoId":${JSON.stringify(recursoId)}`);
  for (const p of pantallas) {
    const el = [...p.bloques, ...(p.extras ?? [])].find(usa);
    if (el) return { pantallaId: p.id, elementoId: el.id };
    if (usa(p)) return { pantallaId: p.id, elementoId: '' };
  }
  return null;
}
