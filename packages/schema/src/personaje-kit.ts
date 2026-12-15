// HU-2012 · Personaje del cliente en el kit (ADR-025, docs/ia-multimedia/06-avatar-del-cliente.md). El avatar que trae
// la empresa («nuestra presentadora»): sus imágenes de referencia por vista, su escenario típico, su voz, el bloque de
// rasgos fijos que va en cada prompt y los derechos. Sin titular y licencia no se guarda; si está basado en una persona
// real, exige el consentimiento. Los logos nunca los genera la IA: van como capa. La ficha (HU-2013) se aprueba aparte.

/** Las vistas de una imagen de referencia del personaje. */
export const VISTAS_PERSONAJE = ['frente', 'perfil', 'espalda', 'expresion', 'cuerpo_entero', 'escena_original'] as const;
export type VistaPersonaje = (typeof VISTAS_PERSONAJE)[number];
export const NOMBRE_VISTA: Record<VistaPersonaje, string> = {
  frente: 'De frente', perfil: 'De perfil', espalda: 'De espalda', expresion: 'Expresión', cuerpo_entero: 'Cuerpo entero', escena_original: 'Escena original',
};

export const LICENCIAS_PERSONAJE = ['propio', 'licenciado', 'stock'] as const;
export type LicenciaPersonaje = (typeof LICENCIAS_PERSONAJE)[number];
export const NOMBRE_LICENCIA_PERSONAJE: Record<LicenciaPersonaje, string> = {
  propio: 'Propio del cliente', licenciado: 'Licenciado por un tercero', stock: 'De un banco de imágenes',
};

export const ORIGENES_VOZ_PERSONAJE = ['biblioteca', 'catalogo', 'disenada'] as const;
export type OrigenVozPersonaje = (typeof ORIGENES_VOZ_PERSONAJE)[number];

/** Cuántas imágenes de referencia (la primera es la principal) y los largos de los textos. */
export const LIMITES_PERSONAJE = { referencias: 4, nombre: 80, rasgos: 600, titular: 120, voz: 80 } as const;

/** El aviso que se muestra con una licencia de banco de imágenes (no impide guardar). */
export const AVISO_STOCK = 'Verifica que la licencia del banco de imágenes permite usarlo como personaje de marca y en material derivado.';

export interface ReferenciaPersonaje {
  /** Imagen de la biblioteca del cliente (PNG, JPEG o WebP). */
  recursoId: string;
  vista: VistaPersonaje;
}

export interface DerechosPersonaje {
  /** Quién es dueño del personaje. */
  titular: string;
  licencia: LicenciaPersonaje;
  /** Documento de la biblioteca del cliente: contrato, licencia del banco de imágenes, etc. */
  evidenciaRecursoId?: string | null;
  basadoEnPersonaReal: boolean;
  /** Obligatorio si está basado en una persona real: el consentimiento firmado, en la biblioteca del cliente. */
  consentimientoRecursoId?: string | null;
}

export interface PersonajeKit {
  /** «Presentadora SUNAT». */
  nombre: string;
  /** Rasgos fijos en inglés que se repiten en cada prompt (cara, peinado, ropa, accesorios). */
  descripcionPrompt: string;
  /** De 1 a 4 imágenes; la primera es la principal. */
  referencias: ReferenciaPersonaje[];
  /** La escena típica del cliente (oficina, planta, campo); imagen de su biblioteca. */
  escenarioRecursoId?: string | null;
  voz: { id: string; nombre: string; origen: OrigenVozPersonaje } | null;
  /** Siempre verdadero: los logos no los genera la IA, van como capa. */
  logosComoCapa: true;
  derechos: DerechosPersonaje;
  /** HU-2013 · Nada se produce con el personaje hasta que el cliente aprueba su ficha. Al guardar vuelve a falso. */
  fichaAprobada: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Lo que impide guardar el personaje; [] si sirve. */
export function erroresPersonajeKit(v: unknown): string[] {
  const p = v as Partial<Record<keyof PersonajeKit, unknown>> | null;
  if (!p || typeof p !== 'object') return ['El personaje no tiene la forma esperada'];
  const errores: string[] = [];
  const nombre = texto(p.nombre);
  if (!nombre) errores.push('El personaje necesita un nombre');
  else if (nombre.length > LIMITES_PERSONAJE.nombre) errores.push(`El nombre tiene hasta ${LIMITES_PERSONAJE.nombre} caracteres`);
  const rasgos = texto(p.descripcionPrompt);
  if (!rasgos) errores.push('Describe los rasgos fijos del personaje (en inglés): cara, peinado, ropa y accesorios');
  else if (rasgos.length > LIMITES_PERSONAJE.rasgos) errores.push(`Los rasgos tienen hasta ${LIMITES_PERSONAJE.rasgos} caracteres`);
  const refs = Array.isArray(p.referencias) ? p.referencias as Partial<ReferenciaPersonaje>[] : null;
  if (!refs || !refs.length) errores.push('Sube al menos una imagen del personaje');
  else if (refs.length > LIMITES_PERSONAJE.referencias) errores.push(`El personaje tiene hasta ${LIMITES_PERSONAJE.referencias} imágenes de referencia`);
  else {
    const vistos = new Set<string>();
    refs.forEach((r, i) => {
      if (!r || typeof r.recursoId !== 'string' || !UUID.test(r.recursoId)) errores.push(`La imagen ${i + 1} no indica su archivo`);
      else if (vistos.has(r.recursoId)) errores.push(`La imagen ${i + 1} está repetida`);
      else vistos.add(r.recursoId);
      if (!VISTAS_PERSONAJE.includes(r?.vista as VistaPersonaje)) errores.push(`Indica la vista de la imagen ${i + 1}`);
    });
  }
  if (p.escenarioRecursoId != null && (typeof p.escenarioRecursoId !== 'string' || !UUID.test(p.escenarioRecursoId))) errores.push('El escenario no indica su imagen');
  if (p.voz != null) {
    const voz = p.voz as Partial<NonNullable<PersonajeKit['voz']>>;
    if (!texto(voz.id) || !texto(voz.nombre)) errores.push('La voz del personaje necesita su identificador y su nombre');
    else if (texto(voz.nombre).length > LIMITES_PERSONAJE.voz || texto(voz.id).length > LIMITES_PERSONAJE.voz) errores.push(`La voz tiene hasta ${LIMITES_PERSONAJE.voz} caracteres`);
    if (!ORIGENES_VOZ_PERSONAJE.includes(voz.origen as OrigenVozPersonaje)) errores.push('Indica de dónde viene la voz: biblioteca, catálogo o diseñada');
  }
  if (p.logosComoCapa !== true) errores.push('Los logos del cliente van como capa: la IA no los genera');
  const d = p.derechos as Partial<DerechosPersonaje> | undefined;
  if (!d || typeof d !== 'object') errores.push('Indica el titular y la licencia del personaje');
  else {
    const titular = texto(d.titular);
    if (!titular) errores.push('Indica el titular del personaje: quién es dueño de él');
    else if (titular.length > LIMITES_PERSONAJE.titular) errores.push(`El titular tiene hasta ${LIMITES_PERSONAJE.titular} caracteres`);
    if (!LICENCIAS_PERSONAJE.includes(d.licencia as LicenciaPersonaje)) errores.push('Indica la licencia del personaje: propio, licenciado o de un banco de imágenes');
    if (d.evidenciaRecursoId != null && (typeof d.evidenciaRecursoId !== 'string' || !UUID.test(d.evidenciaRecursoId))) errores.push('La evidencia de la licencia no indica su archivo');
    if (typeof d.basadoEnPersonaReal !== 'boolean') errores.push('Indica si el personaje está basado en una persona real');
    else if (d.basadoEnPersonaReal && (typeof d.consentimientoRecursoId !== 'string' || !UUID.test(d.consentimientoRecursoId))) {
      errores.push('Un personaje basado en una persona real necesita su consentimiento firmado');
    }
  }
  return errores;
}

/** Avisos que no impiden guardar (la licencia de banco de imágenes). */
export const avisosPersonajeKit = (p: Pick<PersonajeKit, 'derechos'>): string[] => (p.derechos.licencia === 'stock' ? [AVISO_STOCK] : []);

/** Los recursos que el personaje usa (imágenes, escenario y documentos), para comprobar que son del cliente. */
export function recursosPersonaje(p: PersonajeKit): { imagenes: string[]; documentos: string[] } {
  return {
    imagenes: [...p.referencias.map((r) => r.recursoId), ...(p.escenarioRecursoId ? [p.escenarioRecursoId] : [])],
    documentos: [p.derechos.evidenciaRecursoId, p.derechos.basadoEnPersonaReal ? p.derechos.consentimientoRecursoId : null].filter((x): x is string => Boolean(x)),
  };
}

/** El personaje como se guarda: textos recortados, sin consentimiento si no es una persona real y la ficha sin aprobar. */
export function normalizarPersonaje(p: PersonajeKit): PersonajeKit {
  return {
    nombre: p.nombre.trim(),
    descripcionPrompt: p.descripcionPrompt.trim(),
    referencias: p.referencias.map((r) => ({ recursoId: r.recursoId, vista: r.vista })),
    escenarioRecursoId: p.escenarioRecursoId ?? null,
    voz: p.voz ? { id: p.voz.id.trim(), nombre: p.voz.nombre.trim(), origen: p.voz.origen } : null,
    logosComoCapa: true,
    derechos: {
      titular: p.derechos.titular.trim(), licencia: p.derechos.licencia, evidenciaRecursoId: p.derechos.evidenciaRecursoId ?? null,
      basadoEnPersonaReal: p.derechos.basadoEnPersonaReal, consentimientoRecursoId: p.derechos.basadoEnPersonaReal ? p.derechos.consentimientoRecursoId ?? null : null,
    },
    fichaAprobada: false,
  };
}
