// HU-0608 · Línea de tiempo bajo el lienzo (PNT-21, como Storyline): regla, narración palabra por palabra, subtítulos,
// boca de Ana y una barra por elemento. Arrastrar el cuerpo cambia cuándo aparece; el borde izquierdo, la entrada; el
// derecho, la salida (CP-064, CP-065). La aguja roja marca el segundo: ▶ Reproducir / ❚❚ Pausa (también Espacio),
// ■ vuelve al inicio y muestra todo, y un clic en la regla o en una palabra va a ese momento (CP-066). Con teclado,
// las flechas mueven la barra elegida de a 0,1 s (Mayús: 1 s). En pantallas angostas se ve plegada: aguja y narración.
// PR 2 · «✦ Sincronizar con la voz» muestra la propuesta en la franja morada, con las barras donde quedarían (CP-068);
// «⚠ revisar tiempo» marca el elemento que perdió su palabra al cambiar la narración (CP-067).
// HU-1819 · «✦ Animar con intención» pide a la IA (IA-22) el orden, la entrada y el resalte de cada elemento; la
// propuesta se ve en la misma franja, con las barras donde quedarían y ★ donde se resaltaría cada elemento.
// HU-1825 · Pista «Gestos» del personaje: cada gesto es un tramo desde que empieza hasta el siguiente. Se arrastra (se
// imanta a la palabra; Alt lo suelta), se mueve con las flechas de a 0,1 s (Mayús: 1 s) y se quita con Supr; al
// elegirlo, debajo se cambia el gesto. «+» agrega uno donde está la aguja. «✦ Gestos según la narración» pide a la IA
// (IA-23) la línea entera: se ve en la pista y en la franja antes de aplicarla.
import { agregarGesto, cambiarGesto, GESTOS_CATALOGO, type GestoCatalogo, moverGesto, NOMBRE_GESTO, type PasoGesto, PASO_GESTO_S, quitarGesto } from '@aptio/schema/gestos';
import type { MarcaPalabra } from '@aptio/schema/tiempos';
import { palabraEn } from '@aptio/schema/tiempos';
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { arrastrar, type Borde, type CambioTiempo, formatoS, marcasRegla, pxAS, zoomAjustado, zoomSiguiente } from './linea-tiempo';

export type BarraTiempo = { id: string; nombre: string; inicioS: number; finS: number | null; oculto: boolean; revisar?: boolean; propuesta?: boolean; resaltarS?: number | undefined };
/** HU-1819 · La animación propuesta por la IA, para leerla antes de aplicarla. */
export type AnimacionVista = { resumen: string; transicion: string; filas: { id: string; texto: string; motivo: string }[] };
/** HU-1825 · La línea de gestos del personaje de la pantalla; `propuesta` mientras se ve la de la IA (no se edita). */
export type PistaGestos = { personaje: string; linea: PasoGesto[]; propuesta: boolean; nombreDe: (id: string) => string };
/** HU-1825 · La línea propuesta por la IA, en palabras, para leerla antes de aplicarla. */
export type GestosVista = { resumen: string; filas: { texto: string; motivo: string }[] };
const NOMBRE_TRANSICION: Record<string, string> = { ninguna: 'sin transición', fundido: 'fundido', deslizar: 'deslizar', zoom: 'zoom' };
type Tramo = { inicioS: number; finS: number };

const UMBRAL_PX = 3;

export function LineaTiempo({
  barras, disparos = [], marcas, subtitulos, boca, vozS, duracion, tiempo, reproduciendo, elegidoId, ocupado,
  alIr, alReproducir, alPausar, alDetener, alCambiar, alElegir, alAlternarOculto, alOcultar,
  sincronizacion, alSincronizar, alAplicarSincronizacion, alDescartarSincronizacion,
  animacion = null, animando = false, alAnimar, alAplicarAnimacion, alDescartarAnimacion,
  gestos = null, alCambiarGestos, gestosIa = null, pidiendoGestos = false, alPedirGestos, alAplicarGestos, alDescartarGestos,
}: {
  barras: BarraTiempo[];
  /** HU-0610 · Los disparadores por tiempo, como ◆ sobre la regla. */
  disparos?: { id: string; segundo: number; texto: string }[];
  marcas: MarcaPalabra[]; subtitulos: (Tramo & { texto: string })[]; boca: (Tramo & { boca: string })[] | null;
  vozS: number; duracion: number; tiempo: number | null; reproduciendo: boolean; elegidoId: string | null; ocupado: boolean;
  alIr: (s: number) => void; alReproducir: () => void; alPausar: () => void; alDetener: () => void;
  alCambiar: (id: string, cambio: CambioTiempo) => void; alElegir: (id: string) => void; alAlternarOculto: (id: string) => void; alOcultar: () => void;
  /** La propuesta de «Sincronizar con la voz» que se está viendo. */
  sincronizacion: { encontrados: number; total: number } | null;
  alSincronizar: () => void; alAplicarSincronizacion: () => void; alDescartarSincronizacion: () => void;
  /** HU-1819 · La animación propuesta por la IA, si hay una vigente; `animando` mientras la IA trabaja. Sin `alAnimar` no se ofrece. */
  animacion?: AnimacionVista | null; animando?: boolean;
  alAnimar?: () => void; alAplicarAnimacion?: () => void; alDescartarAnimacion?: () => void;
  /** HU-1825 · La pista de gestos (solo si la pantalla tiene personaje) y la propuesta de IA-23. Sin `alPedirGestos` no se ofrece. */
  gestos?: PistaGestos | null; alCambiarGestos?: (linea: PasoGesto[]) => void;
  gestosIa?: GestosVista | null; pidiendoGestos?: boolean;
  alPedirGestos?: () => void; alAplicarGestos?: () => void; alDescartarGestos?: () => void;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const [pps, setPps] = useState<number | null>(null);
  const [arrastre, setArrastre] = useState<{ id: string; borde: Borde; x0: number; dPx: number } | null>(null);
  // HU-1825 · El gesto elegido en la pista (su posición en la línea) y el que se está arrastrando.
  const [gestoElegido, setGestoElegido] = useState<number | null>(null);
  const [arrastreGesto, setArrastreGesto] = useState<{ i: number; x0: number; dPx: number } | null>(null);

  // Sin zoom elegido, la pantalla entera cabe en el ancho que se ve (Ajustar).
  const [anchoVista, setAnchoVista] = useState(800);
  useEffect(() => {
    const el = scroll.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => setAnchoVista(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const ajustado = zoomAjustado(anchoVista - 180, duracion);
  const ajustar = () => setPps(null);
  const z = pps ?? ajustado;
  const ancho = Math.ceil(duracion * z) + 16;
  const x = (s: number) => `${(s * z).toFixed(1)}px`;
  const largo = (a: number, b: number) => `${Math.max(2, (b - a) * z - 1).toFixed(1)}px`;
  const actual = tiempo === null ? undefined : palabraEn(marcas, tiempo);

  /** Clic en una pista: la aguja va a ese segundo. */
  const irAlClic = (ev: MouseEvent<HTMLDivElement>) => {
    if ((ev.target as HTMLElement).closest('.lt-elemento, .lt-palabra')) return;
    const caja = ev.currentTarget.getBoundingClientRect();
    alIr(Math.max(0, Math.min(duracion, pxAS(ev.clientX - caja.left, z))));
  };

  const presionar = (b: BarraTiempo) => (ev: PointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0 || ocupado) return;
    const borde = ((ev.target as HTMLElement).dataset.borde as Borde | undefined) ?? 'cuerpo';
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    setArrastre({ id: b.id, borde, x0: ev.clientX, dPx: 0 });
  };
  const moverPuntero = (ev: PointerEvent<HTMLDivElement>) => {
    if (arrastre) setArrastre({ ...arrastre, dPx: ev.clientX - arrastre.x0 });
  };
  const soltar = (b: BarraTiempo) => (ev: PointerEvent<HTMLDivElement>) => {
    const a = arrastre;
    setArrastre(null);
    if (!a || a.id !== b.id) return;
    const dPx = ev.clientX - a.x0;
    if (Math.abs(dPx) <= UMBRAL_PX) return alElegir(b.id);
    alCambiar(b.id, arrastrar(b, a.borde, pxAS(dPx, z), marcas, duracion, ev.altKey));
  };
  const tecla = (b: BarraTiempo) => (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault();
    if (ocupado) return;
    const paso = (ev.key === 'ArrowLeft' ? -1 : 1) * (ev.shiftKey ? 1 : 0.1);
    alCambiar(b.id, arrastrar(b, 'cuerpo', paso, marcas, duracion, true));
  };
  /** Mientras se arrastra, la barra se ve donde quedaría. */
  const vista = (b: BarraTiempo): { inicioS: number; finS: number | null } => {
    if (!arrastre || arrastre.id !== b.id || Math.abs(arrastre.dPx) <= UMBRAL_PX) return b;
    const c = arrastrar(b, arrastre.borde, pxAS(arrastre.dPx, z), marcas, duracion);
    return { inicioS: 'retardoS' in c ? (c.retardoS ?? b.inicioS) : b.inicioS, finS: 'finS' in c ? (c.finS ?? null) : b.finS };
  };

  // HU-1825 · Pista de gestos.
  const editaGestos = Boolean(gestos && !gestos.propuesta && alCambiarGestos && !ocupado);
  const lineaGestos = gestos?.linea ?? [];
  const elegidoGesto = gestoElegido !== null && gestoElegido < lineaGestos.length && !gestos?.propuesta ? gestoElegido : null;
  const cambiarLinea = (l: PasoGesto[], elegir?: PasoGesto) => {
    alCambiarGestos?.(l);
    setGestoElegido(elegir ? l.indexOf(elegir) : null);
  };
  /** Al señalar un elemento el lado lo pone el reproductor: se muestra «Señalar» y a qué. */
  const nombreCorto = (g: PasoGesto) => (g.hacia && g.gesto.startsWith('senalar_') ? 'Señalar' : (NOMBRE_GESTO[g.gesto] ?? g.gesto));
  const etiquetaGesto = (g: PasoGesto) => `${nombreCorto(g)}${g.hacia && gestos ? ` → ${gestos.nombreDe(g.hacia)}` : ''}`;
  const presionarGesto = (i: number) => (ev: PointerEvent<HTMLButtonElement>) => {
    if (ev.button !== 0 || !editaGestos) return;
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    setArrastreGesto({ i, x0: ev.clientX, dPx: 0 });
  };
  const moverPunteroGesto = (ev: PointerEvent<HTMLButtonElement>) => {
    if (arrastreGesto) setArrastreGesto({ ...arrastreGesto, dPx: ev.clientX - arrastreGesto.x0 });
  };
  const soltarGesto = (i: number) => (ev: PointerEvent<HTMLButtonElement>) => {
    const a = arrastreGesto;
    setArrastreGesto(null);
    if (!a || a.i !== i) return;
    const dPx = ev.clientX - a.x0;
    if (Math.abs(dPx) <= UMBRAL_PX) return setGestoElegido(i);
    const nueva = moverGesto(lineaGestos, i, lineaGestos[i]!.s + pxAS(dPx, z), marcas, duracion, ev.altKey);
    cambiarLinea(nueva, nueva.find((x) => !lineaGestos.includes(x)));
  };
  const teclaGesto = (i: number) => (ev: KeyboardEvent<HTMLButtonElement>) => {
    if (!editaGestos) return;
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      ev.preventDefault();
      cambiarLinea(quitarGesto(lineaGestos, i));
      return;
    }
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault();
    const paso = (ev.key === 'ArrowLeft' ? -1 : 1) * (ev.shiftKey ? 1 : PASO_GESTO_S);
    const nueva = moverGesto(lineaGestos, i, lineaGestos[i]!.s + paso, marcas, duracion, true);
    cambiarLinea(nueva, nueva.find((x) => !lineaGestos.includes(x)));
  };
  /** Mientras se arrastra, el gesto se ve donde quedaría. */
  const inicioGesto = (i: number) => {
    const g = lineaGestos[i]!;
    if (!arrastreGesto || arrastreGesto.i !== i || Math.abs(arrastreGesto.dPx) <= UMBRAL_PX) return g.s;
    return Math.max(0, Math.min(duracion, g.s + pxAS(arrastreGesto.dPx, z)));
  };

  return (
    <section className="tarjeta linea-tiempo" aria-label="Línea de tiempo">
      <div className="lt-controles">
        <button type="button" className="boton primario" onClick={reproduciendo ? alPausar : alReproducir}>{reproduciendo ? '❚❚ Pausa' : '▶ Reproducir'}</button>
        <button type="button" className="boton" title="Volver al inicio y ver todo" aria-label="Detener y ver todo" onClick={alDetener}>■</button>
        <span className="num lt-reloj" aria-live="off">{formatoS(tiempo ?? 0)} / {formatoS(duracion)}</span>
        <span className="sec lt-resumen">Voz {formatoS(vozS)} · {barras.length} elementos</span>
        <span className="lt-espacio" />
        <span className="opciones lt-zoom" role="group" aria-label="Zoom">
          <button type="button" className="opcion" aria-label="Alejar" onClick={() => setPps(zoomSiguiente(z, -1))}>−</button>
          <button type="button" className="opcion" title="Ajustar al ancho" onClick={ajustar}>Ajustar</button>
          <button type="button" className="opcion" aria-label="Acercar" onClick={() => setPps(zoomSiguiente(z, 1))}>+</button>
        </span>
        <button type="button" className="boton ia" title="Cada elemento aparece cuando Ana lo nombra" disabled={ocupado || !marcas.length || sincronizacion !== null}
          onClick={alSincronizar}>✦ Sincronizar con la voz</button>
        {alAnimar ? (
          <button type="button" className="boton ia" title="La IA propone qué entra primero, qué se resalta cuando Ana lo nombra y la transición"
            disabled={ocupado || animando || !marcas.length || animacion !== null || sincronizacion !== null} onClick={alAnimar}>
            {animando ? '✦ Animando…' : '✦ Animar con intención'}
          </button>
        ) : null}
        {alPedirGestos && gestos ? (
          <button type="button" className="boton ia" title="La IA arma los gestos del personaje: señala lo que la voz nombra y advierte los riesgos"
            disabled={ocupado || pidiendoGestos || !marcas.length || gestosIa !== null} onClick={alPedirGestos}>
            {pidiendoGestos ? '✦ Pensando gestos…' : '✦ Gestos según la narración'}
          </button>
        ) : null}
        <button type="button" className="boton" onClick={alOcultar}>Ocultar</button>
      </div>
      {sincronizacion ? (
        <div className="franja-ia lt-franja" role="region" aria-label="Propuesta: sincronizar con la voz">
          <div className="franja-ia-texto">
            <b>✦ Sincronizar con la voz</b>
            <span>
              Cada elemento aparece cuando Ana lo nombra ({sincronizacion.encontrados} de {sincronizacion.total} encontrados en la narración); el título y el personaje
              entran al inicio y el resto conserva su tiempo. Las barras muestran dónde quedarían.
            </span>
          </div>
          <div className="acciones-form">
            <button type="button" className="boton ia" disabled={ocupado} onClick={alAplicarSincronizacion}>Aplicar</button>
            <button type="button" className="boton" disabled={ocupado} onClick={alDescartarSincronizacion}>Descartar</button>
          </div>
        </div>
      ) : null}
      {animacion ? (
        <div className="franja-ia lt-franja" role="region" aria-label="Propuesta: animación con intención">
          <div className="franja-ia-texto">
            <b>✦ Animación con intención</b>
            <span>{animacion.resumen} Transición: {NOMBRE_TRANSICION[animacion.transicion] ?? animacion.transicion}. Las barras muestran dónde quedarían y ★ cuándo se resalta.</span>
            <ol className="lt-animacion">
              {animacion.filas.map((f) => <li key={f.id}><b>{f.texto}</b> <span className="sec">{f.motivo}</span></li>)}
            </ol>
          </div>
          <div className="acciones-form">
            <button type="button" className="boton ia" disabled={ocupado} onClick={alAplicarAnimacion}>Aplicar</button>
            <button type="button" className="boton" disabled={ocupado} onClick={alDescartarAnimacion}>Descartar</button>
          </div>
        </div>
      ) : null}
      {gestosIa ? (
        <div className="franja-ia lt-franja" role="region" aria-label="Propuesta: gestos según la narración">
          <div className="franja-ia-texto">
            <b>✦ Gestos según la narración</b>
            <span>{gestosIa.resumen} La pista «Gestos» muestra dónde empieza cada uno.</span>
            <ol className="lt-animacion">
              {gestosIa.filas.map((f, i) => <li key={i}><b>{f.texto}</b> <span className="sec">{f.motivo}</span></li>)}
            </ol>
          </div>
          <div className="acciones-form">
            <button type="button" className="boton ia" disabled={ocupado} onClick={alAplicarGestos}>Aplicar</button>
            <button type="button" className="boton" disabled={ocupado} onClick={alDescartarGestos}>Descartar</button>
          </div>
        </div>
      ) : null}
      <div ref={scroll} className="lt-scroll">
        <div className="lt-grilla" style={{ ['--lt-ancho' as string]: `${ancho}px` }}>
          <div className="lt-cab lt-regla-cab"><b>Tiempo</b></div>
          <div className="lt-pista lt-regla" data-pista="regla" aria-label="Regla: clic para ir a ese segundo" onClick={irAlClic}>
            {marcasRegla(duracion).map((m) => (
              <i key={m.s} className={m.entero ? 'lt-tick lt-tick-entero' : 'lt-tick'} style={{ left: x(m.s) }}>{m.entero ? <span>{m.s} s</span> : null}</i>
            ))}
            {disparos.map((d) => (
              <span key={d.id} className="lt-disparo" style={{ left: x(d.segundo) }} title={d.texto} data-disparo={d.id}>
                <span aria-hidden="true">◆</span><span className="sr">Disparador: {d.texto}</span>
              </span>
            ))}
          </div>

          <div className="lt-cab"><b>Narración ES</b></div>
          <div className="lt-pista" data-pista="narracion" onClick={irAlClic}>
            {marcas.length ? marcas.map((m) => (
              <button key={m.indice} type="button" className="lt-palabra" aria-current={actual?.indice === m.indice ? 'true' : undefined}
                style={{ left: x(m.inicioS), width: largo(m.inicioS, m.finS) }} title={`${m.texto} · ${formatoS(m.inicioS)}`} onClick={() => alIr(m.inicioS)}>{m.texto}</button>
            )) : <span className="sec lt-vacio">Sin narración con voz</span>}
          </div>

          <div className="lt-cab lt-detalle"><b>Subtítulos</b></div>
          <div className="lt-pista lt-detalle" data-pista="subtitulos" onClick={irAlClic}>
            {subtitulos.map((c) => (
              <span key={c.inicioS} className="lt-sub" aria-current={tiempo !== null && tiempo >= c.inicioS && tiempo < c.finS ? 'true' : undefined}
                style={{ left: x(c.inicioS), width: largo(c.inicioS, c.finS) }} title={c.texto}>{c.texto}</span>
            ))}
          </div>

          {boca ? (
            <>
              <div className="lt-cab lt-detalle"><b>Boca de Ana</b></div>
              <div className="lt-pista lt-detalle" data-pista="boca" onClick={irAlClic}>
                {boca.map((t) => (
                  <span key={t.inicioS} className={`lt-boca lt-boca-${t.boca}`} aria-current={tiempo !== null && tiempo >= t.inicioS && tiempo < t.finS ? 'true' : undefined}
                    style={{ left: x(t.inicioS), width: largo(t.inicioS, t.finS) }}>{(t.finS - t.inicioS) * z >= 10 && t.boca !== 'X' ? t.boca : ''}</span>
                ))}
              </div>
            </>
          ) : null}

          {gestos ? (
            <>
              <div className="lt-cab lt-detalle">
                <b className="lt-cab-titulo" title={`Gestos de ${gestos.personaje}`}>Gestos de {gestos.personaje}</b>
                {editaGestos ? (
                  <button type="button" className="lt-ojo" aria-label="Agregar un gesto donde está la aguja" title="Agregar un gesto donde está la aguja"
                    onClick={() => { const nuevo = { gesto: 'explicar' as GestoCatalogo, s: tiempo ?? 0 }; const l = agregarGesto(lineaGestos, nuevo.gesto, nuevo.s, duracion); cambiarLinea(l, l.find((x) => !lineaGestos.includes(x))); }}>+</button>
                ) : null}
              </div>
              <div className="lt-pista lt-detalle" data-pista="gestos" role="group" aria-label={`Gestos de ${gestos.personaje}`} onClick={irAlClic}>
                {lineaGestos.length ? lineaGestos.map((g, i) => {
                  const inicio = inicioGesto(i);
                  const fin = lineaGestos[i + 1]?.s ?? duracion;
                  return (
                    <button key={`${i}-${g.gesto}-${g.s}`} type="button"
                      className={`lt-gesto${elegidoGesto === i ? ' elegida' : ''}${gestos.propuesta ? ' propuesta' : ''}${arrastreGesto?.i === i ? ' arrastrando' : ''}`}
                      data-gesto-paso={i} data-gesto={g.gesto} aria-pressed={gestos.propuesta ? undefined : elegidoGesto === i}
                      aria-label={`${etiquetaGesto(g)}: empieza a los ${formatoS(inicio)}`} title={`${etiquetaGesto(g)} · ${formatoS(inicio)}`}
                      style={{ left: x(inicio), width: largo(inicio, Math.max(fin, inicio)) }}
                      onPointerDown={presionarGesto(i)} onPointerMove={moverPunteroGesto} onPointerUp={soltarGesto(i)} onPointerCancel={() => setArrastreGesto(null)}
                      onKeyDown={teclaGesto(i)} onClick={(ev) => { ev.stopPropagation(); if (!gestos.propuesta && ev.detail === 0) setGestoElegido(i); }}>
                      {nombreCorto(g)}
                    </button>
                  );
                }) : <span className="sec lt-vacio">Sin gestos: hace el de su pose toda la pantalla</span>}
              </div>
            </>
          ) : null}

          <div className="lt-cab lt-grupo lt-detalle"><span className="sec">Elementos</span></div>
          <div className="lt-pista lt-grupo lt-detalle"><span className="sec lt-vacio">Arrastra una barra para cambiar cuándo aparece; sus bordes, cuándo entra y sale</span></div>
          {barras.map((b) => {
            const v = vista(b);
            const fin = v.finS ?? duracion;
            return [
              <div key={`${b.id}-cab`} className={`lt-cab lt-detalle${b.id === elegidoId ? ' activa' : ''}`}>
                <button type="button" className="lt-ojo" aria-pressed={!b.oculto} disabled={ocupado} aria-label={`${b.oculto ? 'Mostrar' : 'Ocultar'} ${b.nombre}`}
                  onClick={() => alAlternarOculto(b.id)}>{b.oculto ? '◌' : '●'}</button>
                <button type="button" className="lt-nombre" onClick={() => alElegir(b.id)}>{b.nombre}</button>
                {b.revisar ? <span className="lt-revisar" title="La palabra a la que estaba anclado ya no está en la narración: revisa cuándo aparece">⚠ revisar tiempo</span> : null}
              </div>,
              <div key={`${b.id}-pista`} className="lt-pista lt-detalle" onClick={irAlClic}>
                <div className={`lt-elemento${b.id === elegidoId ? ' elegida' : ''}${b.oculto ? ' oculta' : ''}${arrastre?.id === b.id ? ' arrastrando' : ''}${b.revisar ? ' revisar' : ''}${b.propuesta ? ' propuesta' : ''}`}
                  data-elemento={b.id} role="slider" tabIndex={0} aria-label={`${b.nombre}: aparece a los ${formatoS(v.inicioS)}${v.finS === null ? '' : ` y sale a los ${formatoS(v.finS)}`}`}
                  aria-valuemin={0} aria-valuemax={duracion} aria-valuenow={v.inicioS} aria-valuetext={formatoS(v.inicioS)}
                  style={{ left: x(v.inicioS), width: largo(v.inicioS, fin) }}
                  onPointerDown={presionar(b)} onPointerMove={moverPuntero} onPointerUp={soltar(b)} onPointerCancel={() => setArrastre(null)} onKeyDown={tecla(b)}>
                  <i data-borde="inicio" title="Arrastra: cuándo aparece" />
                  <span>{b.nombre}</span>
                  <i data-borde="fin" title="Arrastra: cuándo sale" />
                </div>
                {b.resaltarS !== undefined ? (
                  <span className="lt-resalte" style={{ left: x(b.resaltarS) }} title={`Se resalta a los ${formatoS(b.resaltarS)}`} data-resalte={b.id}>
                    <span aria-hidden="true">★</span><span className="sr">{b.nombre}: se resalta a los {formatoS(b.resaltarS)}</span>
                  </span>
                ) : null}
              </div>,
            ];
          })}

          {vozS > 0 ? <div className="lt-fin-voz" style={{ left: `calc(var(--lt-cabeza) + ${x(vozS)})` }}><span>Termina la voz → se habilita Siguiente</span></div> : null}
          <div className={`lt-aguja${tiempo === null ? ' quieta' : ''}`} data-segundo={tiempo ?? 0} style={{ left: `calc(var(--lt-cabeza) + ${x(tiempo ?? 0)})` }} />
        </div>
      </div>
      {gestos && elegidoGesto !== null ? (
        <div className="lt-gesto-edicion" role="group" aria-label="Gesto elegido">
          <span className="sec">A los {formatoS(lineaGestos[elegidoGesto]!.s)}</span>
          <label>
            Gesto
            <select value={lineaGestos[elegidoGesto]!.gesto} disabled={!editaGestos}
              onChange={(ev) => { const l = cambiarGesto(lineaGestos, elegidoGesto, ev.target.value as GestoCatalogo); cambiarLinea(l, l[elegidoGesto]); }}>
              {GESTOS_CATALOGO.map((g) => <option key={g} value={g}>{NOMBRE_GESTO[g]}</option>)}
            </select>
          </label>
          {lineaGestos[elegidoGesto]!.hacia ? <span className="sec">Señala: {gestos.nombreDe(lineaGestos[elegidoGesto]!.hacia!)} (el lado se ajusta solo)</span> : null}
          <button type="button" className="boton" disabled={!editaGestos} onClick={() => cambiarLinea(quitarGesto(lineaGestos, elegidoGesto))}>Quitar</button>
          <button type="button" className="boton" onClick={() => setGestoElegido(null)}>Listo</button>
        </div>
      ) : null}
      <p className="sec lt-pie">Clic en la regla o en una palabra para ir a ese momento · Espacio para reproducir · Alt al arrastrar suelta el imán</p>
    </section>
  );
}
