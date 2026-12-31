// HU-1824 · Personaje articulado (ADR-024). Un personaje con `#esqueleto` tiene grupos con nombre y punto de giro
// (`data-pivote="x y"`, en las unidades de `#personaje`): torso, cabeza, cejas, ojos, brazos, antebrazos y manos. Cada
// gesto del catálogo es una postura (giro y desplazamiento por articulación) y, si el gesto se mueve, un vaivén. El
// cambio de un gesto a otro se anima con Web Animations desde donde está cada articulación, así que no hay saltos; la
// boca y el parpadeo siguen por su lado (boca.ts). Con «reducir movimiento» la postura se pone sin animar y sin vaivén.
// Un personaje sin esqueleto (o con el esqueleto incompleto) sigue con las poses fijas (`mostrarPose`).

export const GESTOS = [
  'reposo', 'explicar', 'celebrar', 'pensar', 'advertir', 'saludar', 'senalar_izquierda', 'senalar_derecha', 'enumerar',
  'asentir', 'negar', 'encogerse', 'mirar_pantalla',
] as const;
export type Gesto = (typeof GESTOS)[number];

/** Las 5 poses de antes son gestos del catálogo: los cursos que ya las usan siguen igual. */
export const GESTO_DE_POSE: Record<string, Gesto> = { neutral: 'reposo', explicando: 'explicar', celebrando: 'celebrar', pensando: 'pensar', advirtiendo: 'advertir' };

/** Las articulaciones con su id en el SVG. Los ojos y las cejas solo se desplazan. */
export const ARTICULACIONES = {
  torso: 'art_torso', cabeza: 'cabeza', cejas: 'cejas', ojos: 'ojos_abiertos', ojosCerrados: 'ojos_cerrados',
  brazoIzq: 'art_brazo_izq', antebrazoIzq: 'art_antebrazo_izq', manoIzq: 'art_mano_izq',
  brazoDer: 'art_brazo_der', antebrazoDer: 'art_antebrazo_der', manoDer: 'art_mano_der',
} as const;
export type Articulacion = keyof typeof ARTICULACIONES;
/** Sin ellas no hay esqueleto: se usan las poses fijas. */
export const ARTICULACIONES_OBLIGATORIAS = ['art_torso', 'art_brazo_izq', 'art_antebrazo_izq', 'art_mano_izq', 'art_brazo_der', 'art_antebrazo_der', 'art_mano_der'] as const;

/** Giro en grados (positivo, en el sentido del reloj) y desplazamiento en unidades del personaje. */
export interface Postura { r?: number; x?: number; y?: number }
export interface DefinicionGesto {
  postura: Partial<Record<Articulacion, Postura>>;
  /** El vaivén alrededor de la postura: cuánto se suma en el otro extremo y cuánto dura ir y volver a la mitad. */
  vaiven?: { cambio: Partial<Record<Articulacion, Postura>>; ms: number };
}

/**
 * El catálogo. El brazo izquierdo (el de la izquierda de la pantalla) sube hacia afuera con giros positivos y el
 * derecho con negativos; el antebrazo y la mano giran sobre el codo y la muñeca.
 */
export const CATALOGO_GESTOS: Record<Gesto, DefinicionGesto> = {
  reposo: { postura: {}, vaiven: { cambio: { torso: { y: -0.6 } }, ms: 1800 } },
  explicar: { postura: { brazoDer: { r: -70 }, antebrazoDer: { r: -35 }, manoDer: { r: -10 }, cejas: { y: -0.4 } }, vaiven: { cambio: { antebrazoDer: { r: 10 } }, ms: 900 } },
  celebrar: { postura: { brazoIzq: { r: 150 }, antebrazoIzq: { r: 15 }, brazoDer: { r: -150 }, antebrazoDer: { r: -15 }, cejas: { y: -0.6 } }, vaiven: { cambio: { manoIzq: { r: 15 }, manoDer: { r: -15 }, torso: { y: -1.2 } }, ms: 350 } },
  pensar: { postura: { brazoDer: { r: 25 }, antebrazoDer: { r: 135 }, cabeza: { r: -7 }, cejas: { y: -0.5 }, ojos: { x: 1.2, y: -1 } }, vaiven: { cambio: { cabeza: { r: -3 } }, ms: 1400 } },
  advertir: { postura: { brazoDer: { r: -160 }, antebrazoDer: { r: -5 }, cejas: { y: 0.8 } }, vaiven: { cambio: { manoDer: { r: 8 } }, ms: 700 } },
  saludar: { postura: { brazoDer: { r: -145 }, antebrazoDer: { r: -10 } }, vaiven: { cambio: { antebrazoDer: { r: 25 } }, ms: 300 } },
  // SUP-493 · El cuerpo se corre hacia el otro lado: a la izquierda del dibujo hay menos espacio y la mano quedaba cortada.
  senalar_izquierda: { postura: { torso: { x: 12 }, brazoIzq: { r: 95 }, antebrazoIzq: { r: 5 }, cabeza: { r: -5 }, ojos: { x: -2 } } },
  senalar_derecha: { postura: { brazoDer: { r: -95 }, antebrazoDer: { r: -5 }, cabeza: { r: 5 }, ojos: { x: 2 } } },
  enumerar: { postura: { brazoDer: { r: -40 }, antebrazoDer: { r: -70 }, brazoIzq: { r: 25 }, antebrazoIzq: { r: -95 } }, vaiven: { cambio: { manoDer: { r: -12 } }, ms: 500 } },
  asentir: { postura: { cabeza: { r: 0 } }, vaiven: { cambio: { cabeza: { y: 1.4, r: 3 } }, ms: 380 } },
  negar: { postura: { cabeza: { r: -5 } }, vaiven: { cambio: { cabeza: { r: 10 } }, ms: 380 } },
  encogerse: { postura: { brazoIzq: { r: 30 }, antebrazoIzq: { r: -60 }, brazoDer: { r: -30 }, antebrazoDer: { r: 60 }, cabeza: { y: 2 }, cejas: { y: -0.7 } } },
  mirar_pantalla: { postura: { cabeza: { r: 6 }, ojos: { x: 2.5 } } },
};

/** Lo que dura el paso de un gesto a otro. */
export const TRANSICION_GESTO_MS = 400;

export const esGesto = (x: unknown): x is Gesto => typeof x === 'string' && (GESTOS as readonly string[]).includes(x);

/** El gesto de un personaje en el segundo `s`: el último de la línea que ya empezó, o el de base. */
export function gestoEn(base: Gesto, linea: readonly { gesto: string; s: number }[] | undefined, s: number): Gesto {
  let elegido: Gesto = base;
  let desde = -Infinity;
  for (const x of linea ?? []) if (esGesto(x.gesto) && x.s <= s && x.s >= desde) { elegido = x.gesto; desde = x.s; }
  return elegido;
}

/** Un paso de la línea de gestos (HU-1825: al señalar, `hacia` es el elemento al que apunta). */
export type PasoLinea = { gesto: string; s: number; hacia?: string };

/** El paso de la línea que rige en el segundo `s`, o ninguno (rige el gesto de base). */
export function pasoEn(linea: readonly PasoLinea[] | undefined, s: number): PasoLinea | undefined {
  let elegido: PasoLinea | undefined;
  for (const x of linea ?? []) if (esGesto(x.gesto) && x.s <= s && (!elegido || x.s >= elegido.s)) elegido = x;
  return elegido;
}

/** Si el elemento queda casi encima o debajo del personaje (menos de esto de su ancho a un lado), no hay lado claro. */
export const ZONA_CENTRAL = 0.25;

/**
 * HU-1825 · Al señalar un elemento, el lado sale de dónde quedó en este dispositivo: si su centro está a la izquierda
 * del centro del personaje, señala a la izquierda; si está a la derecha, a la derecha. Si queda casi encima o debajo
 * (en el celular el contenido se apila), señala hacia el centro de la pantalla: un personaje del lado derecho, a la
 * izquierda, y al revés. Sin el elemento (o sin medidas, porque todavía no aparece) queda el lado guardado.
 */
export function orientar(gesto: Gesto, objetivo: Element | null | undefined, figura: Element): Gesto {
  if (!objetivo || !gesto.startsWith('senalar_')) return gesto;
  const a = objetivo.getBoundingClientRect();
  const b = figura.getBoundingClientRect();
  if (!a.width || !b.width) return gesto;
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  if (Math.abs(dx) < b.width * ZONA_CENTRAL) {
    if (figura.classList.contains('ap-lado-derecha')) return 'senalar_izquierda';
    if (figura.classList.contains('ap-lado-izquierda')) return 'senalar_derecha';
    return gesto;
  }
  return dx < 0 ? 'senalar_izquierda' : 'senalar_derecha';
}

/** El gesto en el segundo `s`, con el lado de «señalar» puesto según dónde está el elemento al que apunta. */
export function gestoOrientadoEn(base: Gesto, linea: readonly PasoLinea[] | undefined, s: number, figura: Element, buscar: (id: string) => Element | null | undefined): Gesto {
  const paso = pasoEn(linea, s);
  if (!paso) return base;
  return orientar(paso.gesto as Gesto, paso.hacia ? buscar(paso.hacia) : null, figura);
}

/** El gesto con que empieza el personaje: el que eligió el equipo o el de su pose. */
export const gestoBase = (ajuste: { gesto?: string } | undefined, pose: string | undefined): Gesto =>
  esGesto(ajuste?.gesto) ? ajuste.gesto : GESTO_DE_POSE[pose ?? 'neutral'] ?? 'reposo';

/** «Reducir movimiento» del sistema o del panel de accesibilidad (`.ap-sin-movimiento`). */
export const movimientoReducido = (el: Element): boolean => el.closest('.ap-sin-movimiento') !== null
  || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

const buscar = (svg: Element, id: string) => svg.querySelector<SVGGraphicsElement>(`[id="${id}"]`);

/** Tiene esqueleto completo: se anima con gestos. */
export function esArticulado(svg: Element): boolean {
  return buscar(svg, 'esqueleto') !== null && ARTICULACIONES_OBLIGATORIAS.every((id) => buscar(svg, id) !== null);
}

/** Oculta las poses fijas y muestra el esqueleto. */
export function prepararEsqueleto(svg: Element): void {
  for (const el of svg.querySelectorAll<SVGElement>('[id^="pose_"]')) el.style.display = 'none';
  const esqueleto = buscar(svg, 'esqueleto');
  if (esqueleto) {
    esqueleto.removeAttribute('display');
    esqueleto.style.display = 'inline';
    // SUP-493 · Un brazo extendido que pasa el borde del dibujo se ve entero.
    (svg as SVGElement).style.overflow = 'visible';
  }
}

const PIVOTES: Record<Articulacion, [number, number]> = {
  torso: [36, 94], cabeza: [36, 54], cejas: [0, 0], ojos: [0, 0], ojosCerrados: [0, 0],
  brazoIzq: [18, 58], antebrazoIzq: [15, 70], manoIzq: [12, 82], brazoDer: [54, 58], antebrazoDer: [57, 70], manoDer: [60, 82],
};

/** El punto de giro: el del SVG (`data-pivote`) o, si no lo trae o no es válido, el de la plantilla de Ana. */
export function pivoteDe(el: Element, articulacion: Articulacion): [number, number] {
  const partes = (el.getAttribute('data-pivote') ?? '').trim().split(/[\s,]+/).map(Number);
  return partes.length === 2 && partes.every(Number.isFinite) ? [partes[0]!, partes[1]!] : PIVOTES[articulacion];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** La transformación CSS de una articulación: gira sobre su pivote y se desplaza. Siempre con las mismas funciones. */
export function transformacion([px, py]: [number, number], p: Postura = {}): string {
  return `translate(${r2(px + (p.x ?? 0))}px, ${r2(py + (p.y ?? 0))}px) rotate(${r2(p.r ?? 0)}deg) translate(${r2(-px)}px, ${r2(-py)}px)`;
}

const sumar = (a: Postura = {}, b: Postura = {}): Postura => ({ r: (a.r ?? 0) + (b.r ?? 0), x: (a.x ?? 0) + (b.x ?? 0), y: (a.y ?? 0) + (b.y ?? 0) });

/** La postura de cada articulación. La cabeza va con el torso (son grupos hermanos) y los ojos cerrados con los abiertos. */
export function posturas(cambio: Partial<Record<Articulacion, Postura>>): Record<Articulacion, Postura> {
  const torso = cambio.torso ?? {};
  const salida = {} as Record<Articulacion, Postura>;
  for (const a of Object.keys(ARTICULACIONES) as Articulacion[]) salida[a] = cambio[a] ?? {};
  salida.cabeza = sumar(salida.cabeza, { x: torso.x ?? 0, y: torso.y ?? 0 });
  salida.ojosCerrados = salida.ojos;
  return salida;
}

export interface OpcionesGesto {
  /** Sin animar ni vaivén: «reducir movimiento», el editor con la aguja quieta o la captura del video. */
  quieto?: boolean;
  duracionMs?: number;
}

/** Lo que se mueve el iris sin salirse del ojo, en unidades del personaje. */
const MIRADA = { x: 0.75, y: 0.5 } as const;
/**
 * SUP-493 · Mirar a un lado mueve los iris, no los ojos: con los ojos enteros corridos la cara se veía torcida. Los iris
 * son los círculos del grupo y el blanco, su elipse; un dibujo hecho de otro modo corre el grupo, pero apenas.
 */
function mirar(ojos: Element, p: Postura, duracion: number): Postura {
  const iris = [...ojos.children].filter((x): x is SVGElement => x.tagName.toLowerCase() === 'circle');
  const conBlanco = [...ojos.children].some((x) => x.tagName.toLowerCase() === 'ellipse');
  const entre = (v: number, max: number) => Math.min(max, Math.max(-max, v));
  const [x, y] = [entre(p.x ?? 0, MIRADA.x), entre(p.y ?? 0, MIRADA.y)];
  if (!iris.length || !conBlanco) return { x, y };
  for (const c of iris) {
    c.style.transition = duracion ? `transform ${duracion}ms ease-in-out` : 'none';
    c.style.transform = `translate(${x}px, ${y}px)`;
  }
  return {};
}

/** Las animaciones que este módulo dejó en cada articulación, para cancelarlas al cambiar de gesto. */
const animaciones = new WeakMap<Element, Animation[]>();

/**
 * Pone el gesto: cada articulación va de donde está a su postura en `TRANSICION_GESTO_MS` y, al llegar, empieza el
 * vaivén del gesto. Guarda el gesto en `data-gesto` del SVG; pedir el que ya tiene no hace nada.
 */
export function ponerGesto(svg: SVGElement | Element, gesto: Gesto, opciones: OpcionesGesto = {}): void {
  const anterior = svg.getAttribute('data-gesto');
  const modo = opciones.quieto ? 'quieto' : 'vivo';
  if (anterior === gesto && svg.getAttribute('data-gesto-modo') === modo) return;
  svg.setAttribute('data-gesto', gesto);
  svg.setAttribute('data-gesto-modo', modo);
  const def = CATALOGO_GESTOS[gesto];
  const destino = posturas(def.postura);
  const vaiven = def.vaiven ? posturas(Object.fromEntries(Object.entries(def.vaiven.cambio).map(([a, p]) => [a, sumar(def.postura[a as Articulacion], p)]))) : null;
  const duracion = opciones.duracionMs ?? TRANSICION_GESTO_MS;
  for (const a of Object.keys(ARTICULACIONES) as Articulacion[]) {
    const el = buscar(svg, ARTICULACIONES[a]);
    if (!el) continue;
    if (a === 'ojos') destino.ojos = mirar(el, destino.ojos, opciones.quieto ? 0 : duracion);
    // Los párpados cerrados no miran a ningún lado.
    if (a === 'ojosCerrados') destino.ojosCerrados = {};
    const pivote = pivoteDe(el, a);
    const hasta = transformacion(pivote, destino[a]);
    const puedeAnimar = !opciones.quieto && typeof el.animate === 'function';
    const desde = puedeAnimar && anterior !== null ? getComputedStyle(el).transform : null;
    for (const x of animaciones.get(el) ?? []) x.cancel();
    animaciones.delete(el);
    el.style.transformBox = 'view-box';
    el.style.transformOrigin = '0 0';
    el.style.transform = hasta;
    if (!puedeAnimar) continue;
    const propias: Animation[] = [];
    if (desde && desde !== 'none') propias.push(el.animate([{ transform: desde }, { transform: hasta }], { duration: duracion, easing: 'ease-in-out' }));
    // Solo se mecen las articulaciones que el vaivén cambia (la cabeza también cuando se mece el torso).
    const mece = vaiven && def.vaiven && (def.vaiven.cambio[a] || (a === 'cabeza' && def.vaiven.cambio.torso) || (a === 'ojosCerrados' && def.vaiven.cambio.ojos));
    if (mece && vaiven && def.vaiven) {
      propias.push(el.animate([{ transform: hasta }, { transform: transformacion(pivote, vaiven[a]) }], {
        duration: def.vaiven.ms, delay: anterior === null ? 0 : duracion, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out',
      }));
    }
    // Cancelar una animación rechaza su `finished`; no es un error.
    for (const x of propias) x.finished?.catch(() => undefined);
    animaciones.set(el, propias);
  }
}

/** Detiene los vaivenes (al salir de la pantalla o al destruir el reproductor). */
export function quietarGestos(svg: Element): void {
  for (const id of Object.values(ARTICULACIONES)) {
    const el = buscar(svg, id);
    if (!el) continue;
    for (const x of animaciones.get(el) ?? []) x.cancel();
    animaciones.delete(el);
  }
}
