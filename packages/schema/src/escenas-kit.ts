// ADR-028 · Escenas del kit: hasta 3 imágenes de escena (una oficina, una pizarra, un mostrador) que van de fondo a
// pantalla completa en las pantallas del curso, alternándose. Cada una marca la zona donde va el contenido (en % del
// cuadro 16:9) y el lado donde se para el narrador animado. Sirve con los dos modos del personaje (ADR-027): con el
// narrador, él se para dentro de la escena; con el personaje del cliente, la pantalla con clip usa el clip.

export const MAX_ESCENAS = 3;
export const LADOS_PERSONAJE_ESCENA = ['izquierda', 'derecha'] as const;
export type LadoPersonajeEscena = (typeof LADOS_PERSONAJE_ESCENA)[number];
export const NOMBRE_LADO_ESCENA: Record<LadoPersonajeEscena, string> = { izquierda: 'A la izquierda', derecha: 'A la derecha' };

/** Rectángulo del contenido en % del cuadro 16:9 de la escena (x e y desde la esquina superior izquierda). */
export type ZonaEscena = { x: number; y: number; ancho: number; alto: number };

/** Una escena del kit (tipo, no interfaz: se guarda en JSON de Prisma). */
export type EscenaKit = {
  id: string;
  nombre: string;
  /** Imagen de la biblioteca del cliente (PNG, JPEG o WebP), de preferencia 16:9. */
  recursoId: string;
  zona: ZonaEscena;
  /** Dónde se para el narrador animado, fuera de la zona del contenido. */
  personaje: LadoPersonajeEscena;
  /** Quién tiene los derechos de la imagen (ADR-010). */
  licencia: string;
};

/** Zonas de partida para no tener que medir: el contenido en la pizarra, o en un panel a un lado. */
export const ZONAS_ESCENA_PREDEFINIDAS = {
  pizarra: { nombre: 'Pizarra al centro', zona: { x: 30, y: 12, ancho: 62, alto: 66 }, personaje: 'izquierda' },
  derecha: { nombre: 'Panel a la derecha', zona: { x: 44, y: 10, ancho: 52, alto: 78 }, personaje: 'izquierda' },
  izquierda: { nombre: 'Panel a la izquierda', zona: { x: 4, y: 10, ancho: 52, alto: 78 }, personaje: 'derecha' },
} as const satisfies Record<string, { nombre: string; zona: ZonaEscena; personaje: LadoPersonajeEscena }>;
export type ZonaPredefinida = keyof typeof ZONAS_ESCENA_PREDEFINIDAS;

export const LIMITES_ESCENA = { nombre: 60, licencia: 200, id: 40, zonaMin: 25 } as const;

/** Las escenas guardadas (o [] si el valor no es una lista). */
export function escenasDe(v: unknown): EscenaKit[] {
  return Array.isArray(v) ? (v as EscenaKit[]) : [];
}

/** Errores de la lista de escenas; lista vacía = válida. */
export function erroresEscenas(escenas: readonly EscenaKit[]): string[] {
  const errores: string[] = [];
  if (escenas.length > MAX_ESCENAS) errores.push(`El kit admite hasta ${MAX_ESCENAS} escenas`);
  const ids = new Set<string>();
  const recursos = new Set<string>();
  escenas.forEach((e, i) => {
    const n = `La escena ${i + 1}`;
    if (!e.id || e.id.length > LIMITES_ESCENA.id || !/^[A-Za-z0-9_-]+$/.test(e.id)) errores.push(`${n} no tiene un identificador válido`);
    else if (ids.has(e.id)) errores.push(`${n} repite el identificador de otra escena`);
    ids.add(e.id);
    if (recursos.has(e.recursoId)) errores.push(`${n} repite la imagen de otra escena`);
    recursos.add(e.recursoId);
    if (!e.nombre?.trim()) errores.push(`${n} necesita un nombre`);
    else if (e.nombre.trim().length > LIMITES_ESCENA.nombre) errores.push(`El nombre de la escena ${i + 1} tiene más de ${LIMITES_ESCENA.nombre} caracteres`);
    if (!e.licencia?.trim()) errores.push(`${n} necesita la licencia: quién tiene los derechos de la imagen`);
    else if (e.licencia.trim().length > LIMITES_ESCENA.licencia) errores.push(`La licencia de la escena ${i + 1} tiene más de ${LIMITES_ESCENA.licencia} caracteres`);
    if (!(LADOS_PERSONAJE_ESCENA as readonly string[]).includes(e.personaje)) errores.push(`${n} tiene un lado del personaje no válido`);
    const z = e.zona;
    const numeros = z && [z.x, z.y, z.ancho, z.alto].every((v) => typeof v === 'number' && Number.isFinite(v));
    if (!numeros) errores.push(`${n} no tiene la zona del contenido`);
    else if (z.x < 0 || z.y < 0 || z.x + z.ancho > 100 || z.y + z.alto > 100) errores.push(`La zona del contenido de la escena ${i + 1} se sale de la imagen`);
    else if (z.ancho < LIMITES_ESCENA.zonaMin || z.alto < LIMITES_ESCENA.zonaMin) {
      errores.push(`La zona del contenido de la escena ${i + 1} es muy chica: al menos ${LIMITES_ESCENA.zonaMin} % de ancho y de alto`);
    }
  });
  return errores;
}

/** La escena de la pantalla `indice` (desde 0): se alternan en orden; sin escenas, null. */
export function escenaDePantalla<T>(escenas: readonly T[] | null | undefined, indice: number): T | null {
  if (!escenas?.length) return null;
  return escenas[((indice % escenas.length) + escenas.length) % escenas.length]!;
}
