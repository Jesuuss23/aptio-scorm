// Dibujo de una pantalla desde sus bloques (capa de contenido) con la disposición elegida por el generador (capa de
// presentación). Modo guiado: la disposición acomoda los bloques sola y se adapta al ancho, sin lienzo fijo.
import { accionBoton, aplicarAjuste, posicionExtra } from './ajustes.ts';
import { mostrarBoca, mostrarPose, svgEnLinea } from './boca.ts';
import { presentadorCroma } from './croma.ts';
import { zonaUtil } from './lienzo.ts';
import { h } from './dom.ts';
import { capaMovimiento, urlMovimiento } from './movimiento.ts';
import { esArticulado, gestoBase, gestoEn, movimientoReducido, ponerGesto, prepararEsqueleto } from './gestos.ts';
import { t, type Textos } from './textos.ts';
import { esPieza, piezaSvg } from './biblioteca.ts';
import { dicenLoMismo } from './repeticion.ts';
import { elementoVideo } from './video.ts';
import type { AjusteElemento, Bloque, BloqueImagen, BloqueInteraccion, BloqueVideo, ElementoExtra, EscenaReproductor, Idioma, ModoPersonajeReproductor, Pantalla, PersonajeAnimadoReproductor, RolColor } from './tipos.ts';
import { figuraAnimada, gestoDePantalla } from './personaje-animado.ts';

export interface ContextoPantalla {
  idioma: Idioma;
  tx: Textos;
  paleta: Record<RolColor, string>;
  urlRecurso: (id: string) => string | undefined;
  /** Modo revisión: muestra el id de la pantalla y de la actividad. */
  revision: boolean;
  actividad: (b: BloqueInteraccion, p: Pantalla) => HTMLElement;
  /** HU-0901 · El video con sus preguntas encima. Sin él, el video se dibuja con sus controles y nada más. */
  video?: (b: BloqueVideo, p: Pantalla) => HTMLElement;
  /** HU-0702 · El SVG del personaje como texto, para dibujarlo en línea y mover sus capas (boca, ojos y pose). */
  cargarSvg?: (recursoId: string) => Promise<string | undefined>;
  /** HU-0606 · Lo que hace un botón agregado con «Siguiente». */
  alSiguiente?: (() => void) | undefined;
  /** HU-1817 · Capas de la escena sin movimiento (el editor las muestra quietas para poder elegir y mover). */
  capasQuietas?: boolean;
  /** SUP-491 · Las ilustraciones con movimiento se mueven aunque las capas estén quietas (el lienzo del editor). */
  conMovimientos?: boolean;
  /** ADR-027 · Modo del personaje del kit: con «cliente», el SVG no se dibuja y el clip va a pantalla completa. */
  modoPersonaje?: ModoPersonajeReproductor | undefined;
  /** ADR-032 · Los cuadros del personaje del cliente animado (solo si el modo es «animado» y están listos). */
  personajeAnimado?: PersonajeAnimadoReproductor | undefined;
  /** ADR-028 · La escena del kit que le toca a esta pantalla (se alternan); sin ella, la disposición de siempre. */
  escena?: EscenaReproductor | null | undefined;
  /** SUP-486 · En el video corto lo que dice el narrador va en el panel: junto a él van los subtítulos. */
  globoEnTexto?: boolean | undefined;
}

/**
 * ADR-028 · Las pantallas de video no llevan escena. ADR-030 · Las de actividad sí: en el escenario 16:9 la actividad va
 * en la zona de la escena; apiladas (celular vertical o kit adaptable), la escena se oculta y la actividad ocupa todo.
 */
/** SUP-470 · Zona del texto sobre una ilustración de fondo: la franja izquierda (42 % del lienzo más el margen). */
export const ZONA_ILUSTRACION = { x: 0, y: 0, ancho: 46, alto: 100 } as const;

export function admiteEscena(p: Pantalla): boolean {
  // ADR-031 · El clip recortado (con croma) es el presentador: va parado en la escena, no la quita.
  return p.tipo !== 'video' && !p.bloques.some((b) => b.tipo === 'video' && !b.croma);
}

/**
 * HU-1824 · Pone al personaje recién cargado en su gesto (si tiene esqueleto) o en su pose fija. En el editor y con
 * «reducir movimiento» queda quieto en la postura del gesto.
 */
function posar(svg: SVGSVGElement, figura: HTMLElement, ajuste: AjusteElemento | undefined, pose: string | undefined, quieto: boolean) {
  if (!esArticulado(svg)) { mostrarPose(svg, pose ?? 'neutral'); return; }
  prepararEsqueleto(svg);
  ponerGesto(svg, gestoEn(gestoBase(ajuste, pose), ajuste?.gestos, 0), { quieto: quieto || movimientoReducido(figura) });
}

/** HU-1817 · Tipos de pantalla que se arman como escena por capas: las que cuentan, no las que piden una respuesta. */
export const TIPOS_CON_CAPAS: ReadonlySet<Pantalla['tipo']> = new Set(['portada', 'contenido', 'cierre']);

/** Cuánto se mueve cada capa con el ratón (px por cada mitad de pantalla): la del fondo menos que la del plano medio. */
const PARALAJE = { fondo: 6, medio: 14 } as const;

/**
 * HU-1817 · Fondo y plano medio decorativos detrás del contenido (que queda en primer plano con los objetos y el
 * personaje). Entran una vez, cada una a su ritmo (menos de 2 s), y con el ratón se desplazan un poco, la del fondo menos
 * que la del medio. Ocultas al lector de pantalla y sin recibir clics. «Reducir movimiento» las deja quietas (CSS).
 */
function capasEscena(seccion: HTMLElement, quietas: boolean): HTMLElement {
  const capas = h('div', { class: 'ap-capas', 'aria-hidden': 'true' },
    h('div', { class: 'ap-capa ap-capa-fondo' }),
    h('div', { class: 'ap-capa ap-capa-medio' }, h('span', { class: 'ap-forma ap-forma-1' }), h('span', { class: 'ap-forma ap-forma-2' }), h('span', { class: 'ap-forma ap-forma-3' })));
  if (quietas) return capas;
  seguirPuntero(seccion);
  return capas;
}

/** El ratón sobre la pantalla mueve un poco los planos (`--ap-px` y `--ap-py`, de -1 a 1). Nunca con el dedo ni con «reducir movimiento». */
function seguirPuntero(seccion: HTMLElement) {
  const movimientoReducido = () => seccion.closest('.ap-sin-movimiento') !== null
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  seccion.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || movimientoReducido()) return;
    const caja = seccion.getBoundingClientRect();
    if (!caja.width || !caja.height) return;
    const x = ((e.clientX - caja.left) / caja.width - 0.5) * 2;
    const y = ((e.clientY - caja.top) / caja.height - 0.5) * 2;
    seccion.style.setProperty('--ap-px', x.toFixed(3));
    seccion.style.setProperty('--ap-py', y.toFixed(3));
  });
  seccion.addEventListener('pointerleave', () => {
    seccion.style.removeProperty('--ap-px');
    seccion.style.removeProperty('--ap-py');
  });
}

/** Luminancia relativa (WCAG) de un color #RRGGBB. */
export function luminancia(hex: string): number {
  const canal = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return /^#[0-9a-f]{6}$/i.test(hex) ? 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5) : 1;
}

const sufijo = (b: Bloque) => b.id.match(/-(titulo|subtitulo|numero|dato-grande|texto|burbuja|dato|item-\d+)$/)?.[1] ?? '';

/** Silueta neutra mientras se carga el SVG del personaje, o si el kit no tiene uno. */
function silueta(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 160');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ap-silueta');
  for (const [tag, attrs] of [['circle', { cx: '50', cy: '38', r: '24' }], ['path', { d: 'M12 160c0-44 17-70 38-70s38 26 38 70z' }]] as const) {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}

/** Insignia propia del reproductor (no necesita recurso): una medalla con los colores del kit. */
function insignia(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of [
    ['circle', { cx: '50', cy: '50', r: '46', class: 'ap-insignia-fondo' }],
    ['polygon', { points: '50,18 59,40 83,41 64,56 71,80 50,66 29,80 36,56 17,41 41,40', class: 'ap-insignia-estrella' }],
  ] as const) {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}

/** El texto entra después de los primeros 2 s (lo que dura la entrada escalonada) o sale antes de terminar. */
const esperaONoQueda = (a: AjusteElemento | undefined) => (a?.retardoS ?? 0) > 2 || typeof a?.finS === 'number';

/**
 * QA 2026-12-31 · La instrucción de la actividad, salvo que repita lo que ya dice un texto de la pantalla (la cabecera
 * suele pedir lo mismo con otras palabras): entonces queda solo para el lector de pantalla, junto a la actividad. Si ese
 * texto entra tarde o sale antes por sus tiempos, la instrucción se queda a la vista: la actividad nunca está sin ella.
 */
function instruccion(texto: string, p: Pantalla, idioma: Idioma): HTMLElement {
  const repetida = p.bloques.some((b) => b.tipo === 'texto' && b.rol !== 'titulo' && !esperaONoQueda(p.ajustes?.[b.id]) && dicenLoMismo(texto, t(b.contenido, idioma)));
  return h('p', { class: repetida ? 'ap-instruccion ap-oculto' : 'ap-instruccion' }, texto);
}

/** HU-0606 · Un extra en su lugar (x, y y ancho en %), con los mismos ajustes que un bloque (SUP-45). */
function dibujarExtra(e: ElementoExtra, p: Pantalla, ctx: ContextoPantalla): HTMLElement {
  const texto = t(e.texto, ctx.idioma);
  const base = { 'data-bloque': e.id, 'data-extra': e.tipo, style: posicionExtra(e) };
  let el: HTMLElement;
  if (e.tipo === 'titulo') el = h('p', { ...base, class: 'ap-extra ap-extra-titulo' }, texto);
  else if (e.tipo === 'texto') el = h('p', { ...base, class: 'ap-extra ap-extra-texto' }, texto);
  else if (e.tipo === 'dato') el = h('p', { ...base, class: 'ap-extra ap-extra-dato' }, texto);
  else if (e.tipo === 'boton') {
    const accion = accionBoton(e.alClic);
    el = h('button', { ...base, type: 'button', class: 'ap-extra ap-extra-boton', onclick: () => { if (accion === 'siguiente') ctx.alSiguiente?.(); } }, texto);
  } else if (e.tipo === 'imagen') {
    // HU-0609 · Una pieza de la biblioteca del kit se dibuja en línea con sus colores; una subida, con su URL firmada.
    // Decorativa: sin nombre para el lector de pantalla (RN-14-3).
    const nombre = e.decorativa ? null : texto || null;
    if (esPieza(e.pieza)) {
      // El SVG ya va oculto; decorativa, la figura queda sin nombre (no aria-hidden: en el editor se elige con Tab).
      el = h('figure', { ...base, class: 'ap-extra ap-extra-imagen ap-extra-pieza', role: nombre ? 'img' : null, 'aria-label': nombre }, piezaSvg(e.pieza));
    } else {
      const url = e.recursoId ? ctx.urlRecurso(e.recursoId) : undefined;
      el = h('figure', { ...base, class: 'ap-extra ap-extra-imagen' },
        url ? h('img', { src: url, alt: e.decorativa ? '' : texto })
          : h('span', { class: 'ap-sin-imagen', role: 'img', 'aria-label': texto || ctx.tx.imagenPendiente }, texto || ctx.tx.imagenPendiente));
    }
  } else if (e.tipo === 'insignia') el = h('figure', { ...base, class: 'ap-extra ap-extra-insignia', role: texto ? 'img' : null, 'aria-label': texto || null, 'aria-hidden': texto ? null : 'true' }, insignia());
  else if (e.tipo === 'forma') el = h('div', { ...base, class: 'ap-extra ap-extra-forma', 'aria-hidden': 'true' });
  else {
    const figura = h('figure', { ...base, class: 'ap-extra ap-personaje ap-extra-personaje', 'aria-hidden': 'true' }, silueta());
    if (e.recursoId && ctx.cargarSvg) {
      void ctx.cargarSvg(e.recursoId).then((marcado) => {
        const svg = marcado ? svgEnLinea(marcado, document, { primario: ctx.paleta.primario, secundario: ctx.paleta.secundario, acento: ctx.paleta.acento }) : null;
        if (!svg) return;
        mostrarBoca(svg, 'X');
        figura.replaceChildren(svg);
        posar(svg, figura, p.ajustes?.[e.id], 'neutral', ctx.capasQuietas === true);
      }, () => undefined);
    }
    el = figura;
  }
  return aplicarAjuste(el, p.ajustes?.[e.id], e.tipo);
}

/** SUP-485 · La imagen de la pantalla que hace de escena de su exploración (INT-06) si la suya no tiene archivo. */
/** HU-2025 · La imagen con su video encima, si lo tiene; en la captura de video y en las miniaturas, solo la imagen. */
function conMovimiento(img: HTMLImageElement, b: BloqueImagen, ctx: ContextoPantalla): HTMLElement {
  const url = ctx.capasQuietas === true && !ctx.conMovimientos ? undefined : urlMovimiento(b, ctx.urlRecurso);
  if (!url) return img;
  const caja: HTMLElement = h('div', { class: 'ap-mov-caja' }, img);
  const { video, boton } = capaMovimiento(url, ctx.tx, () => caja);
  caja.append(video, boton);
  return caja;
}

function imagenDeExploracion(p: Pantalla, url: ContextoPantalla['urlRecurso']): BloqueImagen | null {
  const x = p.bloques.find((b) => b.tipo === 'interaccion' && b.interaccion.tipo === 'INT-06');
  if (x?.tipo !== 'interaccion') return null;
  const propia = x.interaccion.datos.imagenId;
  if (typeof propia === 'string' && url(propia)) return null;
  return p.bloques.find((b): b is BloqueImagen => b.tipo === 'imagen' && Boolean(url(b.recursoId))) ?? null;
}

const conImagen = (b: BloqueInteraccion, imagen: BloqueImagen): BloqueInteraccion => ({
  ...b, interaccion: { ...b.interaccion, datos: { ...b.interaccion.datos, imagenId: imagen.recursoId, ...(imagen.alt ? { alt: imagen.alt } : {}) } },
});

export function dibujarPantalla(p: Pantalla, ctx: ContextoPantalla): HTMLElement {
  const disposicion = p.disposicion ?? 'idea';
  const fondo = p.fondo ?? 'fondo';
  const oscuro = luminancia(ctx.paleta[fondo]) < 0.35;
  const idTitulo = `${p.id}-encabezado`;
  const texto: Node[] = [];
  const medios: Node[] = [];
  const actividades: Node[] = [];
  let items: HTMLElement | null = null;
  let conTitulo = false;
  // SUP-438 · Con el clip hablado del personaje del cliente (HU-2015), el clip es el personaje: el SVG del kit no se
  // dibuja al lado (se verían dos personajes) y el clip ocupa el lugar principal de la pantalla.
  // ADR-032 · Con el personaje del cliente animado no hay SVG ni clip hablado: va su figura por cuadros.
  const animado = ctx.personajeAnimado ?? null;
  const conClip = !animado && p.bloques.some((b) => b.tipo === 'video' && b.narracionIncluida === true);
  let poseAnimado: string | undefined;
  let bloqueAnimado: string | undefined;
  // ADR-027 · En el modo «personaje del cliente» el SVG no aparece en ninguna pantalla, y la que tiene clip lo pone a
  // pantalla completa con el contenido encima, en la zona libre que eligió el kit.
  const modoCliente = ctx.modoPersonaje?.modo === 'cliente';
  const sinSvg = conClip || modoCliente || Boolean(animado);
  const completa = conClip && modoCliente;
  let fondoClip: HTMLElement | null = null;
  // ADR-028 · Con escena: la imagen a pantalla completa, el contenido en su zona y el narrador parado dentro.
  // SUP-470 · La ilustración de la pantalla como fondo: llega a los cuatro bordes y el texto va en su zona libre de la
  // izquierda. Manda sobre la escena del kit. No en pantallas con actividad o video, ni con el clip a pantalla completa.
  const ilustracion = admiteEscena(p) && !completa && !p.bloques.some((b) => b.tipo === 'interaccion')
    ? p.bloques.find((b): b is BloqueImagen => b.tipo === 'imagen' && b.comoFondo === true && Boolean(ctx.urlRecurso(b.recursoId))) ?? null
    : null;
  const urlEscena = ilustracion ? ctx.urlRecurso(ilustracion.recursoId)
    : ctx.escena && admiteEscena(p) ? (ctx.escena.url ?? (ctx.escena.recursoId ? ctx.urlRecurso(ctx.escena.recursoId) : undefined)) : undefined;
  const escena: EscenaReproductor | null = ilustracion ? { zona: ZONA_ILUSTRACION, personaje: 'derecha' } : urlEscena ? ctx.escena! : null;
  const enEscena: Node[] = [];
  // HU-2025 · El fondo en movimiento va con las mismas reglas que la imagen; su botón queda fuera de la escena, que
  // puede estar oculta para el lector de pantalla.
  const urlVideoFondo = ilustracion && (ctx.capasQuietas !== true || ctx.conMovimientos) ? urlMovimiento(ilustracion, ctx.urlRecurso) : undefined;
  const fondoVivo = urlVideoFondo ? capaMovimiento(urlVideoFondo, ctx.tx, () => cajaEscenario, 'ap-escenario-img') : null;
  let cajaEscenario: HTMLElement | null = null;
  // ADR-036 · Lo que dice el narrador va en un globo junto a él cuando está parado en la escena.
  const globos: HTMLElement[] = [];
  // SUP-485 · Exploración cuya escena no llegó a dibujarse: usa la ilustración de la pantalla, que muestra lo mismo.
  const paraExplorar = imagenDeExploracion(p, ctx.urlRecurso);

  for (const b of p.bloques) {
    if (animado && b.tipo === 'personaje') { poseAnimado = b.pose; bloqueAnimado = b.id; }
    if (animado && b.tipo === 'video' && b.narracionIncluida === true) continue;
    if (sinSvg && b.tipo === 'personaje') continue;
    // HU-0602 · Retoques del editor sobre el elemento (tamaño, color del kit, alineación y animación).
    const aj = <E extends HTMLElement>(el: E): E => aplicarAjuste(el, p.ajustes?.[b.id], b.tipo) as E;
    if (b.tipo !== 'texto' || !sufijo(b).startsWith('item-')) items = null;
    if (b.tipo === 'texto') {
      const contenido = t(b.contenido, ctx.idioma);
      const s = sufijo(b);
      if (b.rol === 'titulo' && !conTitulo) {
        conTitulo = true;
        texto.push(aj(h('h2', { class: 'ap-titulo-pantalla', id: idTitulo, tabindex: '-1', 'data-bloque': b.id }, contenido)));
      } else if (s.startsWith('item-')) {
        if (!items) {
          items = h('ul', { class: 'ap-items' });
          texto.push(items);
        }
        const [cabeza, ...resto] = contenido.split(/:\s(.+)/s);
        items.append(aj(h('li', { 'data-bloque': b.id }, resto.length ? [h('b', {}, `${cabeza}:`), ` ${resto[0]}`] : contenido)));
      } else if (s === 'burbuja') {
        const burbuja = aj(h('p', { class: 'ap-burbuja', 'data-bloque': b.id }, contenido));
        if (escena && !fondoClip && !ctx.globoEnTexto) globos.push(burbuja);
        texto.push(burbuja);
      } else if (s === 'dato-grande') {
        texto.push(aj(h('p', { class: 'ap-dato-grande', 'data-bloque': b.id }, contenido)));
      } else if (b.rol === 'destacado') {
        texto.push(aj(h('p', { class: 'ap-dato', 'data-bloque': b.id }, contenido)));
      } else if (b.rol === 'subtitulo' || b.rol === 'titulo') {
        texto.push(aj(h('p', { class: s === 'numero' ? 'ap-numero-seccion' : 'ap-subtitulo', 'data-bloque': b.id }, contenido)));
      } else {
        texto.push(aj(h('p', { class: 'ap-parrafo', 'data-bloque': b.id }, contenido)));
      }
    } else if (b.tipo === 'personaje') {
      // El SVG va en línea para animar la boca; mientras llega (o si no se puede leer) se ve la silueta.
      const figura = aj(h('figure', { class: `ap-personaje ap-pose-${b.pose ?? 'neutral'} ap-lado-${b.lado ?? 'izquierda'}`, 'aria-hidden': 'true', 'data-bloque': b.id }, silueta()));
      if (ctx.cargarSvg) {
        void ctx.cargarSvg(b.recursoId).then((marcado) => {
          const svg = marcado ? svgEnLinea(marcado, document, { primario: ctx.paleta.primario, secundario: ctx.paleta.secundario, acento: ctx.paleta.acento }) : null;
          if (!svg) return;
          // En reposo hasta que suene la narración: sin esto se verían todas las bocas encimadas.
          mostrarBoca(svg, 'X');
          figura.replaceChildren(svg);
          // HU-1824 · Ya en la figura, para saber si el panel pidió «reducir movimiento».
          posar(svg, figura, p.ajustes?.[b.id], b.pose, ctx.capasQuietas === true);
        }, () => undefined);
      }
      (escena ? enEscena : medios).push(figura);
    } else if (b.tipo === 'imagen') {
      if (b === ilustracion || b === paraExplorar) continue;
      const url = ctx.urlRecurso(b.recursoId);
      const alt = b.decorativa ? '' : t(b.alt, ctx.idioma);
      medios.push(aj(h('figure', { class: 'ap-imagen', 'data-bloque': b.id },
        url ? conMovimiento(h('img', { src: url, alt }), b, ctx) : h('span', { class: 'ap-sin-imagen', role: b.decorativa ? null : 'img', 'aria-label': b.decorativa ? null : alt }, alt || ctx.tx.imagenPendiente))));
    } else if (b.tipo === 'video') {
      let el: HTMLElement;
      if (ctx.video) el = ctx.video(b, p);
      else {
        const url = ctx.urlRecurso(b.recursoId);
        el = h('figure', { class: 'ap-video', 'data-bloque': b.id },
          url ? elementoVideo(b, url, { urlRecurso: ctx.urlRecurso, idioma: ctx.idioma, tx: ctx.tx }) : h('span', { class: 'ap-sin-imagen' }, ctx.tx.videoPendiente));
      }
      // ADR-031 · El clip sobre verde es el presentador: recortado y parado en la escena, como el narrador.
      if (b.croma) (escena ? enEscena : medios).push(presentadorCroma(el, b.croma, ctx.tx));
      else if (completa && b.narracionIncluida && !fondoClip) fondoClip = h('div', { class: 'ap-clip-fondo' }, el);
      else medios.push(el);
    } else if (b.tipo === 'interaccion') {
      actividades.push(h('div', { class: 'ap-actividad', 'data-bloque': b.id, 'data-interaccion': b.interaccion.tipo },
        ctx.revision ? h('span', { class: 'ap-id' }, `${b.interaccion.tipo} · ${b.interaccion.modo}`) : null,
        b.interaccion.instruccion ? instruccion(t(b.interaccion.instruccion, ctx.idioma), p, ctx.idioma) : null,
        ctx.actividad(paraExplorar && b.interaccion.tipo === 'INT-06' ? conImagen(b, paraExplorar) : b, p)));
    }
  }
  // ADR-032 · El personaje animado acompaña a toda pantalla narrada (o con el narrador puesto), salvo las de video.
  if (animado && (bloqueAnimado || p.narracion) && !p.bloques.some((b) => b.tipo === 'video' && b.narracionIncluida !== true)) {
    const lado = escena ? escena.personaje : 'derecha';
    const gesto = gestoDePantalla(p.tipo, actividades.length > 0, poseAnimado);
    // El cuadro «señala» apunta a la derecha de la imagen: solo sirve con el personaje a la izquierda del contenido.
    const figura = figuraAnimada(animado, (c) => c.url ?? (c.recursoId ? ctx.urlRecurso(c.recursoId) : undefined), { gesto: gesto === 'senala' && lado === 'derecha' ? 'neutral' : gesto, lado, ...(bloqueAnimado ? { bloque: bloqueAnimado } : {}) });
    (escena ? enEscena : medios).push(figura);
  }
  if (!conTitulo) texto.unshift(h('h2', { class: 'ap-titulo-pantalla', id: idTitulo, tabindex: '-1' }, t(p.titulo, ctx.idioma)));

  // ADR-031 · El clip recortado tiene su botón: la escena no puede quedar oculta al lector de pantalla.
  // Una ilustración de fondo que informa conserva su descripción para el lector de pantalla.
  const altFondo = ilustracion && !ilustracion.decorativa ? t(ilustracion.alt, ctx.idioma) : '';
  const conPresentadorClip = enEscena.some((n) => n instanceof HTMLElement && n.classList.contains('ap-personaje-clip'));
  const extras = (p.extras ?? []).filter((e) => !(sinSvg && e.tipo === 'personaje'));
  // ADR-028 · La escena del kit reemplaza a las capas decorativas del fondo.
  const conCapas = TIPOS_CON_CAPAS.has(p.tipo) && !escena;
  const quietas = ctx.capasQuietas === true;
  // QA 2026-12-31 · Con escena, los planos de la escena entran y se mueven igual que las capas: la escena llega, el
  // presentador aparece en su lugar y el contenido sube. Antes la escena quedaba fija y todo entraba con un fundido.
  const escenaViva = Boolean(escena) && !fondoClip && !quietas;
  // SUP-456 · La zona del contenido crece hasta un mínimo útil: la de la imagen puede ser muy chica.
  const zona = ilustracion ? ZONA_ILUSTRACION : escena && !fondoClip ? zonaUtil(escena.zona, { presentador: enEscena.length ? escena.personaje : null, actividad: actividades.length > 0 }) : null;
  const seccion = h('section', {
    class: `ap-pantalla ap-d-${disposicion}${oscuro ? ' ap-oscuro' : ''}${medios.length ? ' ap-con-medios' : ''}${conClip ? ' ap-con-clip' : ''}${fondoClip ? ` ap-pantalla-completa ap-zona-${ctx.modoPersonaje?.zona ?? 'izquierda'}` : ''}${ilustracion ? ' ap-fondo-ilustracion' : ''}${escena && !fondoClip ? ` ap-con-escenario ap-escenario-${escena.personaje}${enEscena.length ? ' ap-con-presentador' : ''}${actividades.length ? ' ap-escena-actividad' : ''}` : ''}${conCapas ? ` ap-con-capas${quietas ? ' ap-capas-quietas' : ''}` : ''}${escenaViva ? ' ap-escena-viva' : ''}`,
    style: `--ap-bg:var(--ap-${fondo});--ap-paralaje-fondo:${PARALAJE.fondo}px;--ap-paralaje-medio:${PARALAJE.medio}px${zona ? `;--ap-ez-x:${zona.x}%;--ap-ez-y:${zona.y}%;--ap-ez-ancho:${zona.ancho}%;--ap-ez-alto:${zona.alto}%` : ''}`,
    'data-pantalla': p.id, 'aria-labelledby': idTitulo,
  },
  ctx.revision ? h('span', { class: 'ap-id ap-id-pantalla' }, p.id) : null,
  fondoClip,
  ...(() => {
    // Con presentador, las burbujas salen del texto y van en el globo; sin él, se quedan donde estaban.
    const globo = enEscena.length && globos.length ? h('div', { class: 'ap-escenario-globo' }, globos) : null;
    const cajaMedios = medios.length ? h('div', { class: 'ap-medios' }, medios) : null;
    // ADR-036 · Con actividad en la escena, la imagen es una columna propia al lado de la actividad, no una miniatura.
    const aparte = Boolean(escena) && !fondoClip && actividades.length > 0;
    const contenido = h('div', { class: 'ap-contenido' }, h('div', { class: 'ap-texto' }, globo ? texto.filter((n) => !globos.includes(n as HTMLElement)) : texto), aparte ? null : cajaMedios);
    if (fondoClip) return [h('div', { class: 'ap-capa-contenido' }, contenido, actividades)];
    if (escena) {
      return [
        cajaEscenario = h('div', { class: 'ap-escenario', 'aria-hidden': conPresentadorClip || altFondo ? null : 'true' }, h('img', { class: 'ap-escenario-img', src: urlEscena!, alt: altFondo }), fondoVivo?.video, enEscena.length ? h('div', { class: `ap-escenario-personaje ap-lado-${escena.personaje}` }, enEscena) : null),
        globo,
        h('div', { class: 'ap-escenario-zona' }, contenido, aparte ? cajaMedios : null, actividades),
        fondoVivo?.boton ?? null,
      ];
    }
    return [contenido, ...actividades];
  })(),
  extras.length ? h('div', { class: 'ap-extras' }, extras.map((e) => dibujarExtra(e, p, ctx))) : null);
  if (conCapas) seccion.prepend(capasEscena(seccion, quietas));
  if (escenaViva) seguirPuntero(seccion);
  return seccion;
}
