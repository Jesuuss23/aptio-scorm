// HU-2004 (ADR-025) · Referencias de estilo del kit: las imágenes que Nano Banana Pro recibe con cada ilustración para
// copiar la técnica, la paleta y el trazo del cliente (no su composición). Cada una lleva su licencia (ADR-010) y hay
// hasta 3 activas; el nivel de calidad decide cuántas se mandan (Estándar 1, Alto y Máximo 3).
import { useEffect, useState } from 'react';
import { erroresReferencias, MAX_REFERENCIAS_ACTIVAS, type ReferenciaEstilo } from '@aptio/schema/ilustraciones';
import { api, ErrorApi, type Kit, type ReferenciaEstiloKit } from '../api';

const MIME_REFERENCIA = 'image/png,image/jpeg,image/webp';
const ORIGEN: Record<ReferenciaEstilo['origen'], string> = { cliente: 'Del cliente', aprobada: 'Ilustración aprobada' };

export function ReferenciasEstiloKit({ clienteId, kit, puedeEditar, alGuardar, alConflicto }: { clienteId: string; kit: Kit | null; puedeEditar: boolean; alGuardar: (k: Kit) => void; alConflicto: () => void }) {
  const [refs, setRefs] = useState<ReferenciaEstiloKit[]>(kit?.referenciasEstilo ?? []);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    setRefs(kit?.referenciasEstilo ?? []);
    // Solo cuando cambia el kit leído (otra versión).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit?.id, kit?.version]);

  if (!kit) {
    return (
      <div className="kit-bloque">
        <h3>Referencias de estilo</h3>
        <p className="sec">Guarda el kit antes de subir las referencias de estilo.</p>
      </div>
    );
  }
  const activas = refs.filter((r) => r.activa).length;
  const cambiar = (i: number, c: Partial<ReferenciaEstiloKit>) => {
    setRefs(refs.map((r, j) => (j === i ? { ...r, ...c } : r)));
    setAviso('');
  };
  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    setSubiendo(true);
    setError('');
    try {
      const r = await api.subir(archivo, { clienteId, origen: 'SUBIDO' });
      setRefs((antes) => [...antes, { recursoId: r.id, origen: 'cliente', licencia: 'Del cliente', activa: antes.filter((x) => x.activa).length < MAX_REFERENCIAS_ACTIVAS, nombre: r.nombre, url: r.url }]);
      setAviso('');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo subir la referencia');
    }
    setSubiendo(false);
  }
  const errores = erroresReferencias(refs.map(({ recursoId, origen, licencia, activa }) => ({ recursoId, origen, licencia, activa })));
  async function guardar() {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarReferenciasEstilo(clienteId, refs.map(({ recursoId, origen, licencia, activa }) => ({ recursoId, origen, licencia, activa })), kit.version);
      alGuardar(k);
      setAviso('Referencias guardadas: las usan las ilustraciones que se generen desde ahora');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudieron guardar las referencias');
    }
    setGuardando(false);
  }

  return (
    <div className="kit-bloque" role="group" aria-label="Referencias de estilo">
      <div className="kit-cabecera">
        <h3>Referencias de estilo</h3>
        <span className={`chip ${activas ? 'validado' : 'aviso'}`}>{activas} de {MAX_REFERENCIAS_ACTIVAS} activas</span>
      </div>
      <p className="sec">
        Nano Banana Pro copia de estas imágenes la técnica, la paleta y el trazo, no lo que muestran. Sube ilustraciones del
        cliente o ya aprobadas, con quién tiene sus derechos. El nivel Estándar usa la primera activa; Alto y Máximo, hasta {MAX_REFERENCIAS_ACTIVAS}.
      </p>
      {refs.length ? (
        <ul className="referencias-estilo">
          {refs.map((r, i) => (
            <li key={r.recursoId} className="referencia-estilo">
              {r.url ? <img src={r.url} alt={`Referencia ${i + 1}${r.nombre ? `: ${r.nombre}` : ''}`} /> : <span className="sec">Referencia {i + 1}</span>}
              <label className="campo">
                Origen de la referencia {i + 1}
                <select value={r.origen} disabled={!puedeEditar} onChange={(e) => cambiar(i, { origen: e.target.value as ReferenciaEstilo['origen'] })}>
                  {(Object.keys(ORIGEN) as ReferenciaEstilo['origen'][]).map((o) => <option key={o} value={o}>{ORIGEN[o]}</option>)}
                </select>
              </label>
              <label className="campo">
                Licencia de la referencia {i + 1}
                <input value={r.licencia} maxLength={200} disabled={!puedeEditar} onChange={(e) => cambiar(i, { licencia: e.target.value })} />
              </label>
              <label className="casilla">
                <input type="checkbox" checked={r.activa} disabled={!puedeEditar || (!r.activa && activas >= MAX_REFERENCIAS_ACTIVAS)} onChange={(e) => cambiar(i, { activa: e.target.checked })} />
                Activa
              </label>
              {puedeEditar ? <button className="boton" type="button" onClick={() => { setRefs(refs.filter((_, j) => j !== i)); setAviso(''); }}>Quitar referencia {i + 1}</button> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="nota aviso">Sin referencias: Nano Banana Pro no puede generar las ilustraciones de este cliente hasta que subas al menos una.</p>
      )}
      {errores.length && refs.length ? <p className="nota aviso">{errores[0]}</p> : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota validado" role="status">{aviso}</div> : null}
      {puedeEditar ? (
        <div className="acciones-form">
          <label className="boton">
            {subiendo ? 'Subiendo…' : 'Subir referencia'}
            <input className="sr" type="file" accept={MIME_REFERENCIA} disabled={subiendo} onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ''; }} aria-label="Archivo de la referencia de estilo" />
          </label>
          <button className="boton" type="button" disabled={guardando || errores.length > 0} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar referencias'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
