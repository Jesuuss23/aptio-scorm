// HU-2010 (ADR-025) · Empresa › Música y efectos: la biblioteca de la organización. Administración pide piezas a fal
// (música por tono, efectos por uso), las escucha y las aprueba o descarta con su ficha a la vista; diseño y producción
// ven solo las aprobadas, que son las que se pueden elegir en un video (HU-2011).
import { useCallback, useEffect, useState } from 'react';
import {
  costoPrevistoPieza, DURACION_PIEZA, MODELOS_AUDIO, MODELOS_AUDIO_IDS, type ModeloAudio, NOMBRE_TONO, NOMBRE_USO, type TipoPiezaAudio, TONOS_MUSICA, type TonoMusica, USOS_EFECTO,
  type UsoEfecto,
} from '@aptio/schema/biblioteca-audio';
import { api, ErrorApi, type PiezaAudio } from '../api';

const ESTADO: Record<PiezaAudio['estado'], { texto: string; clase: string }> = {
  GENERANDO: { texto: 'Generando', clase: 'aviso' },
  PROPUESTA: { texto: 'Por escuchar', clase: 'aviso' },
  APROBADA: { texto: 'Aprobada', clase: 'validado' },
  DESCARTADA: { texto: 'Descartada', clase: 'error' },
  ERROR: { texto: 'Con error', clase: 'error' },
};
const usd = (n: number) => `US$ ${n.toFixed(n < 0.1 ? 3 : 2)}`;
const mensaje = (e: unknown) => (e instanceof ErrorApi ? e.message : 'No se pudo completar la acción');

export function BibliotecaAudio() {
  const [piezas, setPiezas] = useState<PiezaAudio[] | null>(null);
  const [puedeAdministrar, setPuedeAdministrar] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [tipo, setTipo] = useState<TipoPiezaAudio>('MUSICA');
  const [modelo, setModelo] = useState<ModeloAudio>('minimax-music');
  const [tono, setTono] = useState<TonoMusica>('corporativo');
  const [uso, setUso] = useState<UsoEfecto>('whoosh');
  const [duracion, setDuracion] = useState<number>(DURACION_PIEZA.MUSICA.porDefecto);
  const [detalle, setDetalle] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [bucle, setBucle] = useState<Record<string, boolean>>({});

  const cargar = useCallback(() => {
    api.bibliotecaAudio().then((r) => { setPiezas(r.piezas); setPuedeAdministrar(r.puedeAdministrar); }, (e: unknown) => setError(mensaje(e)));
  }, []);
  useEffect(cargar, [cargar]);
  // Mientras haya piezas generándose, se vuelve a preguntar cada 3 s.
  const generando = piezas?.some((p) => p.estado === 'GENERANDO') ?? false;
  useEffect(() => {
    if (!generando) return;
    const t = setInterval(cargar, 3000);
    return () => clearInterval(t);
  }, [generando, cargar]);

  const cambiarTipo = (t: TipoPiezaAudio) => {
    setTipo(t);
    setModelo(t === 'MUSICA' ? 'minimax-music' : 'sound-effects');
    setDuracion(DURACION_PIEZA[t].porDefecto);
  };
  const pedido = { tipo, modelo, duracionSeg: duracion, ...(tipo === 'MUSICA' ? { tono } : { uso }), ...(detalle.trim() ? { detalle: detalle.trim() } : {}) };
  const rango = DURACION_PIEZA[tipo];

  async function generar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const p = await api.generarPiezaAudio(pedido);
      setAviso(`Se pidió «${p.nombre}». Cuando esté lista aparecerá para escucharla.`);
      setDetalle('');
      cargar();
    } catch (err) {
      setError(mensaje(err));
    } finally {
      setEnviando(false);
    }
  }
  async function accion(p: PiezaAudio, hacer: () => Promise<PiezaAudio>, texto: string) {
    setError('');
    try {
      await hacer();
      setAviso(`«${p.nombre}» ${texto}`);
      cargar();
    } catch (err) {
      setError(mensaje(err));
    }
  }

  const lista = (t: TipoPiezaAudio) => (piezas ?? []).filter((p) => p.tipo === t);
  return (
    <section className="tarjeta" aria-label="Música y efectos">
      <h2>Música y efectos</h2>
      <p className="sec">
        La música de fondo y los efectos de los videos salen de esta biblioteca: se generan una vez, se escuchan y solo las piezas aprobadas se pueden elegir.
        {puedeAdministrar ? ' Descarta cualquier pieza con voces o parecida a una canción conocida.' : ''}
      </p>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota" role="status">{aviso}</div> : null}

      {puedeAdministrar ? (
        <form className="kit-bloque" aria-label="Generar pieza" onSubmit={generar}>
          <h3>Generar pieza</h3>
          <div className="kit-fila">
            <label className="campo">
              Tipo
              <select value={tipo} onChange={(e) => cambiarTipo(e.target.value as TipoPiezaAudio)}>
                <option value="MUSICA">Música de fondo</option>
                <option value="EFECTO">Efecto de sonido</option>
              </select>
            </label>
            <label className="campo">
              Modelo
              <select value={modelo} onChange={(e) => setModelo(e.target.value as ModeloAudio)}>
                {MODELOS_AUDIO_IDS.filter((m) => MODELOS_AUDIO[m].tipo === tipo).map((m) => <option key={m} value={m}>{MODELOS_AUDIO[m].nombre}</option>)}
              </select>
            </label>
            {tipo === 'MUSICA' ? (
              <label className="campo">
                Tono
                <select value={tono} onChange={(e) => setTono(e.target.value as TonoMusica)}>
                  {TONOS_MUSICA.map((t) => <option key={t} value={t}>{NOMBRE_TONO[t]}</option>)}
                </select>
              </label>
            ) : (
              <label className="campo">
                Uso
                <select value={uso} onChange={(e) => setUso(e.target.value as UsoEfecto)}>
                  {USOS_EFECTO.map((u) => <option key={u} value={u}>{NOMBRE_USO[u]}</option>)}
                </select>
              </label>
            )}
            <label className="campo">
              Duración (s)
              <input type="number" min={rango.min} max={rango.max} value={duracion} onChange={(e) => setDuracion(Number(e.target.value))} />
            </label>
          </div>
          <label className="campo">
            Detalle (opcional, en inglés)
            <input value={detalle} maxLength={300} placeholder="industrial plant ambience" onChange={(e) => setDetalle(e.target.value)} />
          </label>
          <p className="sec">Costo previsto: {usd(costoPrevistoPieza(pedido))} con {MODELOS_AUDIO[modelo].nombre}.</p>
          <button type="submit" className="boton primario" disabled={enviando}>{enviando ? 'Pidiendo…' : 'Generar'}</button>
        </form>
      ) : null}

      {piezas === null && !error ? <p className="sec" role="status">Cargando…</p> : null}
      {piezas ? (['MUSICA', 'EFECTO'] as const).map((t) => (
        <div key={t} className="kit-bloque">
          <h3>{t === 'MUSICA' ? 'Música' : 'Efectos'}</h3>
          {lista(t).length === 0 ? (
            <p className="sec">{puedeAdministrar ? 'Todavía no hay piezas. Genera la primera arriba.' : 'Todavía no hay piezas aprobadas.'}</p>
          ) : (
            <ul className="piezas-audio">
              {lista(t).map((p) => (
                <li key={p.id} aria-label={p.nombre}>
                  <div className="pieza-cabeza">
                    <strong>{p.nombre}</strong>
                    <span className={`chip ${ESTADO[p.estado].clase}`}>{ESTADO[p.estado].texto}</span>
                    {p.buclePerfecto ? <span className="chip">Bucle sin corte</span> : null}
                  </div>
                  {p.url ? <audio controls preload="none" src={p.url} aria-label={`Escuchar ${p.nombre}`} /> : null}
                  {p.estado === 'GENERANDO' ? <p className="sec">Generando en fal…</p> : null}
                  {p.motivo ? <p className="sec">Motivo: {p.motivo}</p> : null}
                  <dl className="pieza-ficha">
                    <dt>Modelo</dt><dd>{p.endpoint}</dd>
                    <dt>Instrucciones</dt><dd>{p.prompt}</dd>
                    <dt>Duración</dt><dd>{p.duracionSeg} s</dd>
                    {p.requestId ? <><dt>Petición</dt><dd>{p.requestId}</dd></> : null}
                    <dt>Costo</dt><dd>{usd(p.costoUsd)}</dd>
                    {p.aprobadaPor ? <><dt>Aprobada por</dt><dd>{p.aprobadaPor}{p.aprobadaEn ? ` · ${new Date(p.aprobadaEn).toLocaleDateString('es-PE')}` : ''}</dd></> : null}
                  </dl>
                  {puedeAdministrar && p.estado === 'PROPUESTA' ? (
                    <div className="kit-fila">
                      {t === 'MUSICA' ? (
                        <label className="casilla">
                          <input type="checkbox" checked={bucle[p.id] ?? false} onChange={(e) => setBucle({ ...bucle, [p.id]: e.target.checked })} />
                          El final empalma con el inicio
                        </label>
                      ) : null}
                      <button type="button" className="boton primario" onClick={() => accion(p, () => api.aprobarPiezaAudio(p.id, { buclePerfecto: bucle[p.id] ?? false }), 'quedó aprobada.')}>Aprobar</button>
                      <button type="button" className="boton" onClick={() => accion(p, () => api.descartarPiezaAudio(p.id), 'se descartó.')}>Descartar</button>
                    </div>
                  ) : null}
                  {puedeAdministrar && (p.estado === 'APROBADA' || p.estado === 'ERROR') ? (
                    <button type="button" className="boton" onClick={() => accion(p, () => api.descartarPiezaAudio(p.id), p.estado === 'APROBADA' ? 'ya no se puede elegir.' : 'se quitó.')}>
                      {p.estado === 'APROBADA' ? 'Retirar' : 'Quitar'}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      )) : null}
    </section>
  );
}
