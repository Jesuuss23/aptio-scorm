// HU-2024 · Enlace público de un paquete exportado: se crea con un clic consciente, se copia y se desactiva desde el
// mismo cuadro. Lo usan Entrega (con la exportación) y «Probar SCORM» (que la busca por la huella del zip abierto).
import { useEffect, useRef, useState } from 'react';
import { api, type EnlaceMaterial, ErrorApi, type Exportacion } from '../api';

const urlMaterial = (token: string) => `${window.location.origin}/ver/${token}`;

export function CompartirMaterial({ exportacion, alCambiar, alCerrar }: { exportacion: Exportacion; alCambiar: (e: EnlaceMaterial | null) => void; alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [enlace, setEnlace] = useState(exportacion.enlace ?? null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { dialogo.current?.showModal(); }, []);

  async function hacer(accion: () => Promise<EnlaceMaterial | null>, texto: string) {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      const nuevo = await accion();
      setEnlace(nuevo);
      alCambiar(nuevo);
      setAviso(texto);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo cambiar el enlace');
    } finally {
      setOcupado(false);
    }
  }
  async function copiar() {
    campo.current?.select();
    try {
      await navigator.clipboard.writeText(urlMaterial(enlace!.token));
      setAviso('Enlace copiado.');
    } catch {
      setAviso('El enlace quedó seleccionado: cópialo con Ctrl + C.');
    }
  }

  return (
    <dialog ref={dialogo} className="confirmar-exportar compartir-material" aria-labelledby="compartir-titulo" onClose={alCerrar}>
      <h2 id="compartir-titulo">Compartir el material</h2>
      <p className="sec">{exportacion.nombreArchivo}</p>
      {enlace ? (
        <>
          <label className="campo">Enlace público
            <input ref={campo} readOnly value={urlMaterial(enlace.token)} onFocus={(e) => e.target.select()} />
          </label>
          <p>Cualquiera que tenga este enlace puede ver y usar el material, sin cuenta. No guarda nota ni avance.</p>
          <p className="sec">{enlace.aperturas === 1 ? 'Se abrió 1 vez.' : `Se abrió ${enlace.aperturas} veces.`} Muestra esta versión: si cambias el curso, exporta de nuevo y comparte el paquete nuevo.</p>
        </>
      ) : <p>Se crea una dirección que cualquiera puede abrir para ver y usar el material, sin cuenta. Puedes desactivarla cuando quieras.</p>}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      <p className="sec" role="status">{aviso}</p>
      <div className="kit-fila">
        {enlace ? (
          <>
            <button type="button" className="boton primario" onClick={() => void copiar()}>Copiar enlace</button>
            <a className="boton" href={urlMaterial(enlace.token)} target="_blank" rel="noreferrer">Abrir</a>
            <button type="button" className="boton" disabled={ocupado} onClick={() => void hacer(async () => { await api.dejarDeCompartir(exportacion.id); return null; }, 'Enlace desactivado: esa dirección ya no abre.')}>Desactivar enlace</button>
          </>
        ) : <button type="button" className="boton primario" disabled={ocupado} onClick={() => void hacer(() => api.compartirMaterial(exportacion.id), 'Enlace creado.')}>Crear enlace público</button>}
        <button type="button" className="boton" onClick={() => dialogo.current?.close()}>Cerrar</button>
      </div>
    </dialog>
  );
}
