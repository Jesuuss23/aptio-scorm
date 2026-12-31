// HU-2025 (ADR-037) · «Dar movimiento»: la persona elige la pantalla y su ilustración, ve el costo y lo confirma. La
// ilustración queda en movimiento en el lienzo, en la vista previa y en el paquete; la imagen fija sigue debajo de respaldo.
import { DURACION_MOVIMIENTO_S, LARGO_INDICACION } from '@aptio/schema/movimiento';
import { useEffect, useId, useRef, useState } from 'react';
import { api, ErrorApi, type Movimientos } from '../api';
import { AvisoAnimaciones } from './AvisoAnimaciones';

export interface ImagenConMovimiento { bloqueId: string; nombre: string; url: string | null }

const usd = (n: number) => `US$ ${n.toFixed(2).replace('.', ',')}`;
const mensajeDe = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);

export function MovimientoIlustracion({ cursoId, pantallaId, imagenes, ocupado, alCambiar }: {
  cursoId: string; pantallaId: string; imagenes: ImagenConMovimiento[]; ocupado: boolean;
  /** El curso cambió en el servidor: hay que volver a leerlo. */
  alCambiar: (aviso: string) => Promise<void>;
}) {
  const [datos, setDatos] = useState<Movimientos | null>(null);
  const [elegida, setElegida] = useState(imagenes[0]!.bloqueId);
  const [indicacion, setIndicacion] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  const avisar = useRef(alCambiar);
  useEffect(() => { avisar.current = alCambiar; });

  const imagen = imagenes.find((i) => i.bloqueId === elegida) ?? imagenes[0]!;
  const pedido = datos?.movimientos.find((m) => m.pantallaId === pantallaId && m.bloqueId === imagen.bloqueId) ?? null;
  const generando = pedido?.estado === 'GENERANDO';

  useEffect(() => { api.movimientos(cursoId).then(setDatos, () => undefined); }, [cursoId]);
  useEffect(() => {
    if (!generando) return;
    let vivo = true;
    const t = setTimeout(() => {
      api.movimientos(cursoId).then(async (d) => {
        if (!vivo) return;
        const m = d.movimientos.find((x) => x.id === pedido.id);
        if (m?.estado === 'LISTO') await avisar.current('La ilustración ya tiene movimiento, aquí y en la vista previa. Para tenerla en el SCORM, vuelve a exportar.');
        if (vivo) setDatos(d);
      }, () => { if (vivo) setDatos((d) => (d ? { ...d } : d)); });
    }, 4000);
    return () => { vivo = false; clearTimeout(t); };
  }, [generando, pedido, datos, cursoId]);

  if (!datos) return null;
  const quieto = ocupado || enviando;

  async function pedir() {
    setEnviando(true);
    setError('');
    try {
      const m = await api.pedirMovimiento(cursoId, { pantallaId, bloqueId: imagen.bloqueId, ...(indicacion.trim() ? { indicacion: indicacion.trim() } : {}), confirmarCosto: true });
      setDatos((d) => (d ? { ...d, movimientos: [m, ...d.movimientos.filter((x) => !(x.pantallaId === pantallaId && x.bloqueId === imagen.bloqueId))] } : d));
      setAbierto(false);
      setIndicacion('');
    } catch (e) {
      setError(mensajeDe(e, 'No se pudo pedir el movimiento.'));
    } finally {
      setEnviando(false);
    }
  }
  async function quitar() {
    setEnviando(true);
    setError('');
    try {
      await api.quitarMovimiento(cursoId, pantallaId, imagen.bloqueId);
      await alCambiar('La ilustración volvió a quedar fija.');
    } catch (e) {
      setError(mensajeDe(e, 'No se pudo quitar el movimiento.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="tarjeta movimiento-ilustracion" aria-labelledby={`${id}-t`}>
      <div className="movimiento-cabeza">
        <h2 id={`${id}-t`}>Movimiento de la ilustración</h2>
        {generando ? <span className="chip aviso">Generándose</span> : imagen.url ? <span className="chip validado">En movimiento</span> : <span className="chip">Fija</span>}
      </div>
      {imagenes.length > 1 ? (
        <label className="campo">
          Ilustración
          <select value={imagen.bloqueId} disabled={quieto} onChange={(e) => { setElegida(e.target.value); setAbierto(false); setError(''); }}>
            {imagenes.map((i) => <option key={i.bloqueId} value={i.bloqueId}>{i.nombre}</option>)}
          </select>
        </label>
      ) : null}
      {imagen.url && !generando ? <video className="movimiento-muestra" src={imagen.url} controls muted loop playsInline preload="metadata" aria-label="Movimiento de la ilustración" /> : null}
      {imagen.url && !generando ? <AvisoAnimaciones /> : null}
      {generando ? <p className="sec" role="status">Google está animando la ilustración. Puede tardar unos minutos: sigue trabajando.</p> : null}
      {pedido?.estado === 'ERROR' ? <p className="nota error" role="alert">No salió: {pedido.motivo ?? 'inténtalo otra vez'}. La ilustración sigue fija.</p> : null}
      {!datos.disponible ? <p className="nota aviso" role="note">{datos.motivo}.</p> : abierto && !generando ? (
        <>
          <label className="campo">
            Qué debe moverse (opcional)
            <input type="text" value={indicacion} maxLength={LARGO_INDICACION} disabled={quieto} placeholder="Por ejemplo: el vapor y las luces del tablero" onChange={(e) => setIndicacion(e.target.value)} />
          </label>
          <p className="sec">
            Un clip de {datos.duracionS} s que se repite, sin sonido. Cuesta unos <b>{usd(datos.costoEstimadoUsd)}</b> y se cobra en tu cuenta de Google aunque no te guste el resultado.
          </p>
          <div className="acciones-form">
            <button type="button" className="boton primario" disabled={quieto} onClick={() => void pedir()}>{enviando ? 'Pidiendo…' : `Generar por ${usd(datos.costoEstimadoUsd)}`}</button>
            <button type="button" className="boton" disabled={quieto} onClick={() => setAbierto(false)}>Cancelar</button>
          </div>
        </>
      ) : !generando ? (
        <div className="acciones-form">
          <button type="button" className={`boton${imagen.url ? '' : ' primario'}`} disabled={quieto} onClick={() => { setAbierto(true); setError(''); }}>
            {imagen.url ? 'Hacer otro movimiento' : `✦ Dar movimiento (${usd(datos.costoEstimadoUsd)})`}
          </button>
          {imagen.url ? <button type="button" className="boton" disabled={quieto} onClick={() => void quitar()}>Quitar movimiento</button> : null}
        </div>
      ) : null}
      {!imagen.url && !abierto && !generando && datos.disponible ? <p className="sec">La IA anima la imagen {DURACION_MOVIMIENTO_S} s en bucle. La imagen fija queda de respaldo.</p> : null}
      {error ? <p className="nota error" role="alert">{error}</p> : null}
    </section>
  );
}
