// HU-1808 (ADR-018, SUP-379) · Dirección de arte del kit: técnica, luz, escenario recurrente, reglas y proveedor de las
// ilustraciones. Se propone desde el estilo del kit; guardada, la heredan los cursos siguientes del cliente. Cambiarla
// no rehace las imágenes de un curso ya generado: ese curso rehace su muestra si quiere la nueva.
import { useEffect, useState } from 'react';
import { type DireccionArte, esProveedorRico, LIMITES_DIRECCION, type ModoTonosSvg, NOMBRE_PROVEEDOR_IMAGEN, PROVEEDORES_IMAGEN, type ProveedorImagen } from '@aptio/schema/ilustraciones';
import { api, ErrorApi, type Kit } from '../api';

export function DireccionArteKit({ clienteId, kit, alGuardar, alConflicto }: { clienteId: string; kit: Kit | null; alGuardar: (k: Kit) => void; alConflicto: () => void }) {
  const base = kit?.direccionArte ?? kit?.direccionSugerida ?? null;
  const [d, setD] = useState<DireccionArte | null>(base);
  const [reglas, setReglas] = useState((base?.reglas ?? []).join('\n'));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    setD(base);
    setReglas((base?.reglas ?? []).join('\n'));
    // Solo cuando cambia el kit leído (otra versión), no en cada tecla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit?.id, kit?.version]);

  if (!kit || !d) {
    return (
      <div className="kit-bloque">
        <h3>Dirección de arte</h3>
        <p className="sec">Guarda el kit antes de definir la dirección de arte de las ilustraciones.</p>
      </div>
    );
  }
  const cambiar = (c: Partial<DireccionArte>) => {
    setD({ ...d, ...c });
    setAviso('');
  };
  async function guardar(direccion: DireccionArte | null) {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarDireccionArte(clienteId, direccion, kit.version);
      alGuardar(k);
      setAviso(direccion ? 'Dirección de arte guardada: la usan los cursos que se generen desde ahora' : 'Se volvió a la dirección propuesta desde el estilo');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar la dirección de arte');
    }
    setGuardando(false);
  }
  const lista = reglas.split('\n').map((r) => r.trim()).filter(Boolean);

  return (
    <div className="kit-bloque" role="group" aria-label="Dirección de arte">
      <div className="kit-cabecera">
        <h3>Dirección de arte</h3>
        {kit.direccionArte ? <span className="chip validado">Guardada en el kit</span> : <span className="chip aviso">Propuesta desde el estilo {kit.estilo}</span>}
      </div>
      <p className="sec">Todas las ilustraciones de un curso se dibujan con esta dirección y la paleta del kit, para que se vean como una serie.</p>
      <label className="campo">
        Técnica
        <input value={d.tecnica} maxLength={LIMITES_DIRECCION.campo} onChange={(e) => cambiar({ tecnica: e.target.value })} />
      </label>
      <label className="campo">
        Luz
        <input value={d.luz} maxLength={LIMITES_DIRECCION.campo} onChange={(e) => cambiar({ luz: e.target.value })} />
      </label>
      <label className="campo">
        Escenario recurrente
        <input value={d.escenario} maxLength={LIMITES_DIRECCION.campo} onChange={(e) => cambiar({ escenario: e.target.value })} />
      </label>
      <label className="campo">
        Reglas para todas las imágenes (una por línea)
        <textarea rows={4} value={reglas} onChange={(e) => { setReglas(e.target.value); setAviso(''); }} />
      </label>
      <label className="campo">
        Proveedor
        <select value={d.proveedor} onChange={(e) => cambiar({ proveedor: e.target.value as ProveedorImagen })}>
          {PROVEEDORES_IMAGEN.map((p) => <option key={p} value={p}>{NOMBRE_PROVEEDOR_IMAGEN[p]}{p === 'firefly' ? ' (solo con indemnización, todavía no conectado)' : ''}</option>)}
        </select>
      </label>
      {d.proveedor === 'recraft' ? (
        <label className="campo">
          Colores del SVG
          <select value={d.tonos ?? 'aplanar'} onChange={(e) => cambiar({ tonos: e.target.value as ModoTonosSvg })}>
            <option value="aplanar">Solo los colores del kit (más plano, marca estricta)</option>
            <option value="derivar">Colores del kit con sus sombras y brillos</option>
          </select>
        </label>
      ) : null}
      {d.proveedor === 'recraft' ? (
        <p className="sec">El estilo plano en SVG pesa poco. Cada imagen se ajusta a los colores exactos del kit y se marca para revisar si su reparto de color se aleja del de la muestra.</p>
      ) : null}
      {esProveedorRico(d.proveedor) ? (
        <>
          <label className="campo">
            Fondo libre para el texto
            <input value={d.fondo ?? ''} maxLength={60} placeholder="white" onChange={(e) => cambiar({ fondo: e.target.value })} />
          </label>
          <label className="campo">
            Suelo de la serie (opcional)
            <input value={d.suelo ?? ''} maxLength={60} placeholder="soil, floor, table surface" onChange={(e) => cambiar({ suelo: e.target.value })} />
          </label>
          <p className="sec">La ilustración deja libre la izquierda con este fondo para el texto de la plantilla y repite el suelo en todas las imágenes. Necesita referencias de estilo activas. Si {d.proveedor === 'gpt-image' ? 'GPT Image' : 'Nano Banana Pro'} no responde, la imagen sale de {d.proveedor === 'gpt-image' ? 'Nano Banana Pro' : 'GPT Image'} con las mismas referencias.</p>
        </>
      ) : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota validado" role="status">{aviso}</div> : null}
      <div className="acciones-form">
        <button className="boton" type="button" disabled={guardando || lista.length > LIMITES_DIRECCION.reglas} onClick={() => void guardar({ ...d, reglas: lista })}>
          {guardando ? 'Guardando…' : 'Guardar dirección de arte'}
        </button>
        {kit.direccionArte ? (
          <button className="boton" type="button" disabled={guardando} onClick={() => void guardar(null)}>Volver a la propuesta del estilo</button>
        ) : null}
      </div>
      {lista.length > LIMITES_DIRECCION.reglas ? <p className="nota aviso">Hasta {LIMITES_DIRECCION.reglas} reglas.</p> : null}
      <p className="sec">Cambiarla no rehace las imágenes de los cursos ya generados: en ese curso, rehaz la muestra de ilustraciones.</p>
    </div>
  );
}
