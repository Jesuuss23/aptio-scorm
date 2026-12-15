// HU-2013 (ADR-025) · La ficha del personaje del cliente: 4 imágenes que la IA genera desde las del kit (frente, plano
// medio, perfil y en su escenario). Se revisan y se aprueban antes de usar al personaje en las pantallas; cambiar el
// personaje obliga a generar y aprobar otra. Mientras se genera, la vista consulta el estado cada pocos segundos.
import { useEffect, useState } from 'react';
import { COSTO_FICHA_USD } from '@aptio/schema/ficha-personaje';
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
    if (ficha?.estado !== 'GENERANDO') return;
    const t = setTimeout(() => { void api.fichaPersonaje(clienteId).then((r) => setFicha(r.ficha)).catch(() => undefined); }, 2000);
    return () => clearTimeout(t);
  }, [clienteId, ficha]);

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
      <div className="acciones-form">
        {puedeGenerar ? (
          <button className="boton" type="button" disabled={ocupado || generando} onClick={() => void accion(() => api.generarFichaPersonaje(clienteId))}>
            {generando ? 'Generando ficha…' : `${ficha ? 'Generar otra ficha' : 'Generar ficha'} (US$ ${COSTO_FICHA_USD.toFixed(2)})`}
          </button>
        ) : null}
        {puedeAprobar && ficha?.estado === 'PROPUESTA' ? (
          <button className="boton primario" type="button" disabled={ocupado} onClick={() => void accion(() => api.aprobarFichaPersonaje(clienteId, ficha.id), alAprobar)}>Aprobar ficha</button>
        ) : null}
      </div>
    </section>
  );
}
