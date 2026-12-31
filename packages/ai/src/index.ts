export { describirError, esquemaCurso, esquemaSalida, leerSalidaSimulada, tareasSimuladas, validarSalida, type ResultadoSimulado } from './simulado.js';
export {
  type AudioVoz, costoVoz, duracionAudio, hashNarracion, idiomaDeVoz, licenciaVoz, MODELO_ELEVENLABS, MS_POR_CARACTER_SIMULADO, type PedidoVoz, type Sintetizador,
  conRitmo, entradaElevenV4, escalarTiempos, RITMO_VOZ, MODELO_ELEVEN_V4, sintetizadorDesdeEntorno, sintetizarElevenLabs, sintetizarElevenV4, TARIFA_ELEVEN_V4_USD_MILLON, VozRetirada, sintetizarGoogle, TARIFA_ELEVENLABS_USD_MILLON, TARIFA_VOZ_USD_MILLON, textoHablado, VozNoDisponible, vozSimulada,
} from './voz.js';
export { fuentesChatParaPrompt, materialParaPrompt, neutralizar, type PaginaMaterial, paginasParaPrompt, pareceInstruccion, textoSeguro } from './material.js';
export {
  armarPrompt, type CalidadTarea, type Consumo, costoTexto, ejecutarTarea, type EsfuerzoTexto, INSTRUCCION_SEGUNDA_PASADA, INTENTOS_MAXIMOS, leerJson, type MensajeProveedor, MODELOS_RETIRADOS, modeloVigente, type PromptArmado, type ProveedorTexto,
  proveedorSimulado, type RespuestaProveedor, type ResultadoTarea, SalidaNoValida, SIN_CONSUMO, TARIFAS,
} from './texto.js';
export { MODELO_POR_DEFECTO, type NombreProveedorTexto, probarAnthropic, proveedorAnthropic, proveedorDesdeEntorno, PROVEEDORES_TEXTO } from './anthropic.js';
export { MODELO_OPENAI_POR_DEFECTO, probarOpenAI, proveedorOpenAI, textoDeRespuesta, variableOpenAI } from './openai.js';
export { MODELO_GEMINI_POR_DEFECTO, probarGemini, proveedorGemini, textoDeGemini, variableGemini } from './gemini.js';
export {
  costoTranscripcion, type ProveedorTranscripcion, SEGUNDOS_POR_TRAMO, type SegmentoTranscripcion, TARIFA_TRANSCRIPCION_USD_MINUTO, TranscripcionNoDisponible,
  transcriptorDesdeEntorno, transcriptorGoogle, transcriptorSimulado, type TramoAudio,
} from './transcripcion.js';
export {
  BocaNoDisponible, bocaDeLetra, bocasDeRhubarb, bocasSimuladas, type CalculadorBocas, calculadorSimulado, type FormaBoca, type MarcaBoca, normalizarBocas,
  type PedidoBoca, type ResultadoBoca,
} from './boca.js';
export { aVtt, MAX_CARACTERES_SUBTITULO, type Subtitulo, subtitulosDeNarracion, tiempoVtt } from './subtitulos.js';
export {
  aplanarBloques, type BloqueTiempos, ErrorTiemposVoz, MODELO_SCRIBE_V2, type PalabraConPosicion, type PalabraConTiempo, palabrasConPosicion, palabrasDesdeBloques,
  palabrasDesdeScribe, posicionarPalabras, type RangoPronunciacion, restaurarEscrito,
} from './narracion/tiempos-voz.js';
export { costoScribe, TARIFA_SCRIBE_V2_USD_MINUTO, type Transcripcion, transcribirScribe } from './narracion/scribe.js';
export { aSubtitulosVtt, aWebVtt, REGLAS_HORIZONTAL, REGLAS_VERTICAL, type ReglasSubtitulos, segmentarSubtitulos, type TramoSubtitulo } from './narracion/subtitulos-palabras.js';
export {
  costoImagen, type GeneradorImagen, generadorImagenDesdeEntorno, costoGeminiImage, costoGptImage, geminiImageSimulado, generarGeminiImage, generarGptImage, generarNanoBanana, generarRecraft, gptImageSimulado, MODELO_GPT_IMAGE, MODELO_GEMINI_IMAGE, PREVISTO_GEMINI_IMAGE_USD, PREVISTO_GPT_IMAGE_USD, TARIFA_GEMINI_IMAGE_USD_MILLON, TOKENS_GEMINI_IMAGE, TAMANO_GPT_IMAGE, TARIFA_GPT_IMAGE_USD_MILLON, MODELO_NANO_BANANA, type ImagenGenerada, ImagenNoDisponible, imagenSimulada, licenciaImagen,
  MODELO_RECRAFT, type PedidoImagenProveedor, type RelacionAspecto, TARIFA_RECRAFT_USD,
} from './imagen.js';
export { type GeneradorMovimiento, generadorMovimientoDesdeEntorno, generarMovimientoGemini, type MovimientoGenerado, type PedidoMovimiento } from './movimiento.js';
// HU-2002 y HU-2003 (ADR-025) · Conexión con fal: cola, webhook firmado, archivos y tarifas.
export * from './fal/cliente.js';
export * from './fal/firma.js';
export * from './fal/tarifas.js';
export * from './corte.js';
