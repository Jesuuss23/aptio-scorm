import type { GrupoMenu } from '@aptio/ui';

/**
 * Menú de la barra lateral (DESIGN.md). Solo se listan las vistas que ya existen; las demás se
 * agregan con sus historias: Nuevo SCORM, Producción, Revisión, Editor, Entrega, Rentabilidad…
 */
export const MENU: GrupoMenu[] = [
  { nombre: 'Inicio', items: [{ ruta: '/', nombre: 'Proyectos' }, { ruta: '/nuevo', nombre: 'Nuevo SCORM' }, { ruta: '/probar-scorm', nombre: 'Probar SCORM' }] },
  { nombre: 'Empresa', items: [{ ruta: '/clientes', nombre: 'Clientes y kits' }, { ruta: '/rentabilidad', nombre: 'Rentabilidad' }, { ruta: '/conexiones-ia', nombre: 'Conexiones IA' }, { ruta: '/biblioteca-audio', nombre: 'Música y efectos' }, { ruta: '/operacion', nombre: 'Operación' }, { ruta: '/plan', nombre: 'Plan y suscripción' }, { ruta: '/facturacion', nombre: 'Facturación' }] },
  // HU-1501 · Solo el superadmin (ADR-011). Páginas, Contenido y Blog (HU-1511); SEO se suma con su historia.
  { nombre: 'Sitio web', items: [{ ruta: '/sitio', nombre: 'Resumen' }, { ruta: '/sitio/paginas', nombre: 'Páginas' }, { ruta: '/sitio/contenido', nombre: 'Contenido' }, { ruta: '/sitio/blog', nombre: 'Blog' }, { ruta: '/sitio/seo', nombre: 'SEO' }, { ruta: '/sitio/seo-ia', nombre: 'SEO para IA' }] },
  // HU-1601 · Captación: Leads y CRM. HU-1603: Popups. HU-1604: Chatbot. HU-1605: Agendamiento.
  { nombre: 'Captación', items: [{ ruta: '/captacion/popups', nombre: 'Popups' }, { ruta: '/captacion/chatbot', nombre: 'Chatbot' }, { ruta: '/captacion/agendamiento', nombre: 'Agendamiento' }, { ruta: '/captacion/leads', nombre: 'Leads y CRM' }] },
  // HU-1702 · Ventas: Planes. HU-1704: Pasarelas. HU-1707: Facturación. HU-1708: Suscripciones.
  { nombre: 'Ventas', items: [{ ruta: '/ventas/planes', nombre: 'Planes' }, { ruta: '/ventas/suscripciones', nombre: 'Suscripciones' }, { ruta: '/ventas/pruebas', nombre: 'Pruebas' }, { ruta: '/ventas/pasarelas', nombre: 'Pasarelas' }, { ruta: '/ventas/facturacion', nombre: 'Facturación' }] },
  // HU-1509 · Configuración del sitio, también solo del superadmin. HU-1801: Llaves. SUP-367: Superadmins.
  { nombre: 'Configuración', items: [{ ruta: '/sitio/ajustes', nombre: 'Ajustes del sitio' }, { ruta: '/configuracion/llaves', nombre: 'Llaves' }, { ruta: '/configuracion/superadmins', nombre: 'Superadmins' }] },
];

export const GRUPO_SITIO = 'Sitio web';
/** Los grupos del menú que solo ve el superadmin (ADR-011). */
export const GRUPOS_SUPERADMIN = [GRUPO_SITIO, 'Captación', 'Ventas', 'Configuración'];

/** Vista a partir de la ruta: grupo de la ruta, nombre, ítem activo del menú y parámetro. */
export function resolverVista(camino: string): { grupo: string; nombre: string; activo: string; id?: string; sub?: 'vista-previa' | 'revision' | 'editor' | 'entrega' | 'idiomas' | 'alineacion' | 'navegacion' | 'video' | 'voz' | 'editor-pagina' } | null {
  if (camino === '/') return { grupo: 'Inicio', nombre: 'Proyectos', activo: '/' };
  if (camino === '/nuevo') return { grupo: 'Inicio', nombre: 'Nuevo SCORM', activo: '/nuevo' };
  if (camino === '/probar-scorm') return { grupo: 'Inicio', nombre: 'Probar SCORM', activo: '/probar-scorm' };
  const proyecto = camino.match(/^\/proyectos\/([0-9a-f-]{36})$/i);
  if (proyecto) return { grupo: 'Inicio', nombre: 'Proyecto', activo: '/', id: proyecto[1]! };
  const vistaPrevia = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/vista-previa$/i);
  if (vistaPrevia) return { grupo: 'Inicio', nombre: 'Vista previa', activo: '/', id: vistaPrevia[1]!, sub: 'vista-previa' };
  const revision = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/revision$/i);
  if (revision) return { grupo: 'Inicio', nombre: 'Revisión', activo: '/', id: revision[1]!, sub: 'revision' };
  const editor = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/editor$/i);
  if (editor) return { grupo: 'Inicio', nombre: 'Editor', activo: '/', id: editor[1]!, sub: 'editor' };
  const entrega = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/entrega$/i);
  if (entrega) return { grupo: 'Inicio', nombre: 'Entrega', activo: '/', id: entrega[1]!, sub: 'entrega' };
  const idiomas = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/idiomas$/i);
  if (idiomas) return { grupo: 'Inicio', nombre: 'Idiomas', activo: '/', id: idiomas[1]!, sub: 'idiomas' };
  const alineacion = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/alineacion$/i);
  if (alineacion) return { grupo: 'Inicio', nombre: 'Alineación pedagógica', activo: '/', id: alineacion[1]!, sub: 'alineacion' };
  const navegacion = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/navegacion$/i);
  if (navegacion) return { grupo: 'Inicio', nombre: 'Navegación', activo: '/', id: navegacion[1]!, sub: 'navegacion' };
  const video = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/video$/i);
  if (video) return { grupo: 'Inicio', nombre: 'Video interactivo', activo: '/', id: video[1]!, sub: 'video' };
  const voz = camino.match(/^\/proyectos\/([0-9a-f-]{36})\/voz$/i);
  if (voz) return { grupo: 'Inicio', nombre: 'Personaje y voz', activo: '/', id: voz[1]!, sub: 'voz' };
  if (camino === '/sitio') return { grupo: 'Sitio web', nombre: 'Resumen', activo: '/sitio' };
  if (camino === '/sitio/paginas') return { grupo: 'Sitio web', nombre: 'Páginas', activo: '/sitio/paginas' };
  if (camino === '/sitio/contenido') return { grupo: 'Sitio web', nombre: 'Contenido', activo: '/sitio/contenido' };
  if (camino === '/sitio/blog') return { grupo: 'Sitio web', nombre: 'Blog', activo: '/sitio/blog' };
  if (camino === '/sitio/seo') return { grupo: 'Sitio web', nombre: 'SEO', activo: '/sitio/seo' };
  if (camino === '/sitio/seo-ia') return { grupo: 'Sitio web', nombre: 'SEO para IA', activo: '/sitio/seo-ia' };
  if (camino === '/captacion/popups') return { grupo: 'Captación', nombre: 'Popups', activo: '/captacion/popups' };
  if (camino === '/captacion/chatbot') return { grupo: 'Captación', nombre: 'Chatbot', activo: '/captacion/chatbot' };
  if (camino === '/captacion/agendamiento') return { grupo: 'Captación', nombre: 'Agendamiento', activo: '/captacion/agendamiento' };
  if (camino === '/captacion/leads') return { grupo: 'Captación', nombre: 'Leads y CRM', activo: '/captacion/leads' };
  if (camino === '/ventas/planes') return { grupo: 'Ventas', nombre: 'Planes', activo: '/ventas/planes' };
  if (camino === '/ventas/pasarelas') return { grupo: 'Ventas', nombre: 'Pasarelas', activo: '/ventas/pasarelas' };
  if (camino === '/ventas/suscripciones') return { grupo: 'Ventas', nombre: 'Suscripciones', activo: '/ventas/suscripciones' };
  if (camino === '/ventas/pruebas') return { grupo: 'Ventas', nombre: 'Pruebas', activo: '/ventas/pruebas' };
  if (camino === '/ventas/facturacion') return { grupo: 'Ventas', nombre: 'Facturación', activo: '/ventas/facturacion' };
  if (camino === '/sitio/ajustes') return { grupo: 'Configuración', nombre: 'Ajustes del sitio', activo: '/sitio/ajustes' };
  if (camino === '/configuracion/llaves') return { grupo: 'Configuración', nombre: 'Llaves', activo: '/configuracion/llaves' };
  if (camino === '/configuracion/superadmins') return { grupo: 'Configuración', nombre: 'Superadmins', activo: '/configuracion/superadmins' };
  const editorPagina = camino.match(/^\/sitio\/paginas\/([0-9a-f-]{36})$/i);
  if (editorPagina) return { grupo: 'Sitio web', nombre: 'Editor de página', activo: '/sitio/paginas', id: editorPagina[1]!, sub: 'editor-pagina' };
  if (camino === '/conexiones-ia') return { grupo: 'Empresa', nombre: 'Conexiones IA', activo: '/conexiones-ia' };
  if (camino === '/biblioteca-audio') return { grupo: 'Empresa', nombre: 'Música y efectos', activo: '/biblioteca-audio' };
  if (camino === '/operacion') return { grupo: 'Empresa', nombre: 'Operación', activo: '/operacion' };
  if (camino === '/plan') return { grupo: 'Empresa', nombre: 'Plan y suscripción', activo: '/plan' };
  if (camino === '/facturacion') return { grupo: 'Empresa', nombre: 'Facturación', activo: '/facturacion' };
  if (camino === '/rentabilidad') return { grupo: 'Empresa', nombre: 'Rentabilidad', activo: '/rentabilidad' };
  if (camino === '/clientes') return { grupo: 'Empresa', nombre: 'Clientes y kits', activo: '/clientes' };
  const cliente = camino.match(/^\/clientes\/([0-9a-f-]{36})$/i);
  if (cliente) return { grupo: 'Empresa', nombre: 'Cliente', activo: '/clientes', id: cliente[1]! };
  return null;
}
