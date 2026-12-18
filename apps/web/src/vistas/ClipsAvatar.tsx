// HU-2015 (ADR-025) · Clips hablados del personaje del cliente, en Personaje y voz: se elige la pantalla (por ejemplo la
// bienvenida o el cierre) y la IA hace hablar al personaje con su narración. El costo se ve antes; más de 30 s pide
// confirmarlo. Al terminar, el clip entra a la pantalla con su póster y subtítulos. Mientras se hace, la vista consulta
// el estado cada pocos segundos. Sin la ficha del personaje aprobada no se puede.
import { useEffect, useState } from 'react';
import { avisoClipViejo, MAX_SEG_SIN_CONFIRMAR, NOMBRE_KLING, type ModeloKling } from '@aptio/schema/avatar-hablado';
import { api, type ClipAvatar, type ClipsAvatar as Clips, ErrorApi } from '../api';

const ESTADO: Record<string, { texto: string; tono: string }> = { GENERANDO: { texto: 'Haciéndose', tono: 'aviso' }, LISTO: { texto: 'Listo', tono: 'validado' }, ERROR: { texto: 'Error', tono: 'error' } };
const usd = (n: number) => `US$ ${n.toFixed(2)}`;

export function ClipsAvatar({ cursoId, puedeGenerar }: { cursoId: string; puedeGenerar: boolean }) {
  const [datos, setDatos] = useState<Clips | null>(null);
  const [pantallaId, setPantallaId] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [confirmarTodas, setConfirmarTodas] = useState(false);

  const cargar = async () => setDatos(await api.clipsAvatar(cursoId));
  useEffect(() => { api.clipsAvatar(cursoId).then(setDatos, () => undefined); }, [cursoId]);
  const generando = datos?.clips.some((c) => c.estado === 'GENERANDO') ?? false;
  useEffect(() => {
    if (!generando) return;
    const t = setTimeout(() => { api.clipsAvatar(cursoId).then(setDatos, () => undefined); }, 3000);
    return () => clearTimeout(t);
  }, [generando, datos, cursoId]);

  if (!datos) return null;
  const elegida = datos.pantallas.find((p) => p.pantallaId === pantallaId);
  const largo = Boolean(elegida && elegida.duracionS > MAX_SEG_SIN_CONFIRMAR);

  async function generar() {
    if (!elegida) return;
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      await api.pedirClipAvatar(cursoId, { pantallaId: elegida.pantallaId, ...(largo ? { confirmarCosto: confirmado } : {}) });
      setAviso(`Se está haciendo el clip de ${elegida.pantallaId}. Tarda unos minutos: puedes seguir trabajando.`);
      setConfirmado(false);
      await cargar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo pedir el clip.');
    } finally {
      setOcupado(false);
    }
  }

  /** ADR-027 · Los clips de todas las pantallas narradas que faltan, con el costo total ya confirmado. */
  async function generarTodas() {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      const r = await api.pedirClipsTodas(cursoId, { confirmarCosto: true });
      setAviso(`Se están haciendo ${r.pedidos} clips (unos ${usd(r.costoEstimadoUsd)}). Tardan unos minutos: puedes seguir trabajando.`);
      setConfirmarTodas(false);
      await cargar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudieron pedir los clips.');
    } finally {
      setOcupado(false);
    }
  }
  const nPendientes = datos.pendientes?.length ?? 0;

  return (
    <section className="tarjeta clips-avatar" aria-labelledby="clips-avatar-titulo">
      <h2 id="clips-avatar-titulo">Clips hablados del personaje</h2>
      <p className="sec">
        El personaje del cliente dice la narración de una pantalla, como la bienvenida o el cierre. Conviene que dure de 10
        a 30 s: cada segundo se cobra. El clip entra a la pantalla como el personaje: habla con la narración y se pausa con ella.
      </p>
      {datos.desactualizados?.length ? (
        <div className="nota aviso" role="alert" aria-labelledby="clips-viejos-titulo">
          <p id="clips-viejos-titulo"><strong>Hay que volver a generar el personaje de {datos.desactualizados.length === 1 ? 'una pantalla' : `${datos.desactualizados.length} pantallas`}.</strong></p>
          <ul>
            {datos.desactualizados.map((d) => <li key={d.clipId}>{avisoClipViejo(d.pantallaId, d.motivo)}</li>)}
          </ul>
        </div>
      ) : null}
      {!datos.disponible ? (
        <p className="nota aviso" role="note">{datos.motivo}. Hasta entonces no se pueden hacer clips.</p>
      ) : puedeGenerar ? (
        <>
          {datos.modoPersonaje === 'cliente' ? (
            <p className="nota" role="note">
              El kit usa el personaje del cliente en video: cada pantalla narrada lleva su clip, como el kit lo indica (solo el personaje en la escena, o a pantalla completa con su fondo).
            </p>
          ) : null}
          {nPendientes ? (
            <div className="clips-todas">
              {confirmarTodas ? (
                <div className="nota aviso" role="alertdialog" aria-labelledby="clips-todas-pregunta">
                  <p id="clips-todas-pregunta">
                    ¿Seguro que quieres hacer {nPendientes} {nPendientes === 1 ? 'clip' : 'clips'}? Costarán unos {usd(datos.costoPendientesUsd)} con {NOMBRE_KLING[datos.modelo as ModeloKling]}.
                  </p>
                  <div className="acciones-form">
                    <button className="boton primario" type="button" disabled={ocupado} onClick={() => void generarTodas()}>
                      {ocupado ? 'Pidiendo…' : `Sí, hacer ${nPendientes} ${nPendientes === 1 ? 'clip' : 'clips'}`}
                    </button>
                    <button className="boton" type="button" disabled={ocupado} onClick={() => setConfirmarTodas(false)}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <button className={`boton${datos.modoPersonaje === 'cliente' ? ' primario' : ''}`} type="button" disabled={ocupado} onClick={() => { setConfirmarTodas(true); setAviso(''); }}>
                  ✦ Hacer los clips de todas las pantallas ({nPendientes}, {usd(datos.costoPendientesUsd)})
                </button>
              )}
              <p className="sec">Las pantallas con la narración lista que todavía no tienen clip: {datos.pendientes.join(', ')}.</p>
            </div>
          ) : null}
          <label className="campo">
            Pantalla del clip
            <select value={pantallaId} onChange={(e) => { setPantallaId(e.target.value); setConfirmado(false); setAviso(''); }}>
              <option value="">Elige una pantalla con su narración lista</option>
              {datos.pantallas.map((p) => <option key={p.pantallaId} value={p.pantallaId}>{p.pantallaId} · {p.titulo} ({p.duracionS.toFixed(1)} s)</option>)}
            </select>
          </label>
          {elegida ? (
            <p className="sec" role="status">
              {elegida.duracionS.toFixed(1)} s con {NOMBRE_KLING[datos.modelo as ModeloKling]}: unos {usd(elegida.costoEstimadoUsd)} (US$ {datos.costoSegUsd.toFixed(3)} por segundo, según el nivel de calidad).
            </p>
          ) : null}
          {largo ? (
            <label className="casilla">
              <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />
              Confirmo el costo: el clip pasa de {MAX_SEG_SIN_CONFIRMAR} s
            </label>
          ) : null}
          <div className="acciones-form">
            <button className="boton primario" type="button" disabled={ocupado || !elegida || (largo && !confirmado)} onClick={() => void generar()}>
              {ocupado ? 'Pidiendo…' : `✦ Hacer el clip hablado${elegida ? ` (${usd(elegida.costoEstimadoUsd)})` : ''}`}
            </button>
          </div>
        </>
      ) : null}
      {aviso ? <p className="nota validado" role="status">{aviso}</p> : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {datos.clips.length ? (
        <ul className="clips-lista" aria-label="Clips hechos">
          {datos.clips.map((c: ClipAvatar) => (
            <li key={c.id}>
              <div className="voz-cabeza">
                <span><span className="num">{c.pantallaId}</span> · {c.duracionS.toFixed(1)} s · {NOMBRE_KLING[c.modelo as ModeloKling]}</span>
                <span className={`chip ${c.desactualizado ? 'aviso' : ESTADO[c.estado]?.tono ?? ''}`}>{c.desactualizado ? 'Desactualizado' : ESTADO[c.estado]?.texto ?? c.estado}</span>
              </div>
              {c.respaldo ? <p className="sec">Salió con Standard porque Pro falló{c.motivoRespaldo ? `: ${c.motivoRespaldo}` : ''}.</p> : null}
              {c.estado === 'ERROR' && c.motivo ? <p className="sec">{c.motivo}</p> : null}
              {c.desactualizado ? <p className="sec">{avisoClipViejo(c.pantallaId, c.desactualizado)}</p> : null}
              {c.url ? <video controls preload="none" src={c.url} poster={c.posterUrl ?? undefined} aria-label={`Clip hablado de ${c.pantallaId}`} /> : null}
              {c.estado === 'LISTO' && !c.desactualizado ? <p className="sec">Costó {usd(c.costoUsd)}{c.bytes ? ` · ${Math.round(c.bytes / 1024)} KB` : ''}. Ya está en la pantalla {c.pantallaId}.</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
