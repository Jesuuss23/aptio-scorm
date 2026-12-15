/** Una página del material del cliente: texto real o reconocido por OCR (HU-0304, CP-033). */
export interface Pagina {
  n: number;
  texto: string;
  /** true si la página era una imagen y el texto salió del OCR. */
  escaneada: boolean;
  /** HU-2018 · Curso de Storyline: video, audio e imágenes que usa la diapositiva (solo el nombre del archivo). */
  medios?: string[];
}

/** Reconoce texto en una imagen PNG. Se inyecta para poder probar sin OCR. */
export type Ocr = (png: Uint8Array) => Promise<string>;
