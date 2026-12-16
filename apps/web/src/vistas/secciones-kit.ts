// SUP-439 · El kit de marca por secciones: un índice lateral fijo y bloques que se contraen. Solo «Identidad» empieza
// abierta; lo que cada persona abre o cierra se recuerda en este navegador.
import { useEffect, useState } from 'react';

export const SECCIONES_KIT = [
  { id: 'identidad', titulo: 'Identidad: colores, letras y logo' },
  { id: 'narrador', titulo: 'Narrador animado' },
  { id: 'cliente', titulo: 'Personaje propio del cliente' },
  { id: 'ilustraciones', titulo: 'Estilo de las ilustraciones' },
  { id: 'escenas', titulo: 'Escenas de las pantallas' },
  { id: 'calidad', titulo: 'Calidad y costo' },
  { id: 'voces', titulo: 'Voces de la narración' },
  { id: 'pantallas', titulo: 'Pantallas de ejemplo' },
] as const;

export type SeccionKit = (typeof SECCIONES_KIT)[number]['id'];
export type Abiertas = Record<SeccionKit, boolean>;

export const CLAVE_SECCIONES_KIT = 'aptio.kit.secciones';
const IDS = SECCIONES_KIT.map((s) => s.id) as SeccionKit[];

export function abiertasPorDefecto(): Abiertas {
  return Object.fromEntries(IDS.map((id) => [id, id === 'identidad'])) as Abiertas;
}

/** Lee lo guardado; un valor roto o de otra versión vuelve a lo de siempre, sin romper la vista. */
export function leerAbiertas(guardado: string | null | undefined): Abiertas {
  const base = abiertasPorDefecto();
  if (!guardado) return base;
  try {
    const x: unknown = JSON.parse(guardado);
    if (!x || typeof x !== 'object' || Array.isArray(x)) return base;
    for (const id of IDS) {
      const v = (x as Record<string, unknown>)[id];
      if (typeof v === 'boolean') base[id] = v;
    }
  } catch {
    /* se queda con lo de siempre */
  }
  return base;
}

export function alternar(a: Abiertas, id: SeccionKit, abierta = !a[id]): Abiertas {
  return { ...a, [id]: abierta };
}

export function todas(abierta: boolean): Abiertas {
  return Object.fromEntries(IDS.map((id) => [id, abierta])) as Abiertas;
}

export const todasAbiertas = (a: Abiertas): boolean => IDS.every((id) => a[id]);

function leer(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_SECCIONES_KIT);
  } catch {
    return null;
  }
}

/** Qué secciones están abiertas, recordado en este navegador. */
export function useSeccionesKit() {
  const [abiertas, setAbiertas] = useState<Abiertas>(() => leerAbiertas(leer()));
  useEffect(() => {
    try {
      window.localStorage.setItem(CLAVE_SECCIONES_KIT, JSON.stringify(abiertas));
    } catch {
      /* sin almacenamiento, solo dura la visita */
    }
  }, [abiertas]);
  return {
    abiertas,
    alternar: (id: SeccionKit) => setAbiertas((a) => alternar(a, id)),
    abrir: (id: SeccionKit) => setAbiertas((a) => alternar(a, id, true)),
    todas: (abierta: boolean) => setAbiertas(todas(abierta)),
  };
}

export const idSeccionKit = (id: SeccionKit) => `kit-seccion-${id}`;

