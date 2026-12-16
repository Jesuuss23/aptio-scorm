// Validación del documento del curso: esquema v0.2 (Ajv, JSON Schema 2020-12) más las reglas
// que JSON Schema no puede expresar. La usan por igual la API, el worker y la web (CP-002).
import { MAX_DESCARGABLES } from './descargables.js';
import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import formatosModulo, { type FormatsPlugin } from 'ajv-formats';
import esquema from '../esquemas/curso-v0.schema.json' with { type: 'json' };
import type { CursoDeCapsulasEsquemaV0 as Curso } from './curso.generado.js';
import { erroresExtras } from './biblioteca.js';
import { erroresDisparadores } from './disparadores.js';
import { erroresMarcadores } from './marcadores.js';
import { erroresSopa } from './sopa.js';

// ajv-formats se publica como CommonJS: según el cargador, el plugin llega directo o envuelto en `default`.
const agregarFormatos = ((formatosModulo as unknown as { default?: FormatsPlugin }).default ??
  formatosModulo) as unknown as FormatsPlugin;

export const VERSION_ESQUEMA = '0.2.0';
export { esquema as esquemaCurso };

let validadorEsquema: ValidateFunction | undefined;
function compilar() {
  if (!validadorEsquema) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    agregarFormatos(ajv);
    validadorEsquema = ajv.compile(esquema);
  }
  return validadorEsquema;
}

export interface ResultadoValidacion {
  valido: boolean;
  /** Errores que impiden guardar el curso. */
  errores: string[];
  /** Avisos para exportar (pantallas sin aprobar, narraciones pendientes). Solo si es válido. */
  advertencias: string[];
}

type Nodo = Record<string, unknown>;
const esObjeto = (v: unknown): v is Nodo => typeof v === 'object' && v !== null && !Array.isArray(v);

/** SUP-372 · Qué campo sobra («must NOT have additional properties» no lo dice), para que el error se pueda corregir (la IA lo recibe en el reintento). */
function detalle(p: Record<string, unknown>): string {
  return typeof p.additionalProperty === 'string' ? ` (campo «${p.additionalProperty}» no permitido)` : '';
}

/** Errores del curso. Lista vacía = válido. */
export function erroresCurso(documento: unknown): string[] {
  const validar = compilar();
  const errores: string[] = [];
  if (!validar(documento)) {
    for (const e of validar.errors ?? []) errores.push(`esquema ${e.instancePath || '/'}: ${e.message ?? 'no válido'}${detalle(e.params as Record<string, unknown>)}`);
    return errores; // las reglas siguientes asumen estructura válida
  }
  const curso = documento as Curso;

  const idsRecursos = new Set((curso.recursos ?? []).map((r) => r.id));
  const idsObjetivos = new Set((curso.objetivos ?? []).map((o) => o.id));

  // 1. Identificadores únicos en todo el documento
  const vistos = new Map<string, string>();
  (function recorrer(nodo: unknown, ruta: string): void {
    if (Array.isArray(nodo)) return nodo.forEach((n, i) => recorrer(n, `${ruta}/${i}`));
    if (!esObjeto(nodo)) return;
    if (typeof nodo.id === 'string' && !ruta.endsWith('/cliente')) {
      const previo = vistos.get(nodo.id);
      if (previo !== undefined) errores.push(`id duplicado "${nodo.id}" en ${ruta} y ${previo}`);
      else vistos.set(nodo.id, ruta);
    }
    for (const [k, v] of Object.entries(nodo)) recorrer(v, `${ruta}/${k}`);
  })(curso, '');

  // 2. Referencias a recursos y objetivos existentes; 3. completitud por idioma
  const claveRecurso = new Set(['recursoId', 'recursoAudioId', 'subtitulosId', 'fondoRecursoId', 'imagenId', 'documentoId']);
  (function recorrer(nodo: unknown, ruta: string, padre: unknown): void {
    if (Array.isArray(nodo)) return nodo.forEach((n, i) => recorrer(n, `${ruta}/${i}`, padre));
    if (!esObjeto(nodo)) return;
    const claves = Object.keys(nodo);
    const esTextoI18n =
      claves.length > 0 &&
      claves.every((k) => k === 'es' || k === 'en') &&
      Object.values(nodo).every((v) => typeof v === 'string');
    if (esTextoI18n) {
      if (curso.modoIdioma !== 'unico') {
        for (const idioma of curso.idiomas) if (!nodo[idioma]) errores.push(`texto sin traducción "${idioma}" en ${ruta}`);
      }
      return;
    }
    for (const [k, v] of Object.entries(nodo)) {
      if (claveRecurso.has(k) && typeof v === 'string') {
        if (!idsRecursos.has(v)) errores.push(`recurso inexistente "${v}" en ${ruta}/${k}`);
      }
      if (k === 'poster' && nodo.tipo === 'video' && typeof v === 'string' && !idsRecursos.has(v)) errores.push(`póster inexistente "${v}" en ${ruta}`);
      if (k === 'subtitulos' && esObjeto(v) && (nodo.tipo === 'video' || padre === 'video')) {
        for (const [idioma, id] of Object.entries(v)) {
          if (!idsRecursos.has(id as string)) errores.push(`subtítulo inexistente "${String(id)}" (${idioma}) en ${ruta}`);
        }
      }
      if ((k === 'objetivoIds' && Array.isArray(v)) || k === 'objetivoId') {
        for (const id of ([] as unknown[]).concat(v)) {
          if (!idsObjetivos.has(id as string)) errores.push(`objetivo inexistente "${String(id)}" en ${ruta}`);
        }
      }
      // Los subtítulos de un video son ids por idioma, no un texto: no piden traducción (HU-2017).
      if (k === 'subtitulos' && (nodo.tipo === 'video' || padre === 'video')) continue;
      recorrer(v, `${ruta}/${k}`, nodo.tipo ?? padre);
    }
  })(curso, '', null);

  for (const m of curso.modulos) {
    for (const c of m.capsulas) {
      for (const p of c.pantallas) {
        // 4. Reglas de interacciones
        for (const b of p.bloques as Nodo[]) {
          if (b.tipo !== 'interaccion' || !esObjeto(b.interaccion)) continue;
          const { tipo, datos } = b.interaccion as { tipo: string; datos: Nodo };
          const ruta = `${c.id}/${p.id}/${String(b.id)}`;
          if (tipo === 'INT-02') {
            const grupos = new Set((datos.grupos as Nodo[]).map((g) => g.id));
            for (const e of datos.elementos as Nodo[]) {
              if (!grupos.has(e.grupoCorrecto)) errores.push(`grupo inexistente "${String(e.grupoCorrecto)}" en ${ruta}`);
            }
          }
          if (
            tipo === 'INT-05' &&
            typeof datos.preguntasPorIntento === 'number' &&
            datos.preguntasPorIntento > (datos.preguntas as unknown[]).length
          ) {
            errores.push(`preguntasPorIntento mayor que el banco en ${ruta}`);
          }
          if (tipo === 'INT-08') {
            const nodos = new Set((datos.nodos as Nodo[]).map((n) => n.id));
            if (!nodos.has(datos.inicioId)) errores.push(`inicioId inexistente en ${ruta}`);
            for (const n of datos.nodos as Nodo[]) {
              for (const o of n.opciones as Nodo[]) {
                if (o.siguienteId && !nodos.has(o.siguienteId)) {
                  errores.push(`siguienteId inexistente "${String(o.siguienteId)}" en ${ruta}`);
                }
              }
            }
          }
          // ADR-029 · Sopa de letras: de 3 a 8 palabras de 3 a 12 letras, sin repetir.
          if (tipo === 'INT-10') errores.push(...erroresSopa(datos).map((m) => `${m} en ${ruta}`));
          if (tipo === 'INT-09') errores.push(...erroresDialogo(datos as unknown as DatosDialogoRevisar, p as unknown as PantallaConPersonajes, ruta));
        }
        // 5. Narración: el bloque de personaje referido debe existir en la pantalla
        const ref = p.narracion?.personajeBloqueId;
        if (ref && !(p.bloques as Nodo[]).some((b) => b.id === ref && b.tipo === 'personaje')) {
          errores.push(`personajeBloqueId "${ref}" no es un personaje de ${p.id}`);
        }
      }
    }
  }

  // 6. HU-0610 · Disparadores: como mucho 10 por pantalla, segundo de 0 a 600 y referencias que existen
  const idsPantallas = curso.modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas.map((p) => p.id)));
  for (const m of curso.modulos) for (const c of m.capsulas) for (const p of c.pantallas) errores.push(...erroresDisparadores(p, idsPantallas));

  // 7. HU-0901 · Marcadores del video: tiempo dentro del video, ids únicos y preguntas completas
  const duraciones = new Map((curso.recursos ?? []).map((r) => [r.id, (r as { duracionMs?: number }).duracionMs]));
  for (const m of curso.modulos) for (const c of m.capsulas) for (const p of c.pantallas) {
    for (const b of p.bloques as { id: string; tipo: string; recursoId?: string; marcadores?: unknown }[]) {
      if (b.tipo === 'video') errores.push(...erroresMarcadores(`${p.id}/${b.id}`, b.marcadores, b.recursoId ? duraciones.get(b.recursoId) : undefined));
    }
  }

  // 9. HU-0609 · Imágenes de los extras: una pieza del kit o una imagen o SVG del curso, no las dos
  const tiposRecurso = new Map((curso.recursos ?? []).map((r) => [r.id, r.tipo as string]));
  for (const m of curso.modulos) for (const c of m.capsulas) for (const p of c.pantallas) errores.push(...erroresExtras(p.id, p.extras, tiposRecurso));

  // 10. Recursos descargables: cada uno apunta a un documento PDF del curso, sin repetir id ni documento.
  const descargables = (curso as { descargables?: { id: string; recursoId: string }[] }).descargables ?? [];
  const mimes = new Map((curso.recursos ?? []).map((r) => [r.id, r.mime]));
  const vistosDescargables = new Set<string>();
  for (const d of descargables) {
    if (vistosDescargables.has(d.id)) errores.push(`El descargable "${d.id}" está repetido`);
    vistosDescargables.add(d.id);
    if (tiposRecurso.get(d.recursoId) !== 'documento' || mimes.get(d.recursoId) !== 'application/pdf') errores.push(`El descargable "${d.id}" debe ser un PDF del curso`);
  }
  if (new Set(descargables.map((d) => d.recursoId)).size !== descargables.length) errores.push('Dos descargables usan el mismo documento');
  if (descargables.length > MAX_DESCARGABLES) errores.push(`El curso admite hasta ${MAX_DESCARGABLES} descargables`);

  // 8. Coherencia de idiomas
  if (curso.modoIdioma === 'unico' && curso.idiomas.length !== 1) errores.push("modoIdioma 'unico' exige exactamente un idioma");
  if (curso.modoIdioma !== 'unico' && curso.idiomas.length < 2) {
    errores.push(`modoIdioma '${curso.modoIdioma}' exige al menos dos idiomas`);
  }
  return errores;
}

/** Avisos para exportar: no impiden guardar. Supone un curso válido. */
export function advertenciasCurso(curso: Curso): string[] {
  const avisos: string[] = [];
  for (const m of curso.modulos) {
    for (const c of m.capsulas) {
      for (const p of c.pantallas) {
        if (p.estado !== 'aprobado') avisos.push(`pantalla ${p.id} en estado "${p.estado}"`);
        for (const [idioma, a] of Object.entries(p.narracion?.porIdioma ?? {})) {
          if (a && a.estado !== 'generado') avisos.push(`narración ${p.id} (${idioma}) ${a.estado}`);
        }
      }
    }
  }
  return avisos;
}

/** Valida un documento de curso y devuelve errores y advertencias. */
export function validarCurso(documento: unknown): ResultadoValidacion {
  const errores = erroresCurso(documento);
  const valido = errores.length === 0;
  return { valido, errores, advertencias: valido ? advertenciasCurso(documento as Curso) : [] };
}

/** Comprobación de tipo: true si el documento es un curso válido. */
export function esCursoValido(documento: unknown): documento is Curso {
  return erroresCurso(documento).length === 0;
}

/** HU-1829 · Lo que se revisa de un diálogo (INT-09). */
export type DatosDialogoRevisar = { personajeId?: string; inicioId: string; nodos: { id: string; respuestas: { id: string; siguienteId?: string }[] }[] };
type PantallaConPersonajes = { bloques: { id: string; tipo: string }[]; extras?: { id: string; tipo: string }[] };
/** Un diálogo corto: como mucho 8 situaciones y 4 de profundidad. */
export const MAX_NODOS_DIALOGO = 8;
export const MAX_PROFUNDIDAD_DIALOGO = 4;

/**
 * HU-1829 · Reglas del diálogo con el personaje (INT-09): la pantalla tiene el personaje que conversa, el inicio y cada
 * `siguienteId` existen, no hay vueltas a una situación ya dicha, y cabe en 8 situaciones y 4 de profundidad.
 */
export function erroresDialogo(d: DatosDialogoRevisar, p: PantallaConPersonajes, ruta: string): string[] {
  const errores: string[] = [];
  const personajes = [...p.bloques, ...(p.extras ?? [])].filter((b) => b.tipo === 'personaje').map((b) => b.id);
  if (!personajes.length) errores.push(`el diálogo necesita un personaje en la pantalla en ${ruta}`);
  else if (d.personajeId && !personajes.includes(d.personajeId)) errores.push(`personajeId "${d.personajeId}" no es un personaje de la pantalla en ${ruta}`);
  const nodos = new Map(d.nodos.map((n) => [n.id, n]));
  if (d.nodos.length > MAX_NODOS_DIALOGO) errores.push(`el diálogo tiene ${d.nodos.length} situaciones; como mucho ${MAX_NODOS_DIALOGO} en ${ruta}`);
  if (!nodos.has(d.inicioId)) errores.push(`inicioId inexistente en ${ruta}`);
  for (const n of d.nodos) {
    for (const r of n.respuestas) {
      if (r.siguienteId && !nodos.has(r.siguienteId)) errores.push(`siguienteId inexistente "${r.siguienteId}" en ${ruta}`);
    }
  }
  if (errores.length || !nodos.has(d.inicioId)) return errores;
  // Profundidad y vueltas: un camino no pasa dos veces por la misma situación.
  let profundidad = 0;
  let vuelta: string | null = null;
  const recorrer = (id: string, camino: string[]) => {
    if (camino.includes(id)) { vuelta ??= id; return; }
    const sigue = [...camino, id];
    profundidad = Math.max(profundidad, sigue.length);
    for (const r of nodos.get(id)!.respuestas) if (r.siguienteId) recorrer(r.siguienteId, sigue);
  };
  recorrer(d.inicioId, []);
  if (vuelta) errores.push(`el diálogo vuelve a la situación "${vuelta}" en ${ruta}`);
  if (profundidad > MAX_PROFUNDIDAD_DIALOGO) errores.push(`el diálogo tiene ${profundidad} de profundidad; como mucho ${MAX_PROFUNDIDAD_DIALOGO} en ${ruta}`);
  return errores;
}

export { MAX_DESCARGABLES } from './descargables.js';
