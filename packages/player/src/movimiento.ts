// HU-2025 (ADR-037) · La ilustración en movimiento: un video mudo y en bucle encima de la imagen fija. La imagen conserva
// el texto alternativo y se ve si el video no carga, si el navegador no lo deja arrancar o con «reducir movimiento». Se
// puede pausar (WCAG 2.2.2). SUP-491 · Si no arranca solo (equipo con las animaciones apagadas o navegador que bloquea la
// reproducción automática), queda la imagen con el botón ▶: verlo es decisión de la persona. En la captura va solo la imagen.
import { h } from './dom.ts';
import { movimientoReducido } from './gestos.ts';
import type { Textos } from './textos.ts';
import type { BloqueImagen } from './tipos.ts';

/** El video de la imagen, si es de esta misma imagen (al reemplazarla, el anterior deja de usarse). */
export const urlMovimiento = (b: BloqueImagen, url: (id: string) => string | undefined): string | undefined =>
  b.movimiento && b.movimiento.de === b.recursoId ? url(b.movimiento.recursoId) : undefined;

/** El video y su botón. `caja` recibe `ap-mov-activo` cuando el video se ve. */
export function capaMovimiento(url: string, tx: Textos, caja: () => HTMLElement | null, clase = ''): { video: HTMLVideoElement; boton: HTMLButtonElement } {
  const video = h('video', { class: `ap-mov${clase ? ` ${clase}` : ''}`, src: url, autoplay: true, loop: true, muted: true, playsinline: true, preload: 'auto', 'aria-hidden': 'true', tabindex: '-1', disablepictureinpicture: true });
  // El atributo solo vale al leer el HTML: sin la propiedad, el navegador no lo deja arrancar solo.
  video.muted = true;
  const icono = h('span', { 'aria-hidden': 'true' }, '❚❚');
  const boton = h('button', { type: 'button', class: 'ap-mov-boton', hidden: true, 'aria-label': tx.pausarMovimiento, title: tx.pausarMovimiento }, icono);
  const nombrar = () => {
    const nombre = video.paused ? tx.reanudarMovimiento : tx.pausarMovimiento;
    icono.textContent = video.paused ? '▶' : '❚❚';
    boton.setAttribute('aria-label', nombre);
    boton.title = nombre;
  };
  // Con «reducir movimiento» solo se mueve si la persona lo pidió con ▶.
  const frenado = () => movimientoReducido(video) && !video.dataset.pedido;
  const frenar = () => { if (frenado() && !video.paused) video.pause(); };
  video.addEventListener('playing', () => {
    if (frenado()) { video.pause(); return; }
    caja()?.classList.add('ap-mov-activo');
    boton.hidden = false;
    nombrar();
  });
  video.addEventListener('timeupdate', frenar);
  video.addEventListener('loadeddata', () => {
    boton.hidden = false;
    nombrar();
    if (!video.paused || frenado() || video.dataset.pausado) return;
    // El navegador no lo dejó arrancar: se intenta otra vez con el primer toque en la página.
    void video.play()?.catch(() => {
      document.addEventListener('pointerdown', (e) => {
        if (video.isConnected && video.paused && !video.dataset.pausado && !frenado() && !e.composedPath().includes(boton)) void video.play()?.catch(() => undefined);
      }, { once: true });
    });
  });
  video.addEventListener('pause', nombrar);
  video.addEventListener('error', () => { caja()?.classList.remove('ap-mov-activo'); boton.hidden = true; });
  // En el editor, tocar el botón no elige ni arrastra la imagen.
  boton.addEventListener('pointerdown', (e) => e.stopPropagation());
  boton.addEventListener('click', (e) => {
    e.stopPropagation();
    if (video.paused) { delete video.dataset.pausado; video.dataset.pedido = '1'; void video.play()?.catch(() => undefined); } else { video.dataset.pausado = '1'; video.pause(); }
  });
  return { video, boton };
}

/** Al cambiar «reducir movimiento» con la pantalla abierta: se detienen, o siguen los que la persona no pausó. */
export function alternarMovimientos(raiz: ParentNode, reducido: boolean): void {
  for (const v of raiz.querySelectorAll<HTMLVideoElement>('video.ap-mov')) {
    if (reducido) { delete v.dataset.pedido; v.pause(); }
    else if (!v.dataset.pausado && v.paused) void v.play()?.catch(() => undefined);
  }
}
