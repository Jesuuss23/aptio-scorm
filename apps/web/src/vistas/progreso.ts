// SUP-434 y SUP-435 · Lo que el equipo ve mientras algo trabaja en segundo plano: la subida del material, su lectura y
// la generación. Si algo se queda esperando más de lo normal, se dice con claridad qué pasa y qué hacer.
import type { Generacion, Material } from '../api';

/** Minutos de espera a partir de los que se avisa que algo no avanza. */
export const ESPERA_LARGA_MIN = 2;

const minutosEntre = (desde: number, ahora: number) => Math.max(0, Math.floor((ahora - desde) / 60_000));
const textoMinutos = (n: number) => (n === 1 ? '1 minuto' : `${n} minutos`);

/** La subida de un archivo del material: en qué paso va y cuánto lleva. */
export interface ProgresoSubida {
  nombre: string;
  /** El archivo que se sube y cuántos son (se suben de a uno). */
  indice: number;
  total: number;
  paso: 'subiendo' | 'verificando' | 'agregando';
  /** De 0 a 1 mientras se envía; null si el navegador no lo informa. */
  fraccion: number | null;
}

export function textoSubida(p: ProgresoSubida): string {
  const cual = p.total > 1 ? ` (${p.indice} de ${p.total})` : '';
  if (p.paso === 'verificando') return `Verificando «${p.nombre}»${cual}…`;
  if (p.paso === 'agregando') return `Agregando «${p.nombre}» al proyecto${cual}…`;
  return `Subiendo «${p.nombre}»${cual}${p.fraccion === null ? '…' : ` · ${Math.round(p.fraccion * 100)} %`}`;
}

/** El material que lleva demasiado en cola para leerse: el aviso, o null si todavía es normal. */
export function avisoMaterialDetenido(m: Pick<Material, 'estado' | 'creadoEn'>, ahora: number): string | null {
  if (m.estado !== 'pendiente') return null;
  const n = minutosEntre(Date.parse(m.creadoEn), ahora);
  if (n < ESPERA_LARGA_MIN) return null;
  return `Lleva ${textoMinutos(n)} en cola sin empezar: el servidor de tareas puede estar ocupado o detenido. Si no avanza, quítalo y vuelve a subirlo, o avisa a Operación.`;
}

/**
 * La generación que no arranca: está en cola (o con la etapa siguiente en cola y ninguna trabajando) desde hace
 * minutos. `desde` es cuándo se vio por primera vez en ese estado. Devuelve el aviso, o null.
 */
export function avisoGeneracionDetenida(g: Pick<Generacion, 'estado' | 'etapas'>, desde: number, ahora: number): string | null {
  if (!enEspera(g)) return null;
  const n = minutosEntre(desde, ahora);
  if (n < ESPERA_LARGA_MIN) return null;
  return `La generación lleva ${textoMinutos(n)} en espera sin arrancar. Pulsa Cancelar y luego Continuar: sigue desde esta etapa sin repetir lo hecho ni volver a pagarlo. Si vuelve a quedarse, avisa a Operación.`;
}

/** Está en cola sin que ninguna etapa trabaje. */
export function enEspera(g: Pick<Generacion, 'estado' | 'etapas'>): boolean {
  if (g.estado !== 'EN_COLA' && g.estado !== 'EN_CURSO') return false;
  return !g.etapas.some((e) => e.estado === 'EN_CURSO');
}

/** La clave del estado de espera: si cambia (otra etapa, otro estado), el tiempo vuelve a contar desde cero. */
export const claveEspera = (g: Pick<Generacion, 'estado' | 'etapas'> & { id: string }) =>
  `${g.id}|${g.estado}|${g.etapas.map((e) => e.estado).join(',')}`;
