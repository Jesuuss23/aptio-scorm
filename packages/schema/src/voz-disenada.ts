// HU-2016 · Voz diseñada desde una descripción (ADR-025, docs/ia-multimedia/06-avatar-del-cliente.md §10). El diseñador
// de voces de ElevenLabs en fal crea la voz a partir de una descripción y una frase de muestra, y la guarda con un nombre
// (`voice_id`). Antes de ofrecerla para el kit, Aptio comprueba que esa voz funciona en Eleven v4 con una frase corta:
// el diseñador es de la familia v3 y nada garantiza que su voz sirva en v4 (SUP-428). Resuelve la voz femenina peruana
// que faltaba entre las voces por defecto.

/** Endpoint del diseñador de voces (Eleven v3) en fal y su precio: US$ 0,10 por cada 1.000 caracteres de la muestra. */
export const ENDPOINT_DISENO_VOZ = 'fal-ai/elevenlabs/text-to-voice/design/eleven-v3';
export const COSTO_MIL_CARACTERES_DISENO = 0.1;
/** Eleven v4 cobra US$ 0,08 por cada 1.000 caracteres: la frase de comprobación cuesta menos de un centavo. */
export const COSTO_MIL_CARACTERES_V4 = 0.08;

export const ESTADOS_VOZ_DISENADA = ['GENERANDO', 'COMPROBANDO', 'LISTA', 'ERROR'] as const;
export type EstadoVozDisenada = (typeof ESTADOS_VOZ_DISENADA)[number];

/** Límites de ElevenLabs: la descripción de 20 a 1.000 caracteres y la muestra de 100 a 1.000. */
export const LIMITES_VOZ = { nombre: [2, 60], descripcion: [20, 1000], texto: [100, 1000] } as const;

/** La voz femenina peruana pendiente, como sugerencia para el formulario (se puede cambiar). */
export const DESCRIPCION_VOZ_PERUANA =
  'Peruvian woman in her mid-thirties from Lima, warm and clear voice, neutral Latin American Spanish accent, friendly and confident, calm pace, like a corporate e-learning narrator.';

/** Frase de muestra en español, con el tono de una narración de curso (entre 100 y 1.000 caracteres). */
export const TEXTO_MUESTRA_VOZ =
  'Hola, te doy la bienvenida a este curso. En los próximos minutos vas a aprender, paso a paso, cómo trabajar de forma segura. Presta atención a cada ejemplo y, al final, pon a prueba lo que aprendiste.';

/** Frase corta con la que se comprueba la voz en Eleven v4 antes de ofrecerla para el kit. */
export const FRASE_PRUEBA_V4 = 'Esta es la voz diseñada para el curso, ahora con Eleven v4.';

export interface PedidoVozDisenada {
  nombre: string;
  descripcion: string;
  texto: string;
}

/** Los errores del pedido, en español; vacío si es válido. */
export function erroresVozDisenada(p: Partial<PedidoVozDisenada>): string[] {
  const errores: string[] = [];
  const largo = (v: unknown) => (typeof v === 'string' ? v.trim().length : 0);
  const [nMin, nMax] = LIMITES_VOZ.nombre;
  const [dMin, dMax] = LIMITES_VOZ.descripcion;
  const [tMin, tMax] = LIMITES_VOZ.texto;
  if (largo(p.nombre) < nMin || largo(p.nombre) > nMax) errores.push(`El nombre de la voz debe tener de ${nMin} a ${nMax} caracteres`);
  if (largo(p.descripcion) < dMin || largo(p.descripcion) > dMax) errores.push(`La descripción debe tener de ${dMin} a ${dMax} caracteres`);
  if (largo(p.texto) < tMin || largo(p.texto) > tMax) errores.push(`La frase de muestra debe tener de ${tMin} a ${tMax} caracteres`);
  return errores;
}

const redondear = (n: number) => Math.round(n * 10_000) / 10_000;

/** Costo estimado: el diseño de la muestra más la comprobación en Eleven v4. */
export function costoVozDisenadaUsd(texto: string): number {
  return redondear((texto.trim().length / 1000) * COSTO_MIL_CARACTERES_DISENO + (FRASE_PRUEBA_V4.length / 1000) * COSTO_MIL_CARACTERES_V4);
}

/** La entrada del diseñador: la descripción, la muestra dada (sin texto automático), el nombre y la semilla, si hay. */
export function entradaDisenoVoz(p: PedidoVozDisenada, semilla?: number): Record<string, unknown> {
  return {
    prompt: p.descripcion.trim(), text: p.texto.trim(), auto_generate_text: false, voice_name: p.nombre.trim(),
    output_format: 'mp3_44100_128', enable_safety_checker: true, ...(semilla !== undefined ? { seed: semilla } : {}),
  };
}

export interface ResultadoDisenoVoz {
  /** La voz guardada: el id que va al kit. */
  voiceId: string | null;
  semilla: number | null;
  /** El id de la vista previa elegida (la primera). */
  vistaPreviaId: string | null;
}

/** Lee la salida del diseñador: `voice_id` (la voz guardada), `seed` y la primera vista previa. */
export function resultadoDisenoVoz(salida: unknown): ResultadoDisenoVoz {
  const s = salida && typeof salida === 'object' ? (salida as Record<string, unknown>) : {};
  const previa = Array.isArray(s.previews) ? (s.previews[0] as Record<string, unknown> | undefined) : undefined;
  const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return {
    voiceId: texto(s.voice_id),
    semilla: typeof s.seed === 'number' ? s.seed : null,
    vistaPreviaId: texto(previa?.generated_voice_id),
  };
}
