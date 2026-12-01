/**
 * Landing inicial del sitio comercial, separada por temas como la referencia: el Inicio con secciones con ancla, la página
 * de Producto, las cinco landings por sector, Precios, Agendar demo y Contacto, con el contenido de sus colecciones y el
 * menú y el pie. Se carga con `pnpm sitio:inicial` sobre un sitio sin páginas, para
 * que el superadmin no empiece de cero: todo entra visible pero en BORRADOR, se revisa en Sitio › Páginas y se
 * publica desde ahí (nada sale al público sin revisión). Las cifras y los testimonios son de ejemplo y van marcados
 * como ficticios: en pruebas se ven con su aviso y en producción bloquean la publicación hasta reemplazarlos (RN-16-3).
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import { type Coleccion, validarDatos } from '@aptio/schema/sitio-contenido';
import { esTipoBloque } from '@aptio/schema/sitio-bloques';
import { aplicarCambiosSector, type DatosSector, PLANTILLA_SECTOR, rutaSector } from '@aptio/schema/sitio-sectores';
import { validarRuta, validarTextoEnlace } from '@aptio/schema/sitio-navegacion';

type PaginaInicial = {
  ruta: string; titulo: string; metaDescripcion: string; bloques: string[]; datosEstructurados?: string;
  /** Solo las landings por sector (HU-1514): nombre del sector, portada y meta título. */
  sector?: { nombre: string; portada: { titulo: string; texto: string }; metaTitulo: string };
};
type ElementoInicial = { coleccion: Coleccion; datos: Record<string, string | number>; ficticio?: boolean };
type EnlaceInicial = { clave: string; zona: 'menu' | 'pie'; texto: string; ruta: string | null; padre?: string; visible?: boolean };

/** Las cinco landings por sector de la referencia (`docs/diseno/sitio-comercial.html`), con la plantilla de bloques. */
const SECTORES_INICIALES: { nombre: string; portada: { titulo: string; texto: string }; metaTitulo: string; metaDescripcion: string }[] = [
  {
    nombre: 'Minería y energía', metaTitulo: 'Capacitación en minería y energía con cápsulas SCORM',
    portada: { titulo: 'Cápsulas de seguridad para operaciones mineras y de energía', texto: 'Bloqueo y etiquetado, trabajos en altura y espacios confinados: convierte tus procedimientos en cápsulas de 5 minutos que el personal ve en el celular, en español e inglés.' },
    metaDescripcion: 'Procedimientos de seguridad convertidos en cápsulas SCORM de 5 minutos, con voz y subtítulos, para minería y energía.',
  },
  {
    nombre: 'Banca y seguros', metaTitulo: 'Capacitación en banca y seguros con cápsulas SCORM',
    portada: { titulo: 'Cumplimiento normativo en cápsulas que sí se terminan', texto: 'Prevención de lavado de activos, seguridad de la información y atención al cliente en cápsulas cortas, con evaluación y registro en tu LMS.' },
    metaDescripcion: 'Capacitación obligatoria para banca y seguros en cápsulas SCORM cortas, con evaluación registrada en el LMS.',
  },
  {
    nombre: 'Retail y consumo', metaTitulo: 'Capacitación en retail y consumo con cápsulas SCORM',
    portada: { titulo: 'Inducciones de tienda que caben entre dos turnos', texto: 'Producto, caja, atención y seguridad en cápsulas que el personal de tienda ve desde el celular, sin salir del piso de venta.' },
    metaDescripcion: 'Inducciones y capacitación de tienda en cápsulas SCORM para celular.',
  },
  {
    nombre: 'Educación superior', metaTitulo: 'Capacitación en educación superior con cápsulas SCORM',
    portada: { titulo: 'Educación continua bilingüe sin doble producción', texto: 'Convierte tus clases y materiales en cápsulas en español e inglés dentro del mismo paquete, listas para Moodle, Canvas o Blackboard.' },
    metaDescripcion: 'Cápsulas SCORM bilingües para universidades e institutos.',
  },
  {
    nombre: 'Sector público', metaTitulo: 'Capacitación en sector público con cápsulas SCORM',
    portada: { titulo: 'Capacitación para servidores públicos, accesible y en cualquier LMS', texto: 'Cápsulas accesibles con subtítulos y navegación por teclado, en paquetes SCORM estrictos para la plataforma de tu entidad.' },
    metaDescripcion: 'Capacitación accesible para servidores públicos en cápsulas SCORM.',
  },
];

/**
 * Páginas separadas por tema, como la referencia: el Inicio resume con secciones con ancla (`/#pasos`, `/#sectores`,
 * `/#blog`) y cada tema tiene su página (Producto, landings por sector, Precios, Agendar demo y Contacto).
 */
export const PAGINAS_INICIALES: PaginaInicial[] = [
  {
    ruta: '/', titulo: 'Inicio', datosEstructurados: 'FAQPage',
    metaDescripcion: 'Cápsulas SCORM de microaprendizaje con IA y revisión humana: interacciones, voz, subtítulos e inglés para cualquier LMS.',
    bloques: ['hero', 'metricas', 'pasos', 'funcionalidades', 'lms', 'sectores', 'testimonios', 'planes', 'faq', 'bloglista', 'cta'],
  },
  {
    ruta: '/funcionalidades/personaje', titulo: 'Personaje con boca sincronizada', datosEstructurados: 'Product',
    metaDescripcion: 'Un personaje que habla con la boca sincronizada al audio, sin video. Cambias el texto y la voz, la boca y los subtítulos se rehacen solos.',
    bloques: ['fhero', 'pasos', 'comparacion', 'faq', 'cta'],
  },
  ...SECTORES_INICIALES.map((x): PaginaInicial => ({
    ruta: rutaSector(x.nombre), titulo: x.nombre, metaDescripcion: x.metaDescripcion, bloques: [...PLANTILLA_SECTOR],
    sector: { nombre: x.nombre, portada: x.portada, metaTitulo: x.metaTitulo },
  })),
  { ruta: '/precios', titulo: 'Precios', metaDescripcion: 'Planes de Aptio SCORM en soles, con factura electrónica en cada cobro.', bloques: ['precios', 'faq', 'cta'] },
  { ruta: '/agendar-demo', titulo: 'Agendar demo', metaDescripcion: 'Te mostramos el generador con un documento tuyo. Elige día y hora en horario de Lima.', bloques: ['agendador'] },
  { ruta: '/contacto', titulo: 'Contacto', metaDescripcion: 'Escríbenos y te respondemos con una propuesta para tu primera cápsula.', bloques: ['formulario_contacto'] },
];

export const ELEMENTOS_INICIALES: ElementoInicial[] = [
  // Cifras de ejemplo: se reemplazan por las medidas en los proyectos reales (docs/11-medicion-y-piloto.md).
  { coleccion: 'cifras', datos: { valor: '3 a 10 min', etiqueta: 'por cápsula, pensada para verse en el celular' }, ficticio: true },
  { coleccion: 'cifras', datos: { valor: '2 idiomas', etiqueta: 'español e inglés en un mismo paquete, con subtítulos' }, ficticio: true },
  { coleccion: 'cifras', datos: { valor: 'SCORM 1.2', etiqueta: 'estricto, sin ajustes por LMS' }, ficticio: true },
  { coleccion: 'pasos', datos: { titulo: 'Sube el material', texto: 'Un tema, un documento largo o tu propio video y audio.' } },
  { coleccion: 'pasos', datos: { titulo: 'La IA propone', texto: 'Estructura, pantallas con interacciones, ilustraciones, voz, boca y subtítulos.' } },
  { coleccion: 'pasos', datos: { titulo: 'Tu equipo revisa y exporta', texto: 'Aprueba pantalla por pantalla, ajusta lo que haga falta y descarga el paquete.' } },
  {
    coleccion: 'funcionalidades',
    datos: { etiqueta: 'Revisión', titulo: 'Revisión pantalla por pantalla', texto: 'El cliente comenta sobre cada pantalla y los cambios se regeneran en cascada.', vinetas: 'Aprobar o comentar\nRegenerar solo lo que cambió' },
  },
  { coleccion: 'funcionalidades', datos: { etiqueta: 'Personaje', titulo: 'Personaje con voz y boca sincronizada', texto: 'Cambias el texto y la voz y la boca se rehacen solas, sin video.' } },
  { coleccion: 'funcionalidades', datos: { etiqueta: 'Idiomas', titulo: 'Español e inglés', texto: 'Las dos versiones en un mismo paquete, con selector de idioma y subtítulos.' } },
  { coleccion: 'funcionalidades', datos: { etiqueta: 'Accesibilidad', titulo: 'Con dedo, ratón y teclado', texto: 'Interacciones accesibles, subtítulos y navegación por teclado en cada cápsula.' } },
  { coleccion: 'funcionalidades', datos: { etiqueta: 'Navegación', titulo: 'Varios patrones de navegación', texto: 'Clásico, historias, vertical, mapa o ramificado sobre el mismo curso, sin código propio.' } },
  { coleccion: 'funcionalidades', datos: { etiqueta: 'Entregas', titulo: 'SCORM, HTML y gamificación', texto: 'Paquete SCORM 1.2, HTML autocontenido y un kit de gamificación para el LMS del cliente.' } },
  { coleccion: 'lms', datos: { nombre: 'Moodle', nota: 'Perfil con recomendaciones' } },
  { coleccion: 'lms', datos: { nombre: 'Blackboard', nota: 'Perfil con recomendaciones' } },
  { coleccion: 'lms', datos: { nombre: 'Chamilo', nota: 'Perfil con recomendaciones' } },
  { coleccion: 'lms', datos: { nombre: 'Canvas', nota: 'Perfil con recomendaciones' } },
  { coleccion: 'lms', datos: { nombre: 'Cualquier LMS', nota: 'Perfil genérico, SCORM 1.2 estricto' } },
  // Testimonios de ejemplo: se reemplazan por los de clientes reales, con su permiso.
  { coleccion: 'testimonios', datos: { nombre: 'Persona de ejemplo', cargo: 'Jefa de capacitación', empresa: 'Empresa de ejemplo', sector: 'Minería y energía', texto: 'Pasamos de semanas a días para entregar una cápsula.', estrellas: 5 }, ficticio: true },
  { coleccion: 'testimonios', datos: { nombre: 'Persona de ejemplo', cargo: 'Coordinador de e-learning', empresa: 'Empresa de ejemplo', sector: 'Banca y seguros', texto: 'El paquete subió a nuestro LMS sin ajustes.', estrellas: 5 }, ficticio: true },
  { coleccion: 'preguntas', datos: { pregunta: '¿Funciona con mi LMS?', respuesta: 'El paquete cumple SCORM 1.2 de forma estricta, sin ajustes propios de un LMS. Para Moodle, Blackboard, Chamilo y Canvas hay perfiles con recomendaciones.' } },
  { coleccion: 'preguntas', datos: { pregunta: '¿Qué material necesito?', respuesta: 'Basta con un tema, un documento largo o un video o audio propio. La IA propone la estructura y tu equipo decide.' } },
  { coleccion: 'preguntas', datos: { pregunta: '¿Se publica algo sin revisión?', respuesta: 'No. La IA propone y tu equipo revisa y aprueba cada pantalla antes de exportar.' } },
  { coleccion: 'preguntas', datos: { pregunta: '¿Puedo tenerlo en inglés?', respuesta: 'Sí. Cada cápsula puede llevar español e inglés en el mismo paquete, con voz y subtítulos por idioma.' } },
];

/**
 * Menú como la referencia: Producto, Sectores, Cómo funciona, Precios y Blog (el Blog nace oculto: su sección solo sale
 * con WordPress conectado). En el pie, las columnas Producto y Sectores.
 */
export const ENLACES_INICIALES: EnlaceInicial[] = [
  { clave: 'm-producto', zona: 'menu', texto: 'Producto', ruta: '/funcionalidades/personaje' },
  { clave: 'm-sectores', zona: 'menu', texto: 'Sectores', ruta: '/#sectores' },
  { clave: 'm-pasos', zona: 'menu', texto: 'Cómo funciona', ruta: '/#pasos' },
  { clave: 'm-precios', zona: 'menu', texto: 'Precios', ruta: '/precios' },
  { clave: 'm-blog', zona: 'menu', texto: 'Blog', ruta: '/#blog', visible: false },
  { clave: 'p-producto', zona: 'pie', texto: 'Producto', ruta: null },
  { clave: 'p-personaje', zona: 'pie', texto: 'Personaje y voz', ruta: '/funcionalidades/personaje', padre: 'p-producto' },
  { clave: 'p-precios', zona: 'pie', texto: 'Precios', ruta: '/precios', padre: 'p-producto' },
  { clave: 'p-demo', zona: 'pie', texto: 'Agendar demo', ruta: '/agendar-demo', padre: 'p-producto' },
  { clave: 'p-contacto', zona: 'pie', texto: 'Contacto', ruta: '/contacto', padre: 'p-producto' },
  { clave: 'p-sectores', zona: 'pie', texto: 'Sectores', ruta: null },
  ...SECTORES_INICIALES.map((x, n): EnlaceInicial => ({ clave: `p-sector-${n}`, zona: 'pie', texto: x.nombre, ruta: rutaSector(x.nombre), padre: 'p-sectores' })),
];

export type ResultadoSitioInicial =
  | { cargado: true; paginas: number; bloques: number; elementos: number; enlaces: number; ficticios: number }
  | { cargado: false; motivo: string };

const VACIO: DatosSector = { sector: null, portada: null, metaTitulo: null, blogCategoriaInicial: null };
const datosSector = (x: NonNullable<PaginaInicial['sector']>) => aplicarCambiosSector(VACIO, { sector: x.nombre, portada: x.portada, metaTitulo: x.metaTitulo });

/** Revisa el contenido inicial contra el catálogo de bloques y los campos de cada colección (sin tocar la base). */
export function erroresSitioInicial(): string[] {
  const errores: string[] = [];
  for (const p of PAGINAS_INICIALES) {
    for (const t of p.bloques) if (!esTipoBloque(t)) errores.push(`${p.ruta}: el bloque «${t}» no está en el catálogo`);
    if (p.sector) {
      const r = datosSector(p.sector);
      if (!r.ok) errores.push(`${p.ruta}: ${r.errores.map((x) => x.mensaje).join('; ')}`);
    }
  }
  const rutas = new Set(PAGINAS_INICIALES.map((p) => p.ruta));
  for (const l of ENLACES_INICIALES) {
    const t = validarTextoEnlace(l.texto);
    if (!t.ok) errores.push(`Enlace «${l.texto}»: ${t.mensaje}`);
    if (l.ruta === null) continue;
    const r = validarRuta(l.ruta);
    if (!r.ok) errores.push(`Enlace «${l.texto}»: ${r.mensaje}`);
    else if (!rutas.has(l.ruta.split('#')[0]!)) errores.push(`Enlace «${l.texto}»: la página ${l.ruta} no está en la landing inicial`);
  }
  for (const [i, e] of ELEMENTOS_INICIALES.entries()) {
    const r = validarDatos(e.coleccion, e.datos);
    if (!r.ok) errores.push(`${e.coleccion} #${i + 1}: ${r.errores.map((x) => x.mensaje).join('; ')}`);
  }
  return errores;
}

/**
 * Carga la landing inicial si el sitio no tiene páginas, menú, pie ni contenido; si ya tiene algo, no toca nada (no
 * pisa lo que armó el superadmin). Todo en una transacción.
 */
function sectorGuardado(x: NonNullable<PaginaInicial['sector']>) {
  const r = datosSector(x);
  if (!r.ok) throw new Error(`${x.nombre}: ${r.errores.map((e) => e.mensaje).join('; ')}`);
  return { sector: r.datos.sector, portada: { titulo: r.datos.portada!.titulo, texto: r.datos.portada!.texto }, metaTitulo: r.datos.metaTitulo };
}

export async function cargarSitioInicial(bd: PrismaClient): Promise<ResultadoSitioInicial> {
  const errores = erroresSitioInicial();
  if (errores.length) throw new Error(`El contenido inicial no valida:\n${errores.join('\n')}`);
  return bd.$transaction(async (tx) => {
    const [paginas, elementos, enlaces] = await Promise.all([tx.sitioPagina.count(), tx.sitioElemento.count(), tx.sitioEnlace.count()]);
    if (paginas + elementos + enlaces > 0) {
      return { cargado: false as const, motivo: `El sitio ya tiene contenido (${paginas} páginas, ${elementos} elementos y ${enlaces} enlaces): no se toca.` };
    }
    let bloques = 0;
    for (const p of PAGINAS_INICIALES) {
      await tx.sitioPagina.create({
        data: {
          ruta: p.ruta, idioma: 'es', titulo: p.titulo, estado: 'BORRADOR', metaDescripcion: p.metaDescripcion,
          ...(p.datosEstructurados ? { datosEstructurados: p.datosEstructurados } : {}),
          ...(p.sector ? { tipo: 'sector', ...sectorGuardado(p.sector) } : {}),
          bloques: { create: p.bloques.map((tipo, orden) => ({ tipo, orden, visible: true })) },
        },
      });
      bloques += p.bloques.length;
    }
    const orden: Record<string, number> = {};
    for (const e of ELEMENTOS_INICIALES) {
      const r = validarDatos(e.coleccion, e.datos);
      if (!r.ok) throw new Error(`${e.coleccion}: ${r.errores.map((x) => x.mensaje).join('; ')}`);
      orden[e.coleccion] = (orden[e.coleccion] ?? -1) + 1;
      await tx.sitioElemento.create({
        data: { coleccion: e.coleccion, orden: orden[e.coleccion]!, visible: true, ficticio: e.ficticio === true, datos: r.datos as Prisma.InputJsonValue, idioma: 'es' },
      });
    }
    const ids = new Map<string, string>();
    const hermanos: Record<string, number> = {};
    for (const l of ENLACES_INICIALES) {
      const grupo = `${l.zona}:${l.padre ?? ''}`;
      hermanos[grupo] = (hermanos[grupo] ?? -1) + 1;
      const creado = await tx.sitioEnlace.create({
        data: { zona: l.zona, texto: l.texto, ruta: l.ruta, orden: hermanos[grupo]!, visible: l.visible !== false, idioma: 'es', padreId: l.padre ? ids.get(l.padre)! : null },
      });
      ids.set(l.clave, creado.id);
    }
    return {
      cargado: true as const, paginas: PAGINAS_INICIALES.length, bloques, elementos: ELEMENTOS_INICIALES.length,
      enlaces: ENLACES_INICIALES.length, ficticios: ELEMENTOS_INICIALES.filter((e) => e.ficticio).length,
    };
  });
}
