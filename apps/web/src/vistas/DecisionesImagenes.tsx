// HU-1807, HU-1806 y HU-1812 (ADR-019) · Revisión imagen por imagen del lote de ilustraciones: cada una se deja, se
// rehace con su propia indicación (con varias variantes en la misma llamada), se cambia por una de la biblioteca del
// cliente o se elige otra de sus variantes. Solo las que se rehacen se cobran, y el gasto previsto se ve antes de
// confirmar, contra lo que queda del límite del mes.
import { useEffect, useState } from 'react';
import {
  type DecisionesImagenes, erroresDecisiones, type IlustracionesCurso, imagenesPrevistas, LARGO_MAX_INDICACION_IMAGEN, MAX_VARIANTES,
} from '@aptio/schema/ilustraciones';
import { api, ErrorApi, type GastoImagenes, type Generacion, type Recurso } from '../api';
import { usd } from '../formato';

/** HU-1812 · Lo que costaría la acción y cómo queda el mes; avisa si pasa el límite (la etapa se detendría ahí). */
export function GastoPrevisto({ imagenes, gasto }: { imagenes: number; gasto: GastoImagenes | null | undefined }) {
  if (!gasto) return null;
  const previsto = Math.round(imagenes * gasto.costoImagenUsd * 100) / 100;
  const limite = gasto.limiteGastoMensualUsd;
  const quedan = limite === null ? null : Math.max(0, Math.round((limite - gasto.gastoMesUsd) * 100) / 100);
  return (
    <div className="gasto-previsto" role="group" aria-label="Gasto previsto">
      <p className="sec">
        <b>Gasto previsto:</b> {imagenes === 0 ? 'nada, no se llama al proveedor' : `${imagenes} ${imagenes === 1 ? 'imagen' : 'imágenes'}, unos ${usd(previsto)}`}.
        {' '}Este mes van {usd(gasto.gastoMesUsd)} en imágenes{limite === null ? ', sin límite de gasto' : ` de un límite de ${usd(limite)}`}.
      </p>
      {quedan !== null && previsto > quedan ? (
        <div className="nota aviso">
          Supera lo que queda del límite del mes ({usd(quedan)}): la etapa se detiene al llegar al límite y se continúa cuando lo subas en Conexiones IA.
        </div>
      ) : null}
    </div>
  );
}

type Accion = 'dejar' | 'rehacer' | 'biblioteca' | 'variante';
interface Eleccion { accion: Accion; indicacion: string; variantes: number; recursoId: string }
const NUEVA: Eleccion = { accion: 'dejar', indicacion: '', variantes: 1, recursoId: '' };

export function DecisionesImagenesForm({ generacionId, proyectoId, datos, gasto, alDecidir }: {
  generacionId: string;
  proyectoId?: string;
  datos: IlustracionesCurso;
  gasto: GastoImagenes | null | undefined;
  alDecidir: (g: Generacion) => void;
}) {
  const [elecciones, setElecciones] = useState<Record<string, Eleccion>>({});
  const [biblioteca, setBiblioteca] = useState<Recurso[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const ids = datos.imagenes.flatMap((x) => [x.recursoId, ...(x.variantes ?? []).map((v) => v.recursoId)]);
    for (const id of new Set(ids)) api.recurso(id).then((r) => { if (r.url) setUrls((u) => ({ ...u, [id]: r.url! })); }, () => undefined);
    if (!proyectoId) return;
    api.proyecto(proyectoId).then((p) => api.bibliotecaCliente(p.clienteId)).then(
      (l) => setBiblioteca(l.filter((r) => !ids.includes(r.id))),
      () => undefined,
    );
  }, [datos, proyectoId]);

  const de = (pedidoId: string) => elecciones[pedidoId] ?? NUEVA;
  const cambiar = (pedidoId: string, cambio: Partial<Eleccion>) => setElecciones({ ...elecciones, [pedidoId]: { ...de(pedidoId), ...cambio } });

  const decisiones: DecisionesImagenes = {};
  for (const x of datos.imagenes) {
    const e = de(x.pedidoId);
    if (e.accion === 'rehacer') (decisiones.rehacer ??= []).push({ pedidoId: x.pedidoId, indicacion: e.indicacion.trim(), ...(e.variantes > 1 ? { variantes: e.variantes } : {}) });
    if (e.accion === 'biblioteca' && e.recursoId) (decisiones.reemplazar ??= []).push({ pedidoId: x.pedidoId, recursoId: e.recursoId });
    if (e.accion === 'variante' && e.recursoId && e.recursoId !== x.recursoId) (decisiones.elegir ??= []).push({ pedidoId: x.pedidoId, recursoId: e.recursoId });
  }
  const cuantas = (decisiones.rehacer?.length ?? 0) + (decisiones.reemplazar?.length ?? 0) + (decisiones.elegir?.length ?? 0);

  async function aplicar() {
    const errores = erroresDecisiones(datos, decisiones);
    if (errores.length) return setError(errores[0]!);
    setOcupado(true);
    setError('');
    try {
      alDecidir(await api.decidirImagenes(generacionId, decisiones));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudieron aplicar los cambios');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form className="decisiones-imagenes" aria-label="Revisión por imagen" onSubmit={(ev) => { ev.preventDefault(); void aplicar(); }}>
      <h4>Revisión por imagen</h4>
      <p className="sec">
        Deja las que sirven y decide solo sobre las demás: rehacer una cobra solo esa (o sus variantes), cambiarla por una de la biblioteca o elegir otra variante no cuesta.
      </p>
      <ul className="decisiones-lista">
        {datos.imagenes.map((x) => {
          const e = de(x.pedidoId);
          const variantes = x.variantes ?? [];
          const nombre = `accion-${x.pedidoId}`;
          return (
            <li key={x.pedidoId}>
              <fieldset className="decision-imagen">
                <legend>{x.pantallaId} · {x.uso}{x.rehechos ? ` · rehecha ${x.rehechos} ${x.rehechos === 1 ? 'vez' : 'veces'}` : ''}</legend>
                {urls[x.recursoId] ? <img src={urls[x.recursoId]} alt={x.decorativa ? '' : x.alt} /> : <span className="ilustracion-cargando" aria-hidden="true" />}
                <div className="decision-opciones">
                  <label><input type="radio" name={nombre} checked={e.accion === 'dejar'} onChange={() => cambiar(x.pedidoId, { accion: 'dejar' })} /> Dejarla</label>
                  <label><input type="radio" name={nombre} checked={e.accion === 'rehacer'} onChange={() => cambiar(x.pedidoId, { accion: 'rehacer' })} /> Rehacerla</label>
                  <label>
                    <input type="radio" name={nombre} checked={e.accion === 'biblioteca'} disabled={!biblioteca.length} onChange={() => cambiar(x.pedidoId, { accion: 'biblioteca', recursoId: '' })} />
                    {' '}Cambiarla por una de la biblioteca
                  </label>
                  {variantes.length > 1 ? (
                    <label><input type="radio" name={nombre} checked={e.accion === 'variante'} onChange={() => cambiar(x.pedidoId, { accion: 'variante', recursoId: x.recursoId })} /> Elegir otra variante</label>
                  ) : null}
                </div>
                {e.accion === 'rehacer' ? (
                  <div className="decision-detalle">
                    <label className="campo">
                      Qué cambiar en {x.pantallaId}
                      <textarea rows={2} maxLength={LARGO_MAX_INDICACION_IMAGEN} value={e.indicacion} onChange={(ev) => cambiar(x.pedidoId, { indicacion: ev.target.value })} />
                    </label>
                    <label className="campo">
                      Variantes para elegir
                      <select value={e.variantes} onChange={(ev) => cambiar(x.pedidoId, { variantes: Number(ev.target.value) })}>
                        {Array.from({ length: MAX_VARIANTES }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? '1 (sin variantes)' : `${n} en la misma llamada`}</option>)}
                      </select>
                    </label>
                  </div>
                ) : null}
                {e.accion === 'biblioteca' ? (
                  <label className="campo decision-detalle">
                    Imagen de la biblioteca del cliente
                    <select value={e.recursoId} onChange={(ev) => cambiar(x.pedidoId, { recursoId: ev.target.value })}>
                      <option value="">Elige una…</option>
                      {biblioteca.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                    </select>
                  </label>
                ) : null}
                {e.accion === 'variante' ? (
                  <div className="decision-variantes" role="radiogroup" aria-label={`Variantes de ${x.pantallaId}`}>
                    {variantes.map((v, i) => (
                      <label key={v.recursoId}>
                        <input type="radio" name={`variante-${x.pedidoId}`} checked={e.recursoId === v.recursoId} onChange={() => cambiar(x.pedidoId, { recursoId: v.recursoId })} />
                        {urls[v.recursoId] ? <img src={urls[v.recursoId]} alt={`Variante ${i + 1}`} /> : <span>Variante {i + 1}</span>}
                        {v.recursoId === x.recursoId ? <span className="sec">en uso</span> : null}
                      </label>
                    ))}
                  </div>
                ) : null}
              </fieldset>
            </li>
          );
        })}
      </ul>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      <GastoPrevisto imagenes={imagenesPrevistas(datos, decisiones)} gasto={gasto} />
      <div className="acciones-form">
        <button className="boton primario" type="submit" disabled={ocupado || !cuantas}>
          {cuantas ? `Aplicar ${cuantas} ${cuantas === 1 ? 'cambio' : 'cambios'}` : 'Aplicar cambios'}
        </button>
      </div>
    </form>
  );
}
