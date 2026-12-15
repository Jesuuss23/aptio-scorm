/**
 * Control de consistencia de serie para la etapa ILUSTRACIONES.
 *
 * La paleta del kit fija *cuáles* colores salen; no fija cuánto ocupa cada uno
 * ni en qué elemento va. En la prueba del 12/12/2026 dos imágenes con el mismo
 * prompt de estilo invirtieron el reparto (naranja en paredes en una, azul en
 * estructura en la otra). Esto lo detecta midiendo la superficie por rol y
 * comparándola con la muestra aprobada del curso.
 *
 * Trabaja sobre píxeles RGBA ya rasterizados (ver rasterizar.ts), así que es
 * pura y se prueba sin el rasterizador.
 */

import { aHex, aOklab, distancia, parsearColor, type Oklab } from './color.js';
import type { ColorKit, RolColor } from './paleta-svg.js';

export type Proporciones = Record<RolColor, number>;

const ROLES: RolColor[] = ['fondo', 'estructura', 'acento', 'detalle'];

/**
 * Fracción de la superficie visible que ocupa cada rol (suma 1).
 *
 * Con `mapaRoles` (sale de `normalizarPaletaSvg`) cada color exacto se asigna a
 * su rol, incluidos los tonos derivados. Los píxeles de borde, mezcla de dos
 * colores por el antialias, van al color del kit más cercano.
 */
export function medirProporciones(
  pixeles: Uint8Array | Uint8ClampedArray,
  kit: ColorKit[],
  mapaRoles?: Map<string, RolColor>,
): Proporciones {
  if (pixeles.length % 4 !== 0) throw new Error('Se esperaban píxeles RGBA');

  const kitLab: { rol: RolColor; lab: Oklab }[] = kit.map((c) => {
    const rgb = parsearColor(c.hex);
    if (!rgb) throw new Error(`Color de kit inválido: ${c.hex}`);
    return { rol: c.rol, lab: aOklab(rgb) };
  });

  const cuentas: Proporciones = { fondo: 0, estructura: 0, acento: 0, detalle: 0 };
  const cache = new Map<number, RolColor>();
  let total = 0;

  for (let i = 0; i < pixeles.length; i += 4) {
    if (pixeles[i + 3]! < 128) continue; // transparente: no es parte de la imagen
    const r = pixeles[i]!;
    const g = pixeles[i + 1]!;
    const b = pixeles[i + 2]!;
    const clave = (r << 16) | (g << 8) | b;

    let rol = cache.get(clave);
    if (!rol) {
      rol = mapaRoles?.get(aHex({ r, g, b }));
      if (!rol) {
        const lab = aOklab({ r, g, b });
        rol = kitLab.reduce((mejor, c) => (distancia(lab, c.lab) < distancia(lab, mejor.lab) ? c : mejor)).rol;
      }
      cache.set(clave, rol);
    }
    cuentas[rol]++;
    total++;
  }

  if (total === 0) throw new Error('La imagen no tiene píxeles visibles');
  for (const rol of ROLES) cuentas[rol] = redondear(cuentas[rol] / total);
  return cuentas;
}

/**
 * Distancia de variación total entre dos repartos: la fracción de la imagen
 * que habría que «recolorear» para pasar de uno al otro. 0 = idénticos, 1 = opuestos.
 */
export function distanciaProporciones(a: Proporciones, b: Proporciones): number {
  return redondear(ROLES.reduce((s, rol) => s + Math.abs(a[rol] - b[rol]), 0) / 2);
}

export interface LimiteRol {
  min?: number;
  max?: number;
}

export interface OpcionesConsistencia {
  /**
   * Distancia máxima contra la muestra aprobada. Por defecto 0.15.
   * PROVISIONAL: calibrar con la prueba de tres asuntos (ver anexo HU-1805).
   * Un asunto distinto cambia legítimamente la composición; el umbral tiene
   * que dejar pasar eso y atrapar una inversión de roles.
   */
  umbral?: number;
  /**
   * Límites absolutos por rol, independientes de la muestra. Ej.: si la
   * dirección de arte reserva el acento para el elemento de riesgo,
   * `{ acento: { min: 0.03, max: 0.25 } }` avisa cuando el riesgo no se ve o
   * cuando el acento se volvió estructura.
   */
  limites?: Partial<Record<RolColor, LimiteRol>>;
}

export interface EvaluacionImagen {
  id: string;
  proporciones: Proporciones;
  distancia: number;
  estado: 'ok' | 'revisar';
  motivos: string[];
}

export function evaluarConsistencia(
  referencia: Proporciones,
  imagenes: { id: string; proporciones: Proporciones }[],
  opciones: OpcionesConsistencia = {},
): EvaluacionImagen[] {
  const { umbral = 0.15, limites = {} } = opciones;

  return imagenes.map(({ id, proporciones }) => {
    const d = distanciaProporciones(referencia, proporciones);
    const motivos: string[] = [];

    if (d > umbral) {
      const mayor = ROLES.map((rol) => ({ rol, delta: proporciones[rol] - referencia[rol] })).sort(
        (x, y) => Math.abs(y.delta) - Math.abs(x.delta),
      )[0]!;
      motivos.push(
        `Reparto de color distinto a la muestra (distancia ${d.toFixed(2)} > ${umbral}); ` +
          `el mayor cambio es ${mayor.rol} ${porcentaje(referencia[mayor.rol])} → ${porcentaje(proporciones[mayor.rol])}`,
      );
    }

    for (const rol of ROLES) {
      const lim = limites[rol];
      if (!lim) continue;
      if (lim.min !== undefined && proporciones[rol] < lim.min)
        motivos.push(`${rol} ocupa ${porcentaje(proporciones[rol])}, por debajo del mínimo ${porcentaje(lim.min)}`);
      if (lim.max !== undefined && proporciones[rol] > lim.max)
        motivos.push(`${rol} ocupa ${porcentaje(proporciones[rol])}, por encima del máximo ${porcentaje(lim.max)}`);
    }

    return { id, proporciones, distancia: d, estado: motivos.length ? 'revisar' : 'ok', motivos };
  });
}

const redondear = (n: number) => Math.round(n * 10000) / 10000;
const porcentaje = (n: number) => `${(n * 100).toFixed(1)} %`;
