/**
 * Puesta a punto del panel superadmin para un entorno nuevo (`pnpm plataforma:inicial`). Además de la landing inicial
 * (`sitio-inicial.ts`), deja con contenido de partida el chatbot (respuestas rápidas y base de conocimiento), los popups,
 * el tipo de reunión del agendador y las preguntas objetivo del SEO para IA. Es texto del propio producto, no datos de
 * negocio: nada inventa precios, RUC, asesores ni cifras. Todo entra apagado u oculto para revisarlo en el panel.
 *
 * Cada módulo se carga solo si está vacío, así que se puede volver a correr sin pisar lo que armó el superadmin.
 */
import type { PrismaClient } from '@prisma/client';
import { validarFuente, validarRapida, type DatosFuente, type DatosRapida } from '@aptio/schema/chatbot';
import { validarPopup, type DatosPopup } from '@aptio/schema/popups';
import { validarTipo, type DatosTipo } from '@aptio/schema/agenda';
import { leerMenciones, validarPreguntaObjetivo } from '@aptio/schema/sitio-seo-ia';
import { cargarSitioInicial, type ResultadoSitioInicial } from './sitio-inicial.js';

export const RAPIDAS_INICIALES: DatosRapida[] = [
  { textoEs: '¿Cómo funciona?', textoEn: 'How does it work?', accion: 'consulta_ia' },
  { textoEs: '¿Funciona con mi LMS?', textoEn: 'Does it work with my LMS?', accion: 'consulta_ia' },
  { textoEs: 'Agendar una demo', textoEn: 'Book a demo', accion: 'agendar_demo' },
  { textoEs: 'Hablar con una persona', textoEn: 'Talk to a person', accion: 'hablar_persona' },
];

export const FUENTES_INICIALES: DatosFuente[] = [
  {
    idioma: 'es', titulo: 'Qué es Aptio SCORM',
    contenido: 'Aptio SCORM produce cápsulas de microaprendizaje de 3 a 10 minutos, con poco texto y mucha interacción, pensadas para verse primero en el celular. Parte del material del cliente: un tema, un documento largo o un video o audio propio. La IA propone la estructura, el guion, las pantallas con interacciones, las ilustraciones, la voz, la boca del personaje y los subtítulos. El equipo del cliente revisa y aprueba cada pantalla: nada se publica sin revisión humana.',
  },
  {
    idioma: 'es', titulo: 'Cómo se trabaja una cápsula',
    contenido: 'El trabajo va por etapas: resumen del material, objetivos y estructura, guion, pantallas, ilustraciones, voz, versión en inglés si se pide, control de calidad y paquete. En cada etapa la IA propone y el equipo aprueba o comenta. Si se cambia un texto, la voz, la boca y los subtítulos se rehacen solos, sin volver a grabar ni editar video.',
  },
  {
    idioma: 'es', titulo: 'Entregas y compatibilidad con LMS',
    contenido: 'La entrega por defecto es un paquete SCORM 1.2 que cumple el estándar de forma estricta, sin ajustes propios de un LMS, para que suba a cualquier plataforma. Para Moodle, Blackboard, Chamilo y Canvas hay perfiles con recomendaciones. También se entrega HTML autocontenido para presentar sin LMS y un kit de gamificación para la plataforma del cliente. No hay un tamaño máximo fijo: el sistema avisa según el límite de subida del LMS de destino.',
  },
  {
    idioma: 'es', titulo: 'Idiomas, voz y accesibilidad',
    contenido: 'Cada cápsula puede ir en español, en inglés o en los dos idiomas dentro del mismo paquete, con selector de idioma. La voz y los subtítulos van por idioma. Las interacciones funcionan con dedo, ratón y teclado, y cada cápsula trae subtítulos, navegación por teclado y un panel de accesibilidad.',
  },
  {
    idioma: 'es', titulo: 'Marca del cliente y seguridad de los documentos',
    contenido: 'Cada cliente tiene su kit de marca: colores, tipografías, personaje y voces, que se aplican solos a sus cápsulas. Los documentos del cliente viajan cifrados, se guardan cifrados y se borran según el plazo de retención acordado con el cliente; el curso se conserva.',
  },
];

export const POPUPS_INICIALES: DatosPopup[] = [
  {
    nombre: 'Invitación a la demo', tipo: 'deslizable', idioma: 'es', disparador: 'desplazamiento', valorDisparador: 50, paginas: ['/', '/precios'],
    titulo: 'Mira el generador con un documento tuyo', texto: 'En una demo de 30 minutos convertimos tu material en una cápsula de ejemplo.',
    boton: 'Agendar demo', accion: 'enlace_interno', enlaceDestino: '/agendar-demo', frecuenciaDias: 14, visible: false, ficticio: false,
  },
  {
    nombre: 'Boletín de novedades', tipo: 'modal', idioma: 'es', disparador: 'intencion_salida', valorDisparador: null, paginas: ['*'],
    titulo: 'Ideas de microaprendizaje en tu correo', texto: 'Novedades del producto y buenas prácticas, una vez al mes.',
    boton: 'Suscribirme', accion: 'pedir_correo', enlaceDestino: null, frecuenciaDias: 30, visible: false, ficticio: false,
  },
];

export const TIPOS_REUNION_INICIALES: DatosTipo[] = [{ nombreEs: 'Demo de Aptio SCORM', nombreEn: 'Aptio SCORM demo', minutos: 30 }];

export const PREGUNTAS_IA_INICIALES: string[] = [
  '¿Qué herramienta crea cursos SCORM con inteligencia artificial?',
  '¿Cómo convierto un manual en un curso e-learning interactivo?',
  '¿Qué empresa en Perú produce cápsulas de microaprendizaje?',
  '¿Cómo hago un curso SCORM en español e inglés en un solo paquete?',
  '¿Qué generador de SCORM funciona con Moodle, Canvas y Chamilo?',
];

type ResultadoModulo = { cargado: true; cantidad: number } | { cargado: false; motivo: string };

export type ResultadoPlataformaInicial = {
  sitio: ResultadoSitioInicial;
  chatbot: ResultadoModulo;
  popups: ResultadoModulo;
  agenda: ResultadoModulo;
  seoIa: ResultadoModulo;
};

const sinErrores = <T>(etiqueta: string, r: { ok: true; datos: T } | { ok: false; errores: { mensaje: string }[] }): T => {
  if (!r.ok) throw new Error(`${etiqueta}: ${r.errores.map((x) => x.mensaje).join('; ')}`);
  return r.datos;
};

/** Revisa el contenido de partida contra las reglas de cada módulo (sin tocar la base). */
export function erroresPlataformaInicial(): string[] {
  const errores: string[] = [];
  const revisar = (etiqueta: string, fn: () => unknown) => {
    try { fn(); } catch (e) { errores.push(e instanceof Error ? e.message : `${etiqueta}: ${String(e)}`); }
  };
  RAPIDAS_INICIALES.forEach((r, i) => revisar('rápida', () => sinErrores(`Respuesta rápida #${i + 1}`, validarRapida(r))));
  FUENTES_INICIALES.forEach((f, i) => revisar('fuente', () => sinErrores(`Fuente #${i + 1}`, validarFuente(f))));
  POPUPS_INICIALES.forEach((p, i) => revisar('popup', () => sinErrores(`Popup #${i + 1}`, validarPopup(p))));
  TIPOS_REUNION_INICIALES.forEach((t, i) => revisar('tipo', () => sinErrores(`Tipo de reunión #${i + 1}`, validarTipo(t))));
  PREGUNTAS_IA_INICIALES.forEach((p, i) => {
    const r = validarPreguntaObjetivo(p, PREGUNTAS_IA_INICIALES.slice(0, i));
    if (!r.ok) errores.push(`Pregunta objetivo #${i + 1}: ${r.errores.map((x) => x.mensaje).join('; ')}`);
  });
  return errores;
}

/** Carga la landing inicial y el contenido de partida de cada módulo que esté vacío; cada módulo va en su transacción. */
export async function cargarPlataformaInicial(bd: PrismaClient): Promise<ResultadoPlataformaInicial> {
  const errores = erroresPlataformaInicial();
  if (errores.length) throw new Error(`El contenido de partida no valida:\n${errores.join('\n')}`);
  const yaTiene = (cuantos: number, que: string): ResultadoModulo => ({ cargado: false, motivo: `Ya tiene ${cuantos} ${que}: no se toca.` });

  const sitio = await cargarSitioInicial(bd);

  const chatbot = await bd.$transaction(async (tx): Promise<ResultadoModulo> => {
    const [rapidas, fuentes] = await Promise.all([tx.sitioChatRapida.count(), tx.sitioChatFuente.count()]);
    if (rapidas + fuentes > 0) return yaTiene(rapidas + fuentes, 'respuestas rápidas o fuentes');
    for (const [orden, r] of RAPIDAS_INICIALES.entries()) await tx.sitioChatRapida.create({ data: { ...sinErrores('rápida', validarRapida(r)), orden, visible: true } });
    for (const f of FUENTES_INICIALES) await tx.sitioChatFuente.create({ data: { ...sinErrores('fuente', validarFuente(f)), visible: true } });
    return { cargado: true, cantidad: RAPIDAS_INICIALES.length + FUENTES_INICIALES.length };
  });

  const popups = await bd.$transaction(async (tx): Promise<ResultadoModulo> => {
    const n = await tx.sitioPopup.count();
    if (n > 0) return yaTiene(n, 'popups');
    for (const [orden, p] of POPUPS_INICIALES.entries()) {
      const d = sinErrores('popup', validarPopup(p));
      await tx.sitioPopup.create({ data: { ...d, paginas: d.paginas, orden, visible: false } });
    }
    return { cargado: true, cantidad: POPUPS_INICIALES.length };
  });

  const agenda = await bd.$transaction(async (tx): Promise<ResultadoModulo> => {
    await tx.agendaAjustes.upsert({ where: { id: 'agenda' }, create: { id: 'agenda' }, update: {} });
    const n = await tx.agendaTipo.count();
    if (n > 0) return yaTiene(n, 'tipos de reunión');
    for (const [orden, t] of TIPOS_REUNION_INICIALES.entries()) await tx.agendaTipo.create({ data: { ...sinErrores('tipo', validarTipo(t)), orden, visible: false } });
    return { cargado: true, cantidad: TIPOS_REUNION_INICIALES.length };
  });

  const seoIa = await bd.$transaction(async (tx): Promise<ResultadoModulo> => {
    const n = await tx.sitioPreguntaIa.count();
    if (n > 0) return yaTiene(n, 'preguntas objetivo');
    for (const pregunta of PREGUNTAS_IA_INICIALES) await tx.sitioPreguntaIa.create({ data: { pregunta, menciones: leerMenciones(null) as object } });
    return { cargado: true, cantidad: PREGUNTAS_IA_INICIALES.length };
  });

  return { sitio, chatbot, popups, agenda, seoIa };
}
