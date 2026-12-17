// ADR-027 · Cómo aparece el personaje en los cursos del cliente. «Narrador animado» es el personaje dibujado del kit
// (el más económico). «Personaje del cliente en video» pone en cada pantalla narrada el clip del personaje del cliente
// a pantalla completa, con su fondo, y el contenido encima en la zona que se elige. Pide la ficha aprobada y muestra el
// costo por minuto de narración según el nivel de calidad. ADR-031 · Por defecto el clip va «solo el personaje»:
// recortado de la toma sobre verde y parado en la escena del kit; «con su fondo» es la pantalla completa de ADR-027.
// ADR-032 · «Personaje del cliente animado» es la opción recomendada con personaje propio: sus dibujos hablan y
// gesticulan dentro del curso, sin video y sin costo por pantalla. Pide la animación generada en la ficha.
import { useState } from 'react';
import { modeloKlingDe, NOMBRE_KLING } from '@aptio/schema/avatar-hablado';
import { costoClipsPorMinutoUsd, type FondoClip, type ModoPersonaje, MODO_PERSONAJE_POR_DEFECTO, NOMBRE_FONDO_CLIP, NOMBRE_MODO_PERSONAJE, NOMBRE_ZONA, ZONAS_CONTENIDO, type ZonaContenido } from '@aptio/schema/modo-personaje';
import { COSTO_ANIMACION_USD } from '@aptio/schema/personaje-animado';
import { api, ErrorApi, type Kit } from '../api';

const usd = (n: number) => `US$ ${n.toFixed(2)}`;

export function ModoPersonajeKit({ clienteId, kit, puedeEditar, alGuardar, alConflicto }: {
  clienteId: string; kit: Kit | null; puedeEditar: boolean; alGuardar: (k: Kit) => void; alConflicto: () => void;
}) {
  const guardado = kit?.modoPersonaje ?? MODO_PERSONAJE_POR_DEFECTO;
  const [modo, setModo] = useState<ModoPersonaje | null>(null);
  const [zona, setZona] = useState<ZonaContenido | null>(null);
  const [fondo, setFondo] = useState<FondoClip | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  if (!kit) return null;

  const m = modo ?? guardado.modo;
  const z = zona ?? guardado.zona;
  const f = fondo ?? guardado.fondo ?? MODO_PERSONAJE_POR_DEFECTO.fondo;
  const fichaAprobada = kit.personajeCliente?.fichaAprobada === true;
  const animacionLista = fichaAprobada && kit.personajeAnimado?.lista === true;
  const modelo = modeloKlingDe(kit.nivelCalidad ?? 'estandar');
  const porMinuto = costoClipsPorMinutoUsd(modelo);
  const cambiado = m !== guardado.modo || z !== guardado.zona || f !== (guardado.fondo ?? MODO_PERSONAJE_POR_DEFECTO.fondo);

  async function guardar() {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarModoPersonaje(clienteId, { modo: m, zona: z, fondo: f, version: kit.version });
      alGuardar(k);
      setModo(null);
      setZona(null);
      setFondo(null);
      setAviso(m === 'animado'
        ? 'Guardado: los cursos del cliente usan su personaje animado. Aparece en las pantallas narradas, habla con la narración y no necesita clips.'
        : m === 'cliente'
        ? `Guardado: los cursos del cliente usan su personaje en video${f === 'recortado' ? ', solo el personaje en la escena del kit (necesita la toma sobre verde de la ficha)' : ''}. Pide los clips en Personaje y voz, con «Hacer los clips de todas las pantallas».`
        : 'Guardado: los cursos del cliente usan el narrador animado.');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409 && e.codigo !== 'SIN_FICHA_APROBADA' && e.codigo !== 'SIN_ANIMACION') alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar el modo del personaje');
    }
    setGuardando(false);
  }

  return (
    <div className="kit-bloque" role="group" aria-label="Personaje en el curso">
      <h3>Cómo aparece el personaje en el curso</h3>
      <fieldset className="opciones-tarjeta" disabled={!puedeEditar || guardando}>
        <legend>Modo del personaje</legend>
        <label className={`opcion-tarjeta${m === 'narrador' ? ' activa' : ''}`}>
          <input type="radio" name="modo-personaje" checked={m === 'narrador'} onChange={() => { setModo('narrador'); setAviso(''); }} />
          <span>
            <b>{NOMBRE_MODO_PERSONAJE.narrador}</b>
            <small>El personaje dibujado del kit habla con su boca y sus gestos. Es la opción más económica.</small>
          </span>
        </label>
        <label className={`opcion-tarjeta${m === 'animado' ? ' activa' : ''}`}>
          <input type="radio" name="modo-personaje" checked={m === 'animado'} disabled={!animacionLista} onChange={() => { setModo('animado'); setAviso(''); }} />
          <span>
            <b>{NOMBRE_MODO_PERSONAJE.animado}</b>
            <small>El personaje del cliente, dibujado, habla y gesticula dentro del curso como el narrador. No es un video: no pesa ni cuesta por pantalla.</small>
            <small>Recomendado cuando el cliente tiene personaje propio. Unos {usd(COSTO_ANIMACION_USD)} una sola vez, al generar su animación.</small>
            {!animacionLista ? <small>Primero genera la animación del personaje, en su ficha aprobada.</small> : null}
          </span>
        </label>
        <label className={`opcion-tarjeta${m === 'cliente' ? ' activa' : ''}`}>
          <input type="radio" name="modo-personaje" checked={m === 'cliente'} disabled={!fichaAprobada} onChange={() => { setModo('cliente'); setAviso(''); }} />
          <span>
            <b>{NOMBRE_MODO_PERSONAJE.cliente}</b>
            <small>Cada pantalla narrada lleva el clip del personaje del cliente hablando. El personaje dibujado no aparece.</small>
            <small>Unos {usd(porMinuto)} por minuto de narración y por idioma, con {NOMBRE_KLING[modelo]} (según el nivel de calidad).</small>
            {!fichaAprobada ? <small>Primero agrega el personaje del cliente y aprueba su ficha.</small> : null}
          </span>
        </label>
      </fieldset>
      {m === 'cliente' ? (
        <fieldset className="sin-borde" disabled={!puedeEditar || guardando}>
          <legend>Fondo del clip</legend>
          <label className="casilla">
            <input type="radio" name="fondo-clip" checked={f === 'recortado'} onChange={() => { setFondo('recortado'); setAviso(''); }} />
            {NOMBRE_FONDO_CLIP.recortado}
          </label>
          <label className="casilla">
            <input type="radio" name="fondo-clip" checked={f === 'video'} onChange={() => { setFondo('video'); setAviso(''); }} />
            {NOMBRE_FONDO_CLIP.video}
          </label>
          <p className="sec">
            {f === 'recortado'
              ? 'El personaje aparece sin fondo, parado en la escena del kit como el narrador, y el contenido a su lado. Usa la toma sobre verde de la ficha del personaje.'
              : 'El video ocupa toda la pantalla, con el fondo que trae, y el contenido va encima en la zona que elijas.'}
          </p>
        </fieldset>
      ) : null}
      {m === 'cliente' && f === 'video' ? (
        <fieldset className="sin-borde" disabled={!puedeEditar || guardando}>
          <legend>Dónde va el contenido sobre el video</legend>
          {ZONAS_CONTENIDO.map((x) => (
            <label key={x} className="casilla">
              <input type="radio" name="zona-contenido" checked={z === x} onChange={() => { setZona(x); setAviso(''); }} />
              {NOMBRE_ZONA[x]}
            </label>
          ))}
          <p className="sec">Elige la zona que el personaje deja libre en el video. En el celular el contenido va debajo del video.</p>
        </fieldset>
      ) : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota" role="status">{aviso}</div> : null}
      {puedeEditar ? (
        <div className="acciones-form">
          <button className="boton" type="button" disabled={guardando || !cambiado} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar modo'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
