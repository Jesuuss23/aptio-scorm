// Estilos del reproductor. Viven dentro de su Shadow DOM: los colores y las letras salen del kit (--ap-*). Celular
// primero: las disposiciones se reacomodan con consultas de contenedor, así se ven igual en el marco de la vista previa
// y en la ventana del LMS.
export const ESTILOS = `
:host{display:block}
*,*::before,*::after{box-sizing:border-box}
.ap-r{container-type:inline-size;display:flex;flex-direction:column;height:100%;min-height:420px;background:var(--ap-fondo);color:var(--ap-texto);font-family:var(--ap-f-textos),system-ui,sans-serif;font-size:16px;line-height:1.45;overflow:hidden}
button{font:inherit;cursor:pointer}
button:disabled{cursor:not-allowed}
/* HU-1401 · Foco visible en todo control: 3 px del acento legible (3:1) con un halo blanco que lo separa de fondos oscuros. */
:focus-visible{outline:3px solid var(--ap-foco,var(--ap-acento));outline-offset:2px;box-shadow:0 0 0 2px var(--ap-blanco)}
.ap-sin-marco .ap-barra,.ap-sin-marco .ap-pie,.ap-sin-marco .ap-subtitulos,.ap-sin-marco .ap-zona,.ap-sin-marco .ap-fab,.ap-sin-marco .ap-hud,.ap-sin-marco .ap-motivo-flotante{display:none}
.ap-sin-marco{min-height:0}
.ap-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ap-barra{display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--ap-primario);color:var(--ap-blanco);flex:0 0 auto}
.ap-titulo-curso{font-family:var(--ap-f-titulos),system-ui,sans-serif;font-weight:700;font-size:16px;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ap-avance{flex:1 1 60px;min-width:48px;height:6px;border-radius:3px;background:rgba(255,255,255,.25)}
.ap-avance i{display:block;height:6px;border-radius:3px;background:var(--ap-acento);width:0;transition:width .3s}
.ap-porcentaje{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.ap-espacio{flex:1}
.ap-boton-barra{min-height:36px;background:transparent;color:inherit;border:1px solid rgba(255,255,255,.55);border-radius:8px;padding:4px 10px;font-size:13px;white-space:nowrap}
.ap-boton-barra[aria-pressed=true]{background:rgba(255,255,255,.2)}
/* En un celular angosto la barra lleva más herramientas (SUP-104): se compacta y «Temario» queda solo para el lector. */
@container (max-width:479.98px){.ap-barra,.ap-barra-fila{gap:4px}.ap-barra{padding:6px 8px}.ap-boton-barra{padding:4px 7px}.ap-etiqueta-barra{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
.ap-cuerpo{position:relative;flex:1 1 auto;display:flex;min-height:0}
.ap-escena{flex:1;min-width:0;overflow:auto;display:flex}
.ap-temario{position:absolute;inset:0 auto 0 0;z-index:5;width:min(320px,88%);overflow:auto;background:var(--ap-blanco);color:var(--ap-texto);padding:12px;box-shadow:4px 0 18px rgba(0,0,0,.2);font-size:14px}
.ap-temario[hidden]{display:none}
.ap-temario-cabeza{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.ap-temario ol{list-style:none;margin:0 0 8px;padding:0}
.ap-modulo-titulo{margin:8px 0 4px;font-size:12px;opacity:.75;text-transform:uppercase;letter-spacing:.04em}
.ap-entrada{display:flex;gap:8px;align-items:center;width:100%;min-height:40px;text-align:left;border:0;background:transparent;color:inherit;border-radius:6px;padding:6px}
.ap-entrada:hover:not(:disabled){background:rgba(0,0,0,.05)}
.ap-entrada.ap-actual{background:color-mix(in srgb,var(--ap-acento) 22%,transparent);font-weight:700}
.ap-entrada:disabled{opacity:.5}
.ap-estado{flex:0 0 26px;font-variant-numeric:tabular-nums;font-size:12px}
.ap-subtitulos{margin:0;padding:8px 16px;background:rgba(16,32,51,.92);color:#fff;font-size:15px;text-align:center}
.ap-subtitulos[hidden]{display:none}
.ap-pie{display:flex;align-items:center;gap:8px;padding:8px 12px;background:var(--ap-blanco);border-top:1px solid rgba(0,0,0,.1);flex:0 0 auto}
.ap-centro{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center;font-size:13px}
.ap-motivo{color:var(--ap-mal-texto,var(--ap-alerta));font-weight:700;font-size:13px}
.ap-motivo:empty{display:none}
.ap-r:has(>.ap-diagnostico){position:relative}
.ap-diagnostico{position:absolute;inset:0;z-index:30;display:grid;place-items:center;padding:12px;background:rgba(16,32,51,.6);font-size:13px}
.ap-diag-caja{width:min(860px,100%);max-height:100%;overflow:auto;background:#fff;color:#102033;border-radius:12px;padding:16px;box-shadow:0 12px 32px rgba(0,0,0,.3)}
.ap-diag-titulo{margin:0 0 8px;font-size:20px}
.ap-diag-caja h3{margin:14px 0 6px;font-size:15px}
.ap-diag-caja p{margin:0 0 6px}
.ap-diag-hallazgo{padding:8px 10px;border-radius:8px;background:#e7f5ee;color:#14532d;font-weight:700}
.ap-diag-sin-api{background:#fde8e6;color:#8a1c12}
.ap-diag-busqueda{margin:0;padding-left:20px}
.ap-diag-datos{display:grid;grid-template-columns:max-content 1fr;gap:2px 12px;margin:0}
.ap-diag-datos dd{margin:0;word-break:break-all}
.ap-diag-tabla{max-height:240px;overflow:auto;border:1px solid #d0d7e2;border-radius:8px}
.ap-diag-tabla table{border-collapse:collapse;width:100%;font-family:ui-monospace,Menlo,monospace;font-size:12px}
.ap-diag-tabla th,.ap-diag-tabla td{padding:3px 6px;text-align:left;border-bottom:1px solid #e5e9f0;vertical-align:top;word-break:break-all}
.ap-diag-tabla th{position:sticky;top:0;background:#f5f7fa}
.ap-diag-error td{color:#8a1c12;font-weight:700}
.ap-diag-respaldo{width:100%;min-height:120px;font-family:ui-monospace,Menlo,monospace;font-size:12px}
.ap-diag-botones{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.ap-r:has(>.ap-reanudar){position:relative}
.ap-reanudar{position:absolute;inset:0;z-index:20;display:grid;place-items:center;padding:16px;background:rgba(16,32,51,.55)}
.ap-reanudar-caja{width:min(420px,100%);background:var(--ap-blanco);color:var(--ap-texto);border-radius:14px;padding:20px;box-shadow:0 12px 32px rgba(0,0,0,.25)}
.ap-reanudar-titulo{margin:0 0 6px;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-size:22px;line-height:1.2;color:var(--ap-primario)}
.ap-reanudar-caja p{margin:0 0 16px}
/* HU-1406 · Créditos de IA: diálogo modal sobre el curso. */
.ap-r:has(>.ap-creditos){position:relative}
.ap-creditos{position:absolute;inset:0;z-index:25;display:grid;place-items:center;padding:16px;background:rgba(16,32,51,.55)}
.ap-creditos-caja{width:min(640px,100%);max-height:100%;overflow:auto;background:var(--ap-blanco);color:var(--ap-texto);border-radius:14px;padding:20px;box-shadow:0 12px 32px rgba(0,0,0,.25);font-size:14px}
.ap-creditos-titulo{margin:0 0 8px;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-size:22px;line-height:1.2;color:var(--ap-primario)}
.ap-creditos-aviso{margin:0 0 12px;font-size:16px;font-weight:700}
.ap-creditos-tabla{width:100%;border-collapse:collapse;margin:0 0 16px}
.ap-creditos-tabla caption{text-align:left;font-weight:700;margin-bottom:4px}
.ap-panel-caja h3{margin:12px 0 4px;font-size:16px;color:var(--ap-primario)}
.ap-panel-caja p{margin:0 0 6px;font-size:16px}
.ap-recursos-lista{list-style:none;margin:8px 0 16px;padding:0;display:grid;gap:8px}
.ap-recurso-enlace{display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 12px;border:2px solid var(--ap-primario);border-radius:8px;color:var(--ap-primario);font-weight:700;text-decoration:none}
.ap-recurso-enlace:hover,.ap-recurso-enlace:focus-visible{background:color-mix(in srgb,var(--ap-primario) 10%,transparent)}
.ap-recurso-icono{font-size:20px}
.ap-recurso-tipo{font-weight:400;opacity:.85}
.ap-glosario-etiqueta{display:block;font-weight:700;margin:4px 0}
.ap-glosario-buscar{width:100%;box-sizing:border-box;min-height:44px;font:inherit;font-size:16px;padding:8px 10px;border:2px solid var(--ap-primario);border-radius:8px}
.ap-glosario-cuenta{font-size:14px;opacity:.85}
.ap-glosario-lista{margin:8px 0 16px}
.ap-glosario-lista dt{font-weight:700;margin-top:10px;color:var(--ap-primario)}
.ap-glosario-lista dd{margin:2px 0 0}
.ap-panel-grupo{border:0;margin:0 0 8px;padding:0}
.ap-panel-grupo legend{font-weight:700;margin-bottom:4px}
.ap-opcion-panel{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-height:44px;font-size:16px}
.ap-opcion-panel input{width:22px;height:22px;margin:0;accent-color:var(--ap-primario)}
.ap-opcion-panel small{flex-basis:100%;padding-left:30px;opacity:.85}
.ap-r[data-texto=grande] .ap-escena,.ap-r[data-texto=grande] .ap-subtitulos,.ap-r[data-texto=grande] .ap-panel-caja{zoom:1.15}
.ap-r[data-texto=muy-grande] .ap-escena,.ap-r[data-texto=muy-grande] .ap-subtitulos,.ap-r[data-texto=muy-grande] .ap-panel-caja{zoom:1.3}
.ap-r.ap-alto-contraste{--ap-fondo:#fff!important;--ap-blanco:#fff!important;--ap-texto:#000!important;--ap-primario:#000!important;--ap-secundario:#00561b!important;--ap-acento:#000!important;--ap-bien-texto:#00561b!important;--ap-mal-texto:#a00000!important;--ap-foco:#000!important}
.ap-r.ap-alto-contraste .ap-opcion,.ap-r.ap-alto-contraste .ap-elemento,.ap-r.ap-alto-contraste .ap-paso,.ap-r.ap-alto-contraste .ap-carta,.ap-r.ap-alto-contraste .ap-nav{border:2px solid #000!important}
.ap-r.ap-alto-contraste .ap-barra,.ap-r.ap-alto-contraste .ap-pie{background:#000!important;color:#fff!important}
.ap-r.ap-sin-movimiento *,.ap-r.ap-sin-movimiento *::before,.ap-r.ap-sin-movimiento *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
.ap-creditos-tabla th,.ap-creditos-tabla td{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid rgba(0,0,0,.12);overflow-wrap:anywhere}
.ap-reanudar-nombre{display:block;font-weight:700}
.ap-reanudar-botones{display:flex;flex-wrap:wrap;gap:8px}
.ap-nav{min-height:44px;border:2px solid var(--ap-primario);background:var(--ap-blanco);color:var(--ap-primario);border-radius:10px;padding:6px 14px;font-weight:700;white-space:nowrap}
.ap-nav.ap-primario{background:var(--ap-primario);color:var(--ap-blanco)}
.ap-nav:disabled{opacity:.4}
.ap-pantalla{position:relative;flex:1;display:flex;flex-direction:column;gap:16px;padding:20px 16px;background:var(--ap-bg);min-width:0}
.ap-pantalla.ap-oscuro{color:var(--ap-blanco)}
.ap-contenido{display:flex;flex-direction:column;gap:16px}
.ap-texto{display:flex;flex-direction:column;gap:10px;min-width:0}
.ap-titulo-pantalla{margin:0;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-weight:700;font-size:clamp(24px,6cqi,40px);line-height:1.1;color:var(--ap-primario);text-wrap:balance}
.ap-oscuro .ap-titulo-pantalla{color:inherit}
.ap-titulo-pantalla:focus{outline:none;box-shadow:none}
.ap-subtitulo,.ap-numero-seccion{margin:0;font-size:17px;opacity:.9}
.ap-parrafo{margin:0;max-width:68ch}
.ap-dato{margin:0;background:var(--ap-blanco);color:var(--ap-texto);border-left:6px solid var(--ap-acento);border-radius:8px;padding:10px 14px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.ap-dato-grande{margin:0;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-weight:700;font-size:clamp(36px,11cqi,72px);line-height:1;color:var(--ap-primario)}
.ap-oscuro .ap-dato-grande{color:var(--ap-acento)}
.ap-burbuja{margin:0;background:var(--ap-blanco);color:var(--ap-texto);border-radius:16px;padding:14px 16px;font-size:17px;box-shadow:0 4px 14px rgba(0,0,0,.12)}
.ap-items{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.ap-items li{background:var(--ap-blanco);color:var(--ap-texto);border-radius:10px;padding:10px 12px;box-shadow:0 2px 8px rgba(0,0,0,.07)}
.ap-d-objetivos .ap-items{counter-reset:obj}
.ap-d-objetivos .ap-items li{counter-increment:obj;display:flex;gap:10px;align-items:flex-start}
.ap-d-objetivos .ap-items li::before{content:counter(obj);flex:0 0 28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--ap-secundario);color:var(--ap-blanco);font-weight:700}
.ap-d-resumen .ap-items li::before{content:"✓ ";color:var(--ap-bien-texto,var(--ap-secundario));font-weight:700}
.ap-d-portada,.ap-d-seccion,.ap-d-cierre,.ap-d-dato,.ap-d-resultados{justify-content:center}
.ap-d-portada .ap-titulo-pantalla,.ap-d-seccion .ap-titulo-pantalla,.ap-d-cierre .ap-titulo-pantalla{font-size:clamp(30px,8cqi,56px)}
.ap-d-dato .ap-texto,.ap-d-cierre .ap-texto,.ap-d-vf .ap-texto{align-items:center;text-align:center}
.ap-d-seccion .ap-numero-seccion{font-family:var(--ap-f-titulos),system-ui,sans-serif;font-weight:700;font-size:20px;opacity:.7;order:-1}
/* HU-0605 · Cambiar diseño con los mismos bloques: en «Tarjetas con íconos» los párrafos y el dato son tarjetas; en «Dato grande», el destacado crece. */
.ap-d-lista .ap-texto{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:10px}
.ap-d-lista .ap-titulo-pantalla,.ap-d-lista .ap-subtitulo,.ap-d-lista .ap-items{grid-column:1/-1}
.ap-d-lista .ap-parrafo,.ap-d-lista .ap-dato{max-width:none;background:var(--ap-blanco);color:var(--ap-texto);border:0;border-top:4px solid var(--ap-secundario);border-radius:10px;padding:12px 14px;font-weight:400;box-shadow:0 2px 8px rgba(0,0,0,.07)}
.ap-d-lista .ap-parrafo::before,.ap-d-lista .ap-dato::before{content:"✓";display:grid;place-items:center;width:28px;height:28px;margin-bottom:6px;border-radius:50%;background:var(--ap-secundario);color:var(--ap-blanco);font-weight:700}
.ap-d-dato .ap-dato{background:none;border:0;box-shadow:none;padding:0;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-size:clamp(32px,9cqi,64px);line-height:1.05;color:var(--ap-primario)}
.ap-oscuro.ap-d-dato .ap-dato{color:var(--ap-acento)}
.ap-medios{display:flex;gap:12px;justify-content:center;align-items:flex-end}
.ap-personaje{margin:0;width:min(34cqi,400px);flex:0 0 auto}
.ap-personaje svg,.ap-personaje img{display:block;width:100%;height:auto}
.ap-personaje.ap-personaje-animado{width:min(42cqi,280px)}
.ap-pa-marco{position:relative;width:100%;aspect-ratio:3/4}
.ap-pantalla .ap-personaje.ap-personaje-animado .ap-pa-marco img{position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;object-fit:contain;object-position:bottom;opacity:0;user-select:none;-webkit-user-drag:none}
.ap-pantalla .ap-personaje.ap-personaje-animado .ap-pa-marco img.ap-pa-visible{opacity:1}
.ap-personaje-animado .ap-pa-marco{transform-origin:50% 100%;animation:ap-pa-respira 4.2s ease-in-out infinite}
.ap-personaje-animado[data-habla] .ap-pa-marco{animation-duration:2.6s}
@keyframes ap-pa-respira{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-.6%) scale(1.012,1.018)}}
.ap-sin-movimiento .ap-personaje-animado .ap-pa-marco,.ap-capas-quietas .ap-personaje-animado .ap-pa-marco{animation:none}
@media (prefers-reduced-motion:reduce){.ap-personaje-animado .ap-pa-marco{animation:none}}
.ap-escenario-personaje .ap-personaje-animado .ap-pa-marco{height:100%;width:auto}
.ap-modo-escenario .ap-escenario-personaje .ap-personaje-animado .ap-pa-marco{flex:0 0 auto;width:100%;height:auto;max-height:100%}
.ap-personaje .ap-silueta{fill:color-mix(in srgb,var(--ap-primario) 30%,transparent)}
.ap-narracion{display:flex;justify-content:center;padding:4px 12px 0}
.ap-narracion[hidden]{display:none}
.ap-imagen,.ap-video{margin:0;flex:1;min-width:0}
.ap-con-clip .ap-medios{flex:1 1 55%}
.ap-pantalla-completa{padding:0;gap:0}
.ap-clip-fondo{background:#0E1512}
.ap-clip-fondo .ap-video{margin:0}
.ap-clip-fondo .ap-video video{border-radius:0}
.ap-personaje-clip{position:relative;width:min(40cqi,300px);aspect-ratio:3/4}
.ap-personaje-clip>.ap-video{position:absolute;inset:0;margin:0}
.ap-personaje-clip .ap-video-marco{height:100%}
.ap-personaje-clip video,.ap-croma-lienzo{display:block;width:100%;height:100%;object-fit:contain;object-position:bottom;border-radius:0}
.ap-croma-lienzo{display:none}
.ap-croma-activo video{opacity:0}
.ap-croma-activo .ap-croma-lienzo{display:block;position:absolute;inset:0;pointer-events:none}
.ap-clip-control{display:none}
.ap-croma-activo .ap-clip-control{display:grid;place-items:center;position:absolute;left:50%;bottom:3%;transform:translateX(-50%);width:44px;height:44px;border-radius:50%;border:2px solid #fff;background:var(--ap-primario);color:#fff;font-size:16px;cursor:pointer;pointer-events:auto;box-shadow:0 4px 12px rgba(0,0,0,.3)}
.ap-clip-control:focus-visible{outline:3px solid var(--ap-acento);outline-offset:2px}
.ap-clip-subtitulos{position:absolute;left:0;right:0;bottom:calc(3% + 52px);margin:0;padding:0 4px;text-align:center;white-space:pre-line;pointer-events:none}
.ap-clip-subtitulos:not(:empty){background:rgba(14,21,18,.82);color:#fff;font-size:14px;line-height:1.35;border-radius:8px;padding:4px 8px}
/* ADR-033 · El clip que sigue a la narración no tiene botón ni subtítulos propios: manda «Escuchar narración». */
.ap-clip-esclavo .ap-clip-control,.ap-clip-esclavo .ap-clip-subtitulos{display:none}
.ap-capa-contenido{display:flex;flex-direction:column;gap:12px;padding:16px}
@container (min-width:640px){
  .ap-pantalla-completa{min-height:min(72vh,600px)}
  .ap-clip-fondo{position:absolute;inset:0;z-index:0}
  .ap-clip-fondo .ap-video,.ap-clip-fondo .ap-video-marco{height:100%}
  .ap-clip-fondo .ap-video video{width:100%;height:100%;object-fit:cover}
  .ap-capa-contenido{position:relative;z-index:1;margin:20px;padding:18px 20px;border-radius:14px;background:color-mix(in srgb,var(--ap-bg) 90%,transparent);box-shadow:0 8px 24px rgba(0,0,0,.18);max-height:calc(100% - 104px);overflow:auto}
  .ap-capa-contenido .ap-contenido.ap-contenido{flex-direction:column;align-items:stretch}
  .ap-zona-izquierda .ap-capa-contenido{width:min(42%,440px);align-self:flex-start}
  .ap-zona-arriba .ap-capa-contenido{align-self:stretch;margin-bottom:auto}
  .ap-zona-abajo .ap-capa-contenido{align-self:stretch;margin-top:auto;margin-bottom:64px}
}
/* ADR-028 · Escena del kit: en el celular, la escena arriba (con el narrador) y el contenido debajo; desde 640 px, la
   escena llena la pantalla 16:9 y el contenido va en su zona, con el narrador parado a un lado. */
.ap-pantalla.ap-con-escenario{padding:0;gap:0}
/* ADR-030 · Apiladas (celular vertical o kit adaptable), las actividades no llevan la escena: ocupan todo el espacio. */
.ap-escena:not(.ap-modo-escenario) .ap-pantalla.ap-escena-actividad{aspect-ratio:auto;padding:16px;gap:16px}
.ap-escena:not(.ap-modo-escenario) .ap-escena-actividad>.ap-escenario{display:none}
.ap-escena:not(.ap-modo-escenario) .ap-escena-actividad>.ap-escenario-zona{position:static;width:auto;height:auto;padding:0;background:none;overflow:visible}
.ap-escenario{position:relative;aspect-ratio:16/9;overflow:hidden}
.ap-escenario-img{display:block;width:100%;height:100%;object-fit:cover}
.ap-escenario-personaje{position:absolute;bottom:0;height:80%;display:flex;align-items:flex-end;pointer-events:none}
.ap-escenario-personaje.ap-lado-izquierda{left:3%}
.ap-escenario-personaje.ap-lado-derecha{right:3%}
.ap-escenario-personaje .ap-personaje{width:auto;height:100%}
.ap-escenario-personaje .ap-personaje svg,.ap-escenario-personaje .ap-personaje img{width:auto;height:100%}
.ap-escenario-zona{display:flex;flex-direction:column;gap:12px;padding:16px}
@container (min-width:640px){
  .ap-pantalla.ap-con-escenario{flex:0 0 auto;width:100%;aspect-ratio:16/9;min-height:0;margin:auto 0;padding:0}
  .ap-con-escenario .ap-escenario{position:absolute;inset:0;aspect-ratio:auto}
  .ap-escenario-zona{position:absolute;z-index:1;box-sizing:border-box;left:var(--ap-ez-x);top:var(--ap-ez-y);width:var(--ap-ez-ancho);height:var(--ap-ez-alto);overflow:auto;padding:2.2cqi 2.6cqi;border-radius:12px;background:color-mix(in srgb,var(--ap-bg) 90%,transparent)}
  .ap-escenario-zona .ap-contenido.ap-contenido{flex-direction:column;align-items:stretch}
}
.ap-imagen img,.ap-video video{display:block;width:100%;height:auto;border-radius:10px}
/* HU-2025 · La ilustración en movimiento: el video tapa a la imagen solo cuando ya se está viendo. */
.ap-mov-caja{position:relative}
.ap-mov-caja>.ap-mov{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;border-radius:10px}
.ap-modo-escenario .ap-escenario-zona .ap-mov-caja>.ap-mov{border-radius:20px}
.ap-escenario>.ap-mov{position:absolute;top:0;right:0}
.ap-mov{opacity:0;pointer-events:none}
.ap-mov-activo>.ap-mov{opacity:1}
.ap-mov-activo>img{opacity:0}
.ap-mov-boton{position:absolute;right:12px;top:12px;z-index:4;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:2px solid #fff;background:var(--ap-primario);color:#fff;font-size:15px;line-height:1;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.3)}
.ap-mov-boton[hidden]{display:none}
.ap-mov-boton:focus-visible{outline:3px solid var(--ap-acento);outline-offset:3px}
.ap-sin-movimiento .ap-mov:not([data-pedido]){display:none}
.ap-sin-movimiento .ap-mov-activo:not(:has(>[data-pedido]))>img{opacity:1}
@media (prefers-reduced-motion:reduce){.ap-mov:not([data-pedido]){display:none}.ap-mov-activo:not(:has(>[data-pedido]))>img{opacity:1}}
.ap-sin-imagen{display:grid;place-items:center;min-height:120px;width:100%;padding:12px;border:2px dashed color-mix(in srgb,currentColor 35%,transparent);border-radius:10px;font-size:13px;text-align:center;opacity:.8}
.ap-video .ap-sin-imagen{aspect-ratio:16/9;background:#0E1512;color:#fff;border:0}
.ap-video-marco{position:relative}
.ap-video-capa:empty{display:none}
.ap-con-pregunta .ap-video-marco{min-height:min(360px,75vh)}
.ap-video-capa{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding:12px;background:rgba(14,21,18,.55);border-radius:10px;overflow:auto}
.ap-video-capa>.ap-video-pregunta{margin-top:auto}
.ap-video-pregunta{background:var(--ap-blanco);color:var(--ap-texto);border-radius:12px;padding:14px 16px;width:min(100%,520px);display:flex;flex-direction:column;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.25)}
.ap-video-tiempo{margin:0;font-size:.85em;font-weight:700}
.ap-video-aviso{margin:8px 0 0;font-size:.9em}
.ap-video-bloqueo{margin:8px 0 0;font-weight:700;color:var(--ap-texto)}
.ap-video-bloqueo:empty{display:none}
.ap-video-enunciado{margin:0;font-size:1.05em}
.ap-opcion[aria-disabled=true]{cursor:default}
.ap-actividad{display:flex;flex-direction:column;gap:10px;background:color-mix(in srgb,var(--ap-blanco) 70%,transparent);color:var(--ap-texto);border-radius:12px;padding:12px}
.ap-instruccion{margin:0;font-weight:700}
.ap-juego{display:flex;flex-direction:column;gap:10px}
.ap-boton{min-height:44px;border:2px solid var(--ap-primario);background:var(--ap-blanco);color:var(--ap-primario);border-radius:10px;padding:6px 14px;font-weight:700}
.ap-boton.ap-primario{background:var(--ap-primario);color:var(--ap-blanco)}
.ap-boton:disabled{opacity:.45}
.ap-acciones{display:flex;gap:8px;flex-wrap:wrap}
.ap-acciones:empty{display:none}
.ap-opciones{display:grid;gap:8px}
.ap-conversacion{margin:0 0 12px;display:flex;flex-direction:column;gap:8px}
.ap-burbuja{max-width:85%;padding:8px 12px;border-radius:14px;line-height:1.4}
.ap-burbuja:focus-visible{outline:3px solid var(--ap-acento);outline-offset:2px}
.ap-quien{display:block;font-size:13px;font-weight:700;opacity:.85}
.ap-de-personaje{align-self:flex-start;background:var(--ap-blanco);color:var(--ap-texto);border:2px solid color-mix(in srgb,var(--ap-primario) 35%,transparent);border-bottom-left-radius:4px}
.ap-de-alumno{align-self:flex-end;background:var(--ap-primario);color:var(--ap-blanco);border-bottom-right-radius:4px}
.ap-reaccion.ap-buena{border-color:var(--ap-secundario)}
.ap-reaccion.ap-floja{border-color:var(--ap-alerta,var(--ap-acento))}
.ap-burbuja{animation:ap-burbuja .25s ease-out both}
@keyframes ap-burbuja{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.ap-sin-movimiento .ap-burbuja{animation:none}
@media (prefers-reduced-motion:reduce){.ap-burbuja{animation:none}}
.ap-opciones.ap-dos{grid-template-columns:1fr 1fr}
.ap-opcion{min-height:44px;text-align:left;border:2px solid color-mix(in srgb,var(--ap-primario) 35%,transparent);background:var(--ap-blanco);color:var(--ap-texto);border-radius:10px;padding:8px 12px}
.ap-opcion[aria-pressed=true],.ap-opcion.ap-elegida{border-color:var(--ap-primario);background:color-mix(in srgb,var(--ap-acento) 18%,var(--ap-blanco))}
.ap-opcion.ap-correcta{border-color:var(--ap-secundario);background:color-mix(in srgb,var(--ap-secundario) 15%,var(--ap-blanco))}
.ap-opcion.ap-correcta::after{content:" ✓";font-weight:700}
.ap-opcion.ap-incorrecta{border-color:var(--ap-alerta);background:color-mix(in srgb,var(--ap-alerta) 12%,var(--ap-blanco))}
.ap-opcion.ap-incorrecta::after{content:" ✗";font-weight:700}
.ap-opcion:disabled{cursor:default}
.ap-marcador,.ap-nota{margin:0;font-size:13px;opacity:.8}
.ap-nota:empty{display:none}
.ap-retro:empty{display:none}
.ap-retro{font-size:14px}
.ap-retro p{margin:0}
.ap-marca{font-weight:700}
.ap-bien{color:var(--ap-bien-texto,var(--ap-secundario))}
.ap-mal{color:var(--ap-mal-texto,var(--ap-alerta))}
.ap-resultado{display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.ap-resultado-texto{margin:0;font-size:20px;font-weight:700;color:var(--ap-primario)}
.ap-rejilla{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ap-rejilla.ap-cuatro{grid-template-columns:repeat(4,minmax(0,1fr))}
.ap-carta{min-height:72px;border:0;border-radius:10px;background:var(--ap-primario);color:var(--ap-blanco);padding:6px;font-size:14px;transition:transform .25s}
.ap-carta.ap-volteada{background:var(--ap-blanco);color:var(--ap-texto);border:2px solid var(--ap-primario)}
.ap-carta.ap-pareja{border-color:var(--ap-secundario);background:color-mix(in srgb,var(--ap-secundario) 15%,var(--ap-blanco))}
.ap-carta:disabled,.ap-carta[aria-disabled=true]{cursor:default}
.ap-dorso{font-size:24px;font-weight:700}
.ap-leyenda{display:flex;gap:6px;flex-wrap:wrap}
.ap-etiqueta{background:var(--ap-primario);color:var(--ap-blanco);border-radius:999px;padding:2px 10px;font-size:12px}
.ap-pasos{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.ap-paso{background:var(--ap-blanco);border:2px solid transparent;border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:6px}
.ap-pasos{grid-template-columns:minmax(0,1fr)}
.ap-paso{flex-flow:row wrap;align-items:center}
.ap-paso-suelto{cursor:grab;user-select:none;-webkit-user-select:none}
.ap-acierto{border-color:var(--ap-secundario)}
.ap-error{border-color:var(--ap-alerta)}
.ap-numero{flex:0 0 28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--ap-primario);color:var(--ap-blanco);font-weight:700;font-size:13px}
.ap-paso-texto{flex:1 1 100px;min-width:0;overflow-wrap:anywhere}
.ap-mover{display:flex;gap:4px;margin-left:auto}
.ap-asa{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:32px;height:44px;border-radius:8px;color:var(--ap-primario);font-size:20px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.ap-asa:hover{background:color-mix(in srgb,var(--ap-primario) 10%,transparent)}
.ap-arrastrando{cursor:grabbing}
.ap-fantasma{position:fixed;left:0;top:0;z-index:50;pointer-events:none;margin:0;opacity:.92;box-shadow:0 8px 24px rgb(0 0 0 / 25%);background:var(--ap-blanco);border-radius:10px;padding:8px 10px;box-sizing:border-box}
.ap-soltar{transition:transform .12s,box-shadow .12s;user-select:none;-webkit-user-select:none}
.ap-soltar.ap-sobre{transform:scale(1.08);box-shadow:0 0 0 3px var(--ap-acento)}
.ap-destino-antes{box-shadow:0 -4px 0 0 var(--ap-acento)}
.ap-destino-despues{box-shadow:0 4px 0 0 var(--ap-acento)}
@media (prefers-reduced-motion:reduce){.ap-soltar{transition:none}}
.ap-icono{width:44px;height:44px;border:2px solid var(--ap-primario);background:var(--ap-blanco);color:var(--ap-primario);border-radius:8px;font-weight:700}
.ap-icono:disabled{opacity:.3}
.ap-tarjetas{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.ap-tarjeta{min-height:96px;border:2px solid var(--ap-primario);border-radius:12px;background:var(--ap-primario);color:var(--ap-blanco);padding:10px;font-weight:700}
.ap-tarjeta.ap-volteada{background:var(--ap-blanco);color:var(--ap-texto);font-weight:400}
.ap-quiz-cabeza{display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:13px;font-weight:700;color:var(--ap-bien-texto,var(--ap-secundario))}
.ap-vidas{color:var(--ap-mal-texto,var(--ap-alerta));letter-spacing:2px}
.ap-tiempo{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--ap-mal-texto,var(--ap-alerta))}
.ap-quitar-tiempo{min-height:36px;padding:4px 10px;font-size:13px}
.ap-enunciado,.ap-situacion{margin:0;font-size:18px;font-weight:700}
.ap-escena-img{position:relative;border-radius:10px;overflow:hidden;min-height:200px;display:grid}
.ap-escena-img img{width:100%;height:auto;display:block}
.ap-escena-img .ap-sin-imagen{min-height:220px}
.ap-punto{position:absolute;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;border:3px solid var(--ap-blanco);background:var(--ap-acento);color:var(--ap-texto);font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.3)}
.ap-punto.ap-visto{background:var(--ap-secundario);color:var(--ap-blanco)}
.ap-panel-punto:empty{display:none}
.ap-panel-punto{background:var(--ap-blanco);border-left:6px solid var(--ap-acento);border-radius:8px;padding:8px 12px}
.ap-panel-punto p{margin:0}
.ap-punto-titulo{font-weight:700}
.ap-afirmacion{background:var(--ap-blanco);border:2px solid var(--ap-primario);border-radius:14px;padding:18px;font-size:18px;text-align:center;touch-action:pan-y;user-select:none;transition:transform .25s}
.ap-afirmacion p{margin:0}
.ap-a-la-derecha{transform:translateX(2%) rotate(1deg)}
.ap-a-la-izquierda{transform:translateX(-2%) rotate(-1deg)}
.ap-sopa-tablero{display:grid;gap:12px}
.ap-sopa-grilla{display:grid;gap:2px;width:min(100%,520px);margin:0 auto;touch-action:manipulation;user-select:none}
.ap-sopa-fila{display:grid;grid-template-columns:repeat(var(--ap-sopa-lado),minmax(24px,1fr));gap:2px}
.ap-sopa-fila>div{display:flex}
.ap-sopa-celda{flex:1;min-width:24px;min-height:24px;aspect-ratio:1;padding:0;border:1px solid rgba(16,32,51,.25);border-radius:6px;background:var(--ap-blanco);color:var(--ap-texto);font:700 clamp(13px,3.6vw,20px)/1 system-ui,sans-serif;cursor:pointer}
.ap-sopa-celda.ap-sopa-en-palabra{background:var(--ap-bien-texto);color:var(--ap-blanco);border-color:var(--ap-bien-texto)}
.ap-sopa-celda.ap-sopa-solucion{outline:3px dashed var(--ap-mal-texto);outline-offset:-3px}
.ap-sopa-celda.ap-sopa-inicio,.ap-sopa-celda[aria-pressed=true]{background:var(--ap-texto);color:var(--ap-blanco);border-color:var(--ap-texto)}
.ap-sopa-celda[aria-disabled=true]{cursor:default}
.ap-sopa-palabras{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.ap-sopa-item{background:var(--ap-blanco);border:1px solid rgba(16,32,51,.25);border-radius:999px;padding:4px 12px}
.ap-sopa-item.ap-sopa-hallada{border-color:var(--ap-bien-texto);font-weight:700}
.ap-sopa-item.ap-sopa-hallada .ap-sopa-check{color:var(--ap-bien-texto)}
.ap-sopa-item.ap-sopa-faltante .ap-sopa-check{color:var(--ap-mal-texto)}
.ap-sopa-pista{font-weight:400}
.ap-pide-nombre,.ap-pide-nombre form{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 12px}
.ap-campo-nombre{font:inherit;font-weight:400;min-height:44px;padding:4px 12px;border:2px solid var(--ap-texto);border-radius:8px;background:var(--ap-blanco);color:var(--ap-texto);max-width:min(100%,280px)}
.ap-cambiar-nombre{font:inherit;font-size:14px;font-weight:400;min-height:44px;padding:4px 8px;border:0;background:none;color:var(--ap-texto);text-decoration:underline;cursor:pointer}
.ap-saludo{margin:0;padding:8px 16px;background:var(--ap-blanco);color:var(--ap-texto);border-bottom:4px solid var(--ap-acento);font-weight:700;font-size:18px;text-align:center}
@container (min-width:640px){.ap-sopa-tablero{grid-template-columns:minmax(0,3fr) minmax(0,2fr);align-items:start}.ap-sopa-palabras{flex-direction:column;align-items:flex-start}}
.ap-id{align-self:flex-start;font:12px/1.4 ui-monospace,monospace;background:rgba(16,32,51,.85);color:#fff;border-radius:6px;padding:2px 6px}
.ap-id-pantalla{position:absolute;top:8px;right:8px;z-index:2}
@container (min-width:640px){
  .ap-pantalla{padding:32px 40px}
  .ap-contenido.ap-contenido{flex-direction:row;align-items:center}
  .ap-texto{flex:1}
  .ap-medios{flex:0 0 38%}
  .ap-d-personaje .ap-contenido{flex-direction:row-reverse}
  .ap-d-lista .ap-items{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}
  .ap-opciones{grid-template-columns:1fr 1fr}
  .ap-paso-texto{font-size:1.4em}
  .ap-rejilla{grid-template-columns:repeat(4,minmax(0,1fr))}
}
/* HU-0606 · Elementos agregados en el editor: sobre la pantalla, en % de su ancho y alto. «oculto» los saca de la vista. */
.ap-extras{position:absolute;inset:0;pointer-events:none}
.ap-extra{position:absolute;margin:0;pointer-events:auto;box-sizing:border-box}
.ap-extra-titulo{font-family:var(--ap-f-titulos),system-ui,sans-serif;font-weight:700;font-size:clamp(20px,5cqi,34px);line-height:1.1;color:var(--ap-primario)}
.ap-oscuro .ap-extra-titulo{color:inherit}
.ap-extra-texto{font-size:16px}
.ap-extra-dato{background:var(--ap-blanco);color:var(--ap-texto);border-left:6px solid var(--ap-acento);border-radius:8px;padding:10px 14px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.ap-extra-boton{min-height:44px;border:0;border-radius:10px;padding:8px 16px;background:var(--ap-acento);color:var(--ap-texto);font:inherit;font-weight:700;cursor:pointer}
.ap-extra-boton:focus-visible{outline:3px solid var(--ap-primario);outline-offset:2px}
.ap-extra-imagen img{display:block;width:100%;height:auto;border-radius:8px}
.ap-extra-pieza svg{display:block;width:100%;height:auto}
.ap-extra-insignia svg{display:block;width:100%;height:auto}
.ap-insignia-fondo{fill:var(--ap-secundario)}
.ap-insignia-estrella{fill:var(--ap-acento)}
.ap-extra-forma{aspect-ratio:3/1;border-radius:10px;background:var(--ap-acento)}
.ap-oculto-el{display:none!important}
.ap-fuera{display:none!important}
/* SUP-486 · En el lienzo, lo que todavía no entra guarda su lugar: el panel se encaja una vez con todo y nada salta ni se
   corta al aparecer. De una ficha pendiente se ve su silueta. Lo que ya salió no ocupa lugar. */
.ap-modo-escenario .ap-espera{visibility:hidden!important}
.ap-modo-escenario .ap-items>li{position:relative}
.ap-modo-escenario .ap-items>li.ap-espera::after{content:"";visibility:visible;position:absolute;inset:0;border-radius:inherit;background:color-mix(in srgb,var(--ap-primario) 9%,transparent)}
.ap-modo-escenario .ap-oscuro .ap-items>li.ap-espera::after{background:rgba(255,255,255,.14)}
/* HU-0610 · «Ocultar» de un disparador: gana sobre la línea de tiempo y sobre el editor. */
.ap-r .ap-disparo-oculto{display:none!important}
.ap-entra{animation:ap-aparecer .4s ease-out both}
/* HU-0603 · Desplazamiento del modo Libre, en % del ancho del reproductor y por dispositivo. */
.ap-desp{translate:var(--ap-dx) var(--ap-dy)}
@container (min-width:640px){.ap-desp-escritorio{translate:var(--ap-dx) var(--ap-dy)}}
@container (max-width:639.98px){.ap-desp-celular{translate:var(--ap-dx) var(--ap-dy)}}
/* HU-0602 · Animaciones de entrada elegidas en el editor; «reducir movimiento» las quita (abajo). */
.ap-anim-aparecer{animation:ap-aparecer .5s ease-out both}
.ap-anim-deslizar{animation:ap-deslizar .5s ease-out both}
.ap-anim-zoom{animation:ap-zoom .5s ease-out both}
.ap-anim-rebotar{animation:ap-rebotar .7s cubic-bezier(.3,1.4,.5,1) both}
@keyframes ap-aparecer{from{opacity:0}to{opacity:1}}
@keyframes ap-deslizar{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes ap-zoom{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
@keyframes ap-rebotar{0%{opacity:0;transform:translateY(-24px)}60%{opacity:1;transform:translateY(6px)}100%{transform:none}}
/* HU-1820 · Microinteracciones: respuesta animada al acertar o fallar, contadores que laten y la cifra del resultado.
   Cortas (menos de medio segundo), sin destellos, y quietas con «reducir movimiento» (la regla de abajo y .ap-sin-movimiento). */
.ap-opcion.ap-correcta,.ap-marca.ap-bien,.ap-acierto,.ap-carta.ap-pareja,.ap-punto.ap-visto{animation:ap-pop .38s cubic-bezier(.3,1.5,.5,1)}
.ap-opcion.ap-correcta,.ap-carta.ap-pareja{animation:ap-pop .38s cubic-bezier(.3,1.5,.5,1),ap-brillo .6s ease-out}
.ap-opcion.ap-incorrecta,.ap-marca.ap-mal,.ap-error,.ap-carta.ap-sacudir{animation:ap-sacudir .4s ease-in-out}
.ap-opcion.ap-elegida{animation:ap-pop .3s ease-out}
.ap-tarjeta.ap-girando{animation:ap-girar .35s ease-out}
.ap-latido{animation:ap-latir .35s ease-out}
.ap-decision .ap-retro>p,.ap-panel-punto>*{animation:ap-deslizar .35s ease-out both}
.ap-resultado{animation:ap-deslizar .4s ease-out both}
.ap-cifra{margin:0;font-size:40px;line-height:1;font-weight:800;font-variant-numeric:tabular-nums;color:var(--ap-primario)}
.ap-cifra-alta{color:var(--ap-bien-texto,var(--ap-secundario))}
.ap-con-cifra .ap-estrella{display:inline-block;animation:ap-latir .5s .5s ease-out both}
@keyframes ap-pop{0%{transform:scale(.94)}55%{transform:scale(1.05)}100%{transform:none}}
@keyframes ap-sacudir{0%,100%{transform:none}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
@keyframes ap-girar{from{transform:perspective(600px) rotateY(80deg)}to{transform:none}}
@keyframes ap-latir{0%{transform:none}40%{transform:scale(1.15)}100%{transform:none}}
@keyframes ap-brillo{from{box-shadow:0 0 0 0 color-mix(in srgb,var(--ap-secundario) 50%,transparent)}to{box-shadow:0 0 0 12px transparent}}
/* HU-1817 · Escena por capas (portada, contenido y cierre): fondo, plano medio, y delante el contenido con los objetos y
   el personaje. Cada capa entra a su ritmo una sola vez (todo termina antes de 2 s) y con el ratón se desplaza un poco,
   la del fondo menos que la del medio. Decorativas: detrás del texto, sin clics y ocultas al lector de pantalla.
   El objeto y el personaje cambian su entrada por la de su capa; la espera la sigue poniendo la línea de tiempo (en
   línea) y una animación elegida en el editor (.ap-anim-*) se respeta. */
.ap-con-capas{isolation:isolate}
.ap-capas{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.ap-capa{position:absolute;inset:-24px}
.ap-capa-fondo{background:radial-gradient(60% 55% at 85% 10%,color-mix(in srgb,var(--ap-secundario) 16%,transparent),transparent 70%),radial-gradient(55% 50% at 5% 95%,color-mix(in srgb,var(--ap-primario) 12%,transparent),transparent 70%);translate:calc(var(--ap-px,0) * var(--ap-paralaje-fondo)) calc(var(--ap-py,0) * var(--ap-paralaje-fondo));transition:translate .6s ease-out}
.ap-capa-medio{translate:calc(var(--ap-px,0) * var(--ap-paralaje-medio)) calc(var(--ap-py,0) * var(--ap-paralaje-medio));transition:translate .45s ease-out}
.ap-forma{position:absolute;display:block;border-radius:50%;background:color-mix(in srgb,var(--ap-acento) 14%,transparent)}
.ap-forma-1{width:clamp(90px,22cqi,220px);aspect-ratio:1;right:-4%;bottom:6%}
.ap-forma-2{width:clamp(60px,12cqi,130px);aspect-ratio:1;left:-2%;top:12%;background:color-mix(in srgb,var(--ap-secundario) 12%,transparent)}
.ap-forma-3{width:clamp(120px,30cqi,320px);height:clamp(10px,1.6cqi,18px);right:8%;top:6%;border-radius:999px;background:color-mix(in srgb,var(--ap-primario) 10%,transparent)}
.ap-con-capas:not(.ap-capas-quietas) .ap-capa-fondo{animation:ap-capa-fondo 1.6s ease-out both}
.ap-con-capas:not(.ap-capas-quietas) .ap-capa-medio{animation:ap-capa-medio 1.2s .15s cubic-bezier(.2,.8,.3,1) both}
.ap-con-capas:not(.ap-capas-quietas) .ap-medios>.ap-imagen:not([class*=ap-anim-]){animation:ap-capa-objeto .9s .25s cubic-bezier(.2,.8,.3,1) both}
.ap-con-capas:not(.ap-capas-quietas) .ap-medios>.ap-personaje:not([class*=ap-anim-]){animation:ap-capa-personaje .8s .35s cubic-bezier(.2,.8,.3,1) both}
.ap-con-capas:not(.ap-capas-quietas) .ap-medios>.ap-personaje.ap-lado-derecha:not([class*=ap-anim-]){animation-name:ap-capa-personaje-der}
@keyframes ap-capa-fondo{from{transform:scale(1.08);opacity:.4}to{transform:none;opacity:1}}
@keyframes ap-capa-medio{from{transform:translateX(-5%);opacity:0}to{transform:none;opacity:1}}
@keyframes ap-capa-objeto{from{transform:translateY(18px) scale(.97);opacity:0}to{transform:none;opacity:1}}
@keyframes ap-capa-personaje{from{transform:translateX(-28px);opacity:0}to{transform:none;opacity:1}}
@keyframes ap-capa-personaje-der{from{transform:translateX(28px);opacity:0}to{transform:none;opacity:1}}
/* HU-1819 · Animación con intención: el elemento que la voz nombra se resalta un instante con un aro del color de acento
   (un pseudo-elemento, para no reiniciar la entrada del elemento), y la pantalla entra con su transición. Con «reducir
   movimiento» el aro se ve quieto mientras dura el resalte y la pantalla aparece sin moverse. */
.ap-resaltado{position:relative}
.ap-extra.ap-resaltado{position:absolute}
.ap-resaltado::after{content:'';position:absolute;inset:-6px;border-radius:12px;border:3px solid var(--ap-acento);pointer-events:none;animation:ap-resaltar 1s ease-out both}
.ap-r.ap-sin-movimiento .ap-resaltado::after{animation:none!important}
@keyframes ap-resaltar{0%{opacity:0;scale:.96}25%{opacity:1;scale:1.02}100%{opacity:0;scale:1}}
/* QA 2026-12-31 · Escena viva: la escena se acerca, el presentador aparece en su lugar (sin moverse: su caja no sale del lienzo ni pisa el contenido) y el contenido sube, cada uno a su
   ritmo (menos de 1,6 s); con el ratón, la escena se mueve menos que el presentador y es un 2 % más grande, para que su borde no se vea. «Reducir movimiento»: quietos. */
.ap-escena-viva .ap-escenario-img{animation:ap-capa-fondo 1.6s ease-out both;scale:1.02;translate:calc(var(--ap-px,0) * var(--ap-paralaje-fondo) * -1) calc(var(--ap-py,0) * var(--ap-paralaje-fondo) * -1);transition:translate .6s ease-out}
.ap-escena-viva .ap-escenario-personaje{animation:ap-aparecer .6s .3s ease-out both;translate:calc(var(--ap-px,0) * var(--ap-paralaje-medio)) 0;transition:translate .45s ease-out}
.ap-escena-viva .ap-escenario-zona>.ap-contenido{animation:ap-capa-objeto .7s .12s cubic-bezier(.2,.8,.3,1) both}
.ap-escena-viva .ap-escenario-globo{animation:ap-burbuja .35s .9s ease-out both}
.ap-sin-movimiento .ap-escena-viva .ap-escenario-img,.ap-sin-movimiento .ap-escena-viva .ap-escenario-personaje,.ap-sin-movimiento .ap-escena-viva .ap-escenario-zona>.ap-contenido,.ap-sin-movimiento .ap-escena-viva .ap-escenario-globo{animation:none;translate:none}
.ap-trans-fundido{animation:ap-aparecer .4s ease-out}
.ap-trans-deslizar{animation:ap-trans-deslizar .45s cubic-bezier(.2,.8,.3,1)}
.ap-trans-zoom{animation:ap-trans-zoom .45s cubic-bezier(.2,.8,.3,1)}
@keyframes ap-trans-deslizar{from{opacity:.3;transform:translateX(32px)}to{opacity:1;transform:none}}
@keyframes ap-trans-zoom{from{opacity:.3;transform:scale(.96)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}

/* HU-1103 · Patrones de navegación. */
.ap-puntos{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.ap-barra-historias{flex-direction:column;align-items:stretch;gap:6px}
.ap-barra-fila{display:flex;align-items:center;gap:8px;min-width:0}
.ap-barra-fila .ap-titulo-curso{flex:1 1 auto}
.ap-segmentos{display:flex;gap:3px}
.ap-segmentos i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.35)}
.ap-segmentos i.ap-visto{background:var(--ap-acento)}
.ap-zona{position:absolute;top:0;bottom:0;z-index:3;width:44px;display:flex;align-items:center;justify-content:center;border:0;background:linear-gradient(to var(--ap-lado,right),rgba(16,32,51,.18),transparent);color:var(--ap-blanco);font-size:30px;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.6)}
/* Las zonas, el motivo, el marcador y los botones flotantes nunca tapan el contenido ni el foco (WCAG 2.4.11). */
.ap-r:not(.ap-sin-marco)[data-barra="ninguna"] .ap-escena{padding-inline:44px;scroll-padding-inline:44px}
.ap-r:not(.ap-sin-marco):not([data-barra="abajo"]) .ap-escena{padding-bottom:52px;scroll-padding-bottom:52px}
.ap-r:not(.ap-sin-marco)[data-barra="flotante"] .ap-escena{padding-bottom:76px;scroll-padding-bottom:76px}
.ap-r:not(.ap-sin-marco)[data-marcador="true"] .ap-escena{padding-top:64px;scroll-padding-top:64px}
.ap-segmentos-puntos{gap:4px;justify-content:center}
.ap-segmentos-puntos i{flex:0 0 8px;height:8px;border-radius:50%}
.ap-barra .ap-nav{min-height:40px;padding:4px 10px}
.ap-nav[hidden]{display:none}
.ap-zona-izq{left:0;--ap-lado:right}
.ap-zona-der{right:0;--ap-lado:left}
.ap-zona:disabled{opacity:.25}
.ap-motivo-flotante{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:4;max-width:calc(100% - 120px);padding:6px 12px;border-radius:999px;background:var(--ap-blanco);box-shadow:0 2px 10px rgba(0,0,0,.18);text-align:center}
.ap-hud{position:absolute;top:10px;right:10px;z-index:4;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 8px;border-radius:12px;background:var(--ap-primario);color:var(--ap-blanco);box-shadow:0 2px 10px rgba(0,0,0,.2)}
.ap-fab{position:absolute;bottom:12px;z-index:4;width:48px;height:48px;border-radius:50%;border:2px solid var(--ap-blanco);background:var(--ap-primario);color:var(--ap-blanco);font-size:18px;box-shadow:0 2px 10px rgba(0,0,0,.25)}
.ap-fab-izq{left:12px}
.ap-fab-der{right:12px}
.ap-fab:disabled{opacity:.4}
.ap-zona[hidden],.ap-fab[hidden],.ap-hud[hidden],.ap-pie[hidden],.ap-volver-mapa[hidden]{display:none}
.ap-mapa{flex:1;display:flex;flex-direction:column;gap:16px;padding:20px 16px;overflow:auto}
.ap-mapa-titulo{margin:0;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-size:24px;color:var(--ap-primario)}
.ap-estaciones,.ap-temas{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.ap-estaciones{grid-template-columns:1fr;position:relative}
.ap-temas{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.ap-estacion{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:10px 14px;text-align:left;border:2px solid var(--ap-primario);border-radius:14px;background:var(--ap-blanco);color:var(--ap-texto)}
.ap-estacion:disabled{opacity:.55;border-style:dashed}
.ap-estacion.ap-completa{border-color:var(--ap-secundario)}
.ap-estacion-num{flex:0 0 40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--ap-primario);color:var(--ap-blanco);font-weight:700}
.ap-completa .ap-estacion-num{background:var(--ap-secundario)}
.ap-estacion-texto{display:flex;flex-direction:column;min-width:0}
.ap-estacion-texto small{opacity:.8}
.ap-temas .ap-estacion{flex-direction:column;align-items:flex-start;min-height:120px}
@container (min-width:640px){.ap-estaciones{grid-template-columns:repeat(3,1fr)}.ap-estaciones .ap-estacion{flex-direction:column;text-align:center;min-height:140px;justify-content:center}.ap-estaciones .ap-estacion-texto{align-items:center}}

/* ADR-036 · Actividades con presencia: opciones amplias, botones macizos, y el botón de seguir a la vista
   aunque la zona del escenario tenga que desplazarse. */
.ap-modo-escenario .ap-desborda .ap-acciones:not(:empty){position:sticky;bottom:0;z-index:3;padding:10px 0;background:linear-gradient(transparent,var(--ap-blanco) 30%)}
.ap-boton{border-radius:999px;padding:8px 22px}
.ap-boton.ap-primario{box-shadow:0 4px 0 color-mix(in srgb,var(--ap-primario) 55%,#000)}
.ap-boton.ap-primario:not(:disabled):active{translate:0 3px;box-shadow:0 1px 0 color-mix(in srgb,var(--ap-primario) 55%,#000)}
.ap-boton.ap-primario:disabled{box-shadow:none}
.ap-opcion{min-height:52px;border-radius:14px;padding:12px 16px;font-weight:600;transition:translate .15s,border-color .15s,box-shadow .15s}
.ap-opcion:not(:disabled):hover{border-color:var(--ap-primario);translate:0 -2px;box-shadow:0 6px 0 -2px color-mix(in srgb,var(--ap-primario) 22%,transparent)}
.ap-quiz .ap-opciones,.ap-decision .ap-opciones{counter-reset:op}
.ap-quiz .ap-opcion,.ap-decision .ap-opcion{counter-increment:op;display:flex;align-items:center;gap:14px}
.ap-quiz .ap-opcion::before,.ap-decision .ap-opcion::before{content:counter(op,upper-alpha);content:counter(op,upper-alpha) / "";flex:0 0 36px;height:36px;border-radius:10px;display:grid;place-items:center;background:var(--ap-primario);color:var(--ap-blanco);font-weight:800}
.ap-quiz .ap-opcion::after,.ap-decision .ap-opcion::after{margin-left:auto}
.ap-afirmacion{display:grid;place-items:center;min-height:120px;border:0;border-radius:20px;background:var(--ap-primario);color:var(--ap-blanco);font-size:20px;font-weight:700;cursor:grab}
.ap-deslizar{display:grid;gap:12px}
.ap-deslizar .ap-opcion{text-align:center;font-size:18px;font-weight:800;border-width:3px}
.ap-deslizar [data-respuesta=falso]{border-color:var(--ap-mal-texto,var(--ap-alerta));color:var(--ap-mal-texto,var(--ap-alerta))}
.ap-deslizar [data-respuesta=verdadero]{border-color:var(--ap-bien-texto,var(--ap-secundario));color:var(--ap-bien-texto,var(--ap-secundario))}
/* Clasificar: la carta del mazo arriba y los grupos como cubos de color donde se van juntando las fichas. */
.ap-clasificar{display:flex;flex-direction:column;gap:12px}
.ap-mazo{display:grid;justify-items:center;gap:8px}
.ap-elemento{position:relative;display:flex;align-items:center;gap:8px;width:min(100%,560px);min-height:88px;padding:14px 20px 14px 10px;border-radius:18px;background:var(--ap-blanco);color:var(--ap-texto);border:3px solid var(--ap-acento);box-shadow:0 calc(var(--ap-quedan,0) * 6px) 0 -2px color-mix(in srgb,var(--ap-acento) 45%,var(--ap-blanco)),0 14px 28px -8px color-mix(in srgb,var(--ap-primario) 45%,transparent);font-size:19px;font-weight:700;line-height:1.25;cursor:grab;user-select:none;-webkit-user-select:none;animation:ap-carta .3s cubic-bezier(.2,.9,.3,1.2) both}
.ap-elemento-contenido{flex:1;text-align:center;overflow-wrap:anywhere}
.ap-elemento .ap-visual-img{max-height:120px;width:auto;max-width:100%;margin:0 auto;display:block}
.ap-elemento.ap-levantada{opacity:.35}
.ap-elemento.ap-fantasma{opacity:1;border:3px solid var(--ap-acento);border-radius:18px;padding:14px 20px 14px 10px;animation:none}
@keyframes ap-carta{from{opacity:0;transform:translateY(-14px) scale(.96)}to{opacity:1;transform:none}}
.ap-mazo-listo{margin:0;padding:18px;font-size:18px;font-weight:700;text-align:center}
.ap-grupos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.ap-cubo{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:112px;padding:8px;border-radius:18px;background:color-mix(in srgb,var(--ap-primario) 12%,var(--ap-blanco))}
.ap-cubo:nth-child(even){background:color-mix(in srgb,var(--ap-bien-texto,var(--ap-secundario)) 14%,var(--ap-blanco))}
.ap-cubo .ap-grupo.ap-grupo{min-height:52px;border:0;border-radius:12px;text-align:center;font-weight:800;background:var(--ap-primario);color:var(--ap-blanco);opacity:1}
.ap-cubo:nth-child(even) .ap-grupo.ap-grupo{background:var(--ap-bien-texto,var(--ap-secundario))}
.ap-cubo.ap-sobre{transform:scale(1.03);box-shadow:0 0 0 4px var(--ap-acento)}
.ap-fichas{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.ap-ficha{display:flex;align-items:center;gap:8px;width:100%;min-height:36px;padding:6px 10px;border:2px solid transparent;border-radius:10px;background:var(--ap-blanco);color:var(--ap-texto);font-size:14px;font-weight:600;line-height:1.2;text-align:left;overflow-wrap:anywhere}
.ap-ficha .ap-visual-img{max-height:40px;width:auto;border-radius:6px}
.ap-ficha:not(:disabled):hover{border-color:var(--ap-primario)}
.ap-ficha.ap-acierto{border-color:var(--ap-bien-texto,var(--ap-secundario))}
.ap-ficha.ap-error{border-color:var(--ap-mal-texto,var(--ap-alerta))}
.ap-ficha[aria-pressed=true]{outline:3px solid var(--ap-acento);outline-offset:1px}
.ap-retro-titulo{font-weight:700}
.ap-mazo-final{align-items:center;gap:16px;justify-items:stretch}
.ap-mazo-final .ap-retro,.ap-quiz .ap-retro:not(:empty),.ap-deslizar .ap-retro:not(:empty),.ap-decision .ap-retro:not(:empty){padding:12px 16px;border-radius:14px;background:color-mix(in srgb,var(--ap-acento) 16%,var(--ap-blanco));color:var(--ap-texto)}
/* Resultado: la cifra dentro de un anillo que se llena, la frase y el botón al lado. */
.ap-con-cifra{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:4px 20px}
.ap-con-cifra .ap-cifra{grid-row:1/3;display:grid;place-items:center;width:112px;height:112px;border-radius:50%;font-size:30px;background:radial-gradient(closest-side,var(--ap-blanco) 76%,transparent 78%),conic-gradient(currentColor calc(var(--ap-puntaje,0) * 1%),color-mix(in srgb,currentColor 18%,transparent) 0)}
.ap-estrella{margin-right:.25em}
.ap-con-cifra .ap-resultado-texto{font-size:24px;line-height:1.2;align-self:end}
.ap-con-cifra>:is(.ap-boton,.ap-nota){justify-self:start;align-self:start;margin-top:6px}
.ap-con-cifra .ap-nota:empty{display:block;visibility:hidden}
/* Exploración: los puntos laten hasta que se abren; el que se está leyendo queda con aro. */
.ap-punto{font-weight:800}
.ap-modo-escenario .ap-punto{width:56px;height:56px;font-size:22px}
.ap-punto::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid var(--ap-acento);animation:ap-onda 1.8s ease-out infinite;pointer-events:none}
.ap-punto.ap-visto::after{display:none}
.ap-punto.ap-punto-actual{outline:4px solid var(--ap-acento);outline-offset:3px}
@keyframes ap-onda{from{transform:scale(1);opacity:.9}to{transform:scale(1.7);opacity:0}}
.ap-exploracion,.ap-exploracion-lado{display:grid;gap:10px;align-content:start}
.ap-panel-punto{border-left:0;border-radius:16px;padding:16px 18px;box-shadow:0 0 0 2px color-mix(in srgb,var(--ap-primario) 18%,transparent)}
.ap-punto-titulo{font-size:1.15em;color:var(--ap-primario)}
.ap-panel-vacio{background:none;box-shadow:none;border:2px dashed color-mix(in srgb,var(--ap-primario) 45%,transparent)}
.ap-paso{border-radius:14px;box-shadow:0 0 0 2px color-mix(in srgb,var(--ap-primario) 14%,transparent)}
.ap-paso-marca{display:flex;gap:10px;align-items:center;margin-left:auto;font-size:14px}
.ap-paso-marca b{padding:4px 10px;border-radius:999px;background:var(--ap-primario);color:var(--ap-blanco)}
.ap-paso .ap-numero{border-radius:10px;font-weight:800}
/* «Escuchar narración» en el pie, con su símbolo. */
.ap-narracion .ap-boton::before{content:"▶";content:"▶" / "";margin-right:8px;font-size:.8em}
.ap-narracion .ap-boton[aria-pressed=true]::before{content:"❚❚";content:"❚❚" / ""}
.ap-pie{flex-wrap:wrap}
.ap-pie .ap-narracion{flex:1 0 100%;order:-1;padding:0}
@container (min-width:640px){
  .ap-pie{flex-wrap:nowrap;padding:8px 20px}
  .ap-centro{font-size:15px}
  .ap-pie .ap-narracion{flex:0 0 auto;order:0;margin-left:8px}
  .ap-grupos{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
  .ap-mazo-final{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr)}
}
.ap-sin-movimiento .ap-punto::after,.ap-sin-movimiento .ap-elemento{animation:none}

/* ADR-030 y ADR-036 · Escenario: el lienzo (1280 × 720 o más ancho o más alto, según la ventana) se escala entero y nada
   se desplaza; si el contenido no cabe, su letra baja con --ap-ajuste y solo al 80 % la zona puede desplazarse, con el
   botón de seguir pegado abajo. Las medidas en px son del lienzo. */
.ap-lienzo{display:contents}
.ap-escena.ap-modo-escenario{overflow:hidden;position:relative;display:block}
.ap-modo-escenario>.ap-lienzo{display:flex;position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0;container-type:size;overflow:hidden;background:var(--ap-fondo);--ap-np:clamp(300px,27cqi,440px)}
.ap-modo-escenario>.ap-lienzo>*{flex:1 1 auto;min-width:0;min-height:0;width:100%;height:100%;max-height:none;overflow:hidden;margin:0}
.ap-modo-escenario .ap-pantalla{font-size:21px;line-height:1.4}
.ap-modo-escenario .ap-pantalla.ap-con-escenario{aspect-ratio:auto;padding:0}
.ap-modo-escenario .ap-con-escenario>.ap-escenario{position:absolute;inset:0;aspect-ratio:auto}
.ap-modo-escenario .ap-escenario-zona>*,.ap-modo-escenario .ap-pantalla:not(.ap-con-escenario)>:is(.ap-contenido,.ap-actividad){zoom:var(--ap-ajuste,1)}
.ap-modo-escenario .ap-desborda.ap-desborda{overflow:auto}
/* La entrada del contenido (sube 18 px) tampoco cuenta al medir: achicaba la letra. */
.ap-midiendo>.ap-contenido{transform:none!important}
.ap-midiendo :is(.ap-desp,.ap-desp-escritorio,.ap-desp-celular){translate:none!important;transition:none!important}
.ap-modo-escenario .ap-con-escenario.ap-con-escenario>.ap-escenario-zona:has(.ap-desp,.ap-desp-escritorio):not(.ap-desborda){overflow:visible}
.ap-modo-escenario .ap-titulo-pantalla{font-size:46px;line-height:1.08;letter-spacing:-.01em}
.ap-modo-escenario .ap-subtitulo{font-size:23px}
.ap-modo-escenario .ap-escenario-zona .ap-texto{gap:16px}
/* La zona llena lo que deja libre el narrador; el panel se ajusta a lo que lleva y queda centrado a lo alto. */
.ap-modo-escenario .ap-con-escenario>.ap-escenario-zona{position:absolute;z-index:1;left:64px;right:64px;top:28px;bottom:28px;width:auto;height:auto;overflow:hidden;padding:0;border-radius:0;background:none;display:flex;flex-direction:column;gap:0}
.ap-modo-escenario .ap-con-presentador.ap-escenario-izquierda>.ap-escenario-zona{left:calc(var(--ap-np) + 24px);right:48px}
.ap-modo-escenario .ap-con-presentador.ap-escenario-derecha>.ap-escenario-zona{right:calc(var(--ap-np) + 24px);left:48px}
.ap-modo-escenario .ap-escenario-zona>.ap-contenido.ap-contenido{flex:0 0 auto;margin:auto 0;padding:40px 44px;border-radius:28px;background:color-mix(in srgb,var(--ap-bg) 96%,transparent);display:flex;flex-direction:row;align-items:center;gap:32px}
.ap-modo-escenario .ap-escenario-zona .ap-texto{flex:1 1 55%}
.ap-modo-escenario .ap-escenario-zona .ap-medios{flex:0 1 42%;min-width:0;align-items:center}
.ap-modo-escenario .ap-escenario-zona .ap-imagen img{max-height:420px;object-fit:contain;border-radius:20px}
/* Las listas son fichas de color macizo que llenan el ancho; cuatro van de dos en dos, sin dejar una suelta. */
.ap-modo-escenario .ap-items{grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}
.ap-modo-escenario .ap-items li{display:block;padding:20px 22px;border-radius:20px;background:var(--ap-primario);color:var(--ap-blanco);box-shadow:none;line-height:1.35}
.ap-modo-escenario .ap-items li:nth-child(even){background:var(--ap-bien-texto,var(--ap-secundario))}
.ap-modo-escenario .ap-oscuro .ap-items li{background:var(--ap-blanco);color:var(--ap-texto)}
.ap-modo-escenario .ap-items:has(>li:nth-child(4):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}
.ap-modo-escenario .ap-items:has(>li:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}
.ap-modo-escenario .ap-items li b{display:block;margin-bottom:6px;font-family:var(--ap-f-titulos),system-ui,sans-serif;font-size:1.12em;line-height:1.2}
.ap-modo-escenario .ap-d-objetivos .ap-items li::before{width:44px;height:44px;margin-bottom:12px;border-radius:14px;background:var(--ap-blanco);color:var(--ap-texto);font-size:24px;font-weight:800}
.ap-modo-escenario .ap-d-resumen .ap-items li::before{color:inherit}
.ap-modo-escenario .ap-dato{padding:18px 22px;border-left-width:10px;border-radius:16px;font-size:1.05em}
/* El narrador de pie a un lado, y lo que dice en un globo sobre su cabeza. */
.ap-modo-escenario .ap-escenario-personaje{height:calc(var(--ap-np) * 1.35);max-height:92%;width:var(--ap-np);justify-content:center}
.ap-modo-escenario .ap-escenario-personaje.ap-lado-izquierda{left:12px}
.ap-modo-escenario .ap-escenario-personaje.ap-lado-derecha{right:12px}
.ap-modo-escenario .ap-escenario-personaje .ap-personaje{width:100%;height:100%;display:flex;align-items:flex-end;justify-content:center}
.ap-modo-escenario .ap-escenario-personaje .ap-personaje :is(svg,img){width:100%;height:auto;max-height:100%;object-fit:contain;object-position:bottom}
.ap-escenario-globo{display:flex;flex-direction:column;gap:8px;padding:12px 16px 0}
.ap-modo-escenario .ap-escenario-globo{position:absolute;z-index:2;top:28px;width:calc(var(--ap-np) - 12px);padding:0;font-size:20px}
.ap-modo-escenario .ap-escenario-izquierda>.ap-escenario-globo{left:18px}
.ap-modo-escenario .ap-escenario-derecha>.ap-escenario-globo{right:18px}
.ap-escenario-globo .ap-burbuja{position:relative;max-width:none;border-radius:22px;padding:16px 18px;font-size:inherit;font-weight:600;line-height:1.3;box-shadow:0 10px 24px -8px color-mix(in srgb,var(--ap-primario) 55%,transparent)}
.ap-modo-escenario .ap-escenario-globo .ap-burbuja::after{content:"";position:absolute;left:50%;bottom:-13px;width:28px;height:15px;background:var(--ap-blanco);clip-path:polygon(0 0,100% 0,35% 100%)}
/* Actividad: ocupa todo el alto; arriba una franja del color principal con el título y la indicación, y debajo, la
   actividad con su imagen al lado. El narrador se achica para dejarle el lugar. */
.ap-modo-escenario .ap-escena-actividad{--ap-np:clamp(220px,17cqi,290px)}
/* El personaje del cliente (por cuadros o en clip) es la marca: sigue ocupando buena parte del alto. */
.ap-modo-escenario .ap-escena-actividad:has(.ap-personaje-clip,.ap-personaje-animado){--ap-np:clamp(340px,26cqi,400px)}
.ap-modo-escenario .ap-escenario-personaje:has(.ap-personaje-clip,.ap-personaje-animado){height:calc(var(--ap-np) * 1.6)}
.ap-modo-escenario .ap-con-escenario.ap-escena-actividad>.ap-escenario-zona{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);grid-auto-rows:auto;border-radius:28px;background:var(--ap-blanco);color:var(--ap-texto);box-shadow:0 24px 48px -20px color-mix(in srgb,var(--ap-primario) 60%,transparent)}
.ap-modo-escenario .ap-con-presentador.ap-escenario-izquierda.ap-escena-actividad>.ap-escenario-zona{right:28px;left:calc(var(--ap-np) + 24px)}
.ap-modo-escenario .ap-con-presentador.ap-escenario-derecha.ap-escena-actividad>.ap-escenario-zona{left:28px;right:calc(var(--ap-np) + 24px)}
.ap-modo-escenario .ap-escena-actividad .ap-escenario-zona>.ap-contenido.ap-contenido{grid-column:1/-1;margin:0;padding:22px 36px;border-radius:0;background:var(--ap-primario);color:var(--ap-blanco)}
.ap-modo-escenario .ap-escena-actividad .ap-texto{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);align-items:center;gap:4px 36px;text-align:left;font-size:19px}
.ap-modo-escenario .ap-escena-actividad .ap-texto>*{grid-column:2;max-width:none;margin:0;font-size:inherit}
.ap-modo-escenario .ap-escena-actividad .ap-texto>.ap-titulo-pantalla{grid-column:1;grid-row:1/span 6;font-size:34px;color:inherit}
.ap-modo-escenario .ap-escena-actividad .ap-texto>.ap-titulo-pantalla:only-child{grid-column:1/-1}
.ap-modo-escenario .ap-escena-actividad .ap-texto>:is(.ap-dato,.ap-burbuja){justify-self:start;padding:6px 14px;border:0;border-radius:10px;background:var(--ap-blanco);color:var(--ap-texto);box-shadow:none}
.ap-modo-escenario .ap-escena-actividad.ap-con-medios>.ap-escenario-zona{grid-template-columns:minmax(0,1fr) 32%}
.ap-modo-escenario .ap-escena-actividad .ap-escenario-zona>.ap-medios{grid-column:2;grid-row:2;position:relative;min-height:240px;align-items:stretch}
.ap-modo-escenario .ap-escena-actividad .ap-medios>.ap-imagen{position:relative;flex:1}
.ap-modo-escenario .ap-escena-actividad .ap-medios>.ap-imagen img{position:absolute;inset:0;width:100%;height:100%;max-height:none;object-fit:cover;object-position:72% 50%;border-radius:0}
.ap-modo-escenario .ap-escena-actividad .ap-medios>.ap-imagen .ap-mov-caja{position:absolute;inset:0}
.ap-modo-escenario .ap-escena-actividad .ap-medios>.ap-imagen .ap-mov{object-fit:cover;object-position:72% 50%;border-radius:0}
.ap-modo-escenario .ap-escena-actividad .ap-escenario-zona>.ap-actividad{grid-column:1;padding:20px 36px 22px;border-radius:0;background:none;gap:12px}
.ap-modo-escenario .ap-actividad .ap-juego,.ap-modo-escenario .ap-actividad .ap-juego>:first-child{flex:1 1 auto}
.ap-modo-escenario .ap-actividad .ap-instruccion{font-size:18px;color:var(--ap-primario)}
.ap-modo-escenario .ap-actividad :is(.ap-retro,.ap-panel-punto,.ap-paso-texto){font-size:19px}
.ap-modo-escenario .ap-actividad :is(.ap-marcador,.ap-nota,.ap-quiz-cabeza){font-size:16px;opacity:1}
.ap-modo-escenario .ap-actividad .ap-opcion{min-height:64px;font-size:20px}
.ap-modo-escenario .ap-actividad .ap-boton{min-height:52px;padding:10px 30px;font-size:20px}
.ap-modo-escenario .ap-actividad .ap-quitar-tiempo{min-height:44px;padding:6px 18px;font-size:16px}
.ap-modo-escenario :is(.ap-enunciado,.ap-situacion){font-size:27px;line-height:1.25;color:var(--ap-primario);text-wrap:balance}
.ap-modo-escenario :is(.ap-quiz,.ap-decision,.ap-deslizar){display:flex;flex-direction:column;justify-content:center;gap:16px}
.ap-modo-escenario .ap-opciones{gap:14px}
.ap-modo-escenario .ap-con-medios :is(.ap-quiz,.ap-decision) .ap-opciones,.ap-modo-escenario :is(.ap-quiz,.ap-decision) .ap-opciones:has(>:nth-child(3):last-child){grid-template-columns:minmax(0,1fr)}
.ap-modo-escenario .ap-afirmacion{min-height:190px;padding:28px 40px;font-size:31px;line-height:1.25;border-radius:28px}
.ap-modo-escenario .ap-afirmacion.ap-a-la-derecha{transform:translateX(14px) rotate(.8deg)}
.ap-modo-escenario .ap-afirmacion.ap-a-la-izquierda{transform:translateX(-14px) rotate(-.8deg)}
.ap-modo-escenario .ap-deslizar .ap-opcion{min-height:80px;font-size:25px}
.ap-modo-escenario .ap-elemento{min-height:116px;font-size:27px;width:min(100%,680px)}
.ap-modo-escenario .ap-clasificar{gap:20px}
.ap-modo-escenario .ap-grupos{flex:1 1 auto;gap:16px}
.ap-modo-escenario .ap-cubo{min-height:200px;padding:10px;gap:10px}
.ap-modo-escenario .ap-cubo .ap-grupo.ap-grupo{font-size:21px}
.ap-modo-escenario .ap-ficha{font-size:17px;min-height:40px}
.ap-modo-escenario .ap-carta{min-height:112px;border-radius:18px;font-size:19px;font-weight:700}
.ap-modo-escenario .ap-carta .ap-dorso{font-size:38px}
.ap-modo-escenario .ap-rejilla{gap:14px}
.ap-modo-escenario .ap-tarjetas{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));grid-auto-rows:minmax(150px,1fr);gap:16px}
.ap-modo-escenario .ap-tarjeta{border-radius:22px;padding:20px;font-size:22px}
.ap-modo-escenario .ap-tarjeta.ap-volteada{font-size:19px}
.ap-modo-escenario .ap-conversacion .ap-burbuja{font-size:22px;padding:16px 20px}
.ap-modo-escenario .ap-dialogo{display:flex;flex-direction:column;justify-content:center;gap:12px}
.ap-modo-escenario .ap-paso{padding:8px 14px}
.ap-modo-escenario .ap-paso-marca{font-size:17px}
.ap-modo-escenario .ap-paso .ap-numero{flex-basis:42px;height:42px;font-size:21px}
.ap-modo-escenario .ap-con-cifra .ap-cifra{width:150px;height:150px;font-size:42px}
.ap-modo-escenario .ap-con-cifra .ap-resultado-texto{font-size:32px}
.ap-modo-escenario .ap-exploracion{grid-template-columns:minmax(0,2.1fr) minmax(0,1fr);gap:28px;align-items:start}
.ap-modo-escenario .ap-escenario-zona .ap-escena-img{width:fit-content;max-width:100%;margin:0 auto;border-radius:20px}
.ap-modo-escenario .ap-escenario-zona .ap-escena-img img{width:auto;max-width:100%;max-height:480px}
/* SUP-470 y ADR-036 · Ilustración de fondo: pegada a la derecha con su proporción entera y desvanecida hacia el color de
   la pantalla, donde va el texto. En una ventana más ancha que 16:9, el texto gana todo ese lugar. */
.ap-modo-escenario .ap-fondo-ilustracion .ap-escenario-img{position:absolute;right:0;top:0;height:100%;width:177.78cqb;max-width:none;object-fit:cover;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 40%);mask-image:linear-gradient(90deg,transparent 0,#000 40%)}
.ap-modo-escenario .ap-con-escenario.ap-fondo-ilustracion.ap-fondo-ilustracion>.ap-escenario-zona{left:0;right:auto;top:0;bottom:0;width:58%;justify-content:center;background:linear-gradient(90deg,var(--ap-bg) 0,color-mix(in srgb,var(--ap-bg) 92%,transparent) 62%,transparent 100%)}
.ap-modo-escenario .ap-fondo-ilustracion .ap-escenario-zona>.ap-contenido.ap-contenido{margin:auto 0;padding:40px 20% 40px 64px;border-radius:0;background:none}
.ap-modo-escenario .ap-fondo-ilustracion .ap-texto{gap:18px;text-align:left;align-items:flex-start;font-size:23px}
.ap-modo-escenario .ap-fondo-ilustracion .ap-titulo-pantalla{font-size:58px;line-height:1.04}
.ap-modo-escenario .ap-fondo-ilustracion.ap-d-portada .ap-titulo-pantalla{font-size:66px}
/* El narrador (dibujo) va en un retrato redondo abajo a la izquierda: no tapa la ilustración. */
.ap-modo-escenario .ap-fondo-ilustracion.ap-con-presentador:not(:has(.ap-personaje-clip,.ap-personaje-animado))>.ap-escenario-zona{padding-bottom:180px}
.ap-modo-escenario .ap-fondo-ilustracion:not(:has(.ap-personaje-clip,.ap-personaje-animado)) .ap-escenario-personaje{z-index:2;left:64px;right:auto;bottom:32px;width:152px;height:152px;border-radius:50%;overflow:hidden;border:6px solid var(--ap-acento);background:color-mix(in srgb,var(--ap-acento) 22%,var(--ap-blanco))}
.ap-modo-escenario .ap-fondo-ilustracion:not(:has(.ap-personaje-clip,.ap-personaje-animado)) .ap-escenario-personaje .ap-personaje{display:block;height:auto}
.ap-modo-escenario .ap-fondo-ilustracion:not(:has(.ap-personaje-clip,.ap-personaje-animado)) .ap-escenario-personaje .ap-personaje :is(svg,img){display:block;width:100%;height:auto;max-height:none}
/* SUP-493 · En el círculo el personaje va un poco más chico y subido: los brazos extendidos caben a la altura del centro. */
.ap-modo-escenario .ap-fondo-ilustracion:not(:has(.ap-personaje-clip,.ap-personaje-animado)) .ap-escenario-personaje .ap-personaje svg{width:84%;margin:-8% auto 0}
.ap-modo-escenario .ap-fondo-ilustracion:has(.ap-personaje-clip,.ap-personaje-animado) .ap-escenario-personaje{height:58%;width:22%}
.ap-modo-escenario .ap-fondo-ilustracion>.ap-escenario-globo{left:236px;right:auto;top:auto;bottom:62px;width:min(420px,34cqi)}
.ap-modo-escenario .ap-fondo-ilustracion>.ap-escenario-globo .ap-burbuja::after{left:-13px;bottom:auto;top:calc(50% - 12px);width:15px;height:26px;clip-path:polygon(100% 0,100% 100%,0 55%)}
/* SUP-486 · El cuadro de un video corto (900 × 900, 720 × 1280 o 1280 × 720): la escena llega a los cuatro bordes, el
   rótulo va arriba, el contenido usa todo el ancho y abajo queda el narrador con los subtítulos a su lado. */
.ap-cuadro-corto{--ap-cuadro-margen:36px}
.ap-cuadro-corto.ap-cuadro-fijo{background:var(--ap-primario)}
.ap-cuadro-corto.ap-modo-escenario:not(.ap-cuadro-fijo) .ap-con-escenario.ap-con-escenario.ap-con-escenario>.ap-escenario-zona{top:var(--ap-cuadro-arriba,36px);bottom:var(--ap-cuadro-abajo,150px);padding:0}
.ap-cuadro-horizontal.ap-modo-escenario:not(.ap-cuadro-fijo) .ap-con-escenario:not(.ap-con-presentador):not(.ap-fondo-ilustracion)>.ap-escenario-zona{left:var(--ap-cuadro-margen);right:var(--ap-cuadro-margen)}
.ap-cuadro-corto .ap-escenario-zona>.ap-contenido.ap-contenido.ap-contenido{padding:26px 28px}
.ap-cuadro-corto .ap-lienzo .ap-items{gap:12px}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-escenario-zona .ap-texto.ap-texto.ap-texto{font-size:26px}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-escenario-zona :is(.ap-subtitulo,.ap-numero-seccion,.ap-parrafo,.ap-burbuja){font-size:inherit;line-height:1.3;max-width:none}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-pantalla .ap-titulo-pantalla.ap-titulo-pantalla.ap-titulo-pantalla.ap-titulo-pantalla{font-size:44px}
.ap-cuadro-corto .ap-lienzo .ap-items li{padding:12px 16px;line-height:1.28;border-radius:16px}
.ap-cuadro-corto .ap-lienzo .ap-items li b{margin-bottom:2px;font-size:1.06em}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical).ap-modo-escenario:not(.ap-cuadro-fijo) .ap-con-escenario.ap-con-escenario.ap-con-escenario.ap-con-escenario>.ap-escenario-zona{left:var(--ap-cuadro-margen);right:var(--ap-cuadro-margen);width:auto;background:none}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-escenario-zona>.ap-contenido.ap-contenido.ap-contenido{flex-direction:column;align-items:stretch;gap:24px;box-shadow:none}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-escenario-zona .ap-contenido>:is(.ap-texto,.ap-medios){flex:0 0 auto}
.ap-cuadro-cuadrado .ap-lienzo .ap-items.ap-items.ap-items{grid-template-columns:repeat(2,minmax(0,1fr))}
.ap-cuadro-cuadrado .ap-lienzo .ap-items.ap-items.ap-items>li:last-child:nth-child(odd){grid-column:1/-1}
.ap-cuadro-vertical .ap-lienzo .ap-items.ap-items.ap-items{grid-template-columns:minmax(0,1fr)}
.ap-cuadro-cuadrado.ap-modo-escenario>.ap-lienzo{--ap-np:250px}
.ap-cuadro-vertical.ap-modo-escenario>.ap-lienzo{--ap-np:280px}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-pantalla:not(.ap-fondo-ilustracion) .ap-escenario-personaje.ap-escenario-personaje{height:calc(var(--ap-cuadro-abajo) - 10px)}
/* Con ilustración: arriba y a todo el ancho; el texto, en un panel que se apoya sobre ella. */
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-fondo-ilustracion .ap-escenario-img{width:100%;height:66%;object-position:82% 50%;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent)}
.ap-cuadro-vertical:not(.ap-cuadro-fijo) .ap-fondo-ilustracion .ap-escenario-img{height:56%}
/* El panel no sube hasta la parte de la ilustración que cuenta algo: la letra se encaja en lo que queda. */
.ap-cuadro-cuadrado:not(.ap-cuadro-fijo) .ap-con-escenario.ap-con-escenario.ap-con-escenario.ap-con-escenario.ap-fondo-ilustracion>.ap-escenario-zona{top:330px}
.ap-cuadro-vertical:not(.ap-cuadro-fijo) .ap-con-escenario.ap-con-escenario.ap-con-escenario.ap-con-escenario.ap-fondo-ilustracion>.ap-escenario-zona{top:470px}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-fondo-ilustracion .ap-escenario{background:var(--ap-bg)}
:is(.ap-cuadro-cuadrado,.ap-cuadro-vertical):not(.ap-cuadro-fijo) .ap-fondo-ilustracion .ap-escenario-zona>.ap-contenido.ap-contenido.ap-contenido{margin:auto 0 0;background:color-mix(in srgb,var(--ap-bg) 95%,transparent);border-radius:28px}
.ap-cuadro-corto .ap-fondo-ilustracion .ap-titulo-pantalla.ap-titulo-pantalla.ap-titulo-pantalla{font-size:50px}
.ap-cuadro-cuadrado .ap-fondo-ilustracion .ap-escenario-personaje.ap-escenario-personaje.ap-escenario-personaje:not(:has(.ap-personaje-clip,.ap-personaje-animado)){left:36px;bottom:48px;width:190px;height:190px}
.ap-cuadro-vertical .ap-fondo-ilustracion .ap-escenario-personaje.ap-escenario-personaje.ap-escenario-personaje:not(:has(.ap-personaje-clip,.ap-personaje-animado)){left:36px;bottom:110px;width:230px;height:230px}
.ap-cuadro-horizontal .ap-fondo-ilustracion .ap-escenario-personaje.ap-escenario-personaje.ap-escenario-personaje:not(:has(.ap-personaje-clip,.ap-personaje-animado)){width:120px;height:120px;bottom:22px}
`;
