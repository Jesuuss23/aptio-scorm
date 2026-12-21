// HU-2013 (ADR-025) · La ficha del personaje del cliente: 4 imágenes que la IA genera desde las del kit (frente, plano
// medio, perfil y en su escenario). Se revisan y se aprueban antes de usar al personaje en las pantallas; cambiar el
// personaje obliga a generar y aprobar otra. Mientras se genera, la vista consulta el estado cada pocos segundos.
// ADR-031 · Con la ficha aprobada se pide aparte la toma sobre verde: es la que anima el clip «solo el personaje».
// ADR-032 · Y la animación del personaje: 8 cuadros (base, bocas, parpadeo y gestos) con los que el personaje habla y
// gesticula dentro del curso, sin video. Se generan una sola vez por personaje.
import { useEffect, useState } from 'react';
import { COSTO_FICHA_USD, COSTO_TOMA_USD, TOMA_VERDE } from '@aptio/schema/ficha-personaje';
import { COSTO_ANIMACION_USD } from '@aptio/schema/personaje-animado';
import { api, ErrorApi, type FichaPersonaje } from '../api';

const ESTADO: Record<string, { texto: string; clase: string }> = {
  GENERANDO: { texto: 'Generando', clase: 'aviso' },
  PROPUESTA: { texto: 'Por revisar', clase: 'aviso' },
  APROBADA: { texto: 'Aprobada', clase: 'validado' },
  ERROR: { texto: 'Con errores', clase: 'error' },
};

export function FichaPersonajeKit({ clienteId, puedeGenerar, puedeAprobar, alAprobar }: { clienteId: string; puedeGenerar: boolean; puedeAprobar: boolean; alAprobar: () => void }) {
  const [ficha, setFicha] = useState<FichaPersonaje | null>(null);
  const [cargada, setCargada] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    api.fichaPersonaje(clienteId).then((r) => { if (vivo) { setFicha(r.ficha); setCargada(true); } }).catch(() => vivo && setCargada(true));
    return () => { vivo = false; };
  }, [clienteId]);

  // Mientras se genera, se consulta cada 2 s.
  useEffect(() => {
    const animando = ficha?.animacion?.estado === 'GENERANDO';
    if (ficha?.estado !== 'GENERANDO' && !ficha?.tomas.some((t) => t.estado === 'GENERANDO') && !animando) return;
    const t = setTimeout(() => {
      void api.fichaPersonaje(clienteId).then((r) => {
        setFicha(r.ficha);
        // Al terminar la animación, el kit ya la puede usar: se vuelve a leer.
        if (animando && r.ficha?.animacion?.estado !== 'GENERANDO') alAprobar();
      }).catch(() => undefined);
    }, 2000);
    return () => clearTimeout(t);
  }, [clienteId, ficha, alAprobar]);

  async function accion(fn: () => Promise<FichaPersonaje>, despues?: () => void) {
    setOcupado(true);
    setError('');
    try {
      setFicha(await fn());
      despues?.();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo completar la acción.');
    } finally {
      setOcupado(false);
    }
  }

  if (!cargada) return null;
  const estado = ficha ? ESTADO[ficha.estado] : undefined;
  const generando = ficha?.estado === 'GENERANDO';
  const verde = ficha?.tomas.find((t) => t.toma === TOMA_VERDE);
  const verdeEnCurso = verde?.estado === 'GENERANDO';
  const animacion = ficha?.animacion;
  const animando = animacion?.estado === 'GENERANDO';
  const cuadrosFallidos = animacion?.cuadros.filter((c) => c.estado === 'ERROR').length ?? 0;
  const baseLista = animacion?.cuadros.some((c) => c.cuadro === 'neutral' && c.estado === 'LISTA') ?? false;
  return (
    <section className="ficha-personaje" aria-label="Ficha del personaje">
      <div className="kit-cabecera">
        <h4>Ficha del personaje</h4>
        {estado ? <span className={`chip ${estado.clase}`}>{estado.texto}</span> : null}
      </div>
      <p className="sec">
        La IA dibuja al personaje de frente, en plano medio, de perfil y en su escenario. Revisa que sea siempre la misma
        persona y apruébala: hasta entonces el personaje no se usa en las pantallas.
      </p>
      {ficha ? (
        <ul className="ficha-tomas">
          {ficha.tomas.map((t) => (
            <li key={t.toma}>
              {t.url ? <img src={t.url} alt={`${t.nombre} del personaje`} /> : <span className="ficha-hueco">{t.estado === 'ERROR' ? 'No se pudo generar' : 'Generando…'}</span>}
              <span>{t.nombre}</span>
              {t.estado === 'ERROR' && t.motivo ? <span className="sec">{t.motivo}</span> : null}
            </li>
          ))}
        </ul>
      ) : <p className="sec">Todavía no hay ficha.</p>}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {ficha?.estado === 'APROBADA' ? <p className="nota validado" role="status">Ficha aprobada{ficha.aprobadaPor ? ` por ${ficha.aprobadaPor}` : ''}: el personaje ya se puede usar.</p> : null}
      {ficha?.estado === 'APROBADA' ? (
        <div className="ficha-animacion" role="group" aria-label="Animación del personaje">
          <div className="kit-cabecera">
            <h4>Animación del personaje</h4>
            {animacion && animacion.estado !== 'SIN_GENERAR' ? <span className={`chip ${animacion.estado === 'LISTA' ? 'validado' : animacion.estado === 'ERROR' ? 'error' : 'aviso'}`}>{animacion.estado === 'LISTA' ? 'Lista' : animacion.estado === 'ERROR' ? 'Con errores' : 'Generando'}</span> : null}
          </div>
          <p className="sec">
            La IA dibuja al personaje de cuerpo entero con la boca en varias posiciones, parpadeando y con tres gestos
            (saluda, señala y piensa). Con esos dibujos el personaje habla y gesticula dentro del curso, como el narrador
            animado: no es un video y se genera una sola vez, no por cada pantalla.
          </p>
          {animacion?.cuadros.length ? (
            <ul className="ficha-tomas ficha-cuadros">
              {animacion.cuadros.map((c) => (
                <li key={c.cuadro}>
                  {c.url ? <img src={c.url} alt={`${c.nombre} del personaje`} /> : <span className="ficha-hueco">{c.estado === 'ERROR' ? 'No se pudo generar' : 'Generando…'}</span>}
                  <span>{c.nombre}</span>
                  {c.estado === 'ERROR' && c.motivo ? <span className="sec">{c.motivo}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {animacion?.estado === 'LISTA' ? <p className="nota validado" role="status">Animación lista: elige «Personaje del cliente animado» en «Cómo aparece el personaje en el curso».</p> : null}
          {puedeGenerar ? (
            <div className="acciones-form">
              <button className={`boton${animacion?.estado === 'LISTA' ? '' : ' primario'}`} type="button" disabled={ocupado || animando} onClick={() => void accion(() => api.animacionFichaPersonaje(clienteId, ficha.id), alAprobar)}>
                {animando ? 'Generando la animación…' : `${animacion && animacion.estado !== 'SIN_GENERAR' ? 'Rehacer' : 'Generar'} la animación del personaje (US$ ${COSTO_ANIMACION_USD.toFixed(2)})`}
              </button>
              {!animando && cuadrosFallidos > 0 && baseLista ? (
                <button className="boton" type="button" disabled={ocupado} onClick={() => void accion(() => api.animacionFichaPersonaje(clienteId, ficha.id, true), alAprobar)}>
                  Rehacer solo los que fallaron (US$ {(cuadrosFallidos * COSTO_TOMA_USD).toFixed(2)})
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {ficha?.estado === 'APROBADA' && verde?.estado !== 'LISTA' ? (
        <p className="sec">
          Solo si vas a usar al personaje en video. Para que el clip muestre solo al personaje, parado en la escena del kit, genera la toma sobre verde: la IA lo
          dibuja de cuerpo entero sobre un fondo verde liso, que el curso quita al reproducirlo.
        </p>
      ) : null}
      {ficha?.estado === 'APROBADA' && verde?.estado === 'LISTA' ? (
        <p className="sec">
          Si en el curso el personaje sale cortado (en la cintura, la cola o las manos), rehaz la toma sobre verde: ahora se dibuja de cuerpo entero. Después
          vuelve a generar los clips en Personaje y voz.
        </p>
      ) : null}
      <div className="acciones-form">
        {puedeGenerar ? (
          <button className="boton" type="button" disabled={ocupado || generando} onClick={() => void accion(() => api.generarFichaPersonaje(clienteId))}>
            {generando ? 'Generando ficha…' : `${ficha ? 'Generar otra ficha' : 'Generar ficha'} (US$ ${COSTO_FICHA_USD.toFixed(2)})`}
          </button>
        ) : null}
        {puedeGenerar && ficha?.estado === 'APROBADA' ? (
          <button className="boton" type="button" disabled={ocupado || verdeEnCurso} onClick={() => void accion(() => api.tomaVerdeFichaPersonaje(clienteId, ficha.id))}>
            {verdeEnCurso ? 'Generando la toma sobre verde…' : `${verde?.estado === 'LISTA' ? 'Rehacer' : 'Generar'} la toma sobre verde (US$ ${COSTO_TOMA_USD.toFixed(2)})`}
          </button>
        ) : null}
        {puedeAprobar && ficha?.estado === 'PROPUESTA' ? (
          <button className="boton primario" type="button" disabled={ocupado} onClick={() => void accion(() => api.aprobarFichaPersonaje(clienteId, ficha.id), alAprobar)}>Aprobar ficha</button>
        ) : null}
      </div>
    </section>
  );
}
