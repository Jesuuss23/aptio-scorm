// HU-1805 y HU-1808 (ADR-018) · Dirección de arte de las ilustraciones y lo que guarda la etapa 5 «Ilustraciones».
// La dirección son cinco campos (SUP-379): técnica, luz, escenario recurrente, reglas para todas las imágenes y
// proveedor. Se derivan del kit, se guardan en él y los cursos siguientes del cliente la heredan; un curso puede
// sobrescribirla sin cambiar el kit. Antes del lote se dibuja una muestra de pocas imágenes que se aprueba (SUP-380).
import type { EstiloKit, Paleta } from './marca.js';

// HU-2004 (ADR-025) · Nano Banana Pro en fal: mapa de bits con el estilo fijado por las referencias del kit.
export const PROVEEDORES_IMAGEN = ['nano-banana', 'gemini-image', 'gpt-image', 'recraft', 'firefly'] as const;
export type ProveedorImagen = (typeof PROVEEDORES_IMAGEN)[number];
export const NOMBRE_PROVEEDOR_IMAGEN: Record<ProveedorImagen, string> = { 'nano-banana': 'Nano Banana Pro (fal)', 'gemini-image': 'Gemini 3 Pro Image (Google)', 'gpt-image': 'GPT Image (OpenAI)', recraft: 'Recraft', firefly: 'Adobe Firefly' };
/** HU-2005 · Proveedores de ilustración rica: mapa de bits con las referencias de estilo del kit y el prompt base del anexo. */
export const PROVEEDORES_RICOS = ['nano-banana', 'gemini-image', 'gpt-image'] as const;
export const esProveedorRico = (p: string): p is (typeof PROVEEDORES_RICOS)[number] => (PROVEEDORES_RICOS as readonly string[]).includes(p);
/**
 * HU-2005 (ADR-025) · El respaldo automático de cada proveedor rico: si el principal sigue fallando tras los reintentos,
 * la imagen sale del otro con las mismas referencias y el mismo prompt. Recraft y Firefly no tienen respaldo.
 * HU-2019 (ADR-035) · Gemini directo en Google y GPT Image se respaldan entre sí; Nano Banana Pro por fal cae en GPT Image.
 */
export function respaldoDe(p: string): ProveedorImagen | null {
  return p === 'nano-banana' || p === 'gemini-image' ? 'gpt-image' : p === 'gpt-image' ? 'gemini-image' : null;
}

export interface DireccionArte {
  /** Cómo se dibuja: «ilustración vectorial plana, formas limpias, sin degradados». */
  tecnica: string;
  /** Luz y sombras: «luz suave cenital, sombras planas cortas». */
  luz: string;
  /** El escenario o elemento que se repite en la serie: «planta industrial con tableros y tuberías». */
  escenario: string;
  /** Reglas que valen para todas las imágenes (sin personas reconocibles, sin texto, fondo del kit…). */
  reglas: string[];
  proveedor: ProveedorImagen;
  /**
   * HU-2004 · Los proveedores con referencias (Nano Banana Pro, Gemini 3 Pro Image y GPT Image): el espacio libre que deja para el texto («white», «light beige») y la franja de suelo
   * que se repite en la serie («soil», «floor», «table surface»; vacío si no hay). Sin ellos: el color de fondo del kit y sin suelo.
   */
  fondo?: string;
  suelo?: string;
  /**
   * HU-2006 · Solo Recraft (SVG): cómo se normaliza la paleta. `aplanar` (por defecto): todo color termina siendo uno
   * del kit. `derivar`: las sombras y los brillos conservan su luminosidad con el matiz del kit.
   */
  tonos?: ModoTonosSvg;
}

/** De dónde sale la dirección que usa un curso. */
export type OrigenDireccion = 'curso' | 'kit' | 'derivada' | 'base';

export const MODOS_TONOS_SVG = ['aplanar', 'derivar'] as const;
export type ModoTonosSvg = (typeof MODOS_TONOS_SVG)[number];

export const LIMITES_DIRECCION = { campo: 300, regla: 160, reglas: 8 } as const;

/** Reglas que valen siempre (ADR-018); la dirección derivada las trae y la persona puede agregar más. */
export const REGLAS_BASE = [
  'Sin personas reconocibles',
  'Sin texto, letras ni números dentro de la imagen',
  'Sin logotipos ni marcas comerciales',
  'Fondo liso del color de fondo del kit',
] as const;

const POR_ESTILO: Record<EstiloKit, Pick<DireccionArte, 'tecnica' | 'luz' | 'escenario'>> = {
  Industrial: {
    tecnica: 'Ilustración vectorial plana, formas geométricas limpias, trazos gruesos y sin degradados',
    luz: 'Luz cenital suave con sombras planas cortas',
    escenario: 'Planta industrial con tableros, tuberías y equipos de seguridad',
  },
  Corporativo: {
    tecnica: 'Ilustración vectorial plana y minimalista, formas redondeadas y mucho espacio libre',
    luz: 'Luz difusa de oficina, sin sombras marcadas',
    escenario: 'Oficina moderna con escritorios, pantallas y plantas',
  },
  Institucional: {
    tecnica: 'Ilustración vectorial sobria, líneas finas y formas sencillas',
    luz: 'Luz natural pareja, sombras muy suaves',
    escenario: 'Edificio público y espacios de atención al ciudadano',
  },
  'Infantil aula': {
    tecnica: 'Ilustración vectorial amable, formas redondeadas, contornos gruesos y colores planos',
    luz: 'Luz cálida y alegre, sin sombras duras',
    escenario: 'Aula luminosa con pizarra, mesas y materiales escolares',
  },
  Salud: {
    tecnica: 'Ilustración vectorial limpia, formas suaves y detalles mínimos',
    luz: 'Luz clara y fría, sombras planas suaves',
    escenario: 'Consultorio o centro de salud ordenado',
  },
};

/** Estilo base cuando el cliente no tiene kit (SUP-379: la vista lo avisa). */
export const DIRECCION_BASE: DireccionArte = { ...POR_ESTILO.Corporativo, reglas: [...REGLAS_BASE], proveedor: 'nano-banana' };

/** La dirección que se propone desde el estilo del kit, cuando el kit todavía no tiene una guardada. */
/**
 * La dirección propuesta desde el estilo del kit. ADR-025 y SUP-431: siempre Nano Banana Pro por fal.ai, el proveedor
 * por defecto. Con referencias de estilo activas fija el estilo con ellas; sin ellas dibuja solo con el texto. Recraft
 * (SVG plano) queda como opción que el equipo elige a mano en la dirección de arte.
 */
export function direccionDesdeKit(kit: { estilo: string; referenciasEstilo?: unknown } | null | undefined): DireccionArte {
  if (!kit) return structuredClone(DIRECCION_BASE);
  const base = POR_ESTILO[kit.estilo as EstiloKit] ?? POR_ESTILO.Corporativo;
  return { ...base, reglas: [...REGLAS_BASE], proveedor: 'nano-banana' };
}

/** La dirección que usa un curso: la propia, la del kit, la derivada del kit o la base (en ese orden). */
export function direccionDelCurso(propia: unknown, kit: { estilo: string; direccionArte?: unknown } | null | undefined): { direccion: DireccionArte; origen: OrigenDireccion } {
  if (propia && !erroresDireccion(propia).length) return { direccion: normalizarDireccion(propia as DireccionArte), origen: 'curso' };
  if (kit?.direccionArte && !erroresDireccion(kit.direccionArte).length) return { direccion: normalizarDireccion(kit.direccionArte as DireccionArte), origen: 'kit' };
  return { direccion: direccionDesdeKit(kit), origen: kit ? 'derivada' : 'base' };
}

export function normalizarDireccion(d: DireccionArte): DireccionArte {
  return {
    tecnica: d.tecnica.trim(), luz: d.luz.trim(), escenario: d.escenario.trim(),
    reglas: d.reglas.map((r) => r.trim()).filter(Boolean), proveedor: d.proveedor,
    ...(d.fondo?.trim() ? { fondo: d.fondo.trim() } : {}), ...(d.suelo?.trim() ? { suelo: d.suelo.trim() } : {}),
    ...(d.tonos ? { tonos: d.tonos } : {}),
  };
}

/** Errores de una dirección recibida (vacíos, largos o proveedor desconocido); [] si sirve. */
export function erroresDireccion(d: unknown): string[] {
  if (!d || typeof d !== 'object') return ['La dirección de arte no tiene la forma esperada'];
  const x = d as Partial<Record<keyof DireccionArte, unknown>>;
  const errores: string[] = [];
  const nombres = { tecnica: ['La técnica', 'vacía'], luz: ['La luz', 'vacía'], escenario: ['El escenario recurrente', 'vacío'] } as const;
  for (const campo of ['tecnica', 'luz', 'escenario'] as const) {
    const v = x[campo];
    const [nombre, vacio] = nombres[campo];
    if (typeof v !== 'string' || !v.trim()) errores.push(`${nombre} no puede quedar ${vacio}`);
    else if (v.trim().length > LIMITES_DIRECCION.campo) errores.push(`${nombre} pasa de ${LIMITES_DIRECCION.campo} caracteres`);
  }
  if (!Array.isArray(x.reglas) || x.reglas.some((r) => typeof r !== 'string')) errores.push('Las reglas deben ser una lista de textos');
  else {
    const reglas = (x.reglas as string[]).map((r) => r.trim()).filter(Boolean);
    if (reglas.length > LIMITES_DIRECCION.reglas) errores.push(`Hay más de ${LIMITES_DIRECCION.reglas} reglas`);
    if (reglas.some((r) => r.length > LIMITES_DIRECCION.regla)) errores.push(`Una regla pasa de ${LIMITES_DIRECCION.regla} caracteres`);
  }
  if (!PROVEEDORES_IMAGEN.includes(x.proveedor as ProveedorImagen)) errores.push('El proveedor de imágenes debe ser Nano Banana Pro, Gemini 3 Pro Image, GPT Image, Recraft o Adobe Firefly');
  const y = d as { fondo?: unknown; suelo?: unknown; tonos?: unknown };
  if (y.tonos !== undefined && !MODOS_TONOS_SVG.includes(y.tonos as ModoTonosSvg)) errores.push('Los tonos del SVG deben ser «aplanar» o «derivar»');
  for (const [campo, nombre] of [['fondo', 'El fondo libre'], ['suelo', 'El suelo']] as const) {
    const v = y[campo];
    if (v !== undefined && (typeof v !== 'string' || v.trim().length > 60)) errores.push(`${nombre} debe ser un texto de hasta 60 caracteres`);
  }
  return errores;
}

/** Dos direcciones iguales (para avisar que cambiarla obliga a rehacer las imágenes ya hechas, ADR-018). */
export function mismaDireccion(a: DireccionArte, b: DireccionArte): boolean {
  return JSON.stringify(normalizarDireccion(a)) === JSON.stringify(normalizarDireccion(b));
}

/**
 * La parte común del prompt de cada imagen: técnica, luz, escenario, paleta exacta del kit y reglas. La escribe el
 * código, no la IA, para que la serie comparta el estilo aunque IA-11 varíe (ADR-018).
 */
export function estiloComun(d: DireccionArte, paleta: Paleta, notas: string[] = []): string {
  const colores = `primary ${paleta.primario}, secondary ${paleta.secundario}, accent ${paleta.acento}, background ${paleta.fondo}, ink ${paleta.texto}`;
  return [
    `Technique: ${d.tecnica}`, `Lighting: ${d.luz}`, `Recurring setting: ${d.escenario}`, `Exact palette only: ${colores}`,
    `Rules: ${d.reglas.join('; ')}`, ...(notas.length ? [`Art director notes: ${notas.join('; ')}`] : []),
  ].join('. ');
}

// ---------- HU-2004 · Nano Banana Pro con referencias del kit ----------

/** Endpoint de edición de Nano Banana Pro en fal: recibe las referencias de estilo (y, al rehacer, la ilustración actual). */
export const ENDPOINT_NANO_BANANA = 'fal-ai/nano-banana-pro/edit';
/** SUP-431 · Endpoint de texto a imagen de Nano Banana Pro: sin referencias de estilo ni ilustración que rehacer. */
export const ENDPOINT_NANO_BANANA_TEXTO = 'fal-ai/nano-banana-pro';
/** Referencias de estilo activas que admite el kit (fal admite hasta 14; el anexo pide 1 a 3). */
export const MAX_REFERENCIAS_ACTIVAS = 3;
/** Ancho del WebP que va al paquete y peso máximo aceptado (anexo HU-1805, criterio 5). */
export const ANCHO_WEBP_PAQUETE = 1920;
export const PESO_MAX_WEBP = 200 * 1024;

/** Una imagen que fija el estilo de la serie: del cliente o una ilustración ya aprobada, con su licencia (ADR-010). */
export interface ReferenciaEstilo {
  /** Recurso de la biblioteca del cliente (PNG o WebP; JPEG también sirve). */
  recursoId: string;
  origen: 'cliente' | 'aprobada';
  /** Quién tiene los derechos: «Del cliente», «Ilustración generada para el cliente (fal)», «Biblioteca X, licencia Y». */
  licencia: string;
  activa: boolean;
}

export const ORIGENES_REFERENCIA = ['cliente', 'aprobada'] as const;

/** Errores de la lista de referencias del kit (forma, licencia, repetidas y hasta 3 activas); [] si sirve. */
export function erroresReferencias(v: unknown): string[] {
  if (!Array.isArray(v)) return ['Las referencias de estilo deben ser una lista'];
  if (v.length > 12) return ['El kit guarda hasta 12 referencias de estilo'];
  const errores: string[] = [];
  const vistos = new Set<string>();
  for (const [i, x] of v.entries()) {
    const r = x as Partial<Record<keyof ReferenciaEstilo, unknown>> | null;
    const n = i + 1;
    if (!r || typeof r !== 'object') { errores.push(`La referencia ${n} no tiene la forma esperada`); continue; }
    if (typeof r.recursoId !== 'string' || !/^[0-9a-f-]{36}$/i.test(r.recursoId)) errores.push(`La referencia ${n} no indica su imagen`);
    else if (vistos.has(r.recursoId)) errores.push(`La referencia ${n} repite una imagen`);
    else vistos.add(r.recursoId);
    if (!ORIGENES_REFERENCIA.includes(r.origen as ReferenciaEstilo['origen'])) errores.push(`La referencia ${n} debe venir del cliente o de una ilustración aprobada`);
    if (typeof r.licencia !== 'string' || !r.licencia.trim()) errores.push(`La referencia ${n} necesita su licencia: quién tiene los derechos de la imagen`);
    else if (r.licencia.trim().length > 200) errores.push(`La licencia de la referencia ${n} pasa de 200 caracteres`);
    if (typeof r.activa !== 'boolean') errores.push(`La referencia ${n} debe decir si está activa`);
  }
  if (v.filter((x) => (x as { activa?: unknown })?.activa === true).length > MAX_REFERENCIAS_ACTIVAS) errores.push(`Puede haber hasta ${MAX_REFERENCIAS_ACTIVAS} referencias activas`);
  return errores;
}

export const referenciasActivas = (v: unknown): ReferenciaEstilo[] => (Array.isArray(v) ? (v as ReferenciaEstilo[]).filter((r) => r?.activa === true) : []);

/**
 * El prompt base del anexo (HU-1805-anexo-ilustraciones): el asunto del guion, el estilo copiado de las referencias sin
 * copiar su composición, el espacio libre a la izquierda para el texto de la plantilla, el suelo de la serie y sin
 * texto ni personas. Lo escribe el código; el asunto sale de IA-11.
 */
export function promptNanoBanana(o: { asunto: string; fondo?: string | undefined; suelo?: string | undefined; notas?: string[]; personaje?: { rasgos: string; conEscenario: boolean } }): string {
  const asunto = o.asunto.replace(/[\r\n]+/g, ' ').trim().replace(/\.$/, '');
  const fondo = o.fondo?.trim() || 'white';
  const suelo = o.suelo?.trim();
  const p = o.personaje;
  return [
    p
      ? `Create a new educational illustration in exactly the same visual style as the reference images (same hand-painted digital texture, same palette, same level of detail), but do not copy their composition. The main character must be the same person as in the reference images (same face, hair, clothes and proportions). ${p.rasgos.replace(/[\r\n]+/g, ' ').trim()}${p.conEscenario ? ' Use the same setting as the reference scene, keeping its elements.' : ''}`.replace(/\s+$/, '')
      : 'Create a new educational illustration in exactly the same visual style as the reference image(s) (same hand-painted digital texture, same palette, same level of detail), but do not copy their composition.',
    `New subject: ${asunto}.`,
    `Place the subject on the right two thirds of the image and leave clean empty ${fondo} space on the left for text.`,
    ...(suelo ? [`Keep the same ${suelo} strip at the bottom as the reference.`] : []),
    p ? 'No text, no letters, no numbers, no labels, no logos. The main character is the only person; any ID badge is blank.' : 'No text, no letters, no numbers, no labels, no people.',
    ...(o.notas?.length ? [`Art director notes: ${o.notas.join('; ')}.`] : []),
  ].join(' ');
}

/** Al rehacer con indicaciones: la ilustración actual va como primera imagen y la indicación del revisor como prompt. */
export function promptRehacerNanoBanana(indicaciones: string[], o: { conPersonaje?: boolean } = {}): string {
  const cierre = o.conPersonaje
    ? 'Keep the main character exactly the same person as in the character references. No text, no letters, no numbers, no labels, no logos; no other people.'
    : 'No text, no letters, no numbers, no labels, no people.';
  return `Edit the first image: ${indicaciones.map((t) => t.replace(/[\r\n]+/g, ' ').trim()).join('; ')}. Keep everything else, the same style and composition. ${cierre}`;
}

// ---------- Lo que guarda la etapa ----------

/** Imágenes de la muestra que se dibujan antes del lote (SUP-380: 3 a 4). */
export const TAMANO_MUESTRA = 4;

export interface PedidoIlustracion {
  /** `<pantalla>-imagen`, `<pantalla>-escena` o `<pantalla>-<n>`: único en el curso. */
  pedidoId: string;
  pantallaId: string;
  uso: 'principal' | 'icono' | 'fondo' | 'escena';
  descripcion: string;
}

export interface ImagenIlustracion {
  pedidoId: string;
  pantallaId: string;
  uso: PedidoIlustracion['uso'];
  descripcion: string;
  /** Recurso del almacenamiento (uuid): uno generado o uno de la biblioteca. */
  recursoId: string;
  mime: string;
  prompt: string;
  alt: string;
  decorativa: boolean;
  /** true si se tomó de la biblioteca del cliente (no costó). */
  reutilizada: boolean;
  costoUsd: number;
  /** Sujeto y escena (sin el estilo común): se reusa al rehacer la imagen sola (HU-1807). */
  sujeto?: string;
  /** Proporción con que se pidió, para rehacerla igual. */
  relacionAspecto?: '1:1' | '4:3' | '16:9' | '3:4' | '9:16';
  /** HU-1806 · Variantes generadas en la misma llamada; `recursoId` es la elegida. */
  variantes?: { recursoId: string; mime: string }[];
  /** HU-1807 · Veces que se rehízo sola y las indicaciones que se dieron. */
  rehechos?: number;
  indicaciones?: string[];
  /** HU-2004 · Nano Banana Pro: el PNG original guardado como evidencia (ADR-010), la petición de fal y las referencias usadas. */
  original?: string;
  requestId?: string;
  referencias?: string[];
  /** Cierre 4.3 · Modelo que la dibujó (con Nano Banana Pro, el de edición con referencias o el de solo texto). */
  modelo?: string;
  /** HU-2005 · Si salió del respaldo (el principal siguió fallando), el proveedor que la dibujó. */
  respaldo?: string;
  /** HU-2014 · Lleva al personaje del cliente (su ficha aprobada fue de referencia). */
  conPersonaje?: boolean;
  /** HU-2006 · Recraft: el SVG original del proveedor (evidencia C2PA) y el reparto de color por rol del normalizado. */
  proporciones?: RepartoColor;
  /** HU-2006 · Por qué el reparto se aleja del de la muestra (no bloquea: lo decide el revisor, ADR-017). */
  revisarColor?: string[];
}

/** HU-2006 · Fracción de la imagen que ocupa cada rol de color del kit (suma 1). */
export type RepartoColor = Record<'fondo' | 'estructura' | 'acento' | 'detalle', number>;

export interface IlustracionesCurso {
  /** `muestra`: espera que se apruebe la serie de prueba; `lote`: todas dibujadas. */
  fase: 'muestra' | 'lote';
  direccion: DireccionArte;
  origenDireccion: OrigenDireccion;
  paleta: Paleta;
  /** Indicaciones del diseñador al rehacer la muestra (notas para el director de arte). */
  notas: string[];
  /** Pedidos de imagen del curso, en orden de pantalla. */
  total: number;
  muestraIds: string[];
  imagenes: ImagenIlustracion[];
  /** La API la marca al aprobar la muestra: la etapa vuelve a correr y dibuja el lote. */
  muestraAprobada?: boolean;
  simulada: boolean;
  advertencias: string[];
  /** Pantallas editadas a mano que no reciben imagen nueva en el curso (HU-1822). */
  sinTocar?: string[];
  /** HU-1807 · Decisiones por imagen que la API dejó para que el worker las aplique. */
  pendientes?: DecisionesImagenes;
  /** HU-2006 · Recraft: el reparto de color de la muestra aprobada, contra el que se compara el lote. */
  repartoReferencia?: RepartoColor;
}

// ---------- Aprobación por imagen, variantes y gasto previsto (ADR-019) ----------

/** Variantes por pedido en una sola llamada (HU-1806, SUP-382). */
export const MAX_VARIANTES = 4;
/** Veces que una imagen se puede rehacer sola, como las rondas de una etapa (controla el gasto). */
export const MAX_REHECHOS_IMAGEN = 5;
export const LARGO_MAX_INDICACION_IMAGEN = 300;
/**
 * USD estimados por imagen para el gasto previsto (HU-1812): la tarifa de lista de Recraft para SVG (SUP-392). El
 * costo registrado es el real de cada llamada; este número solo sirve para avisar antes de encolar.
 */
export const COSTO_IMAGEN_ESTIMADO_USD = 0.08;

export interface DecisionesImagenes {
  /** Rehacer con su indicación; con `variantes` > 1, varias en la misma llamada (HU-1806). */
  rehacer?: { pedidoId: string; indicacion: string; variantes?: number }[];
  /** Cambiar por un recurso de la biblioteca del cliente: no llama al proveedor ni suma costo (SUP-383). */
  reemplazar?: { pedidoId: string; recursoId: string }[];
  /** Elegir otra de las variantes ya generadas: no vuelve a llamar al proveedor (SUP-382). */
  elegir?: { pedidoId: string; recursoId: string }[];
}

/** Errores de las decisiones sobre las imágenes de la etapa (ids, indicaciones, variantes y rehechos); [] si sirven. */
export function erroresDecisiones(d: Pick<IlustracionesCurso, 'fase' | 'imagenes'> | null | undefined, x: DecisionesImagenes): string[] {
  if (!d || d.fase !== 'lote') return ['Las imágenes se deciden una por una cuando ya están todas; la muestra se aprueba o se rehace entera'];
  const errores: string[] = [];
  const porId = new Map(d.imagenes.map((i) => [i.pedidoId, i]));
  const vistos = new Set<string>();
  const todas = [...(x.rehacer ?? []), ...(x.reemplazar ?? []), ...(x.elegir ?? [])];
  if (!todas.length) return ['Elige al menos una imagen para rehacer, cambiar o elegir otra variante'];
  for (const t of todas) {
    if (!porId.has(t.pedidoId)) errores.push(`La imagen ${t.pedidoId} no es de este curso`);
    else if (vistos.has(t.pedidoId)) errores.push(`La imagen ${t.pedidoId} tiene más de una decisión`);
    vistos.add(t.pedidoId);
  }
  for (const r of x.rehacer ?? []) {
    const i = porId.get(r.pedidoId);
    const texto = r.indicacion?.trim() ?? '';
    if (!texto) errores.push(`Escribe qué cambiar en ${r.pedidoId}`);
    else if (texto.length > LARGO_MAX_INDICACION_IMAGEN) errores.push(`La indicación de ${r.pedidoId} pasa de ${LARGO_MAX_INDICACION_IMAGEN} caracteres`);
    if (r.variantes !== undefined && (!Number.isInteger(r.variantes) || r.variantes < 1 || r.variantes > MAX_VARIANTES)) errores.push(`Las variantes de ${r.pedidoId} van de 1 a ${MAX_VARIANTES}`);
    if (i && (i.rehechos ?? 0) >= MAX_REHECHOS_IMAGEN) errores.push(`${r.pedidoId} ya se rehízo ${MAX_REHECHOS_IMAGEN} veces: cámbiala por una de la biblioteca o edítala en el editor`);
  }
  for (const e of x.elegir ?? []) {
    const i = porId.get(e.pedidoId);
    if (i && !(i.variantes ?? []).some((v) => v.recursoId === e.recursoId)) errores.push(`${e.recursoId} no es una variante de ${e.pedidoId}`);
  }
  return errores;
}

/** Imágenes que se pagarían: lo que falta tras la muestra, o las rehechas por sus variantes (HU-1812). */
export function imagenesPrevistas(d: Pick<IlustracionesCurso, 'fase' | 'imagenes' | 'total'>, x?: DecisionesImagenes): number {
  if (x) return (x.rehacer ?? []).reduce((n, r) => n + (r.variantes ?? 1), 0);
  return d.fase === 'muestra' ? Math.max(0, d.total - d.imagenes.length) : 0;
}

/** HU-1812 · Gasto previsto en USD con la tarifa de referencia. */
export const gastoPrevistoUsd = (imagenes: number) => Math.round(imagenes * COSTO_IMAGEN_ESTIMADO_USD * 100) / 100;

/** Los pedidos de imagen de las pantallas compuestas (etapa 4), con id único por pantalla. */
export function pedidosDelCurso(pantallas: readonly { id: string; pedidosImagen: readonly { id: string; uso: PedidoIlustracion['uso']; descripcion: string }[] }[]): PedidoIlustracion[] {
  const vistos = new Set<string>();
  const lista: PedidoIlustracion[] = [];
  for (const p of pantallas) {
    p.pedidosImagen.forEach((x, i) => {
      // La escena de una exploración ya lleva `<pantalla>-escena`; los demás pedidos se nombran por pantalla y uso.
      let id = x.id.startsWith(`${p.id}-`) ? x.id : x.uso === 'principal' ? `${p.id}-imagen` : `${p.id}-${x.uso}-${i + 1}`;
      if (vistos.has(id)) id = `${p.id}-${x.uso}-${i + 1}`;
      vistos.add(id);
      lista.push({ pedidoId: id, pantallaId: p.id, uso: x.uso, descripcion: x.descripcion });
    });
  }
  return lista;
}

/**
 * Los pedidos de la muestra: hasta `n`, de pantallas distintas y repartidos a lo largo del curso, prefiriendo las
 * imágenes principales y las escenas (son las que más muestran el estilo). Lo que se juzga es la serie junta.
 */
export function elegirMuestra(pedidos: readonly PedidoIlustracion[], n = TAMANO_MUESTRA): string[] {
  const peso = (u: PedidoIlustracion['uso']) => (u === 'escena' ? 0 : u === 'principal' ? 1 : u === 'fondo' ? 2 : 3);
  const porPantalla = new Map<string, PedidoIlustracion>();
  for (const p of pedidos) {
    const ya = porPantalla.get(p.pantallaId);
    if (!ya || peso(p.uso) < peso(ya.uso)) porPantalla.set(p.pantallaId, p);
  }
  const candidatos = [...porPantalla.values()];
  if (candidatos.length <= n) {
    const elegidos = candidatos.map((p) => p.pedidoId);
    for (const p of pedidos) if (elegidos.length < n && !elegidos.includes(p.pedidoId)) elegidos.push(p.pedidoId);
    return elegidos;
  }
  // Repartidos: el primero, el último y los de en medio a la misma distancia.
  const elegidos: string[] = [];
  for (let i = 0; i < n; i++) elegidos.push(candidatos[Math.round((i * (candidatos.length - 1)) / (n - 1))]!.pedidoId);
  return [...new Set(elegidos)];
}

export function textoIlustraciones(d: Pick<IlustracionesCurso, 'fase' | 'imagenes' | 'total' | 'muestraIds'>, terminado: boolean): string {
  const reutilizadas = d.imagenes.filter((x) => x.reutilizada).length;
  const extra = reutilizadas ? ` (${reutilizadas} de la biblioteca)` : '';
  if (d.fase === 'muestra') {
    return terminado
      ? `Muestra de ${d.imagenes.length} ${d.imagenes.length === 1 ? 'imagen' : 'imágenes'} con la dirección de arte${extra}: apruébala para dibujar las ${d.total}`
      : `${d.imagenes.length} de ${d.muestraIds.length} imágenes de la muestra listas`;
  }
  return terminado ? `${d.imagenes.length} ${d.imagenes.length === 1 ? 'ilustración lista' : 'ilustraciones listas'}${extra}` : `${d.imagenes.length} de ${d.total} ilustraciones listas`;
}
