// ADR-028 (entrega 2) · Generar escenas con IA desde la dirección de arte del kit. El equipo describe la escena, elige la
// zona del contenido y el lado del narrador, ve el costo y la pide. Las escenas generadas quedan como propuestas: «Usar
// esta escena» la agrega a la lista del kit (se aplica al guardar) y «Descartar» la saca de las propuestas.
import { useEffect, useState } from 'react';
import { LIMITE_DESCRIPCION_ESCENA } from '@aptio/schema/escenas-ia';
import { LADOS_PERSONAJE_ESCENA, NOMBRE_LADO_ESCENA, ZONAS_ESCENA_PREDEFINIDAS, type ZonaPredefinida } from '@aptio/schema/escenas-kit';
import { api, ErrorApi, type EscenaIa, type EscenasIaRespuesta } from '../api';

const usd = (n: number) => `US$ ${n.toFixed(2)}`;
const ESTADO: Record<EscenaIa['estado'], string> = { GENERANDO: 'Generando…', LISTA: 'Lista', ERROR: 'Falló', DESCARTADA: 'Descartada' };

export function EscenasIaKit({ clienteId, usadas, lleno, alUsar }: { clienteId: string; usadas: string[]; lleno: boolean; alUsar: (e: EscenaIa) => void }) {
  const [datos, setDatos] = useState<EscenasIaRespuesta | null>(null);
  const [descripcion, setDescripcion] = useState<string | null>(null);
  const [zona, setZona] = useState<ZonaPredefinida>('pizarra');
  const [lado, setLado] = useState<EscenaIa['personaje']>(ZONAS_ESCENA_PREDEFINIDAS.pizarra.personaje);
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void api.escenasIa(clienteId).then(setDatos).catch((e) => setError(e instanceof ErrorApi ? e.message : 'No se pudieron leer las escenas generadas'));
  }, [clienteId]);
  // Mientras alguna se genera, vuelve a leer la lista cada 3 s.
  const enCurso = datos?.escenas.some((e) => e.estado === 'GENERANDO') ?? false;
  useEffect(() => {
    if (!enCurso) return;
    const t = setTimeout(() => { void api.escenasIa(clienteId).then(setDatos).catch(() => undefined); }, 3000);
    return () => clearTimeout(t);
  }, [clienteId, enCurso, datos]);

  if (!datos) return error ? <div className="nota error" role="alert">{error}</div> : null;
  const texto = descripcion ?? datos.descripcionSugerida;

  async function generar() {
    setPidiendo(true);
    setError('');
    try {
      const nueva = await api.generarEscenaIa(clienteId, { descripcion: texto, zona: { ...ZONAS_ESCENA_PREDEFINIDAS[zona].zona }, personaje: lado });
      setDatos((d) => (d ? { ...d, escenas: [nueva, ...d.escenas] } : d));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo pedir la escena');
    }
    setPidiendo(false);
  }
  async function descartar(id: string) {
    setError('');
    try {
      await api.descartarEscenaIa(clienteId, id);
      setDatos((d) => (d ? { ...d, escenas: d.escenas.filter((e) => e.id !== id) } : d));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo descartar la escena');
    }
  }

  return (
    <div className="escenas-ia" role="group" aria-label="Generar escenas con IA">
      <h4>Generar escenas con IA</h4>
      <p className="sec">
        La IA dibuja la escena con el estilo y los colores del kit{datos.conReferencias ? ' y sus referencias de estilo' : ''}, deja libre la zona del contenido y
        el suelo para el narrador, sin personas ni textos. Revisa cada escena antes de usarla.
      </p>
      <label className="campo">
        Qué se ve en la escena
        <textarea rows={2} value={texto} maxLength={LIMITE_DESCRIPCION_ESCENA} onChange={(ev) => setDescripcion(ev.target.value)} />
      </label>
      <div className="escenas-ia-opciones">
        <label className="campo">
          Zona libre para el contenido
          <select value={zona} onChange={(ev) => { const k = ev.target.value as ZonaPredefinida; setZona(k); setLado(ZONAS_ESCENA_PREDEFINIDAS[k].personaje); }}>
            {(Object.keys(ZONAS_ESCENA_PREDEFINIDAS) as ZonaPredefinida[]).map((k) => <option key={k} value={k}>{ZONAS_ESCENA_PREDEFINIDAS[k].nombre}</option>)}
          </select>
        </label>
        <label className="campo">
          Lado libre para el narrador
          <select value={lado} onChange={(ev) => setLado(ev.target.value as EscenaIa['personaje'])}>
            {LADOS_PERSONAJE_ESCENA.map((l) => <option key={l} value={l}>{NOMBRE_LADO_ESCENA[l]}</option>)}
          </select>
        </label>
      </div>
      <div className="acciones-form">
        <button className="boton primario" type="button" disabled={pidiendo || !texto.trim()} onClick={() => void generar()}>
          {pidiendo ? 'Pidiendo…' : `Generar escena (${usd(datos.costoEscenaUsd)})`}
        </button>
        <span className="sec">Calidad de imagen {datos.resolucion}, según el nivel de calidad del kit.</span>
      </div>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {datos.escenas.length ? (
        <ul className="escenas-ia-lista">
          {datos.escenas.map((e, i) => {
            const n = datos.escenas.length - i;
            const usada = Boolean(e.recursoId && usadas.includes(e.recursoId));
            return (
              <li key={e.id} className="escena-ia">
                <div className="escena-kit-vista">
                  {e.url ? <img src={e.url} alt={`Escena generada ${n}: ${e.descripcion}`} /> : <span className="escena-ia-espera">{ESTADO[e.estado]}</span>}
                </div>
                <p className="sec">{e.descripcion}</p>
                <p className={`chip ${e.estado === 'LISTA' ? 'validado' : e.estado === 'ERROR' ? 'error' : ''}`}>{ESTADO[e.estado]}</p>
                {e.estado === 'ERROR' && e.motivo ? <p className="nota aviso">{e.motivo}</p> : null}
                {e.estado !== 'GENERANDO' ? (
                  <div className="acciones-form">
                    {e.estado === 'LISTA' ? (
                      <button className="boton" type="button" disabled={usada || lleno} onClick={() => alUsar(e)}>
                        {usada ? `Escena generada ${n} en uso` : `Usar la escena generada ${n}`}
                      </button>
                    ) : null}
                    <button className="boton" type="button" onClick={() => void descartar(e.id)}>Descartar la escena generada {n}</button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {lleno ? <p className="sec">El kit ya tiene 3 escenas: quita una para usar otra.</p> : null}
    </div>
  );
}
