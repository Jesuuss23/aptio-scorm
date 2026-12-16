// ADR-027 · Cómo aparece el personaje en los cursos del cliente. «Narrador animado» es el personaje dibujado del kit
// (el más económico). «Personaje del cliente en video» pone en cada pantalla narrada el clip del personaje del cliente
// a pantalla completa, con su fondo, y el contenido encima en la zona que se elige. Pide la ficha aprobada y muestra el
// costo por minuto de narración según el nivel de calidad.
import { useState } from 'react';
import { modeloKlingDe, NOMBRE_KLING } from '@aptio/schema/avatar-hablado';
import { costoClipsPorMinutoUsd, type ModoPersonaje, MODO_PERSONAJE_POR_DEFECTO, NOMBRE_MODO_PERSONAJE, NOMBRE_ZONA, ZONAS_CONTENIDO, type ZonaContenido } from '@aptio/schema/modo-personaje';
import { api, ErrorApi, type Kit } from '../api';

const usd = (n: number) => `US$ ${n.toFixed(2)}`;

export function ModoPersonajeKit({ clienteId, kit, puedeEditar, alGuardar, alConflicto }: {
  clienteId: string; kit: Kit | null; puedeEditar: boolean; alGuardar: (k: Kit) => void; alConflicto: () => void;
}) {
  const guardado = kit?.modoPersonaje ?? MODO_PERSONAJE_POR_DEFECTO;
  const [modo, setModo] = useState<ModoPersonaje | null>(null);
  const [zona, setZona] = useState<ZonaContenido | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  if (!kit) return null;

  const m = modo ?? guardado.modo;
  const z = zona ?? guardado.zona;
  const fichaAprobada = kit.personajeCliente?.fichaAprobada === true;
  const modelo = modeloKlingDe(kit.nivelCalidad ?? 'estandar');
  const porMinuto = costoClipsPorMinutoUsd(modelo);
  const cambiado = m !== guardado.modo || z !== guardado.zona;

  async function guardar() {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarModoPersonaje(clienteId, { modo: m, zona: z, version: kit.version });
      alGuardar(k);
      setModo(null);
      setZona(null);
      setAviso(m === 'cliente'
        ? 'Guardado: los cursos del cliente usan su personaje en video. Pide los clips en Personaje y voz, con «Hacer los clips de todas las pantallas».'
        : 'Guardado: los cursos del cliente usan el narrador animado.');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409 && e.codigo !== 'SIN_FICHA_APROBADA') alConflicto();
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
        <label className={`opcion-tarjeta${m === 'cliente' ? ' activa' : ''}`}>
          <input type="radio" name="modo-personaje" checked={m === 'cliente'} disabled={!fichaAprobada} onChange={() => { setModo('cliente'); setAviso(''); }} />
          <span>
            <b>{NOMBRE_MODO_PERSONAJE.cliente}</b>
            <small>Cada pantalla narrada lleva el clip del personaje del cliente a pantalla completa, con su fondo, y el contenido encima. El personaje dibujado no aparece.</small>
            <small>Unos {usd(porMinuto)} por minuto de narración y por idioma, con {NOMBRE_KLING[modelo]} (según el nivel de calidad).</small>
            {!fichaAprobada ? <small>Primero agrega el personaje del cliente y aprueba su ficha.</small> : null}
          </span>
        </label>
      </fieldset>
      {m === 'cliente' ? (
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
