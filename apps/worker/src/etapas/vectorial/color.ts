/**
 * Utilidades de color para la etapa ILUSTRACIONES.
 *
 * Las distancias se miden en OKLab: es perceptualmente uniforme, así que un
 * mismo umbral significa lo mismo para el azul oscuro que para el crema, cosa
 * que no pasa midiendo en RGB.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Oklab {
  L: number;
  a: number;
  b: number;
}

/** Acepta `#RGB`, `#RRGGBB`, `rgb(r,g,b)` y `rgba(r,g,b,a)` (ignora alfa). */
export function parsearColor(valor: string): Rgb | null {
  const v = valor.trim().toLowerCase();

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (hex) {
    let h = hex[1]!;
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)$/.exec(v);
  if (rgb) {
    const [r, g, b] = rgb.slice(1, 4).map(Number) as [number, number, number];
    if ([r, g, b].every((n) => n >= 0 && n <= 255)) return { r, g, b };
  }

  return null;
}

export function aHex({ r, g, b }: Rgb): string {
  const h = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

const aLineal = (c: number) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};

const aSrgb = (x: number) => {
  const c = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
};

export function aOklab({ r, g, b }: Rgb): Oklab {
  const lr = aLineal(r);
  const lg = aLineal(g);
  const lb = aLineal(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Conversión inversa; los valores fuera de sRGB se recortan. */
export function desdeOklab({ L, a, b }: Oklab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return {
    r: aSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: aSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: aSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

/** Distancia euclídea en OKLab. 0.02 es más o menos el límite de lo perceptible. */
export function distancia(x: Oklab, y: Oklab): number {
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
}

export function croma(c: Oklab): number {
  return Math.hypot(c.a, c.b);
}

/** Tono en grados, 0–360. */
export function tono(c: Oklab): number {
  const h = (Math.atan2(c.b, c.a) * 180) / Math.PI;
  return h < 0 ? h + 360 : h;
}

export function diferenciaTono(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}
