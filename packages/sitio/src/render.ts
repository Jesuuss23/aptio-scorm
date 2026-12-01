/**
 * HU-1508 · Sitio público rápido y accesible (REQ-109, CP-120, DA-08). Arma el HTML estático de cada página de una
 * versión del sitio con `react-dom/server`: documento HTML5 completo, CSS en línea, fuentes propias, sin JavaScript
 * (el menú de celular es un `<details>` nativo). Lo que se dibuja sale de `paginaServida`, así en producción nunca hay
 * un dato ficticio (RN-16-3). Todo texto pasa por React, que lo escapa (RN-16-7).
 */
import { createElement as h, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COLECCION_DE_BLOQUE } from '@aptio/schema/sitio-contenido';
import type { EntornoSitio } from '@aptio/schema/sitio-ficticios';
import type { EnlacePublico, NavegacionPublica } from '@aptio/schema/sitio-navegacion';
import { enlaceWhatsapp, NOMBRE_POR_DEFECTO, type SitioPublicado } from '@aptio/schema/sitio-ajustes';
import type { SectorPublicado } from '@aptio/schema/sitio-sectores';
import { type ArticuloPublico, type BlogPublico, categoriaInicial, ULTIMOS_BLOG } from '@aptio/schema/sitio-blog';
import { rutaServida, tituloDePagina } from '@aptio/schema/sitio-seo';
import { robotsDeRastreadores } from '@aptio/schema/sitio-seo-ia';
import { alternasDe, BLOQUES_DE_PLANES, type Instantanea, navegacionDe, type PaginaServida, paginaServida, type PlanesInstantanea } from '@aptio/schema/sitio-versiones';
import { CSS_SITIO, fuentesCss } from './estilos.js';
import { CARPETA_FUENTES, fuentes } from './fuentes.js';
import { type Idioma, INTERFAZ, TEXTOS } from './textos.js';
import { CAMPO_TRAMPA, LIMITES_LEAD, PARAMETROS_UTM } from '@aptio/schema/leads';
import { ARCHIVO_CAPTACION, RUTA_GRACIAS, RUTA_LEAD, SCRIPT_CAPTACION, TIPO_FORMULARIO } from './captacion.js';
import { ARCHIVO_POPUPS, SCRIPT_POPUPS } from './popups.js';
import { ARCHIVO_CHAT, SCRIPT_CHAT } from './chat.js';
import { ARCHIVO_VISITA, SCRIPT_VISITA } from './visitas.js';
import { ANCLA_COOKIES, ARCHIVO_COOKIES, ARCHIVO_COOKIES_JSON, atributosCookies, SCRIPT_COOKIES, TEXTOS_COOKIES } from './cookies.js';
import { ARCHIVO_AGENDA, CSS_AGENDA, RUTA_CITA, SCRIPT_AGENDA, TEXTOS_AGENDA } from './agenda.js';
import { ARCHIVO_CHECKOUT, CSS_PAGO, RUTA_PAGO_SITIO, SCRIPT_CHECKOUT, TEXTOS_PAGO } from './pago.js';
import { CSS_PLANES, SeccionPlanes } from './planes.js';

export interface OpcionesRender {
  entorno: EntornoSitio;
  /** Dominio público para canonical y sitemap, sin barra final: `https://aptioscorm.com`. */
  sitioUrl: string;
  /** Prefijo de las rutas dentro del HTML: `/s` si lo sirve la API, `''` si va en la raíz detrás de la CDN. */
  base: string;
  /** Año del pie (por defecto, el actual). */
  anio?: number;
  /**
   * HU-1511 · La copia del blog de WordPress que se ve ahora (RN-16-8). No entra en la versión: se suma en cada render,
   * así un artículo nuevo sale con la siguiente sincronización (CP-154). Sin ella, no hay sección Blog ni «Últimos artículos».
   */
  blog?: BlogPublico | null;
}

/** HU-1511 · Carpeta pública de las imágenes destacadas copiadas del blog (`sitio/blog/` en el bucket). */
export const CARPETA_BLOG = '_blog';

/** HU-1509 · Carpeta pública del logo y el favicon (`sitio/marca/` en el bucket). */
export const CARPETA_MARCA = '_marca';

/** HU-1509 · Nombre, logo, favicon y WhatsApp de la versión; las versiones anteriores a los ajustes usan la marca de siempre. */
export interface Marca { nombre: string; logo: SitioPublicado['logo']; favicon: SitioPublicado['favicon']; whatsapp: SitioPublicado['whatsapp'] }
export const marcaDe = (inst: Pick<Instantanea, 'sitio'> | null | undefined): Marca => ({
  nombre: inst?.sitio?.nombre ?? NOMBRE_POR_DEFECTO, logo: inst?.sitio?.logo ?? null, favicon: inst?.sitio?.favicon ?? null, whatsapp: inst?.sitio?.whatsapp ?? null,
});

/** HU-1509 · El dominio guardado en los ajustes de la versión manda sobre `SITIO_URL` para canonical, sitemap y robots. */
export function conDominio(inst: Pick<Instantanea, 'sitio'> | null | undefined, op: OpcionesRender): OpcionesRender {
  return inst?.sitio?.dominio ? { ...op, sitioUrl: `https://${inst.sitio.dominio}` } : op;
}

type Elemento = NonNullable<PaginaServida['bloques'][number]['elementos']>[number];
const idiomaDe = (i: string): Idioma => (i === 'en' ? 'en' : 'es');
const sinBarra = (u: string) => u.replace(/\/+$/, '');
const texto = (e: Elemento, campo: string): string => {
  const v = e.datos[campo];
  return typeof v === 'string' || typeof v === 'number' ? String(v) : '';
};

/** La ruta pública de una página: las de inglés van bajo `/en` (`/en` para el inicio). */
export const rutaPublica = rutaServida;

/** El objeto del bucket de una ruta pública: `/` → `index.html`, `/en/precios` → `en/precios/index.html`. */
export function archivoDeRuta(rutaPublicaPedida: string): string {
  const limpia = rutaPublicaPedida.replace(/^\/+|\/+$/g, '');
  return limpia ? `${limpia}/index.html` : 'index.html';
}

/** Un enlace del menú o del pie dentro del sitio: las rutas internas llevan la base; los externos van tal cual. */
function hrefDe(ruta: string, base: string): string {
  return ruta.startsWith('https://') ? ruta : `${base}${ruta}`;
}

function Enlace({ e, base, actual }: { e: EnlacePublico; base: string; actual?: string }) {
  return e.externo
    ? h('a', { href: e.ruta, target: '_blank', rel: 'noopener' }, e.texto)
    : h('a', { href: hrefDe(e.ruta, base), ...(actual && e.ruta === actual ? { 'aria-current': 'page' } : {}) }, e.texto);
}

const LOGO = h('span', { className: 'logo', 'aria-hidden': 'true' },
  h('svg', { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: '#fff', strokeWidth: 2.4, strokeLinecap: 'round' },
    h('path', { d: 'M6 6l12 12M18 6L6 18' }), h('circle', { cx: 6, cy: 6, r: 2.2, fill: '#fff' }), h('circle', { cx: 18, cy: 18, r: 2.2, fill: '#fff' })));

function Marcador({ marca, base }: { marca: Marca; base: string }) {
  const logo = marca.logo ? h('img', { className: 'logo-img', src: `${base}/${CARPETA_MARCA}/${marca.logo.archivo}`, alt: '', width: 32, height: 32 }) : LOGO;
  return h(Fragment, null, logo, marca.nombre === NOMBRE_POR_DEFECTO ? h('span', null, 'Aptio ', h('b', null, 'SCORM')) : h('span', null, marca.nombre));
}

/** HU-1510 · Adónde lleva el selector ES · EN de una página (CP-122), o null si no se muestra. */
export interface SelectorIdioma { actual: Idioma; destino: Idioma; ruta: string }

/**
 * El selector sale si está activo en los ajustes publicados y el inicio del otro idioma está publicado. Lleva a la misma
 * página en el otro idioma si está publicada; si no (borrador, programada o inexistente), al inicio de ese idioma.
 */
export function selectorDe(inst: Pick<Instantanea, 'paginas' | 'sitio'>, ruta: string, idioma: string): SelectorIdioma | null {
  if (inst.sitio?.mostrarSelectorIdioma === false) return null;
  const actual = idiomaDe(idioma);
  const destino: Idioma = actual === 'en' ? 'es' : 'en';
  const publicada = (r: string) => inst.paginas.some((p) => p.ruta === r && p.idioma === destino);
  if (!publicada('/')) return null;
  return { actual, destino, ruta: rutaPublica(publicada(ruta) ? ruta : '/', destino) };
}

/** El selector sin JavaScript: el idioma actual marcado y un enlace al otro, con su nombre para el lector de pantalla. */
function Idiomas({ s, base, clase }: { s: SelectorIdioma; base: string; clase: string }) {
  const sigla = (i: Idioma) => i.toUpperCase();
  return h('nav', { className: `idiomas ${clase}`, 'aria-label': INTERFAZ[s.actual].idioma },
    h('span', { className: 'actual', 'aria-current': 'true', lang: s.actual }, sigla(s.actual), h('span', { className: 'sr' }, ` (${INTERFAZ[s.actual].nombreIdioma})`)),
    h('span', { 'aria-hidden': 'true' }, '·'),
    h('a', { href: `${base}${s.ruta}`, hrefLang: s.destino, lang: s.destino }, sigla(s.destino), h('span', { className: 'sr' }, ` (${INTERFAZ[s.destino].nombreIdioma})`)));
}

/** El ingreso de la aplicación (misma web, otra ruta que el sitio). */
export const RUTA_INGRESO = '/ingresar';
/** La página del agendador; con ella publicada, la cabecera lleva el botón «Agendar demo». */
export const RUTA_DEMO = '/agendar-demo';
/** ¿Está publicada la página de la demo en ese idioma? */
export const hayDemo = (inst: Pick<Instantanea, 'paginas'> | null | undefined, idioma: string): boolean => !!inst?.paginas.some((p) => p.ruta === RUTA_DEMO && p.idioma === idioma);

function Cabecera({ menu, base, idioma, actual, marca, selector, demo }: { menu: EnlacePublico[]; base: string; idioma: Idioma; actual: string; marca: Marca; selector: SelectorIdioma | null; demo: string | null }) {
  const t = INTERFAZ[idioma];
  const lista = () => h('ul', null, menu.map((e) => h('li', { key: e.ruta + e.texto }, h(Enlace, { e, base, actual }))));
  return h('header', { className: 'shead' },
    h('div', { className: 'in' },
      h('a', { className: 'wm', href: `${base}${idioma === 'en' ? '/en' : '/'}` }, h(Marcador, { marca, base })),
      menu.length ? h('nav', { className: 'nav-escritorio', 'aria-label': t.principal }, lista()) : null,
      selector ? h(Idiomas, { s: selector, base, clase: 'idiomas-escritorio' }) : null,
      // La aplicación vive en el mismo dominio: «Ingresar» va a su ingreso, fuera del prefijo del sitio.
      h('a', { className: 'btn ingresar', href: RUTA_INGRESO }, t.ingresar),
      // Como la referencia: «Agendar demo» siempre a mano, si esa página está publicada y no es la que se está viendo.
      demo && actual !== RUTA_DEMO ? h('a', { className: 'btn primary demo', href: `${base}${rutaPublica(RUTA_DEMO, idioma)}` }, t.agendarDemo) : null,
      menu.length || selector ? h('details', { className: 'menu-celular' },
        h('summary', null, t.menu),
        h('div', { className: 'nav-celular' },
          menu.length ? h('nav', { 'aria-label': `${t.principal} (${t.menu.toLowerCase()})` }, lista()) : null,
          selector ? h(Idiomas, { s: selector, base, clase: 'idiomas-celular' }) : null)) : null));
}

/** HU-1514 · Una landing publicada, para el bloque «Sectores» y la columna del pie. */
export interface LandingPublica { nombre: string; ruta: string; titulo: string }

/** Las landings de sector de la versión en un idioma, por nombre (solo están las publicadas: CP-158). */
export function landingsDe(inst: Pick<Instantanea, 'paginas'>, idioma: string): LandingPublica[] {
  return inst.paginas.filter((p) => p.idioma === idioma && p.sector)
    .map((p) => ({ nombre: p.sector!.nombre, ruta: rutaPublica(p.ruta, p.idioma), titulo: p.sector!.portada.titulo }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function Pie({ pie, base, idioma, anio, nombre, landings, ultimos, cookies = false }: { pie: NavegacionPublica['pie']; base: string; idioma: Idioma; anio: number; nombre: string; landings: LandingPublica[]; ultimos: ArticuloPublico[]; cookies?: boolean }) {
  const t = INTERFAZ[idioma];
  const T = TEXTOS[idioma];
  return h('footer', { className: 'sfoot', 'aria-label': t.pie },
    h('div', { className: 'in' },
      h('div', { className: 'cols' },
        h('div', null, h('p', { className: 'flogo' }, nombre), h('p', { style: { marginTop: 12 } }, T.PIE.marca)),
        pie.map((c) => h('div', { key: c.titulo },
          h('h2', null, c.ruta ? h(Enlace, { e: { texto: c.titulo, ruta: c.ruta, externo: c.externo ?? false }, base }) : c.titulo),
          h('ul', null, c.enlaces.map((e) => h('li', { key: e.ruta + e.texto }, h(Enlace, { e, base })))))),
        landings.length ? h('div', null, h('h2', null, T.SECCIONES.sectores.etiqueta),
          h('ul', null, landings.map((l) => h('li', { key: l.ruta }, h('a', { href: `${base}${l.ruta}` }, l.nombre))))) : null,
        // HU-1511 · CP-155: solo artículos visibles de categorías visibles.
        ultimos.length ? h('div', null, h('h2', null, T.SECCIONES.blog.ultimos),
          h('ul', null, ultimos.map((a) => h('li', { key: a.id }, h('a', { href: a.enlace }, a.titulo))))) : null),
      h('p', { className: 'bottom' }, `© ${anio} ${nombre}. ${t.derechos}`,
        // HU-1606 · Reabre las preferencias de cookies (lo atiende `_cookies.js`); solo si la versión tiene etiquetas.
        cookies ? h(Fragment, null, ' · ', h('a', { href: ANCLA_COOKIES }, TEXTOS_COOKIES[idioma].pie)) : null)));
}

const ANA = h('svg', { viewBox: '0 0 72 96', role: 'img', 'aria-label': 'Ana, la presentadora' },
  h('rect', { x: 16, y: 52, width: 40, height: 44, rx: 12, fill: '#004ECC' }), h('rect', { x: 31, y: 52, width: 10, height: 16, fill: '#FF6B35' }),
  h('path', { d: 'M18 58L12 82', stroke: '#004ECC', strokeWidth: 7, strokeLinecap: 'round' }), h('circle', { cx: 12, cy: 82, r: 3.6, fill: '#C68B62' }),
  h('path', { d: 'M54 58L66 46', stroke: '#004ECC', strokeWidth: 7, strokeLinecap: 'round' }), h('circle', { cx: 66, cy: 46, r: 3.6, fill: '#C68B62' }),
  h('circle', { cx: 36, cy: 38, r: 17, fill: '#C68B62' }), h('path', { d: 'M18 30a18 16 0 0 1 36 0z', fill: '#FF6B35' }),
  h('rect', { x: 15, y: 28, width: 42, height: 5, rx: 2.5, fill: '#FF6B35' }),
  h('circle', { cx: 29, cy: 37, r: 2, fill: '#102033' }), h('circle', { cx: 43, cy: 37, r: 2, fill: '#102033' }),
  h('ellipse', { cx: 36, cy: 46.5, rx: 6, ry: 4.8, fill: '#7A2E1F' }));

/** Encabezado de sección (etiqueta, título h2 y bajada), como `sh()` del prototipo. */
function Encabezado({ etiqueta, titulo, bajada, id }: { etiqueta?: string; titulo: string; bajada?: string; id: string }) {
  return h('div', { className: 'sh' }, etiqueta ? h('span', { className: 'tagp' }, etiqueta) : null, h('h2', { id }, titulo), bajada ? h('p', null, bajada) : null);
}

interface Contexto { base: string; idioma: Idioma; entorno: EntornoSitio; titulo: string; nivelPortada: 'h1' | 'h2'; clave: string; sector?: SectorPublicado | undefined; landings: LandingPublica[]; blog?: BlogPublico | null | undefined; ruta: string; privacidad: boolean; whatsapp?: Marca['whatsapp']; planes?: PlanesInstantanea | undefined }

const fechaBlog = (iso: string, idioma: Idioma) => new Date(iso).toLocaleDateString(idioma === 'en' ? 'en-US' : 'es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' });

function TarjetaBlog({ a, blog, base, idioma }: { a: ArticuloPublico; blog: BlogPublico; base: string; idioma: Idioma }) {
  const T = TEXTOS[idioma].SECCIONES.blog;
  const nombres = a.categorias.map((slug) => blog.categorias.find((c) => c.slug === slug)?.nombre).filter(Boolean).join(' · ');
  return h('li', null, h('article', { className: 'bcard' },
    a.imagen ? h('img', { src: `${base}/${CARPETA_BLOG}/${a.imagen.archivo}`, alt: '', loading: 'lazy', decoding: 'async', ...(a.imagen.ancho && a.imagen.alto ? { width: a.imagen.ancho, height: a.imagen.alto } : {}) }) : null,
    h('div', { className: 'cuerpo' },
      nombres ? h('p', { className: 'bcat' }, nombres) : null,
      h('h3', null, h('a', { href: a.enlace }, a.titulo)),
      a.extracto ? h('p', null, a.extracto) : null,
      h('p', { className: 'bmeta' }, a.autor ? `${T.por} ${a.autor} · ` : '', h('time', { dateTime: a.fecha }, fechaBlog(a.fecha, idioma))))));
}

/**
 * HU-1511 · CP-123 · Sección Blog con filtro por categoría sin JavaScript: un botón de radio por filtro (Todas y cada
 * categoría visible con su número de artículos) y una lista por filtro con hasta `porPagina` artículos; el CSS de la
 * página (`cssBlog`) muestra la lista del radio marcado. En una landing empieza en su categoría inicial (CP-159).
 */
function SeccionBlog({ blog, c, id }: { blog: BlogPublico; c: Contexto; id: string }) {
  const T = TEXTOS[c.idioma].SECCIONES.blog;
  const inicial = categoriaInicial(blog, c.sector?.blogCategoria) ?? 'todas';
  const filtros = [{ slug: 'todas', nombre: T.todas, cantidad: blog.articulos.length }, ...blog.categorias];
  const nombre = `blog-${c.clave}`;
  const idFiltro = (slug: string) => `bf-${c.clave}-${slug}`;
  const conFiltros = blog.categorias.length > 0;
  return h('section', { className: 'bg-ice', id: 'blog', 'aria-labelledby': id }, h('div', { className: 'in' },
    h(Encabezado, { id, etiqueta: T.etiqueta, titulo: T.titulo, bajada: T.texto }),
    h('div', { className: 'blog-filtro', role: conFiltros ? 'group' : undefined, 'aria-label': conFiltros ? T.filtrar : undefined },
      conFiltros ? filtros.map((f) => h('input', { key: f.slug, type: 'radio', className: `bf bf-${f.slug}`, id: idFiltro(f.slug), name: nombre, value: f.slug, defaultChecked: f.slug === inicial })) : null,
      conFiltros ? h('ul', { className: 'filtros' }, filtros.map((f) => h('li', { key: f.slug },
        h('label', { htmlFor: idFiltro(f.slug), className: `e-${f.slug}` }, f.nombre, ' ', h('span', { className: 'n' }, `(${f.cantidad})`),
          h('span', { className: 'sr' }, ` ${f.cantidad === 1 ? T.articulo : T.articulos}`))))) : null,
      h('div', { className: 'listas' }, filtros.filter((f) => conFiltros || f.slug === 'todas').map((f) => {
        const lista = (f.slug === 'todas' ? blog.articulos : blog.articulos.filter((a) => a.categorias.includes(f.slug))).slice(0, blog.porPagina);
        return h('ul', { key: f.slug, className: `lista l-${f.slug}`, 'aria-label': f.nombre }, lista.map((a) => h(TarjetaBlog, { key: a.id, a, blog, base: c.base, idioma: c.idioma })));
      }))),
    blog.url ? h('p', { className: 'blog-todos' }, h('a', { className: 'btn', href: blog.url }, T.verTodos)) : null));
}

/** El CSS del filtro del blog para las categorías de la copia: muestra la lista del radio marcado y resalta su etiqueta. */
export function cssBlog(blog: BlogPublico | null | undefined): string {
  if (!blog?.articulos.length) return '';
  const slugs = ['todas', ...blog.categorias.map((c) => c.slug)];
  const sel = (f: (s: string) => string) => slugs.map(f).join(',');
  if (slugs.length === 1) return '.blog-filtro .l-todas{display:grid}';
  return `${sel((s) => `.bf-${s}:checked~.listas .l-${s}`)}{display:grid}`
    + `${sel((s) => `.bf-${s}:checked~.filtros .e-${s}`)}{background:var(--b700);border-color:var(--b700);color:#fff}`
    + `${sel((s) => `.bf-${s}:checked~.filtros .e-${s} .n`)}{color:#fff}`
    + `${sel((s) => `.bf-${s}:focus-visible~.filtros .e-${s}`)}{outline:3px solid var(--orange);outline-offset:2px}`;
}

const Fic = ({ e, idioma }: { e: Elemento; idioma: Idioma }) => (e.ficticio ? h('span', { className: 'fic' }, INTERFAZ[idioma].ficticio) : null);

function bloque(tipo: string, elementos: Elemento[] | undefined, c: Contexto): ReactNode {
  const els = elementos ?? [];
  const T = TEXTOS[c.idioma];
  const ruta = (r: string) => `${c.base}${rutaPublica(r, c.idioma)}`;
  const id = `b-${c.clave}`;
  if (COLECCION_DE_BLOQUE[tipo] && els.length === 0) return null;
  switch (tipo) {
    case 'hero': {
      // HU-1514 · En una landing, la portada propia y el nombre del sector como etiqueta.
      const portada = c.sector ? { etiqueta: c.sector.nombre, titulo: c.sector.portada.titulo, texto: c.sector.portada.texto } : T.HERO;
      const titulo = h(c.nivelPortada, null, portada.titulo);
      return h('section', { className: 'hero', 'aria-label': portada.titulo },
        h('div', { className: 'in' },
          h('span', { className: 'tagp' }, portada.etiqueta), titulo, h('p', { className: 'lead' }, portada.texto),
          h('p', { className: 'facts' }, `${T.HERO.vinetas.join(', ')}.`),
          h('div', { className: 'cta-fila' },
            h('a', { className: 'btn primary', href: ruta(T.HERO.cta1.ruta) }, T.HERO.cta1.texto),
            h('a', { className: 'btn', href: ruta(T.HERO.cta2.ruta) }, T.HERO.cta2.texto)),
          h('figure', { className: 'shot' },
            h('div', { className: 'stage' },
              h('div', { className: 'bar5' }, h('b', null, T.HERO.captura.archivo), h('span', null, T.HERO.captura.formato), h('span', null, T.HERO.captura.etiqueta)),
              h('div', { className: 'scene' }, h('div', null, ANA), h('div', { className: 'slide' }, h('b', null, T.HERO.captura.titulo), h('p', null, T.HERO.captura.texto))),
              h('p', { className: 'subs' }, T.HERO.captura.subtitulo)),
            h('figcaption', null, T.HERO.captura.pie))));
    }
    case 'fhero':
      return h('section', { className: 'hero fhero', 'aria-label': T.FHERO.titulo },
        h('div', { className: 'in' },
          h('p', { className: 'crumb-s' }, h('a', { href: `${c.base}${c.idioma === 'en' ? '/en' : '/'}` }, INTERFAZ[c.idioma].inicio), ` / ${c.titulo}`),
          h('span', { className: 'tagp' }, T.FHERO.etiqueta), h(c.nivelPortada, null, T.FHERO.titulo), h('p', { className: 'lead' }, T.FHERO.texto),
          h('div', { className: 'cta-fila', style: { justifyContent: 'flex-start' } }, h('a', { className: 'btn primary', href: ruta(T.HERO.cta1.ruta) }, T.HERO.cta1.texto))));
    case 'confianza':
      if (c.entorno === 'produccion') return null;
      return h('section', { style: { padding: '0 0 32px' } }, h('div', { className: 'in' },
        h('p', { className: 'proof' }, h('b', null, T.CONFIANZA.puntaje), ` ${T.CONFIANZA.texto}`, h('span', { className: 'fic' }, INTERFAZ[c.idioma].ficticio))));
    case 'metricas':
      return h('section', { style: { padding: '0 0 40px' }, 'aria-label': c.idioma === 'en' ? 'Key figures' : 'Cifras' }, h('div', { className: 'in' },
        h('ul', { className: 'statrow' }, els.map((e, i) => h('li', { key: i, className: 'stat' }, h('b', null, texto(e, 'valor')), h('span', null, texto(e, 'etiqueta'), h(Fic, { e, idioma: c.idioma })))))));
    case 'logos':
      return h('section', { style: { padding: '32px 0 64px' }, 'aria-label': T.SECCIONES.logos }, h('div', { className: 'in' },
        h('p', { className: 'logos-t' }, T.SECCIONES.logos),
        h('ul', { className: 'logos' }, els.map((e, i) => h('li', { key: i }, texto(e, 'nombre'), h(Fic, { e, idioma: c.idioma }))))));
    case 'pasos':
      return h('section', { className: 'bg-ice', 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, etiqueta: T.SECCIONES.pasos.etiqueta, titulo: T.SECCIONES.pasos.titulo, bajada: T.SECCIONES.pasos.texto }),
        h('ol', { className: 'cards3' }, els.map((e, i) => h('li', { key: i, className: `pcard${i === 1 ? ' ia' : ''}` },
          h('span', { className: 'n', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
          h('h3', null, texto(e, 'titulo'), h(Fic, { e, idioma: c.idioma })), h('p', null, texto(e, 'texto')))))));
    case 'funcionalidades':
      return h('section', { 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, etiqueta: T.SECCIONES.funcionalidades.etiqueta, titulo: T.SECCIONES.funcionalidades.titulo }),
        h('ul', { className: 'fcards' }, els.map((e, i) => {
          const vinetas = texto(e, 'vinetas').split('\n').map((v) => v.trim()).filter(Boolean);
          return h('li', { key: i, className: 'fcard' },
            h('span', { className: 'ic' }, texto(e, 'etiqueta')), h('h3', null, texto(e, 'titulo'), h(Fic, { e, idioma: c.idioma })), h('p', null, texto(e, 'texto')),
            vinetas.length ? h('ul', null, vinetas.map((v, j) => h('li', { key: j }, v))) : null);
        }))));
    case 'lms':
      return h('section', { className: 'bg-ice2', 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, etiqueta: T.SECCIONES.lms.etiqueta, titulo: T.SECCIONES.lms.titulo, bajada: T.SECCIONES.lms.texto }),
        h('ul', { className: 'lmscards' }, els.map((e, i) => h('li', { key: i }, h('b', null, texto(e, 'nombre'), h(Fic, { e, idioma: c.idioma })), texto(e, 'nota') ? h('span', null, texto(e, 'nota')) : null)))));
    case 'testimonios':
      return h('section', { className: 'bg-ice', id: 'testimonios', 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, etiqueta: T.SECCIONES.testimonios.etiqueta, titulo: T.SECCIONES.testimonios.titulo }),
        h('ul', { className: 'tcards' }, els.map((e, i) => h('li', { key: i }, h('figure', { className: 'tcard' },
          h('blockquote', null, h('p', null, texto(e, 'texto'))),
          h('figcaption', null, h('b', null, texto(e, 'nombre'), h(Fic, { e, idioma: c.idioma })), `${texto(e, 'cargo')}, ${texto(e, 'empresa')}`)))))));
    case 'faq':
      return h('section', { id: 'faq', 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, titulo: T.SECCIONES.faq.titulo, bajada: T.SECCIONES.faq.texto }),
        h('div', { className: 'faq' }, els.map((e, i) => h('details', { key: i },
          h('summary', null, texto(e, 'pregunta'), h(Fic, { e, idioma: c.idioma })), h('p', null, texto(e, 'respuesta')))))));
    case 'cta':
      return h('section', { style: { paddingTop: 24 }, 'aria-labelledby': id }, h('div', { className: 'in' },
        h('div', { className: 'ctabox' },
          h('span', { className: 'tagp' }, T.CTA.etiqueta), h('h2', { id }, T.CTA.titulo), h('p', null, T.CTA.texto),
          h('div', { className: 'cta-fila' },
            h('a', { className: 'btn primary', href: ruta(T.HERO.cta1.ruta) }, T.HERO.cta1.texto),
            h('a', { className: 'btn', href: ruta(T.HERO.cta2.ruta) }, T.HERO.cta2.texto)))));
    case 'comparacion':
      return h('section', { className: 'bg-ice', 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, etiqueta: T.COMPARACION.etiqueta, titulo: T.COMPARACION.titulo }),
        h('div', { className: 'vs2' },
          h('div', { className: 'old' }, h('h3', null, T.COMPARACION.antes.titulo), h('ul', null, T.COMPARACION.antes.puntos.map((p) => h('li', { key: p }, p)))),
          h('div', { className: 'new' }, h('h3', null, T.COMPARACION.ahora.titulo), h('ul', null, T.COMPARACION.ahora.puntos.map((p) => h('li', { key: p }, p)))))));
    case 'sectores':
      // HU-1514 · Las landings publicadas del mismo idioma; sin ninguna, el bloque no sale (CP-158).
      if (!c.landings.length) return null;
      return h('section', { id: 'sectores', 'aria-labelledby': id }, h('div', { className: 'in' },
        h(Encabezado, { id, etiqueta: T.SECCIONES.sectores.etiqueta, titulo: T.SECCIONES.sectores.titulo }),
        h('ul', { className: 'fcards' }, c.landings.map((l) => h('li', { key: l.ruta },
          h('a', { className: 'fcard sector', href: `${c.base}${l.ruta}` },
            h('h3', null, l.nombre), h('p', null, l.titulo), h('span', { className: 'more' }, T.SECCIONES.sectores.verSolucion)))))));
    case 'bloglista':
      // HU-1511 · Sin copia del blog o sin artículos visibles, el bloque no sale.
      if (!c.blog?.articulos.length) return null;
      return h(SeccionBlog, { blog: c.blog, c, id });
    case TIPO_FORMULARIO:
      return h(FormularioContacto, { c, id });
    case 'agendador':
      return h(Agendador, { c, id });
    case 'planes':
    case 'precios':
      // HU-1702 · Desde los planes de la versión publicada (CP-141); los ocultos no están (CP-142).
      return h(SeccionPlanes, { planes: c.planes, o: { base: c.base, idioma: c.idioma, entorno: c.entorno, id, ruta, completo: tipo === 'precios' } });
    default:
      // La tabla comparativa y las preguntas de facturación no salen todavía (HU-1702, SUP-282).
      return null;
  }
}

/**
 * HU-1601 · El formulario de contacto (RN-17-1). Es un formulario HTML normal: se envía sin JavaScript a
 * `POST {base}/_lead`. Lleva la casilla obligatoria de consentimiento (Ley 29733), un campo trampa que las personas no
 * ven y los campos ocultos de atribución, que el script de captación llena con la primera visita de la sesión.
 */
function FormularioContacto({ c, id }: { c: Contexto; id: string }) {
  const T = TEXTOS[c.idioma].FORMULARIO;
  return h('section', { id: 'contacto', className: 'bg-ice', 'aria-labelledby': id }, h('div', { className: 'in' },
    h(Encabezado, { id, etiqueta: T.etiqueta, titulo: T.titulo, bajada: T.texto }),
    h(CamposContacto, { c, id })));
}

/** Los campos del formulario de contacto (también van dentro del agendador cuando no hay JavaScript). */
function CamposContacto({ c, id }: { c: Contexto; id: string }) {
  const T = TEXTOS[c.idioma].FORMULARIO;
  const campo = (n: string) => `${id}-${n}`;
  return h('form', { className: 'fcontacto', method: 'post', action: `${c.base}/${RUTA_LEAD}`, 'data-captacion': '' },
      h('div', { className: 'fc-dos' },
        h('p', null, h('label', { htmlFor: campo('nombre') }, T.nombre), h('input', { id: campo('nombre'), name: 'nombre', type: 'text', required: true, maxLength: LIMITES_LEAD.nombre, autoComplete: 'name' })),
        h('p', null, h('label', { htmlFor: campo('correo') }, T.correo), h('input', { id: campo('correo'), name: 'correo', type: 'email', required: true, maxLength: LIMITES_LEAD.correo, autoComplete: 'email' }))),
      h('p', null, h('label', { htmlFor: campo('empresa') }, T.empresa), h('input', { id: campo('empresa'), name: 'empresa', type: 'text', maxLength: LIMITES_LEAD.empresa, autoComplete: 'organization' })),
      h('p', null, h('label', { htmlFor: campo('mensaje') }, T.mensaje), h('textarea', { id: campo('mensaje'), name: 'mensaje', rows: 4, maxLength: LIMITES_LEAD.mensaje })),
      h('p', { className: 'fc-trampa', 'aria-hidden': 'true' }, h('label', { htmlFor: campo('web') }, T.trampa), h('input', { id: campo('web'), name: CAMPO_TRAMPA, type: 'text', tabIndex: -1, autoComplete: 'off' })),
      h('p', { className: 'fc-acepto' },
        h('input', { id: campo('acepto'), name: 'consentimiento', type: 'checkbox', value: 'on', required: true }),
        h('label', { htmlFor: campo('acepto') }, T.consentimiento, c.privacidad ? h(Fragment, null, ' ', h('a', { href: `${c.base}${rutaPublica('/privacidad', c.idioma)}` }, T.privacidad)) : null)),
      h('input', { type: 'hidden', name: 'via', value: 'formulario' }),
      h('input', { type: 'hidden', name: 'idioma', value: c.idioma }),
      h('input', { type: 'hidden', name: 'paginaFormulario', value: c.ruta }),
      h('input', { type: 'hidden', name: 'paginaEntrada', value: '' }),
      h('input', { type: 'hidden', name: 'referente', value: '' }),
      PARAMETROS_UTM.map((u) => h('input', { key: u, type: 'hidden', name: u, value: '' })),
      h('p', null, h('button', { className: 'btn primary', type: 'submit' }, T.enviar)));
}

/**
 * HU-1605 · El agendador (REQ-078, RN-17-5). Los horarios son en vivo: el script `_agenda.js` llena el contenedor, que
 * reserva su alto para que la página no se mueva al cargar (CLS 0). Sin JavaScript, el `<noscript>` ofrece el
 * formulario de contacto y el WhatsApp de los ajustes.
 */
function Agendador({ c, id }: { c: Contexto; id: string }) {
  const T = TEXTOS_AGENDA[c.idioma];
  return h('section', { id: 'agendar', 'aria-labelledby': id }, h('div', { className: 'in book' },
    h('div', null,
      h('span', { className: 'tagp' }, T.etiqueta),
      h('h2', { id }, T.titulo),
      h('p', { className: 'lead' }, T.texto),
      h('ul', { className: 'puntos' }, T.puntos.map((p) => h('li', { key: p }, p)))),
    h('div', { className: 'booker', 'data-agenda': '', 'data-base': c.base, 'aria-live': 'polite', 'aria-busy': 'true' },
      h('p', { className: 'ag-zona ag-cargando' }, T.cargando),
      h('noscript', null,
        h('p', null, T.sinJs),
        c.whatsapp ? h('p', null, h('a', { href: enlaceWhatsapp(c.whatsapp), target: '_blank', rel: 'noopener' }, T.whatsapp)) : null,
        h(CamposContacto, { c, id: `${id}-c` })))));
}

/** HU-1601 · Estilos del formulario; solo van en las páginas que lo tienen. */
export const CSS_FORMULARIO = [
  '.fcontacto{max-width:640px;margin:32px auto 0;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:24px;display:grid;gap:16px}',
  '.fcontacto p{margin:0}',
  '.fc-dos{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}',
  '.fcontacto label{display:block;font-family:var(--f-ui);font-size:14px;font-weight:700;margin-bottom:6px}',
  '.fcontacto input[type=text],.fcontacto input[type=email],.fcontacto textarea{width:100%;font:inherit;font-size:16px;color:var(--ink);background:#fff;border:1px solid #64748B;border-radius:8px;padding:10px 12px}',
  '.fcontacto textarea{resize:vertical;min-height:112px}',
  '.fcontacto input:focus-visible,.fcontacto textarea:focus-visible,.fcontacto button:focus-visible{outline:3px solid var(--b700);outline-offset:2px}',
  '.fc-acepto{display:grid;grid-template-columns:24px minmax(0,1fr);gap:10px;align-items:start}',
  '.fc-acepto input{width:24px;height:24px;margin:0;accent-color:var(--b700)}',
  '.fc-acepto label{font-family:var(--f-body);font-weight:400;font-size:14px;color:var(--muted);margin:0}',
  '.fc-trampa{position:absolute!important;left:-9999px;width:1px;height:1px;overflow:hidden}',
  '.fcontacto button{cursor:pointer;min-height:48px}',
  '.errores-formulario{display:inline-block;text-align:left;margin:16px auto 0;color:var(--ink)}',
  '@media (max-width:640px){.fc-dos{grid-template-columns:minmax(0,1fr)}.fcontacto{padding:16px}}',
].join('');

/** HU-1601 · ¿La versión tiene algún formulario de contacto? Entonces todas sus páginas cargan el script de captación. */
export const tieneFormulario = (inst: Pick<Instantanea, 'paginas'>): boolean => inst.paginas.some((p) => p.bloques.some((b) => b.tipo === TIPO_FORMULARIO));
/** HU-1605 · ¿Alguna página publicada tiene el agendador? Entonces la versión trae `_agenda.js` (y el formulario sin JavaScript). */
export const tieneAgendador = (inst: Pick<Instantanea, 'paginas'>): boolean => inst.paginas.some((p) => p.bloques.some((b) => b.tipo === 'agendador'));

/** HU-1512 · Open Graph de una página: título, descripción, URL, tipo, nombre del sitio e idioma. */
interface OpenGraph { titulo: string; descripcion: string; url: string; sitio: string; idioma: Idioma }

/**
 * HU-1512 · JSON dentro de `<script type="application/ld+json">`: el navegador no lo ejecuta, y `<`, `>`, `&` y los
 * separadores de línea van escapados para que ningún texto pueda cerrar la etiqueta.
 */
export function jsonLdSeguro(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** HU-1512 · El HTML sin sus bloques JSON-LD (para comprobar que no queda ningún otro `<script>`). */
export const sinJsonLd = (html: string): string => html.replace(/<script type="application\/ld\+json">[^<]*<\/script>/g, '');

/**
 * HU-1603 · El HTML sin JSON-LD ni los scripts diferidos de popups, del chat (HU-1604), de cookies (HU-1606) y de visitas (HU-1607), que solo agregan lo suyo y no
 * hacen falta para leer ni enviar nada (para comprobar que la página no necesita JavaScript).
 */
export const sinScriptsOpcionales = (html: string): string => sinJsonLd(html).replace(/<script src="[^"]*\/_(?:popups|chat|visita)\.js" defer="" data-base="[^"]*"><\/script>/g, '')
  .replace(/<script src="[^"]*\/_cookies\.js" defer=""(?: data-[a-z0-9]+="[^"]*")*><\/script>/g, '');

function Documento({ titulo, descripcion, canonical, alternas = [], idioma, entorno, base, favicon, robots, cssExtra = '', og, jsonLd, captacion = false, popups = false, chat = false, agenda = false, checkout = false, cookies = null, visita = false, children }: {
  titulo: string; descripcion: string; canonical: string | null; alternas?: { hreflang: string; href: string }[]; idioma: Idioma; entorno: EntornoSitio; base: string; favicon: Marca['favicon']; robots?: string; cssExtra?: string;
  og?: OpenGraph; jsonLd?: unknown;
  /** HU-1601 · Carga el script propio de captación (primera visita y UTM); la CSP solo permite scripts del mismo origen. */
  captacion?: boolean;
  /** HU-1603 · Carga el script de popups, que los lee en vivo (`_popups.json`). Solo en las páginas del sitio. */
  popups?: boolean;
  /** HU-1604 · Carga el chat, que lee el chatbot en vivo (`_chatbot.json`) y no hace nada si está oculto. */
  chat?: boolean;
  /** HU-1605 · Carga el agendador (`_agenda.js`): solo en las páginas con el bloque. */
  agenda?: boolean;
  /** HU-1703 · Carga el checkout (`_checkout.js`): solo en `/pago`. */
  checkout?: boolean;
  /** HU-1606 · Los `data-*` de `_cookies.js` (las etiquetas publicadas); sin ellos, no se carga. */
  cookies?: Record<string, string> | null;
  /** HU-1607 · Cuenta la visita (anónima) con `_visita.js`: solo en las páginas publicadas. */
  visita?: boolean; children?: ReactNode;
}) {
  const lista = fuentes();
  return h('html', { lang: idioma },
    h('head', null,
      h('meta', { charSet: 'utf-8' }),
      h('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
      h('title', null, titulo),
      h('meta', { name: 'description', content: descripcion }),
      canonical ? h('link', { rel: 'canonical', href: canonical }) : null,
      alternas.map((a) => h('link', { key: a.hreflang, rel: 'alternate', hrefLang: a.hreflang, href: a.href })),
      h('meta', { name: 'robots', content: robots ?? (entorno === 'produccion' && canonical ? 'index, follow' : 'noindex, nofollow') }),
      og ? h(Fragment, null,
        h('meta', { property: 'og:title', content: og.titulo }),
        h('meta', { property: 'og:description', content: og.descripcion }),
        h('meta', { property: 'og:url', content: og.url }),
        h('meta', { property: 'og:type', content: 'website' }),
        h('meta', { property: 'og:site_name', content: og.sitio }),
        h('meta', { property: 'og:locale', content: og.idioma === 'en' ? 'en_US' : 'es_PE' })) : null,
      jsonLd ? h('script', { type: 'application/ld+json', dangerouslySetInnerHTML: { __html: jsonLdSeguro(jsonLd) } }) : null,
      h('meta', { name: 'theme-color', content: '#004ECC' }),
      favicon ? h('link', { rel: 'icon', href: `${base}/${CARPETA_MARCA}/${favicon.archivo}`, type: favicon.mime }) : null,
      lista.filter((f) => f.precargar).map((f) => h('link', { key: f.archivo, rel: 'preload', href: `${base}/${CARPETA_FUENTES}/${f.archivo}`, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })),
      h('style', { dangerouslySetInnerHTML: { __html: fuentesCss(lista, base) + CSS_SITIO + cssExtra } }),
      captacion ? h('script', { src: `${base}/${ARCHIVO_CAPTACION}`, defer: true, 'data-base': base }) : null,
      popups ? h('script', { src: `${base}/${ARCHIVO_POPUPS}`, defer: true, 'data-base': base }) : null,
      chat ? h('script', { src: `${base}/${ARCHIVO_CHAT}`, defer: true, 'data-base': base }) : null,
      agenda ? h('script', { src: `${base}/${ARCHIVO_AGENDA}`, defer: true }) : null,
      checkout ? h('script', { src: `${base}/${ARCHIVO_CHECKOUT}`, defer: true }) : null,
      cookies ? h('script', { src: `${base}/${ARCHIVO_COOKIES}`, defer: true, ...cookies }) : null,
      visita ? h('script', { src: `${base}/${ARCHIVO_VISITA}`, defer: true, 'data-base': base }) : null),
    h('body', null, children));
}

function Marco({ nav, op, idioma, actual, marca, landings, selector = null, cookies = false, demo = false, children }: { nav: NavegacionPublica; op: OpcionesRender; idioma: Idioma; actual: string; marca: Marca; landings: LandingPublica[]; selector?: SelectorIdioma | null; demo?: boolean; cookies?: boolean; children?: ReactNode }) {
  const t = INTERFAZ[idioma];
  return h(Fragment, null,
    h('a', { className: 'saltar', href: '#contenido' }, t.saltar),
    op.entorno === 'pruebas' ? h('p', { className: 'aviso-pruebas' }, t.pruebas) : null,
    h(Cabecera, { menu: nav.menu, base: op.base, idioma, actual, marca, selector, demo: demo ? RUTA_DEMO : null }),
    h('main', { id: 'contenido', tabIndex: -1 }, children),
    h(Pie, { pie: nav.pie, base: op.base, idioma, anio: op.anio ?? new Date().getFullYear(), nombre: marca.nombre, landings, ultimos: (op.blog?.articulos ?? []).slice(0, ULTIMOS_BLOG), cookies }),
    marca.whatsapp ? h('a', { className: 'whatsapp', href: enlaceWhatsapp(marca.whatsapp), target: '_blank', rel: 'noopener', 'aria-label': `${t.whatsapp} ${t.pestanaNueva}` }, WHATSAPP) : null);
}

const WHATSAPP = h('svg', { width: 28, height: 28, viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: '#fff' },
  h('path', { d: 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.6-.3z' }));

/**
 * HU-1510 · CP-122 · hreflang de una ruta: `es`, `en` y `x-default` (el español) solo si está publicada en los dos
 * idiomas; si no, ninguno (RN-16-6).
 */
export function alternasHref(inst: Pick<Instantanea, 'paginas'>, ruta: string, sitioUrl: string): { hreflang: string; href: string }[] {
  const alternas = alternasDe(inst, ruta);
  if (!alternas.length) return [];
  const url = (idioma: string) => sinBarra(sitioUrl) + rutaPublica(ruta, idioma);
  return [...alternas.map((a) => ({ hreflang: a.idioma, href: url(a.idioma) })), { hreflang: 'x-default', href: url('es') }];
}

const documento = (nodo: ReactNode) => `<!doctype html>${renderToStaticMarkup(nodo)}`;

/** El HTML completo de una página de la instantánea, o `null` si no está publicada en ella. */
export function renderizarPagina(inst: Instantanea, ruta: string, idioma: string, opciones: OpcionesRender): string | null {
  const op = conDominio(inst, opciones);
  const marca = marcaDe(inst);
  const p = paginaServida(inst, ruta, idioma, op.entorno);
  if (!p) return null;
  const i = idiomaDe(p.idioma);
  const publica = rutaPublica(p.ruta, p.idioma);
  const landings = landingsDe(inst, p.idioma);
  const privacidad = inst.paginas.some((x) => x.ruta === '/privacidad' && x.idioma === p.idioma);
  let hayH1 = false;
  const bloques = p.bloques.map((b, n) => {
    const portada = b.tipo === 'hero' || b.tipo === 'fhero';
    const nodo = bloque(b.tipo, b.elementos, { base: op.base, idioma: i, entorno: op.entorno, titulo: p.titulo, nivelPortada: portada && !hayH1 ? 'h1' : 'h2', clave: String(n), sector: p.sector, landings, blog: op.blog, ruta: publica, privacidad, whatsapp: marca.whatsapp, planes: inst.planes });
    if (nodo && portada) hayH1 = true;
    return nodo ? h(Fragment, { key: n }, nodo) : null;
  });
  const cuerpo = h(Fragment, null,
    hayH1 ? null : h('section', { className: 'titulo-pagina' }, h('div', { className: 'in' }, h('h1', null, p.titulo))),
    bloques);
  // HU-1512 · El SEO de la página manda; una landing usa su meta título y el texto de su portada (RN-16-9).
  const titulo = tituloDePagina({ ruta: p.ruta, titulo: p.titulo, metaTitulo: p.seo?.titulo ?? p.sector?.metaTitulo }, marca.nombre);
  const descripcion = p.seo?.descripcion ?? p.sector?.portada.texto ?? TEXTOS[i].DESCRIPCION;
  const canonical = canonicalDe(p.seo?.canonical, sinBarra(op.sitioUrl) + publica, op.sitioUrl);
  const indexar = p.seo?.indexar !== false;
  return documento(h(Documento, {
    titulo, descripcion, canonical, alternas: alternasHref(inst, p.ruta, op.sitioUrl), idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon,
    // CP-125 · Sin indexar: `noindex` (en pruebas ya va `noindex, nofollow` en todas).
    ...(indexar || op.entorno !== 'produccion' ? {} : { robots: 'noindex' }),
    cssExtra: (p.bloques.some((b) => b.tipo === 'bloglista') ? cssBlog(op.blog) : '') + (p.bloques.some((b) => b.tipo === TIPO_FORMULARIO || b.tipo === 'agendador') ? CSS_FORMULARIO : '')
      + (p.bloques.some((b) => b.tipo === 'agendador') ? CSS_AGENDA : '')
      + (p.bloques.some((b) => (BLOQUES_DE_PLANES as readonly string[]).includes(b.tipo)) ? CSS_PLANES : ''),
    captacion: tieneFormulario(inst) || tieneAgendador(inst),
    popups: true,
    chat: true,
    visita: true,
    agenda: p.bloques.some((b) => b.tipo === 'agendador'),
    cookies: inst.sitio?.cookies ? atributosCookies(inst.sitio.cookies, privacidad ? `${op.base}${rutaPublica('/privacidad', p.idioma)}` : null) : null,
    og: { titulo, descripcion, url: canonical, sitio: marca.nombre, idioma: i },
    jsonLd: datosEstructurados(p, { titulo, descripcion, url: canonical, idioma: i, marca, sitioUrl: op.sitioUrl }),
  }, h(Marco, { nav: navegacionDe(inst, i), op, idioma: i, actual: p.ruta, marca, landings, selector: selectorDe(inst, p.ruta, i), cookies: !!inst.sitio?.cookies, demo: hayDemo(inst, i) }, cuerpo)));
}

/** HU-1512 · El canonical: el propio (una ruta interna va con el dominio) o el de la página en el dominio publicado. */
function canonicalDe(propio: string | undefined, porDefecto: string, sitioUrl: string): string {
  if (!propio) return porDefecto;
  return propio.startsWith('/') ? sinBarra(sitioUrl) + propio : propio;
}

/**
 * HU-1512 · Los datos estructurados de una página (schema.org en JSON-LD): WebPage por defecto, FAQPage con las
 * preguntas visibles de la página (si no tiene ninguna, WebPage) o Product; el inicio (`/` y `/en`) suma Organization.
 */
export function datosEstructurados(p: PaginaServida, d: { titulo: string; descripcion: string; url: string; idioma: Idioma; marca: Marca; sitioUrl: string }): Record<string, unknown> {
  const preguntas = p.bloques.filter((b) => b.tipo === 'faq').flatMap((b) => b.elementos ?? [])
    .map((e) => ({ pregunta: texto(e, 'pregunta'), respuesta: texto(e, 'respuesta') })).filter((q) => q.pregunta && q.respuesta);
  const tipo = p.seo?.datos === 'FAQPage' && !preguntas.length ? 'WebPage' : (p.seo?.datos ?? 'WebPage');
  const base = { '@type': tipo, name: d.titulo, description: d.descripcion, url: d.url, inLanguage: d.idioma === 'en' ? 'en' : 'es-PE' };
  const nodo = tipo === 'FAQPage'
    ? { ...base, mainEntity: preguntas.map((q) => ({ '@type': 'Question', name: q.pregunta, acceptedAnswer: { '@type': 'Answer', text: q.respuesta } })) }
    : tipo === 'Product' ? { ...base, brand: { '@type': 'Brand', name: d.marca.nombre } } : base;
  if (p.ruta !== '/') return { '@context': 'https://schema.org', ...nodo };
  const organizacion = {
    '@type': 'Organization', name: d.marca.nombre, url: `${sinBarra(d.sitioUrl)}/`,
    ...(d.marca.logo ? { logo: `${sinBarra(d.sitioUrl)}/${CARPETA_MARCA}/${d.marca.logo.archivo}` } : {}),
  };
  return { '@context': 'https://schema.org', '@graph': [organizacion, nodo] };
}

/** La página 404 del sitio, con el menú y el pie de la versión (o sin ellos si aún no hay versión). */
export function renderizar404(inst: Instantanea | null, op: OpcionesRender, idioma: string = 'es'): string {
  const i = idiomaDe(idioma);
  const t = INTERFAZ[i];
  const marca = marcaDe(inst);
  return documento(h(Documento, { titulo: `${t.noEncontrada} · ${marca.nombre}`, descripcion: t.noEncontradaTexto, canonical: null, idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon },
    h(Marco, { nav: inst ? navegacionDe(inst, i) : { menu: [], pie: [] }, op, idioma: i, actual: '', marca, landings: inst ? landingsDe(inst, i) : [], demo: hayDemo(inst, i) },
      h('section', { className: 'no-encontrada' }, h('div', { className: 'in' },
        h('h1', null, t.noEncontrada), h('p', null, t.noEncontradaTexto),
        h('a', { className: 'btn primary', href: `${op.base}${i === 'en' ? '/en' : '/'}` }, t.volver))))));
}

/** HU-1601 · La confirmación tras enviar el formulario (`{base}/_gracias`): con el menú y el pie, y sin indexar. */
export function renderizarGracias(inst: Instantanea, op: OpcionesRender, idioma: string = 'es'): string {
  const i = idiomaDe(idioma);
  const T = TEXTOS[i].FORMULARIO;
  const marca = marcaDe(inst);
  return documento(h(Documento, { titulo: `${T.gracias} · ${marca.nombre}`, descripcion: T.graciasTexto, canonical: null, idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon, robots: 'noindex, nofollow', captacion: true,
    cookies: inst.sitio?.cookies ? atributosCookies(inst.sitio.cookies, inst.paginas.some((x) => x.ruta === '/privacidad' && x.idioma === i) ? `${op.base}${rutaPublica('/privacidad', i)}` : null) : null },
    h(Marco, { nav: navegacionDe(inst, i), op, idioma: i, actual: '', marca, landings: landingsDe(inst, i), cookies: !!inst.sitio?.cookies, demo: hayDemo(inst, i) },
      h('section', { className: 'no-encontrada' }, h('div', { className: 'in' },
        h('h1', null, T.gracias), h('p', { role: 'status' }, T.graciasTexto),
        h('a', { className: 'btn primary', href: `${op.base}${i === 'en' ? '/en' : '/'}` }, INTERFAZ[i].volver))))));
}

/** HU-1703 · ¿La versión publica algún plan con precio? Entonces trae `/pago` y `_checkout.js`. */
export const tienePago = (inst: Pick<Instantanea, 'planes' | 'paginas'>): boolean =>
  !!inst.planes?.planes.some((p) => p.precioMes !== null) && !inst.paginas.some((p) => p.ruta === RUTA_PAGO_SITIO);

/**
 * HU-1703 · La página del pago (`{base}/pago?plan={slug}` y `{base}/en/pago`): con el menú y el pie, sin indexar, sin
 * popups ni chat (RN-17-3). El contenedor reserva su alto y el script lo llena; sin JavaScript, lleva a agendar una demo.
 */
export function renderizarPago(inst: Instantanea, op: OpcionesRender, idioma: string = 'es'): string {
  const i = idiomaDe(idioma);
  const T = TEXTOS_PAGO[i];
  const marca = marcaDe(inst);
  const agendar = `${op.base}${rutaPublica('/agendar-demo', i)}`;
  return documento(h(Documento, { titulo: `${T.titulo} · ${marca.nombre}`, descripcion: T.descripcion, canonical: null, idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon, robots: 'noindex, nofollow', cssExtra: CSS_PAGO, checkout: true,
    cookies: inst.sitio?.cookies ? atributosCookies(inst.sitio.cookies, inst.paginas.some((x) => x.ruta === '/privacidad' && x.idioma === i) ? `${op.base}${rutaPublica('/privacidad', i)}` : null) : null },
    h(Marco, { nav: navegacionDe(inst, i), op, idioma: i, actual: RUTA_PAGO_SITIO, marca: { ...marca, whatsapp: null }, landings: landingsDe(inst, i), cookies: !!inst.sitio?.cookies },
      h('section', { 'aria-labelledby': 'pago-titulo' }, h('div', { className: 'in pago' },
        h('h1', { id: 'pago-titulo' }, T.titulo),
        h('p', { className: 'lead' }, T.descripcion),
        h('div', { className: 'pg', 'data-checkout': '', 'data-base': op.base, 'aria-live': 'polite', 'aria-busy': 'true' },
          h('p', { className: 'pg-plan pg-cargando' }, T.cargando),
          h('noscript', null,
            h('p', null, T.sinJs),
            h('p', null, h('a', { className: 'btn primary', href: agendar }, T.agendar)))))))));
}

/**
 * HU-1601 · El aviso cuando un envío sin JavaScript no se pudo guardar (422) o llegaron demasiados seguidos (429): la
 * marca, los errores y el enlace para volver al formulario. Los mensajes son los de la validación, nunca lo que escribió
 * el visitante, y todo se escapa (RN-16-7).
 */
export function renderizarErrorFormulario(inst: Pick<Instantanea, 'sitio'> | null, op: OpcionesRender, d: { errores: readonly string[]; volverA: string | null; demasiados?: boolean }, idioma: string = 'es'): string {
  const i = idiomaDe(idioma);
  const T = TEXTOS[i].FORMULARIO;
  const marca = { ...marcaDe(inst), whatsapp: null };
  return documento(h(Documento, { titulo: `${T.error} · ${marca.nombre}`, descripcion: T.error, canonical: null, idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon, robots: 'noindex, nofollow', cssExtra: CSS_FORMULARIO },
    h(Fragment, null,
      h('header', { className: 'shead' }, h('div', { className: 'in' }, h('span', { className: 'wm' }, h(Marcador, { marca, base: op.base })))),
      h('main', { id: 'contenido' },
        h('section', { className: 'no-encontrada' }, h('div', { className: 'in' },
          h('h1', null, T.error),
          d.demasiados ? h('p', { role: 'alert' }, T.demasiados) : h('div', { role: 'alert' }, h('p', null, T.errorTexto), h('ul', { className: 'errores-formulario' }, d.errores.map((e) => h('li', { key: e }, e)))),
          h('a', { className: 'btn primary', href: `${op.base}${d.volverA ? `${d.volverA === '/' ? '/' : d.volverA}#contacto` : i === 'en' ? '/en' : '/'}` }, d.volverA ? T.regresar : INTERFAZ[i].volver)))))));
}

/** HU-1605 · Lo que muestra la página del enlace de cancelación. */
export type EstadoPaginaCita =
  | { estado: 'activa'; token: string; tipo: string; texto: string }
  | { estado: 'cancelada'; tipo: string; texto: string }
  | { estado: 'no_encontrada' | 'inactiva' | 'empezada' };

const TEXTOS_CITA = {
  es: {
    activa: 'Cancelar tu demo', activaTexto: 'Si cancelas, liberamos el horario y te enviamos la confirmación por correo. Para cambiar la fecha, cancela y vuelve a agendar.',
    boton: 'Cancelar mi demo', mantener: 'Mantener la demo', cancelada: 'Tu demo se canceló', canceladaTexto: 'Te enviamos la confirmación por correo.',
    no_encontrada: 'No encontramos esta cita', no_encontradaTexto: 'El enlace no corresponde a ninguna cita. Revisa que esté completo.',
    inactiva: 'Esta cita ya no está activa', inactivaTexto: 'Ya se canceló o ya se realizó.', empezada: 'Esta cita ya empezó', empezadaTexto: 'No se puede cancelar desde el enlace. Escríbenos si necesitas ayuda.',
    agendar: 'Agendar otra demo',
  },
  en: {
    activa: 'Cancel your demo', activaTexto: 'If you cancel, we free the time and email you a confirmation. To change the date, cancel and book again.',
    boton: 'Cancel my demo', mantener: 'Keep the demo', cancelada: 'Your demo was cancelled', canceladaTexto: 'We emailed you a confirmation.',
    no_encontrada: "We couldn't find this booking", no_encontradaTexto: "The link doesn't match any booking. Check that it is complete.",
    inactiva: 'This booking is no longer active', inactivaTexto: 'It was already cancelled or it already took place.', empezada: 'This booking already started', empezadaTexto: "It can't be cancelled from the link. Write to us if you need help.",
    agendar: 'Book another demo',
  },
} as const;

/**
 * HU-1605 · La página del enlace de cancelación de la invitación (`{base}/_cita?t=…`): muestra la cita y pide confirmar
 * con un botón (un formulario `POST`, sin JavaScript), y luego el resultado. Sin indexar ni menú; el token va en un campo
 * oculto y nunca en un enlace de la página.
 */
export function renderizarCita(inst: Pick<Instantanea, 'sitio'> | null, op: OpcionesRender, d: EstadoPaginaCita, idioma: string = 'es'): string {
  const i = idiomaDe(idioma);
  const T = TEXTOS_CITA[i];
  const marca = { ...marcaDe(inst), whatsapp: null };
  const inicio = `${op.base}${i === 'en' ? '/en' : '/'}`;
  const agendar = `${op.base}${rutaPublica('/agendar-demo', i)}`;
  const titulo = T[d.estado];
  const cuerpo = d.estado === 'activa'
    ? h(Fragment, null,
      h('p', null, h('strong', null, d.tipo), h('br'), d.texto),
      h('p', null, T.activaTexto),
      h('form', { method: 'post', action: `${op.base}/${RUTA_CITA}`, className: 'cita-form' },
        h('input', { type: 'hidden', name: 't', value: d.token }),
        h('input', { type: 'hidden', name: 'idioma', value: i }),
        h('button', { className: 'btn primary', type: 'submit' }, T.boton),
        h('a', { className: 'btn', href: inicio }, T.mantener)))
    : d.estado === 'cancelada'
      ? h(Fragment, null,
        h('p', { role: 'status' }, h('strong', null, d.tipo), h('br'), d.texto, h('br'), T.canceladaTexto),
        h('a', { className: 'btn primary', href: agendar }, T.agendar))
      : h(Fragment, null, h('p', { role: d.estado === 'no_encontrada' ? 'alert' : 'status' }, T[`${d.estado}Texto`]), h('a', { className: 'btn primary', href: agendar }, T.agendar));
  return documento(h(Documento, { titulo: `${titulo} · ${marca.nombre}`, descripcion: titulo, canonical: null, idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon, robots: 'noindex, nofollow', cssExtra: '.cita-form{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:24px}.cita-form .btn{min-height:48px;cursor:pointer}' },
    h(Fragment, null,
      h('header', { className: 'shead' }, h('div', { className: 'in' }, h('span', { className: 'wm' }, h(Marcador, { marca, base: op.base })))),
      h('main', { id: 'contenido' },
        h('section', { className: 'no-encontrada' }, h('div', { className: 'in' }, h('h1', null, titulo), cuerpo))))));
}

/**
 * HU-1509 · CP-121 · La página de aviso del modo mantenimiento (se sirve con 503): solo la marca, el aviso y el mensaje
 * opcional del superadmin, sin menú ni enlaces, y `noindex`. El texto se escapa como todo lo demás (RN-16-7).
 */
export function renderizarMantenimiento(inst: Pick<Instantanea, 'sitio'> | null, op: OpcionesRender, mensaje: string | null, idioma: string = 'es'): string {
  const i = idiomaDe(idioma);
  const t = INTERFAZ[i];
  const marca = { ...marcaDe(inst), whatsapp: null };
  return documento(h(Documento, { titulo: `${t.mantenimiento} · ${marca.nombre}`, descripcion: t.mantenimientoTexto, canonical: null, idioma: i, entorno: op.entorno, base: op.base, favicon: marca.favicon, robots: 'noindex, nofollow' },
    h(Fragment, null,
      h('header', { className: 'shead' }, h('div', { className: 'in' }, h('span', { className: 'wm' }, h(Marcador, { marca, base: op.base })))),
      h('main', { id: 'contenido' },
        h('section', { className: 'mantenimiento' }, h('div', { className: 'in' },
          h('h1', null, t.mantenimiento), h('p', null, t.mantenimientoTexto), mensaje ? h('p', null, mensaje) : null))))));
}

const escaparXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * El sitemap de la versión: solo sus páginas, con la fecha de publicación como `lastmod`. HU-1510: una ruta publicada
 * en los dos idiomas lleva sus `xhtml:link` alternos (es, en y x-default) en cada una de sus dos URL.
 */
export function sitemapXml(inst: Pick<Instantanea, 'paginas'>, sitioUrl: string): string {
  const base = sinBarra(sitioUrl);
  // HU-1512 · CP-125 · Las páginas sin indexar no van en el sitemap.
  const filas = inst.paginas.filter((p) => p.seo?.indexar !== false).sort((a, b) => a.idioma.localeCompare(b.idioma) || a.ruta.localeCompare(b.ruta));
  const urls = filas.map((p) => {
    const alternas = alternasHref(inst, p.ruta, sitioUrl).map((a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${escaparXml(a.href)}"/>`).join('');
    return `  <url><loc>${escaparXml(base + rutaPublica(p.ruta, p.idioma))}</loc>${p.publicadaEn ? `<lastmod>${p.publicadaEn}</lastmod>` : ''}${alternas}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}${urls.length ? '\n' : ''}</urlset>\n`;
}

/**
 * robots.txt: en producción permite todo y apunta al sitemap (HU-1511: y al del blog de WordPress, `wp-sitemap.xml`);
 * en pruebas no deja indexar nada. HU-1512 · En producción suma las reglas extra del superadmin (ya validadas:
 * `@aptio/schema/sitio-seo`), dentro del grupo `User-agent: *`. HU-1513 · CP-126 · Cada rastreador de IA bloqueado
 * lleva su propio grupo con `Disallow: /`, después del grupo general (en pruebas ya está todo bloqueado).
 */
export function robotsTxt(op: OpcionesRender, robotsExtra?: string | null, rastreadoresBloqueados?: readonly string[] | null): string {
  const blog = op.blog?.url ? `Sitemap: ${op.blog.url}/wp-sitemap.xml\n` : '';
  const extra = robotsExtra?.trim() ? `${robotsExtra.trim()}\n` : '';
  const rastreadores = robotsDeRastreadores(rastreadoresBloqueados);
  return op.entorno === 'produccion'
    ? `User-agent: *\nAllow: /\n${extra}\n${rastreadores ? `${rastreadores}\n` : ''}Sitemap: ${sinBarra(op.sitioUrl)}/sitemap.xml\n${blog}`
    : 'User-agent: *\nDisallow: /\n';
}

/** HU-1512 · Archivo de la versión con sus redirecciones 301 (no se sirve: lo lee quien atiende `/s/*` antes del 404). */
export const ARCHIVO_REDIRECCIONES = '_redirecciones.json';

/** HU-1513 · `/llms.txt`: solo existe en la versión si el superadmin publicó contenido (si no, 404). */
export const ARCHIVO_LLMS = 'llms.txt';

export interface ArchivoSitio { archivo: string; contenido: string; mime: string }

/** Todos los archivos de una versión: una página por ruta e idioma, la 404, el sitemap y robots.txt. */
export function renderizarSitio(inst: Instantanea, opciones: OpcionesRender): ArchivoSitio[] {
  const op = conDominio(inst, opciones);
  const html = 'text/html; charset=utf-8';
  const paginas = inst.paginas.flatMap((p) => {
    const contenido = renderizarPagina(inst, p.ruta, p.idioma, op);
    return contenido ? [{ archivo: archivoDeRuta(rutaPublica(p.ruta, p.idioma)), contenido, mime: html }] : [];
  });
  return [
    ...paginas,
    { archivo: '404.html', contenido: renderizar404(inst, op), mime: html },
    { archivo: 'sitemap.xml', contenido: sitemapXml(inst, op.sitioUrl), mime: 'application/xml; charset=utf-8' },
    { archivo: 'robots.txt', contenido: robotsTxt(op, inst.robotsExtra, inst.rastreadoresBloqueados), mime: 'text/plain; charset=utf-8' },
    // HU-1601 · Solo si alguna página publicada tiene el formulario (HU-1605: o el agendador, que lo trae sin
    // JavaScript): el script de captación y la página de gracias.
    ...(tieneFormulario(inst) || tieneAgendador(inst) ? [
      { archivo: ARCHIVO_CAPTACION, contenido: SCRIPT_CAPTACION, mime: 'text/javascript; charset=utf-8' },
      { archivo: `${RUTA_GRACIAS}.html`, contenido: renderizarGracias(inst, op, 'es'), mime: html },
      ...(inst.paginas.some((p) => p.idioma === 'en') ? [{ archivo: `en/${RUTA_GRACIAS}.html`, contenido: renderizarGracias(inst, op, 'en'), mime: html }] : []),
    ] : []),
    // HU-1603 · El script de popups va en toda versión: los popups se leen en vivo, sin republicar.
    { archivo: ARCHIVO_POPUPS, contenido: SCRIPT_POPUPS, mime: 'text/javascript; charset=utf-8' },
    // HU-1604 · El chat también va en toda versión: se enciende y se apaga en vivo.
    { archivo: ARCHIVO_CHAT, contenido: SCRIPT_CHAT, mime: 'text/javascript; charset=utf-8' },
    // HU-1607 · Y el contador de visitas anónimas, en toda versión.
    { archivo: ARCHIVO_VISITA, contenido: SCRIPT_VISITA, mime: 'text/javascript; charset=utf-8' },
    // HU-1606 · El consentimiento de cookies y lo publicado (para la CSP), solo si la versión tiene etiquetas.
    ...(inst.sitio?.cookies ? [
      { archivo: ARCHIVO_COOKIES, contenido: SCRIPT_COOKIES, mime: 'text/javascript; charset=utf-8' },
      { archivo: ARCHIVO_COOKIES_JSON, contenido: JSON.stringify(inst.sitio.cookies), mime: 'application/json' },
    ] : []),
    // HU-1703 · El pago y su script, solo si la versión publica un plan con precio.
    ...(tienePago(inst) ? [
      { archivo: archivoDeRuta(rutaPublica(RUTA_PAGO_SITIO, 'es')), contenido: renderizarPago(inst, op, 'es'), mime: html },
      ...(inst.paginas.some((p) => p.idioma === 'en') ? [{ archivo: archivoDeRuta(rutaPublica(RUTA_PAGO_SITIO, 'en')), contenido: renderizarPago(inst, op, 'en'), mime: html }] : []),
      { archivo: ARCHIVO_CHECKOUT, contenido: SCRIPT_CHECKOUT, mime: 'text/javascript; charset=utf-8' },
    ] : []),
    // HU-1605 · El agendador, solo si alguna página lo tiene.
    ...(tieneAgendador(inst) ? [{ archivo: ARCHIVO_AGENDA, contenido: SCRIPT_AGENDA, mime: 'text/javascript; charset=utf-8' }] : []),
    ...(inst.llmsTxt?.trim() ? [{ archivo: ARCHIVO_LLMS, contenido: `${inst.llmsTxt.trim()}\n`, mime: 'text/plain; charset=utf-8' }] : []),
    ...(inst.redirecciones?.length ? [{ archivo: ARCHIVO_REDIRECCIONES, contenido: JSON.stringify(inst.redirecciones), mime: 'application/json' }] : []),
  ];
}
