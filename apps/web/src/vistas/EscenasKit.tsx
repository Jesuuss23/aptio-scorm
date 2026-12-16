// ADR-028 · Escenas del kit: hasta 3 imágenes (una oficina, una pizarra, un mostrador) que van de fondo a pantalla
// completa en las pantallas de contenido, alternándose. Cada una marca la zona donde va el contenido y el lado donde se
// para el narrador animado. La zona se elige con una de partida o con sus cuatro medidas en %, y se ve sobre la imagen.
import { useEffect, useState } from 'react';
import {
  type EscenaKit, erroresEscenas, LADOS_PERSONAJE_ESCENA, LIMITES_ESCENA, MAX_ESCENAS, NOMBRE_LADO_ESCENA, type ZonaEscena, ZONAS_ESCENA_PREDEFINIDAS,
  type ZonaPredefinida,
} from '@aptio/schema/escenas-kit';
import { api, ErrorApi, type EscenaIa, type EscenaKitConUrl, type Kit } from '../api';
import { EscenasIaKit } from './EscenasIaKit';

const MIME_ESCENA = 'image/png,image/jpeg,image/webp';
const MEDIDAS: { campo: keyof ZonaEscena; nombre: string }[] = [
  { campo: 'x', nombre: 'Desde la izquierda' },
  { campo: 'y', nombre: 'Desde arriba' },
  { campo: 'ancho', nombre: 'Ancho' },
  { campo: 'alto', nombre: 'Alto' },
];

const sinUrl = ({ id, nombre, recursoId, zona, personaje, licencia }: EscenaKitConUrl): EscenaKit => ({ id, nombre, recursoId, zona, personaje, licencia });
const idNuevo = () => `escena-${Math.random().toString(36).slice(2, 10)}`;

export function EscenasKit({ clienteId, kit, puedeEditar, alGuardar, alConflicto }: { clienteId: string; kit: Kit | null; puedeEditar: boolean; alGuardar: (k: Kit) => void; alConflicto: () => void }) {
  const [escenas, setEscenas] = useState<EscenaKitConUrl[]>(kit?.escenas ?? []);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    setEscenas(kit?.escenas ?? []);
    // Solo cuando cambia el kit leído (otra versión).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit?.id, kit?.version]);

  if (!kit) {
    return (
      <div className="kit-bloque">
        <h3>Escenas de las pantallas</h3>
        <p className="sec">Guarda el kit antes de subir las escenas.</p>
      </div>
    );
  }
  const cambiar = (i: number, c: Partial<EscenaKitConUrl>) => {
    setEscenas(escenas.map((e, j) => (j === i ? { ...e, ...c } : e)));
    setAviso('');
  };
  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    setSubiendo(true);
    setError('');
    try {
      const r = await api.subir(archivo, { clienteId, origen: 'SUBIDO' });
      const base = ZONAS_ESCENA_PREDEFINIDAS.pizarra;
      setEscenas((antes) => [...antes, { id: idNuevo(), nombre: r.nombre.replace(/\.[a-z0-9]+$/i, '').slice(0, LIMITES_ESCENA.nombre), recursoId: r.id, zona: { ...base.zona }, personaje: base.personaje, licencia: 'Del cliente', url: r.url }]);
      setAviso('');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo subir la escena');
    }
    setSubiendo(false);
  }
  const errores = erroresEscenas(escenas.map(sinUrl));
  /** ADR-028 (entrega 2) · Una escena generada pasa a la lista con su zona, su lado y la licencia del proveedor. */
  const usar = (g: EscenaIa) => {
    if (!g.recursoId || escenas.length >= MAX_ESCENAS) return;
    const nombre = g.descripcion.length > LIMITES_ESCENA.nombre ? `${g.descripcion.slice(0, LIMITES_ESCENA.nombre - 1).trimEnd()}…` : g.descripcion;
    setEscenas((antes) => [...antes, { id: idNuevo(), nombre, recursoId: g.recursoId!, zona: { ...g.zona }, personaje: g.personaje, licencia: g.licencia, url: g.url ?? undefined }]);
    setAviso('Escena agregada: pulsa Guardar escenas para usarla');
  };
  async function guardar() {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarEscenas(clienteId, escenas.map(sinUrl), kit.version);
      alGuardar(k);
      setAviso('Escenas guardadas: la vista previa y los paquetes que exportes desde ahora las usan');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudieron guardar las escenas');
    }
    setGuardando(false);
  }

  return (
    <div className="kit-bloque" role="group" aria-label="Escenas de las pantallas">
      <div className="kit-cabecera">
        <h3>Escenas de las pantallas</h3>
        <span className={`chip ${escenas.length ? 'validado' : ''}`}>{escenas.length} de {MAX_ESCENAS}</span>
      </div>
      <p className="sec">
        Una escena es la imagen de fondo de las pantallas de contenido, como una oficina con una pizarra. Se alternan en orden
        entre las pantallas; las de actividades y videos no la llevan. Marca dónde va el contenido y de qué lado se para el
        narrador animado. Usa imágenes horizontales (16:9) sin texto.
      </p>
      {escenas.length ? (
        <ul className="escenas-kit">
          {escenas.map((e, i) => {
            const n = i + 1;
            const predefinida = (Object.keys(ZONAS_ESCENA_PREDEFINIDAS) as ZonaPredefinida[]).find((k) => {
              const z = ZONAS_ESCENA_PREDEFINIDAS[k];
              return z.personaje === e.personaje && (Object.keys(z.zona) as (keyof ZonaEscena)[]).every((c) => z.zona[c] === e.zona[c]);
            });
            return (
              <li key={e.id} className="escena-kit">
                <div className="escena-kit-vista" aria-hidden="true">
                  {e.url ? <img src={e.url} alt="" /> : null}
                  <span className="escena-kit-zona" style={{ left: `${e.zona.x}%`, top: `${e.zona.y}%`, width: `${e.zona.ancho}%`, height: `${e.zona.alto}%` }}>Contenido</span>
                  <span className={`escena-kit-personaje escena-kit-personaje-${e.personaje}`}>Narrador</span>
                </div>
                <div className="escena-kit-campos">
                  <label className="campo">
                    Nombre de la escena {n}
                    <input value={e.nombre} maxLength={LIMITES_ESCENA.nombre} disabled={!puedeEditar} onChange={(ev) => cambiar(i, { nombre: ev.target.value })} />
                  </label>
                  <label className="campo">
                    Zona del contenido de la escena {n}
                    <select value={predefinida ?? ''} disabled={!puedeEditar} onChange={(ev) => {
                      const z = ZONAS_ESCENA_PREDEFINIDAS[ev.target.value as ZonaPredefinida];
                      if (z) cambiar(i, { zona: { ...z.zona }, personaje: z.personaje });
                    }}>
                      {predefinida ? null : <option value="">A medida</option>}
                      {(Object.keys(ZONAS_ESCENA_PREDEFINIDAS) as ZonaPredefinida[]).map((k) => <option key={k} value={k}>{ZONAS_ESCENA_PREDEFINIDAS[k].nombre}</option>)}
                    </select>
                  </label>
                  <fieldset className="sin-borde escena-kit-medidas">
                    <legend>Medidas de la zona de la escena {n} (en % de la imagen)</legend>
                    {MEDIDAS.map(({ campo, nombre }) => (
                      <label key={campo} className="campo">
                        {nombre}
                        <input type="number" min={0} max={100} step={1} value={e.zona[campo]} disabled={!puedeEditar}
                          onChange={(ev) => cambiar(i, { zona: { ...e.zona, [campo]: Number(ev.target.value) } })} />
                      </label>
                    ))}
                  </fieldset>
                  <label className="campo">
                    Lado del narrador en la escena {n}
                    <select value={e.personaje} disabled={!puedeEditar} onChange={(ev) => cambiar(i, { personaje: ev.target.value as EscenaKit['personaje'] })}>
                      {LADOS_PERSONAJE_ESCENA.map((l) => <option key={l} value={l}>{NOMBRE_LADO_ESCENA[l]}</option>)}
                    </select>
                  </label>
                  <label className="campo">
                    Licencia de la escena {n}
                    <input value={e.licencia} maxLength={LIMITES_ESCENA.licencia} disabled={!puedeEditar} onChange={(ev) => cambiar(i, { licencia: ev.target.value })} />
                  </label>
                  {puedeEditar ? (
                    <div className="acciones-form">
                      <button className="boton" type="button" disabled={i === 0} onClick={() => { const x = [...escenas]; [x[i - 1], x[i]] = [x[i]!, x[i - 1]!]; setEscenas(x); setAviso(''); }}>
                        Subir la escena {n}
                      </button>
                      <button className="boton" type="button" onClick={() => { setEscenas(escenas.filter((_, j) => j !== i)); setAviso(''); }}>Quitar la escena {n}</button>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sec">Sin escenas: las pantallas se arman con el fondo del kit, como hasta ahora.</p>
      )}
      {errores.length ? <p className="nota aviso">{errores[0]}</p> : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota validado" role="status">{aviso}</div> : null}
      {puedeEditar ? (
        <div className="acciones-form">
          {escenas.length < MAX_ESCENAS ? (
            <label className="boton">
              {subiendo ? 'Subiendo…' : 'Subir escena'}
              <input className="sr" type="file" accept={MIME_ESCENA} disabled={subiendo} onChange={(ev) => { void subir(ev.target.files?.[0]); ev.target.value = ''; }} aria-label="Archivo de la escena" />
            </label>
          ) : null}
          <button className="boton primario" type="button" disabled={guardando || errores.length > 0} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar escenas'}
          </button>
        </div>
      ) : null}
      {puedeEditar ? <EscenasIaKit clienteId={clienteId} usadas={escenas.map((e) => e.recursoId)} lleno={escenas.length >= MAX_ESCENAS} alUsar={usar} /> : null}
    </div>
  );
}
