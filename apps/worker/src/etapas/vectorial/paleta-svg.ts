/**
 * Normalización de la paleta de un SVG generado al kit de marca del cliente.
 *
 * Por qué existe: en la prueba del 12/12/2026 Recraft V4 devolvió colores
 * *parecidos* a los del kit (#164A8A por #14467F, #E9782A por #E2762D), un
 * casi negro #19191A que no está en el kit, y siete tonos de sombra y brillo
 * inventados. El SVG tiene los colores como atributos, así que se corrigen
 * después de generar, sin depender de que el proveedor los respete.
 *
 * Función pura: no lee archivos ni llama a la red.
 */

import { aHex, aOklab, croma, desdeOklab, diferenciaTono, distancia, parsearColor, tono, type Oklab } from './color.js';

/**
 * Rol de cada color en la dirección de arte. La paleta dice *cuáles* colores;
 * el rol dice *dónde* va cada uno, y es lo que permite medir consistencia.
 */
export type RolColor = 'fondo' | 'estructura' | 'acento' | 'detalle';

export interface ColorKit {
  rol: RolColor;
  /** `#RRGGBB` tal como está en el kit. */
  hex: string;
}

export type ModoTonos =
  /** Todo color termina siendo exactamente uno del kit. Marca estricta, imagen más plana. */
  | 'aplanar'
  /** Sombras y brillos se recalculan con el tono del kit y la luminosidad original. */
  | 'derivar';

export interface OpcionesNormalizacion {
  /** Por defecto `aplanar`. Es decisión de dirección de arte, ver anexo HU-1805. */
  tonos?: ModoTonos;
  /** Distancia OKLab hasta la que un color se considera «el mismo» del kit. Por defecto 0.04. */
  toleranciaBase?: number;
  /** Croma mínima para tratar un color como cromático (y no como neutro). Por defecto 0.04. */
  cromaMinima?: number;
  /** Diferencia de tono máxima, en grados, para tratar un color como tono de un color del kit. Por defecto 30. */
  toleranciaTono?: number;
  /**
   * Cambia `preserveAspectRatio="none"` por `xMidYMid slice` para que el SVG
   * recorte en vez de deformarse al ocupar un hueco 16:9. Por defecto true.
   */
  ajustarAspecto?: boolean;
}

export type Clase =
  /** Ya era el color del kit (distancia < 0.005). */
  | 'exacto'
  /** Casi igual a un color del kit; se reemplazó por el hex exacto. */
  | 'ajustado'
  /** Sombra o brillo de un color cromático del kit. */
  | 'tono'
  /** Sin relación clara con el kit (p. ej. el negro); se llevó al color del kit más cercano. */
  | 'fuera';

export interface CambioColor {
  original: string;
  resultado: string;
  rol: RolColor;
  clase: Clase;
  distancia: number;
  apariciones: number;
}

export interface ResultadoNormalizacion {
  svg: string;
  cambios: CambioColor[];
  /** Colores clase `fuera`: conviene registrarlos, indican que el modelo se salió de la paleta. */
  fueraDePaleta: string[];
  /** Color final → rol. Lo usa `medirProporciones` para asignar píxeles sin ambigüedad. */
  mapaRoles: Map<string, RolColor>;
  /** Relación ancho/alto del viewBox, o null si no tiene. */
  aspecto: number | null;
  /**
   * `retirado`: el SVG traía manifiesto C2PA y se quitó, porque cualquier cambio
   * de bytes invalida su firma. El original sin tocar debe guardarse aparte.
   */
  c2pa: 'retirado' | 'sin-manifiesto';
}

interface ColorKitInterno extends ColorKit {
  lab: Oklab;
  hexNorm: string;
}

const ATRIBUTOS_COLOR = ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color'];

export function normalizarPaletaSvg(
  svg: string,
  kit: ColorKit[],
  opciones: OpcionesNormalizacion = {},
): ResultadoNormalizacion {
  if (kit.length === 0) throw new Error('El kit no tiene colores');

  const {
    tonos: modo = 'aplanar',
    toleranciaBase = 0.04,
    cromaMinima = 0.04,
    toleranciaTono = 30,
    ajustarAspecto = true,
  } = opciones;

  const kitInterno: ColorKitInterno[] = kit.map((c) => {
    const rgb = parsearColor(c.hex);
    if (!rgb) throw new Error(`Color de kit inválido: ${c.hex}`);
    return { ...c, lab: aOklab(rgb), hexNorm: aHex(rgb) };
  });
  const kitCromatico = kitInterno.filter((c) => croma(c.lab) >= cromaMinima);
  const kitNeutro = kitInterno.filter((c) => croma(c.lab) < cromaMinima);

  const decisiones = new Map<string, CambioColor>();

  const decidir = (valor: string): string | null => {
    const rgb = parsearColor(valor);
    if (!rgb) return null; // none, currentColor, url(#…), transparent: no se tocan
    const clave = aHex(rgb);

    const previa = decisiones.get(clave);
    if (previa) {
      previa.apariciones++;
      return previa.resultado;
    }

    const lab = aOklab(rgb);
    const masCercano = kitInterno
      .map((c) => ({ c, d: distancia(lab, c.lab) }))
      .sort((x, y) => x.d - y.d)[0]!;

    let resultado: string;
    let rol: RolColor;
    let clase: Clase;

    if (masCercano.d <= toleranciaBase) {
      resultado = masCercano.c.hexNorm;
      rol = masCercano.c.rol;
      clase = masCercano.d < 0.005 ? 'exacto' : 'ajustado';
    } else {
      const familia =
        croma(lab) >= cromaMinima
          ? kitCromatico
              .map((c) => ({ c, dh: diferenciaTono(tono(lab), tono(c.lab)) }))
              .filter((x) => x.dh <= toleranciaTono)
              .sort((x, y) => x.dh - y.dh)[0]?.c
          : undefined;

      if (familia) {
        clase = 'tono';
        if (modo === 'derivar') {
          rol = familia.rol;
          resultado = derivarTono(lab, familia.lab);
        } else {
          const destino = aplanarTono(lab, familia, kitNeutro);
          rol = destino.rol;
          resultado = destino.hexNorm;
        }
      } else {
        rol = masCercano.c.rol;
        clase = 'fuera';
        resultado = masCercano.c.hexNorm;
      }
    }

    decisiones.set(clave, { original: clave, resultado, rol, clase, distancia: redondear(masCercano.d), apariciones: 1 });
    return resultado;
  };

  let salida = svg;

  // Atributos de presentación: fill="…", stroke="…", etc.
  const reAtributo = new RegExp(`(\\s(?:${ATRIBUTOS_COLOR.join('|')})\\s*=\\s*)(["'])([^"']*)\\2`, 'gi');
  salida = salida.replace(reAtributo, (todo, prefijo: string, comilla: string, valor: string) => {
    const nuevo = decidir(valor);
    return nuevo ? `${prefijo}${comilla}${nuevo}${comilla}` : todo;
  });

  // Propiedades dentro de style="…" y de bloques <style>.
  const reCss = new RegExp(`((?:^|[;{\\s"'])(?:${ATRIBUTOS_COLOR.join('|')})\\s*:\\s*)(#[0-9a-fA-F]{3,6}|rgba?\\([^)]*\\))`, 'g');
  salida = salida.replace(reCss, (todo, prefijo: string, valor: string) => {
    const nuevo = decidir(valor);
    return nuevo ? `${prefijo}${nuevo}` : todo;
  });

  // C2PA: la firma cubre los bytes del archivo, así que tras editar ya no valida.
  // Un manifiesto que no valida es peor que ninguno; la evidencia queda en el original.
  let c2pa: ResultadoNormalizacion['c2pa'] = 'sin-manifiesto';
  if (/<c2pa:manifest/i.test(salida)) {
    salida = salida
      .replace(/<metadata>\s*<c2pa:manifest>[\s\S]*?<\/c2pa:manifest>\s*<\/metadata>/gi, '')
      .replace(/<c2pa:manifest>[\s\S]*?<\/c2pa:manifest>/gi, '')
      .replace(/\s+xmlns:c2pa="[^"]*"/i, '');
    c2pa = 'retirado';
  }

  if (ajustarAspecto) {
    salida = salida.replace(/(<svg\b[^>]*?\spreserveAspectRatio\s*=\s*["'])none(["'])/i, '$1xMidYMid slice$2');
  }

  const cambios = [...decisiones.values()].sort((a, b) => b.apariciones - a.apariciones);
  const mapaRoles = new Map<string, RolColor>();
  for (const c of kitInterno) mapaRoles.set(c.hexNorm, c.rol);
  for (const c of cambios) if (!mapaRoles.has(c.resultado)) mapaRoles.set(c.resultado, c.rol);

  return {
    svg: salida,
    cambios,
    fueraDePaleta: cambios.filter((c) => c.clase === 'fuera').map((c) => c.original),
    mapaRoles,
    aspecto: leerAspecto(salida),
    c2pa,
  };
}

/**
 * En modo aplanar, una sombra o un brillo no puede ir siempre a su color de
 * familia: los contornos y las rejillas de la ilustración son tonos oscuros del
 * mismo color, y al igualarlos al color base la forma desaparece (la máquina
 * se vuelve una mancha naranja). Se elige, entre el color de familia y los
 * neutros del kit (crema, grafito), el de luminosidad más parecida: el contorno
 * oscuro pasa a grafito y el brillo claro a crema.
 */
function aplanarTono(original: Oklab, familia: ColorKitInterno, neutros: ColorKitInterno[]): ColorKitInterno {
  return [familia, ...neutros].reduce((mejor, c) =>
    Math.abs(c.lab.L - original.L) < Math.abs(mejor.lab.L - original.L) ? c : mejor,
  );
}

/** Tono del kit, luminosidad del original, croma acotada a la del kit. */
function derivarTono(original: Oklab, base: Oklab): string {
  const cBase = croma(base);
  const c = Math.min(croma(original), cBase);
  const escala = cBase === 0 ? 0 : c / cBase;
  return aHex(desdeOklab({ L: original.L, a: base.a * escala, b: base.b * escala }));
}

function leerAspecto(svg: string): number | null {
  const m = /<svg\b[^>]*\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(svg);
  if (!m) return null;
  const ancho = Number(m[1]);
  const alto = Number(m[2]);
  return alto > 0 ? redondear(ancho / alto) : null;
}

const redondear = (n: number) => Math.round(n * 1000) / 1000;
