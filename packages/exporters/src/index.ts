// @aptio/exporters · paquetes de entrega (M12). HU-1202: SCORM 1.2 de un solo SCO. HU-1201: validar antes de exportar.
// HU-1203: HTML autocontenido. HU-1406: créditos de IA. HU-1205: kit de gamificación para el LMS.
export { armarContenido, comprimir, construirScorm12, type ContenidoPaquete, FECHA_ZIP, indexHtml, INICIAR_JS, type EntradaScorm12, type PaqueteScorm12, type RecursoPaquete } from './scorm12.ts';
export { escaparXml, identificador, manifiestoScorm12, type DatosManifiesto } from './manifiesto.ts';
export { codigoReproductor } from './reproductor.ts';
export { ALTERNATIVAS_PESO, avisoSinVozIngles, INTENTOS_PEOR_CASO, MB, type PesoRecurso, type RecursoPesado, type FormatoValidable, validarExportacion, validarScorm12, type ValidacionScorm12 } from './validar.ts';
export { CONTROLES, type ContextoControl, type EstadoControl, type IdControl, type ItemControl, listaControl, META_IMAGEN_KB, META_MB_POR_23_PANTALLAS, META_VIDEO_KB_SEG, TITULO_CONTROL } from './lista-control.ts';
export { construirHtml, type EntradaHtml, LEEME_HTML } from './html.ts';
export { armarCreditos, avisoCreditos, esDeIa, nombreProveedor, type ProcedenciaRecurso, PROVEEDOR_APTIO } from './creditos.ts';
export { cursoBilingue, IDIOMAS_BILINGUE, type ModoIdioma, pantallasSinVozIngles, textosEnIngles } from './bilingue.ts';
export {
  ANILLOS, construirKitGamificacion, type CursoKit, type EntradaKitGamificacion, enIdioma, guiaHtml, type IdiomaKit, type InsigniaKit, insigniasDelCurso, type KitGamificacion,
  LADO_INSIGNIA, lineas, LMS_KIT, type LmsKit, type MarcaKit, NOMBRE_LMS, type NivelInsignia, nombreLms, PALETA_KIT_BASE, type PlanGamificacion, planGamificacion, svgInsignia,
} from './kit-gamificacion.ts';
export { CARPETA_FUENTES, fuentesDelKit, type FuentesPaquete, HOJA_FUENTES, pesoFuentes } from './fuentes.ts';
export { paginaVisor, RUTA_VISOR, VISOR_JS } from './visor.ts';
export { ARCHIVOS_ENVOLTORIO, construirEnvoltorio, type EntradaEnvoltorio, type Envoltorio, ENVOLTORIO_JS, indexEnvoltorio, RUTA_DINAMICO, urlApiPublica, urlServidorDinamico } from './dinamico.ts';
export {
  aCuadros, argsTramo, argsTramoClip, argsUnir, capaDe, PATRON_CAPA, CALIDAD_CUADRO, CAPTURA_JS, cuadroDe, cuadrosDe, cuadrosEn, type DatosVideo, estimarVideo, type FraseVideo, IDIOMA_PISTA, listaConcat, MIME_VIDEO, paginaCaptura, PATRON_CUADRO, type PlanVideo, planVideo, type SegmentoVideo,
  TASA_ESTIMADA_BPS, tiempoVtt, tramoDe, VENTANA_CAPTURA, VIDEO, vozDe,
} from './video.ts';
export {
  argsAplicarMezcla, argsMedirMezcla, EFECTOS_VIDEO, type EntradaMezcla, expresionMusica, gananciaMezcla, grafoMezcla, MEZCLA, type MedicionLoudnorm, type MomentoEfecto, momentosEfectos, type TramoVoz, tramosVoz,
} from './mezcla.ts';
export { escenaDe, FORMATOS_CORTO, pesoEstimadoCorto, planVideoCorto } from './video-corto.ts';
