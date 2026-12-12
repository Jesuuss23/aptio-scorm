// HU-1814 · Encuentra el bloque de actividad editable (quiz, verdadero o falso, decisión, diálogo) de una pantalla.
import { esActividadEditable, type TipoActividadEditable } from '@aptio/schema/actividad';
import type { PantallaDoc } from '@aptio/schema/revision';
import type { TextoI18n } from '../api';

export type Interaccion = { tipo: string; modo: string; instruccion?: TextoI18n; datos: unknown };

/** El bloque de actividad editable de la pantalla, si tiene uno. */
export function actividadDe(p: PantallaDoc): { bloqueId: string; tipo: TipoActividadEditable; interaccion: Interaccion } | null {
  for (const b of p.bloques as { id: string; tipo: string; interaccion?: Interaccion }[]) {
    if (b.tipo === 'interaccion' && b.interaccion && esActividadEditable(b.interaccion.tipo)) return { bloqueId: b.id, tipo: b.interaccion.tipo, interaccion: b.interaccion };
  }
  return null;
}

