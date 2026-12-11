// HU-1805 y HU-1808 (ADR-018) · Dirección de arte de las ilustraciones y lo que guarda la etapa 5 «Ilustraciones».
// La dirección son cinco campos (SUP-379): técnica, luz, escenario recurrente, reglas para todas las imágenes y
// proveedor. Se derivan del kit, se guardan en él y los cursos siguientes del cliente la heredan; un curso puede
// sobrescribirla sin cambiar el kit. Antes del lote se dibuja una muestra de pocas imágenes que se aprueba (SUP-380).
import type { EstiloKit, Paleta } from './marca.js';

export const PROVEEDORES_IMAGEN = ['recraft', 'firefly'] as const;
export type ProveedorImagen = (typeof PROVEEDORES_IMAGEN)[number];
export const NOMBRE_PROVEEDOR_IMAGEN: Record<ProveedorImagen, string> = { recraft: 'Recraft', firefly: 'Adobe Firefly' };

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
}

/** De dónde sale la dirección que usa un curso. */
export type OrigenDireccion = 'curso' | 'kit' | 'derivada' | 'base';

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
export const DIRECCION_BASE: DireccionArte = { ...POR_ESTILO.Corporativo, reglas: [...REGLAS_BASE], proveedor: 'recraft' };

/** La dirección que se propone desde el estilo del kit, cuando el kit todavía no tiene una guardada. */
export function direccionDesdeKit(kit: { estilo: string } | null | undefined): DireccionArte {
  if (!kit) return structuredClone(DIRECCION_BASE);
  const base = POR_ESTILO[kit.estilo as EstiloKit] ?? POR_ESTILO.Corporativo;
  return { ...base, reglas: [...REGLAS_BASE], proveedor: 'recraft' };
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
  if (!PROVEEDORES_IMAGEN.includes(x.proveedor as ProveedorImagen)) errores.push('El proveedor de imágenes debe ser Recraft o Adobe Firefly');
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
}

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
