// HU-1827 (ADR-024, SUP-411) · Generar el personaje con IA «armado con piezas»: la IA (IA-25) describe 3 personajes con
// piezas de un catálogo cerrado (piel, cabello o tocado, colores de la ropa del kit, accesorio y estilo) y aquí se arman
// sobre la plantilla de Ana. Así cada personaje generado tiene las mismas capas, bocas y esqueleto que Ana: pasa el
// validador de capas y se anima con los mismos gestos, sin retoque. El diseñador gráfico revisa, cambia piezas y decide.
// Los colores de la ropa y del tocado son los marcadores del kit (#0000FE, #00FE00, #FE0000): el sistema los cambia por
// los del cliente, como en los personajes base.
import { ESTILOS_PERSONAJE, type EstiloPersonaje } from './personajes-base.js';
import { SVG_PERSONAJE_BASE } from './personajes-base.generado.js';

export const TAREA_PERSONAJE = 'IA-25';
/** Cuántos personajes propone la IA en cada pedido. */
export const PROPUESTAS_PERSONAJE = 3;
export const LARGO_PERSONAJE = { nombre: 30, papel: 80, descripcion: 300, motivo: 200 } as const;

export const PIELES = { 'muy-clara': '#F1C9A5', clara: '#E0AC85', media: '#C68B62', morena: '#A86B4A', oscura: '#8D5A3B', 'muy-oscura': '#5C3A24' } as const;
export type Piel = keyof typeof PIELES;
export const NOMBRE_PIEL: Record<Piel, string> = { 'muy-clara': 'Muy clara', clara: 'Clara', media: 'Media', morena: 'Morena', oscura: 'Oscura', 'muy-oscura': 'Muy oscura' };

export const CABEZAS = ['casco', 'gorra', 'cabello-corto', 'cabello-largo', 'rizado', 'mono', 'hiyab', 'sin-cabello'] as const;
export type Cabeza = (typeof CABEZAS)[number];
export const NOMBRE_CABEZA: Record<Cabeza, string> = {
  casco: 'Casco de seguridad', gorra: 'Gorra', 'cabello-corto': 'Cabello corto', 'cabello-largo': 'Cabello largo', rizado: 'Cabello rizado', mono: 'Moño', hiyab: 'Hiyab', 'sin-cabello': 'Sin cabello',
};

/** Los colores del kit, por su marcador en el SVG. */
export const COLORES_KIT = { primario: '#0000FE', secundario: '#00FE00', acento: '#FE0000' } as const;
export type ColorKit = keyof typeof COLORES_KIT;
export const COLORES_CABELLO = { negro: '#1E140E', castano: '#3B2417', 'castano-claro': '#7A4A2A', rubio: '#C9A04A', canoso: '#B8B8B8', rojizo: '#8A3B1E' } as const;
export type ColorCabello = keyof typeof COLORES_CABELLO;
/** El color de la pieza de la cabeza: un color de cabello o uno del kit (casco, gorra o hiyab). */
export type ColorPieza = ColorCabello | ColorKit;
export const COLORES_PIEZA = [...Object.keys(COLORES_CABELLO), ...Object.keys(COLORES_KIT)] as ColorPieza[];
export const NOMBRE_COLOR: Record<ColorPieza, string> = {
  negro: 'Negro', castano: 'Castaño', 'castano-claro': 'Castaño claro', rubio: 'Rubio', canoso: 'Canoso', rojizo: 'Rojizo',
  primario: 'Primario del kit', secundario: 'Secundario del kit', acento: 'Acento del kit',
};

export const ACCESORIOS = ['ninguno', 'lentes', 'chaleco', 'auricular', 'insignia'] as const;
export type Accesorio = (typeof ACCESORIOS)[number];
export const NOMBRE_ACCESORIO: Record<Accesorio, string> = { ninguno: 'Ninguno', lentes: 'Lentes', chaleco: 'Chaleco reflectivo', auricular: 'Auricular con micrófono', insignia: 'Insignia' };

/** Un personaje descrito con piezas: lo que propone la IA y lo que ajusta el diseñador. */
export interface DisenoPersonaje {
  nombre: string;
  /** Quién es en el curso, para elegirlo. */
  papel: string;
  estilo: EstiloPersonaje;
  piel: Piel;
  cabeza: { pieza: Cabeza; color: ColorPieza };
  /** La ropa: el color principal (cuerpo y brazos) y el del detalle (cuello), dos colores distintos del kit. */
  ropa: { principal: ColorKit; detalle: ColorKit };
  accesorio: Accesorio;
}
/** Una propuesta de IA-25: el diseño y por qué encaja con el cliente. */
export interface PropuestaPersonaje extends DisenoPersonaje {
  motivo: string;
}
export interface SalidaPersonajes {
  propuestas: PropuestaPersonaje[];
}
/** Lo que se guarda en `TrabajoIA.resultado` mientras se genera y después. */
export interface ResultadoPersonajes {
  tipo: 'personaje';
  clienteId: string;
  descripcion: string;
  estilo: EstiloPersonaje | null;
  propuestas?: PropuestaPersonaje[];
  descartadaEn?: string;
  error?: { codigo: string; mensaje: string };
}

const en = <T extends string>(lista: readonly T[], v: unknown): v is T => typeof v === 'string' && (lista as readonly string[]).includes(v);
const texto = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;

/** Los errores de un diseño, en palabras que la IA o el diseñador puedan corregir. */
export function erroresDiseno(d: Partial<DisenoPersonaje> | null | undefined, donde = 'El personaje'): string[] {
  if (!d || typeof d !== 'object') return [`${donde} no tiene diseño`];
  const e: string[] = [];
  if (!texto(d.nombre, LARGO_PERSONAJE.nombre)) e.push(`${donde}: el nombre va de 1 a ${LARGO_PERSONAJE.nombre} caracteres`);
  if (!texto(d.papel, LARGO_PERSONAJE.papel)) e.push(`${donde}: el papel va de 1 a ${LARGO_PERSONAJE.papel} caracteres`);
  if (!en(ESTILOS_PERSONAJE, d.estilo)) e.push(`${donde}: el estilo es ${ESTILOS_PERSONAJE.join(' o ')}`);
  if (!en(Object.keys(PIELES) as Piel[], d.piel)) e.push(`${donde}: la piel es una de ${Object.keys(PIELES).join(', ')}`);
  if (!en(CABEZAS, d.cabeza?.pieza)) e.push(`${donde}: la cabeza es una de ${CABEZAS.join(', ')}`);
  if (!en(COLORES_PIEZA, d.cabeza?.color)) e.push(`${donde}: el color de la cabeza es uno de ${COLORES_PIEZA.join(', ')}`);
  const kit = Object.keys(COLORES_KIT) as ColorKit[];
  if (!en(kit, d.ropa?.principal) || !en(kit, d.ropa?.detalle)) e.push(`${donde}: los colores de la ropa son primario, secundario o acento`);
  else if (d.ropa.principal === d.ropa.detalle) e.push(`${donde}: la ropa lleva dos colores distintos del kit (principal y detalle)`);
  if (!en(ACCESORIOS, d.accesorio)) e.push(`${donde}: el accesorio es uno de ${ACCESORIOS.join(', ')}`);
  return e;
}

/** Los errores de la salida de IA-25: 3 propuestas válidas, con nombres distintos y que no sean el mismo personaje. */
export function erroresPropuestas(s: SalidaPersonajes): string[] {
  const e: string[] = [];
  if (!Array.isArray(s?.propuestas) || s.propuestas.length !== PROPUESTAS_PERSONAJE) return [`Propón exactamente ${PROPUESTAS_PERSONAJE} personajes`];
  s.propuestas.forEach((p, i) => {
    e.push(...erroresDiseno(p, `El personaje ${i + 1}`));
    if (!texto(p.motivo, LARGO_PERSONAJE.motivo)) e.push(`El personaje ${i + 1}: el motivo va de 1 a ${LARGO_PERSONAJE.motivo} caracteres`);
  });
  if (e.length) return e;
  const nombres = new Set(s.propuestas.map((p) => p.nombre.trim().toLowerCase()));
  if (nombres.size < s.propuestas.length) e.push('Cada personaje lleva un nombre distinto');
  const firmas = new Set(s.propuestas.map((p) => `${p.piel}|${p.cabeza.pieza}|${p.cabeza.color}|${p.ropa.principal}|${p.accesorio}`));
  if (firmas.size < s.propuestas.length) e.push('Los 3 personajes deben verse distintos: cambia la piel, la cabeza, la ropa o el accesorio');
  return e;
}

/** El diseño sin el motivo y con los textos recortados. */
export function disenoDe(p: DisenoPersonaje): DisenoPersonaje {
  return {
    nombre: p.nombre.trim(), papel: p.papel.trim(), estilo: p.estilo, piel: p.piel,
    cabeza: { pieza: p.cabeza.pieza, color: p.cabeza.color }, ropa: { principal: p.ropa.principal, detalle: p.ropa.detalle }, accesorio: p.accesorio,
  };
}

const CONTORNO = 'stroke="#102033" stroke-width="1.2"';
const PIEL_ANA = '#C68B62';
const CASCO_ANA = /<g id="casco">.*?<\/g>/;
const CARA_ANA = /<circle id="cara" cx="36" cy="38" r="17" fill="#C68B62"\/>/;
const color = (c: ColorPieza) => (c in COLORES_KIT ? COLORES_KIT[c as ColorKit] : COLORES_CABELLO[c as ColorCabello]);
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Lo que va detrás de la cara y lo que va delante, por pieza (en las unidades de #personaje, cara en 36 38 r 17). */
function pieza(p: Cabeza, c: string, ilustrado: boolean): { detras: string; delante: string } {
  const borde = ilustrado ? ` ${CONTORNO}` : '';
  switch (p) {
    case 'casco':
      return { detras: '', delante: `<g id="casco"><path d="M18 30a18 16 0 0 1 36 0z" fill="${c}"${borde}/><rect x="15" y="28" width="42" height="5" rx="2.5" fill="${c}"${borde}/></g>` };
    case 'gorra':
      return { detras: '', delante: `<g id="gorra"><path d="M19 30a17 15 0 0 1 34 0z" fill="${c}"${borde}/><path d="M36 29h22q2 0 1 2l-1 1h-22z" fill="${c}"${borde}/></g>` };
    case 'cabello-corto':
      return { detras: '', delante: `<g id="cabello"><path d="M19 34a17 16 0 0 1 34 0q-4-5-9-5q-4 3-11 1q-7 0-14 4z" fill="${c}"/></g>` };
    case 'cabello-largo':
      return {
        detras: `<g id="cabello"><path d="M16 38a20 20 0 0 1 40 0v20q-3 3-7 1v-17h-26v17q-4 2-7-1z" fill="${c}"${borde}/></g>`,
        delante: `<g id="flequillo"><path d="M19 34a17 16 0 0 1 34 0q-8-7-17-4q-9-3-17 4z" fill="${c}"/></g>`,
      };
    case 'rizado':
      return {
        detras: `<g id="cabello"><circle cx="22" cy="30" r="7" fill="${c}"/><circle cx="31" cy="23" r="7.5" fill="${c}"/><circle cx="41" cy="23" r="7.5" fill="${c}"/><circle cx="50" cy="30" r="7" fill="${c}"/><circle cx="19" cy="39" r="5" fill="${c}"/><circle cx="53" cy="39" r="5" fill="${c}"/></g>`,
        delante: `<g id="flequillo"><path d="M20 32q4-7 10-5q6-5 12 0q6-2 10 5q-8-3-16-1q-8-2-16 1z" fill="${c}"/></g>`,
      };
    case 'mono':
      return {
        detras: `<g id="cabello"><circle cx="36" cy="17" r="6.5" fill="${c}"${borde}/></g>`,
        delante: `<g id="flequillo"><path d="M19 35a17 16 0 0 1 34 0q-8-6-17-5q-9-1-17 5z" fill="${c}"/></g>`,
      };
    case 'hiyab':
      return {
        detras: `<g id="hiyab"><path d="M15 40a21 21 0 0 1 42 0v22h-42z" fill="${c}"${borde}/></g>`,
        delante: `<g id="hiyab_borde"><path d="M19 36a17 17 0 0 1 34 0q-2-14-17-15q-15 1-17 15z" fill="${c}"/></g>`,
      };
    case 'sin-cabello':
      return { detras: '', delante: '' };
  }
}

/** Lo que agrega cada accesorio: en la cabeza (después de los ojos) o en el torso (en cada pose y en el esqueleto). */
function accesorio(a: Accesorio): { cabeza: string; torso: string } {
  switch (a) {
    case 'lentes':
      return { cabeza: '<g id="lentes" fill="none" stroke="#102033" stroke-width="1.3"><circle cx="29" cy="37" r="4.2"/><circle cx="43" cy="37" r="4.2"/><path d="M33.2 37h5.6"/></g>', torso: '' };
    case 'auricular':
      return { cabeza: '<g id="auricular" fill="none" stroke="#102033" stroke-width="1.6" stroke-linecap="round"><path d="M18 40a18 18 0 0 1 36 0"/><rect x="15" y="37" width="5" height="8" rx="2" fill="#102033"/><path d="M18 45q2 6 9 5"/></g>', torso: '' };
    case 'chaleco':
      return { cabeza: '', torso: '<g class="chaleco"><rect x="21" y="58" width="4" height="36" fill="#E8D44D"/><rect x="47" y="58" width="4" height="36" fill="#E8D44D"/><rect x="16" y="84" width="40" height="3" fill="#C9CED6"/></g>' };
    case 'insignia':
      return { cabeza: '', torso: '<g class="insignia"><circle cx="46" cy="62" r="3.2" fill="#FE0000" stroke="#FFFFFF" stroke-width="1"/></g>' };
    case 'ninguno':
      return { cabeza: '', torso: '' };
  }
}

/** La plantilla de Ana (el personaje base del catálogo, sin cambios). */
const ANA = (): string => SVG_PERSONAJE_BASE.ana!;

/**
 * El SVG del personaje armado sobre la plantilla de Ana: las mismas capas, bocas y esqueleto, con la piel, la cabeza,
 * los colores de la ropa y el accesorio del diseño. Los colores del kit quedan como marcadores (`svgConColores` los
 * cambia por los del cliente para mostrarlo).
 */
export function svgPersonajeDiseno(d: DisenoPersonaje, id = 'personaje-ia'): string {
  const ilustrado = d.estilo === 'ilustrado';
  const piel = PIELES[d.piel];
  let svg = ANA().replace('id="ana"', `id="${id}"`).replace(/<title>.*?<\/title>/, `<title>${escapar(d.nombre)} · personaje generado con IA sobre la plantilla de Ana (${d.estilo})</title>`);
  svg = svg.replace(CASCO_ANA, '§CABEZA§').replace(CARA_ANA, '§CARA§');
  // Los colores de la ropa: el principal, el detalle y el tercero del kit en la franja.
  const tercero = (Object.keys(COLORES_KIT) as ColorKit[]).find((k) => k !== d.ropa.principal && k !== d.ropa.detalle)!;
  svg = svg.replaceAll(COLORES_KIT.primario, '§P§').replaceAll(COLORES_KIT.acento, '§D§').replaceAll(COLORES_KIT.secundario, '§S§');
  svg = svg.replaceAll('§P§', COLORES_KIT[d.ropa.principal]).replaceAll('§D§', COLORES_KIT[d.ropa.detalle]).replaceAll('§S§', COLORES_KIT[tercero]);
  svg = svg.replaceAll(PIEL_ANA, piel);
  const { detras, delante } = pieza(d.cabeza.pieza, color(d.cabeza.color), ilustrado);
  const mejillas = ilustrado ? '<g id="mejillas"><circle cx="27" cy="42" r="2.6" fill="#D9776A" opacity=".55"/><circle cx="45" cy="42" r="2.6" fill="#D9776A" opacity=".55"/></g>' : '';
  svg = svg.replace('§CARA§', `${detras}<circle id="cara" cx="36" cy="38" r="17" fill="${piel}"${ilustrado ? ` ${CONTORNO}` : ''}/>${mejillas}`).replace('§CABEZA§', delante);
  const extra = accesorio(d.accesorio);
  if (extra.cabeza) svg = svg.replace('<g id="bocas">', `${extra.cabeza}<g id="bocas">`);
  if (extra.torso) {
    // El accesorio del torso va en el cuerpo de cada pose fija y en el torso del esqueleto, sobre la franja.
    svg = svg.replace(/(<g id="cuerpo_[a-z]+">.*?)(<\/g>)/g, `$1${extra.torso}$2`);
    svg = svg.replace(/(<g id="art_torso"[^>]*>\s*<rect[^>]*\/><rect[^>]*\/><rect[^>]*\/>)/, `$1${extra.torso}`);
  }
  if (ilustrado) svg = svg.replaceAll(/rx="12" fill="(#[0-9A-F]{6})"\/>/g, `rx="12" fill="$1" ${CONTORNO}/>`);
  return svg;
}
