// Recursos descargables del curso: documentos PDF que el alumno descarga desde «Recursos» del reproductor. Son los
// únicos documentos que entran al paquete; el material fuente del cliente sigue fuera (SUP-52).

/** Recursos descargables que admite un curso. */
export const MAX_DESCARGABLES = 10;
export const MIME_DESCARGABLE = 'application/pdf';
export const LIMITE_TITULO_DESCARGABLE = 120;

/** Los ids de los recursos del curso marcados como descargables. */
export function idsDescargables(curso: unknown): Set<string> {
  const d = (curso as { descargables?: { recursoId?: unknown }[] } | null)?.descargables;
  return new Set(Array.isArray(d) ? d.map((x) => x?.recursoId).filter((x): x is string => typeof x === 'string') : []);
}
