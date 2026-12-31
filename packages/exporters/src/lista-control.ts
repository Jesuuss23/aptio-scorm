// HU-2017 (ADR-025) · Lista de control del paquete antes de entregar (docs/ia-multimedia/08-referencia-scorm-storyline.md,
// apartado 5). Función pura: con el curso, el peso de sus recursos, el kit y los títulos de los otros cursos del mismo
// cliente, revisa cada punto y, si falla, dice cómo arreglarlo. No bloquea la exportación: los errores de esquema siguen
// siendo lo único que la impide (RN-12-2). El nombre del alumno no se lee del LMS (privacidad, HU-1204), así que la
// lista lo confirma en lugar de pedirlo.
import { aplanar, type CursoReproductor, ELEMENTOS_PRIVADOS, LIMITE_SUSPEND } from '@aptio/player';
import { FUENTES_KIT, KIT_INICIAL } from '@aptio/schema/marca';
import type { PesoRecurso } from './validar.ts';

export type EstadoControl = 'ok' | 'falla' | 'no-aplica';

export interface ItemControl {
  id: IdControl;
  titulo: string;
  estado: EstadoControl;
  /** Qué se revisó y qué se encontró. */
  detalle: string;
  /** Cómo arreglarlo (solo si falla). */
  arreglo?: string;
}

export const CONTROLES = [
  'nota', 'interacciones', 'suspend-data', 'sin-sonido-automatico', 'peso-medios', 'restos-otros-cursos', 'tipografias', 'subtitulos', 'privacidad',
] as const;
export type IdControl = (typeof CONTROLES)[number];

export const TITULO_CONTROL: Record<IdControl, string> = {
  nota: 'Nota reportada al LMS',
  interacciones: 'Respuestas de la evaluación reportadas',
  'suspend-data': 'Avance guardado en suspend_data',
  'sin-sonido-automatico': 'Sonido al llegar a una pantalla',
  'peso-medios': 'Medios dentro de la meta de peso',
  'restos-otros-cursos': 'Sin restos de otros cursos del cliente',
  tipografias: 'Tipografías del kit',
  subtitulos: 'Subtítulos en todo audio y video',
  privacidad: 'Nombre del alumno',
};

/** Metas de peso (docs/ia-multimedia, apartado 5): video a menos de 100 KB por segundo e ilustraciones de hasta 120 KB. */
export const META_VIDEO_KB_SEG = 100;
export const META_IMAGEN_KB = 120;
/** Un curso de 23 pantallas debería pesar menos de 10 MB; la meta crece en proporción a las pantallas. */
export const META_MB_POR_23_PANTALLAS = 10;

export interface ContextoControl {
  formato: 'SCORM12' | 'HTML';
  idioma: string;
  /** Peso de cada recurso del paquete (el mismo que usa la validación). */
  pesos: readonly PesoRecurso[];
  /** Caracteres de suspend_data en el peor caso (null en HTML). */
  suspendDataCaracteres: number | null;
  /** `modoPersonaje`: con el personaje animado por cuadros (ADR-032) los clips hablados no se muestran. */
  kit?: { tipografias?: { titulos?: string; textos?: string }; modoPersonaje?: { modo?: string } | null } | null;
  /** Títulos de los otros cursos y proyectos del mismo cliente. */
  otrosCursos?: readonly string[];
}

type RecursoDoc = { id: string; tipo?: string; mime?: string; nombre?: string; idioma?: string; duracionMs?: number };
type Narracion = { porIdioma?: Record<string, { recursoAudioId?: string; subtitulosId?: string }> };

const KB = 1024;
const lista = (xs: readonly string[], max = 3) => `${xs.slice(0, max).join(', ')}${xs.length > max ? ` y ${xs.length - max} más` : ''}`;
const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const escaparRegex = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Los textos visibles del curso (sin ids ni referencias a recursos), para buscar restos de otros cursos. */
function textosVisibles(valor: unknown, salida: string[] = [], clave = ''): string[] {
  if (typeof valor === 'string') {
    if (!/^(id|tipo|recursoId|poster|modo|estado|mime|origen|licencia|voz|proveedor|hashTexto)$|Id$/.test(clave)) salida.push(valor);
  } else if (Array.isArray(valor)) {
    for (const v of valor) textosVisibles(v, salida, clave);
  } else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) if (k !== 'recursos' && k !== 'bocas') textosVisibles(v, salida, k);
  }
  return salida;
}

/** Revisa el curso con la lista de control. Cada punto queda en ok, falla (con su arreglo) o no aplica. */
export function listaControl(curso: unknown, ctx: ContextoControl): ItemControl[] {
  const c = curso as CursoReproductor & { titulo?: unknown; metadatos?: { titulo?: unknown } };
  let pantallas: ReturnType<typeof aplanar> = [];
  try { pantallas = aplanar(c); } catch { pantallas = []; }
  const scorm = ctx.formato === 'SCORM12';
  const item = (id: IdControl, estado: EstadoControl, detalle: string, arreglo?: string): ItemControl => ({ id, titulo: TITULO_CONTROL[id], estado, detalle, ...(estado === 'falla' && arreglo ? { arreglo } : {}) });
  const items: ItemControl[] = [];

  // ---------- Nota e interacciones (solo SCORM: en HTML no hay LMS) ----------
  const sumativas = pantallas.filter((x) => x.pantalla.bloques?.some((b) => b.tipo === 'interaccion' && b.interaccion.modo === 'sumativa')).map((x) => x.pantalla.id);
  if (!scorm) {
    items.push(item('nota', 'no-aplica', 'La carpeta HTML no tiene LMS: no reporta nota.'));
    items.push(item('interacciones', 'no-aplica', 'La carpeta HTML no tiene LMS: no reporta respuestas.'));
  } else if (!sumativas.length) {
    items.push(item('nota', 'falla', 'El curso no tiene evaluación sumativa: el LMS solo recibe «completed», sin nota.', 'Agrega una actividad sumativa (por ejemplo, el reto final) en Estructura para que el LMS reciba la nota y «passed» o «failed».'));
    items.push(item('interacciones', 'no-aplica', 'Sin evaluación sumativa no hay respuestas que reportar.'));
  } else {
    const minima = c.seguimiento?.notaMinima;
    items.push(item('nota', 'ok', `Envía cmi.core.score.raw (de 0 a 100) y «passed» o «failed»${typeof minima === 'number' ? ` con nota mínima ${minima}` : ''}.`));
    items.push(item('interacciones', 'ok', `${sumativas.length} ${sumativas.length === 1 ? 'actividad sumativa se reporta' : 'actividades sumativas se reportan'} en cmi.interactions (${lista(sumativas)}): el LMS muestra qué falló cada alumno.`));
  }

  // ---------- suspend_data ----------
  if (!scorm || ctx.suspendDataCaracteres === null) items.push(item('suspend-data', 'no-aplica', 'Sin LMS no hay suspend_data.'));
  else if (ctx.suspendDataCaracteres <= LIMITE_SUSPEND) items.push(item('suspend-data', 'ok', `El avance completo ocupa ${ctx.suspendDataCaracteres} de ${LIMITE_SUSPEND} caracteres.`));
  else items.push(item('suspend-data', 'falla', `El avance completo ocuparía ${ctx.suspendDataCaracteres} caracteres y SCORM 1.2 admite ${LIMITE_SUSPEND}.`, 'Limita los intentos de las actividades en Seguimiento o divide el curso en cápsulas más cortas.'));

  // ---------- Sonido al llegar a una pantalla ----------
  // ADR-038 · La narración arranca cuando el alumno llega a la pantalla, salvo que el curso lo apague; aun así, arranca en
  // las de personaje hablado (ADR-033). Siempre se pausa con «Pausar narración». Los videos no arrancan solos.
  const videos = pantallas.flatMap((x) => (x.pantalla.bloques ?? []).filter((b) => b.tipo === 'video'));
  const conVoz = (x: (typeof pantallas)[number]) => Boolean((x.pantalla as { narracion?: Narracion }).narracion?.porIdioma?.[ctx.idioma]?.recursoAudioId);
  const narradas = pantallas.filter(conVoz).length;
  const habladas = ctx.kit?.modoPersonaje?.modo === 'animado' ? 0 : pantallas.filter((x) => conVoz(x) && (x.pantalla.bloques ?? []).some((b) => b.tipo === 'video' && (b as { narracionIncluida?: boolean }).narracionIncluida === true)).length;
  const sola = (c as { navegacion?: { narracionAutomatica?: boolean } }).navegacion?.narracionAutomatica !== false;
  items.push(item('sin-sonido-automatico', 'ok', sola && narradas
    ? `La narración (${narradas} ${narradas === 1 ? 'pantalla' : 'pantallas'}) arranca sola cuando el alumno llega, y se pausa con «Pausar narración». Los videos (${videos.length - habladas}) empiezan cuando el alumno los inicia.`
    : habladas
    ? `En ${habladas} ${habladas === 1 ? 'pantalla' : 'pantallas'} con personaje hablado la narración arranca sola cuando el alumno llega, y se pausa con «Pausar narración». El resto de la narración (${narradas - habladas}) y los videos empiezan cuando el alumno los inicia.`
    : `La narración (${narradas} ${narradas === 1 ? 'pantalla' : 'pantallas'}) y los videos (${videos.length}) empiezan cuando el alumno los inicia.`));

  // ---------- Peso de los medios ----------
  const pesos = new Map(ctx.pesos.map((p) => [p.id, p]));
  const recursos = ((Array.isArray(c.recursos) ? c.recursos : []) as unknown as RecursoDoc[]).filter((r) => r.tipo !== 'documento' && (!r.idioma || r.idioma === ctx.idioma));
  const pesados: string[] = [];
  let total = 0;
  for (const r of recursos) {
    const bytes = pesos.get(r.id)?.bytes;
    if (typeof bytes !== 'number') continue;
    total += bytes;
    const nombre = pesos.get(r.id)?.nombre ?? r.nombre ?? r.id;
    if (r.tipo === 'video' && r.duracionMs && bytes / KB / (r.duracionMs / 1000) > META_VIDEO_KB_SEG) pesados.push(`el video «${nombre}» (${Math.round(bytes / KB / (r.duracionMs / 1000))} KB/s)`);
    if (r.tipo === 'imagen' && bytes / KB > META_IMAGEN_KB) pesados.push(`la imagen «${nombre}» (${Math.round(bytes / KB)} KB)`);
  }
  const metaMb = Math.round(Math.max(1, pantallas.length / 23) * META_MB_POR_23_PANTALLAS * 10) / 10;
  const totalMb = Math.round((total / (KB * KB)) * 10) / 10;
  if (total > metaMb * KB * KB) pesados.unshift(`el total de los medios (${totalMb} MB de una meta de ${metaMb} MB)`);
  items.push(pesados.length
    ? item('peso-medios', 'falla', `Pasan la meta: ${lista(pesados)}.`, `Comprime los videos a 720p con menos de ${META_VIDEO_KB_SEG} KB por segundo y las ilustraciones a WebP de hasta ${META_IMAGEN_KB} KB; si el total sigue alto, divide el curso.`)
    : item('peso-medios', 'ok', `Los medios suman ${totalMb} MB (meta: ${metaMb} MB); videos a menos de ${META_VIDEO_KB_SEG} KB/s e ilustraciones de hasta ${META_IMAGEN_KB} KB.`));

  // ---------- Restos de otros cursos del mismo cliente ----------
  const titulo = c.metadatos?.titulo ?? c.titulo;
  const propio = normalizar(typeof titulo === 'string' ? titulo : typeof titulo === 'object' && titulo ? String((titulo as Record<string, unknown>)[ctx.idioma] ?? (titulo as Record<string, unknown>).es ?? '') : '');
  const otros = [...new Set((ctx.otrosCursos ?? []).map((t) => t.trim()).filter((t) => t.length >= 6 && normalizar(t) !== propio))];
  if (!otros.length) items.push(item('restos-otros-cursos', 'ok', 'El cliente no tiene otros cursos con que comparar.'));
  else {
    const texto = normalizar(textosVisibles(c.modulos).join('\n'));
    const hallados = otros.filter((t) => new RegExp(`(^|[^\\p{L}\\p{N}])${escaparRegex(normalizar(t))}($|[^\\p{L}\\p{N}])`, 'u').test(texto));
    items.push(hallados.length
      ? item('restos-otros-cursos', 'falla', `Aparecen títulos de otros cursos del cliente: ${lista(hallados.map((t) => `«${t}»`))}.`, 'Busca esos títulos en las pantallas y reemplázalos por los de este curso.')
      : item('restos-otros-cursos', 'ok', `No aparece ninguno de los ${otros.length} títulos de otros cursos del cliente.`));
  }

  // ---------- Tipografías del kit (con licencia para incrustarlas) ----------
  const pedidas = [...new Set([ctx.kit?.tipografias?.titulos ?? KIT_INICIAL.tipografias.titulos, ctx.kit?.tipografias?.textos ?? KIT_INICIAL.tipografias.textos])];
  const sinLicencia = pedidas.filter((f) => !FUENTES_KIT.some((x) => x.familia === f));
  items.push(sinLicencia.length
    ? item('tipografias', 'falla', `${lista(sinLicencia.map((f) => `«${f}»`))} no ${sinLicencia.length === 1 ? 'está' : 'están'} en el catálogo con licencia web: el paquete usa la del sistema.`, 'Elige en el kit una tipografía del catálogo (todas con licencia SIL OFL para incrustarlas).')
    : item('tipografias', 'ok', `${lista(pedidas.map((f) => `«${f}»`))}, del kit, van en el paquete con su licencia (SIL OFL).`));

  // ---------- Subtítulos en todo audio y video ----------
  const sinSubtitulos: string[] = [];
  for (const { pantalla } of pantallas) {
    const pista = (pantalla as { narracion?: Narracion }).narracion?.porIdioma?.[ctx.idioma];
    if (pista?.recursoAudioId && !pista.subtitulosId) sinSubtitulos.push(`la narración de ${pantalla.id}`);
    for (const b of pantalla.bloques ?? []) {
      if (b.tipo === 'video' && !(b as { subtitulos?: Record<string, string> }).subtitulos?.[ctx.idioma]) sinSubtitulos.push(`el video de ${pantalla.id}`);
    }
  }
  items.push(sinSubtitulos.length
    ? item('subtitulos', 'falla', `Sin subtítulos: ${lista(sinSubtitulos)}.`, 'Regenera los subtítulos de la narración en Personaje y voz y agrega el WebVTT de cada video.')
    : item('subtitulos', 'ok', `Las ${narradas} narraciones y los ${videos.length} videos tienen subtítulos.`));

  // ---------- Privacidad: el nombre del alumno no se lee ni se pide ----------
  const bloqueado = (ELEMENTOS_PRIVADOS as readonly string[]).includes('cmi.core.student_name');
  items.push(bloqueado
    ? item('privacidad', 'ok', 'El paquete no lee cmi.core.student_name ni pide el nombre: los datos personales quedan en el LMS.')
    : item('privacidad', 'falla', 'El reproductor podría leer el nombre del alumno.', 'Avisa al equipo técnico: el reproductor debe bloquear cmi.core.student_name.'));
  return items;
}
