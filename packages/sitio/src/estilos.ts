/**
 * HU-1508 · CSS del sitio público, en línea en cada página (no hay hojas que bloqueen el primer pintado). HU-2021 · La
 * dirección visual es la editorial de `docs/diseno/sitio-comercial-rediseno.html`: títulos con serifa, texto a la
 * izquierda, rótulos y cifras en monoespaciada, bandas de color plano, sin degradados ni sombras de color. El naranja
 * queda para la marca, los acentos finos y la acción de la banda de cierre. A 1024 px las columnas se apilan; a 640 px,
 * márgenes de 24 px y títulos más chicos.
 */
import { CARPETA_FUENTES, type Fuente } from './fuentes.js';

export function fuentesCss(lista: readonly Fuente[], base: string): string {
  return lista.map((f) =>
    `@font-face{font-family:"${f.familia}";font-style:normal;font-weight:${f.peso};font-display:swap;src:url(${base}/${CARPETA_FUENTES}/${f.archivo}) format("woff2")}`).join('');
}

export const CSS_SITIO = `
:root{color-scheme:light;--ink:#0B1C30;--muted:#4B5B72;--line:#E2E8F0;--bg:#F4F6F9;--panel:#FFFFFF;
--b900:#003EA3;--b700:#004ECC;--b200:#CBD5E1;--b100:#EFF6FF;--b50:#E8EEF5;--calida:#FFF7ED;--orange:#FF6B35;--acento:#AB3500;--ok:#0F766E;--ok-soft:#CCFBF1;--warn:#92400E;--warn-soft:#FEF3C7;
--ink2:#1E3A5F;--claro:#CBD5E1;
--f-tit:"Crimson Pro",Georgia,"Times New Roman",serif;
--f-ui:"Commissioner",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
--f-body:"Commissioner",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
--f-mono:"Spline Sans Mono",ui-monospace,Menlo,Consolas,monospace}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:88px}
body{margin:0;font-family:var(--f-body);font-size:16px;line-height:26px;color:var(--ink);background:var(--bg);counter-reset:sec}
h1,h2,h3,p,figure,blockquote{margin:0}
b,strong{font-weight:600}
h1,h2{font-family:var(--f-tit);font-weight:600;text-wrap:balance}
h1{font-size:44px;line-height:48px;letter-spacing:-1px}
h2{font-size:36px;line-height:40px;letter-spacing:-.75px}
h3{font-family:var(--f-ui);font-size:18px;line-height:26px;font-weight:600}
p{text-wrap:pretty}
a{color:var(--b700)}
a:focus-visible,summary:focus-visible{outline:3px solid var(--b700);outline-offset:3px;border-radius:4px}
.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.saltar{position:absolute;left:16px;top:-48px;z-index:50;background:var(--b700);color:#fff;padding:8px 14px;border-radius:8px;font-weight:600;text-decoration:none}
.saltar:focus{top:8px}
.in{max-width:1264px;margin:0 auto;padding:0 32px}
section{padding:72px 0}
.lead{font-size:18px;line-height:28px;color:var(--muted);max-width:560px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;font-family:var(--f-ui);font-size:14px;line-height:20px;font-weight:600;padding:8px 20px;border-radius:8px;border:1px solid var(--b200);background:transparent;color:var(--ink);text-decoration:none;transition:background-color .12s ease-out,border-color .12s ease-out}
.btn:hover{border-color:var(--ink)}
.btn.primary{background:var(--b700);border-color:var(--b700);color:#fff}
.btn.primary:hover{background:var(--b900)}
.tagp{display:flex;align-items:center;gap:8px;font-family:var(--f-mono);font-size:12px;line-height:16px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:var(--acento)}
.tagp::after{content:"";width:64px;height:1px;background:var(--b200);flex:none}
.sh{max-width:680px;margin:0 0 40px}
.sh .tagp{counter-increment:sec;margin-bottom:16px}
.sh .tagp::before{content:counter(sec,decimal-leading-zero) " \\2014"}
.sh p{color:var(--muted);margin-top:16px}
.par{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:56px;align-items:start}
.par .sh{margin:0}
.bg-ice{background:var(--b50)}
.bg-ice2{background:var(--b100)}
.bg-calida{background:var(--calida)}
.aviso-pruebas{background:var(--warn-soft);color:var(--warn);font-size:14px;font-weight:600;text-align:center;padding:8px 16px}
.fic{display:inline-block;margin-left:8px;font-family:var(--f-ui);font-size:12px;line-height:16px;letter-spacing:0;font-weight:600;color:var(--warn);background:var(--warn-soft);border-radius:999px;padding:3px 8px;vertical-align:middle}
.ico{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mono{font-family:var(--f-mono);font-size:12px;line-height:16px;font-weight:500;font-variant-numeric:tabular-nums}
.shead{position:sticky;top:0;z-index:30;background:var(--bg);border-bottom:1px solid var(--line)}
.shead .in{display:flex;align-items:center;gap:32px;min-height:76px}
.wm{display:flex;align-items:center;gap:10px;font-family:var(--f-ui);font-weight:600;font-size:20px;letter-spacing:-.02em;word-spacing:-.14em;text-decoration:none;color:var(--ink);white-space:nowrap}
.logo{width:36px;height:36px;border-radius:9px;background:var(--orange);display:block;flex:none}
.logo svg{display:block}
.wm b{color:var(--b700)}
.logo-img{width:36px;height:36px;object-fit:contain;flex:none}
.whatsapp{position:fixed;right:20px;bottom:20px;z-index:40;width:56px;height:56px;border-radius:50%;background:#1F7A4D;display:grid;place-items:center}
.whatsapp:focus-visible{outline:3px solid var(--b700);outline-offset:3px}
.mantenimiento,.no-encontrada{padding:112px 0}
.mantenimiento p,.no-encontrada p{margin:16px 0 0;color:var(--muted);max-width:560px}
.no-encontrada .btn{margin-top:32px}
.nav-escritorio ul,.nav-celular ul{list-style:none;margin:0;padding:0}
.nav-escritorio ul{display:flex;flex-wrap:wrap;gap:0 24px;font-size:14px;font-weight:500}
.nav-escritorio a,.nav-celular a{color:var(--ink);text-decoration:none;display:inline-block;padding:10px 0}
.nav-escritorio a:hover{box-shadow:inset 0 -1px 0 var(--ink)}
.nav-escritorio a[aria-current="page"]{box-shadow:inset 0 -2px 0 var(--orange)}
.menu-celular{display:none;margin-left:auto}
.idiomas{display:flex;align-items:stretch;width:max-content;border:1px solid var(--b200);border-radius:8px;overflow:hidden;background:var(--panel);font-size:12px;line-height:20px;font-weight:600}
.idiomas>span,.idiomas>a{padding:7px 10px;text-decoration:none}
.idiomas>span[aria-hidden]{display:none}
.idiomas .actual{background:var(--b700);color:#fff}
.idiomas a,.nav-celular .idiomas a{color:var(--muted);border:0}
.idiomas a:hover{color:var(--ink)}
.idiomas a:focus-visible{outline-offset:-3px}
.idiomas-escritorio{margin-left:auto}
.shead .ingresar{margin-left:auto;white-space:nowrap}
.idiomas-escritorio~.ingresar{margin-left:-16px}
.shead .demo{white-space:nowrap;margin-left:-16px}
.nav-celular .idiomas{margin-top:12px}
.nav-celular .idiomas>span,.nav-celular .idiomas>a{padding:12px 16px;font-size:14px}
.menu-celular summary{list-style:none;cursor:pointer;border:1px solid var(--b200);border-radius:8px;padding:11px 14px;font-size:14px;line-height:20px;font-weight:600;min-height:44px}
.menu-celular summary::-webkit-details-marker{display:none}
.menu-celular[open] .nav-celular{position:absolute;left:0;right:0;top:100%;background:var(--panel);border-bottom:1px solid var(--line);padding:8px 24px 16px}
.nav-celular a{display:block;font-weight:600;padding:12px 0;border-top:1px solid var(--line)}
.nav-celular li:first-child a{border-top:0}
.hero{padding:64px 0 56px}
.hero .cols{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:64px;align-items:center}
.hero h1,.hero h2{font-size:60px;line-height:64px;letter-spacing:-1.5px;margin-top:16px}
.hero .lead{margin-top:24px}
.facts{list-style:none;margin:24px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px 24px;font-size:14px;line-height:20px;font-weight:500}
.facts li{display:flex;align-items:center;gap:8px}
.facts .ico,.specs .ico{color:var(--b700)}
.cta-fila{display:flex;gap:16px;flex-wrap:wrap;margin-top:32px}
.shot figcaption,.pie-figura{font-size:14px;line-height:20px;color:var(--muted);margin-top:12px}
.captura{border:1px solid var(--line);border-radius:16px;background:var(--panel);overflow:hidden;font-size:14px;line-height:22px}
.captura.destacada{border-top:3px solid var(--orange)}
.captura.sutil{background:var(--b100)}
.relleno{padding:24px}
.cap-barra{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;padding:10px 16px;border-bottom:1px solid var(--line);font-family:var(--f-mono);font-size:12px;line-height:16px;font-weight:500;color:var(--muted)}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:24px;padding:0 10px;border-radius:999px;font-family:var(--f-ui);font-size:12px;line-height:16px;font-weight:600;white-space:nowrap}
.chip.ok{background:var(--ok-soft);color:var(--ok)}
.chip.marca{background:var(--calida);color:var(--acento)}
.cap-titulo{display:block;font-size:18px;line-height:26px;font-weight:600}
.cap-texto{color:var(--muted)}
.repro{display:grid;grid-template-columns:148px minmax(0,1fr)}
.temario{border-right:1px solid var(--line);background:var(--bg);padding:16px 12px;font-size:12px;line-height:16px;color:var(--muted)}
.temario b,.rot{display:block;font-family:var(--f-mono);font-size:12px;line-height:16px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
.rot.azul{color:var(--b700)}
.temario span{display:grid;grid-template-columns:18px minmax(0,1fr);gap:6px;padding:5px 0}
.temario i{font-family:var(--f-mono);font-style:normal}
.temario .hecha{color:var(--ok)}
.temario .activa{color:var(--ink);font-weight:600}
.temario .activa i{color:var(--b700)}
.lienzo{display:grid;grid-template-columns:minmax(0,.75fr) minmax(0,1.25fr);gap:16px;padding:16px;align-items:center}
.lienzo.relleno{gap:24px;padding:24px;font-size:16px;line-height:26px}
.escena{border-radius:10px;overflow:hidden;background:var(--b100);aspect-ratio:3/4;display:grid;place-items:end center}
.escena.cuadrada{aspect-ratio:1}
.escena .personaje{display:block;width:auto;max-width:100%;height:auto;max-height:100%}
.escena.cuadrada .personaje{height:94%;object-fit:contain;object-position:bottom}
.opcion{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 12px;border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin-top:8px;background:var(--panel);color:var(--muted)}
.opcion.correcta{border-color:var(--ok);background:var(--ok-soft);color:var(--ink)}
.opcion.correcta .chip{padding:0}
.opcion.correcta .rot{color:var(--ok)}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px;align-items:stretch}
.dos .opcion{align-items:flex-start;margin-top:0}
.pista{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line);color:var(--muted)}
.onda{display:flex;align-items:center;gap:2px;height:16px}
.onda i{display:block;width:3px;border-radius:2px;background:#94A3B8}
.bocas{display:flex;gap:4px}
.bocas i{width:22px;height:22px;border-radius:4px;border:1px solid var(--line);display:grid;place-items:center;font:500 12px/1 var(--f-mono);color:var(--muted)}
.bocas .on{border-color:var(--b700);color:var(--b700);background:var(--b100)}
.subs{background:var(--ink);color:#fff;border-radius:8px;margin:0 16px 16px;padding:8px 14px;text-align:center}
.repro-pie{display:flex;align-items:center;gap:12px;padding:10px 16px;border-top:1px solid var(--line);color:var(--muted)}
.repro+.subs{margin-top:16px}
.avance{display:flex;gap:5px;flex:1}
.avance i{height:4px;flex:1;border-radius:2px;background:var(--line)}
.avance .hecho{background:var(--ok)}
.avance .actual{background:var(--b700)}
.btn-mini{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:6px;background:var(--b700);color:#fff;font-size:12px;font-weight:600}
.mapa{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;padding:24px;align-content:center}
.mapa i{display:grid;place-items:center;aspect-ratio:16/10;border:1px solid var(--line);border-radius:8px;font:600 18px/1 var(--f-mono);color:var(--muted)}
.mapa .hecho{background:var(--ok-soft);border-color:var(--ok);color:var(--ok)}
.mapa .actual{background:var(--b100);border-color:var(--b700);color:var(--b700)}
.ilustracion{display:block;width:100%;height:auto;border-radius:10px}
.flujo{display:grid;grid-template-columns:minmax(0,.7fr) 16px minmax(0,1.3fr);gap:16px;align-items:center;color:var(--b700)}
.hoja{border:1px solid var(--line);border-radius:8px;padding:12px}
.hoja i{display:block;height:6px;border-radius:3px;background:var(--b50);margin-bottom:7px}
.hoja .c{width:58%}
.hoja .t{height:9px;background:var(--b200);width:70%}
.lista-fina{border:1px solid var(--line);border-radius:8px;margin-top:16px;overflow:hidden}
.lista-fina>div{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 14px;border-top:1px solid var(--line)}
.lista-fina>div:first-child{border-top:0}
.lista-fina .activa{background:var(--b100)}
.lista-fina .mono{color:var(--muted)}
.tabla-idiomas{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(0,1fr)}
.tabla-idiomas>*{padding:12px 14px;border-top:1px solid var(--line)}
.tabla-idiomas b{border-top:0;font-size:12px;line-height:16px;color:var(--muted)}
.tabla-idiomas .mono{color:var(--acento);line-height:22px}
.tabla-idiomas .en{color:var(--muted)}
.paquete{background:var(--ink);color:#fff;border-radius:16px;padding:24px}
.paquete .cab{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px 16px;padding-bottom:16px;border-bottom:1px solid var(--ink2)}
.paquete .mono{font-size:14px;line-height:20px;overflow-wrap:anywhere}
.paquete .datos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:16px}
.paquete .datos b{display:block;font-size:12px;line-height:20px;font-weight:500;color:var(--claro)}
.franja{padding:32px 0}
.proof{color:var(--muted)}
.proof b{color:var(--ink);font-family:var(--f-mono)}
.cifras{background:var(--ink);color:#fff;padding:48px 0}
.statrow{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:32px 0}
.stat{padding:8px 24px;border-left:1px solid var(--ink2)}
.stat:first-child{border-left:0;padding-left:0}
.stat>b{display:block;font-family:var(--f-mono);font-size:36px;line-height:44px;font-weight:600;letter-spacing:-1px;font-variant-numeric:tabular-nums}
.stat>span{display:block;font-size:14px;line-height:20px;color:var(--claro);margin-top:8px;max-width:260px}
.logos-t{font-size:14px;color:var(--muted);margin-bottom:16px}
.logos{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:12px 48px}
.logos li{font-weight:600;font-size:18px;color:var(--muted)}
.lista-pasos{list-style:none;margin:0;padding:0;border-left:2px solid var(--orange)}
.lista-pasos li{display:grid;grid-template-columns:40px minmax(0,1fr);gap:16px;margin-left:24px;padding:24px 0;border-top:1px solid var(--b200)}
.lista-pasos li:first-child{border-top:0}
.lista-pasos .n{font-family:var(--f-mono);font-size:14px;line-height:26px;font-weight:500;color:var(--acento)}
.lista-pasos p{color:var(--muted);margin-top:4px}
.capacidades{list-style:none;margin:0;padding:0}
.capacidades>li{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:56px;align-items:center;padding:44px 0;border-top:1px solid var(--b200)}
.capacidades>li:last-child{padding-bottom:0}
.capacidades>li:nth-child(even):not(.sola){grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr)}
.capacidades>li:nth-child(even) .texto{order:2}
.capacidades>.sola{grid-template-columns:minmax(0,680px)}
.ic{font-family:var(--f-mono);font-size:12px;line-height:16px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.capacidades h3{font-family:var(--f-tit);font-size:32px;line-height:36px;letter-spacing:-.5px;margin-top:12px;text-wrap:balance}
.capacidades .texto>p{color:var(--muted);margin-top:16px}
.specs{list-style:none;margin:20px 0 0;padding:0;border-top:1px solid var(--b200)}
.specs li{display:grid;grid-template-columns:16px minmax(0,1fr);gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--b200);font-size:14px;line-height:20px}
.fcards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}
.fcard{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:24px}
.fcard p{color:var(--muted);margin-top:8px}
.fcard.sector{display:block;height:100%;color:inherit;text-decoration:none}
.fcard.sector:hover{border-color:var(--b700)}
.fcard.sector .more{display:inline-block;margin-top:16px;font-size:14px;font-weight:600;color:var(--b700)}
.blog-filtro{position:relative}
.blog-filtro .bf{position:absolute;opacity:0;width:1px;height:1px;margin:0}
.blog-filtro .filtros{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 24px;padding:0;list-style:none}
.blog-filtro .filtros label{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 16px;border:1px solid var(--b200);border-radius:8px;background:var(--panel);color:var(--ink);font-size:14px;font-weight:500;cursor:pointer}
.blog-filtro .filtros label .n{font-family:var(--f-mono);font-size:12px;color:var(--muted)}
.blog-filtro .lista{display:none;list-style:none;margin:0;padding:0;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px}
.bcard{display:flex;flex-direction:column;height:100%;background:var(--panel);border:1px solid var(--line);border-radius:16px;overflow:hidden}
.bcard img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:var(--b100)}
.bcard .cuerpo{display:flex;flex-direction:column;gap:8px;padding:24px;flex:1}
.bcard .bcat{font-family:var(--f-mono);font-size:12px;line-height:16px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--acento)}
.bcard h3 a{color:inherit;text-decoration:none}
.bcard h3 a:hover,.bcard h3 a:focus-visible{text-decoration:underline}
.bcard p{color:var(--muted)}
.bcard .bmeta{margin-top:auto;font-size:14px;line-height:20px}
.blog-todos{margin-top:32px}
.tabla{width:100%;border-collapse:separate;border-spacing:0;background:var(--panel);border:1px solid var(--line);border-radius:16px;overflow:hidden;text-align:left}
.tabla th,.tabla td{padding:16px 20px;border-top:1px solid var(--line);vertical-align:top}
.tabla thead th{border-top:0;font-size:12px;line-height:16px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.tabla th{width:34%;font-weight:600}
.tabla td{color:var(--muted)}
.tcards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}
.tcard{height:100%;background:var(--panel);border:1px solid var(--line);border-top:2px solid var(--orange);border-radius:0 0 8px 8px;padding:24px;display:flex;flex-direction:column;gap:24px}
.tcard blockquote{flex:1}
.tcard figcaption{font-size:14px;line-height:20px;color:var(--muted)}
.tcard figcaption>b{display:block;color:var(--ink);font-size:16px;line-height:26px}
.faq{border-top:1px solid var(--b200)}
.faq details{border-bottom:1px solid var(--b200)}
.faq details[open]{background:var(--panel);border-radius:8px;padding:0 20px}
.faq summary{font-weight:600;font-size:16px;padding:18px 0;cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:24px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";font-family:var(--f-mono);font-size:20px;color:var(--b700);font-weight:500}
.faq details[open] summary::after{content:"\\2212"}
.faq details p{padding:0 0 20px;color:var(--muted);max-width:62ch}
.cierre{background:var(--b700);color:#fff}
.cierre .in{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);gap:56px;align-items:center}
.cierre .tagp{color:#DBEAFE}
.cierre .tagp::after{background:rgba(255,255,255,.4)}
.cierre h2{font-size:44px;line-height:48px;letter-spacing:-1px;margin-top:16px;max-width:620px}
.cierre p{color:#DBEAFE;font-size:18px;line-height:28px;margin-top:16px}
.cierre .btn{border-color:rgba(255,255,255,.7);color:#fff}
.cierre .btn:hover{border-color:#fff}
.cierre .btn.primary{background:var(--orange);border-color:var(--orange);color:var(--ink)}
.cierre .btn.primary:hover{background:#FF8558}
.cierre a:focus-visible,.sfoot a:focus-visible{outline-color:#fff}
.capas{position:relative;height:150px}
.capas i{position:absolute;width:190px;height:116px;border:1.5px solid rgba(255,255,255,.55);border-radius:10px;top:0;right:44px;opacity:.45}
.capas i+i{top:16px;right:22px;opacity:.7}
.capas i+i+i{top:32px;right:0;background:rgba(255,255,255,.08);opacity:1}
.crumb-s{font-size:14px;line-height:20px;color:var(--muted);margin-bottom:24px}
.crumb-s a{color:var(--muted)}
.fhero h1,.fhero h2{font-size:44px;line-height:48px;letter-spacing:-1px}
.vs2{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.vs2>div{border-radius:16px;padding:24px;border:1px solid var(--b200)}
.vs2 .new{background:var(--panel);border-color:var(--line);border-top:3px solid var(--orange)}
.vs2 ul{margin:16px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:8px}
.vs2 .old li{color:var(--muted)}
.titulo-pagina{padding:64px 0 0}
.titulo-pagina+section:not([class]){padding-top:40px}
.titulo-pagina+.bg-ice{margin-top:40px}
.sfoot{background:var(--ink);color:var(--claro);padding:48px 0 24px;font-size:14px;line-height:22px}
.sfoot .cols{display:grid;grid-template-columns:minmax(200px,1.4fr) repeat(auto-fit,minmax(150px,1fr));gap:32px}
.sfoot .flogo{display:flex;align-items:center;gap:10px;color:#fff;font-weight:600;font-size:18px;word-spacing:-.14em}
.sfoot .logo-img{background:#fff;border-radius:8px;padding:3px}
.sfoot h2{color:var(--claro);font-family:var(--f-ui);font-size:12px;line-height:16px;letter-spacing:.1em;text-transform:uppercase;margin-bottom:12px}
.sfoot ul{list-style:none;margin:0;padding:0}
.sfoot a{color:var(--line);text-decoration:none;display:inline-block;padding:5px 0}
.sfoot a:hover{color:#fff;text-decoration:underline}
.sfoot .bottom{border-top:1px solid var(--ink2);margin-top:32px;padding-top:16px;font-family:var(--f-mono);font-size:12px}
@media (max-width:1024px){
.hero .cols,.par,.cierre .in,.capacidades>li,.capacidades>li:nth-child(even):not(.sola){grid-template-columns:minmax(0,1fr);gap:40px}
.capacidades>li:nth-child(even) .texto{order:0}
.capas{display:none}
.nav-escritorio,.idiomas-escritorio{display:none}
.idiomas-escritorio~.ingresar{margin-left:auto}
.menu-celular{display:block;margin-left:-16px}
.shead .in{position:relative}
.sfoot .cols{grid-template-columns:1fr 1fr}
}
@media (max-width:640px){
h1,.fhero h1,.fhero h2,.cierre h2{font-size:32px;line-height:36px;letter-spacing:-.75px}
.hero h1,.hero h2{font-size:36px;line-height:40px;letter-spacing:-.75px}
h2,.capacidades h3{font-size:28px;line-height:32px;letter-spacing:-.5px}
.lead,.cierre p{font-size:16px;line-height:26px}
section{padding:56px 0}
.hero{padding:40px 0 48px}
.in{padding:0 24px}
.shead .in{gap:12px;min-height:64px}
.shead .demo{display:none}
.menu-celular{margin-left:0}
.shead .btn{padding:8px 12px}
.wm{font-size:16px;gap:8px}
.logo,.logo svg,.logo-img{width:32px;height:32px}
.hero .cta-fila .btn,.cierre .btn{flex:1 1 100%}
.repro{grid-template-columns:minmax(0,1fr)}
.repro .temario{display:none}
.lienzo{align-items:start}
.lienzo.relleno,.relleno{padding:16px}
.dos,.vs2,.sfoot .cols{grid-template-columns:minmax(0,1fr)}
.stat{border-left:0;padding:0}
.paquete .datos{grid-template-columns:minmax(0,1fr)}
.mapa{padding:16px;gap:8px}
.lista-pasos li{grid-template-columns:28px minmax(0,1fr);margin-left:16px;gap:8px}
.tabla th,.tabla td{padding:12px 14px}
}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
`.replace(/\n/g, '');
