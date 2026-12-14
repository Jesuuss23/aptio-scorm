// HU-2001 (ADR-026) · Nivel de calidad de la generación: estándar, alto o máximo, elegido por el cliente con el costo a
// la vista. En el kit es el nivel que heredan los cursos del cliente; en un curso, «el del cliente» o uno propio.
import { CATALOGO_CALIDAD, costoTextoPorNivel, NIVELES_CALIDAD, type NivelCalidad } from '@aptio/schema/nivel-calidad';
import { useState } from 'react';
import { api, ErrorApi, type Kit, type Proyecto } from '../api';
import { usd } from '../formato';

const COSTOS = costoTextoPorNivel();

/** Las opciones como tarjetas de radio; con `nivelCliente`, la primera es «El del cliente» (valor null). */
export function SelectorNivelCalidad({ nombre, valor, alCambiar, nivelCliente, deshabilitado }: {
  nombre: string;
  valor: NivelCalidad | null;
  alCambiar: (n: NivelCalidad | null) => void;
  nivelCliente?: NivelCalidad;
  deshabilitado?: boolean;
}) {
  const heredar = nivelCliente !== undefined;
  return (
    <fieldset className="opciones-tarjeta" disabled={deshabilitado}>
      <legend>Nivel de calidad</legend>
      {heredar ? (
        <label className={`opcion-tarjeta${valor === null ? ' activa' : ''}`}>
          <input type="radio" name={nombre} checked={valor === null} onChange={() => alCambiar(null)} />
          <span>
            <b>El del cliente</b>
            <small>Hoy es {CATALOGO_CALIDAD[nivelCliente].nombre}. Si el cliente lo cambia, este curso lo sigue.</small>
          </span>
        </label>
      ) : null}
      {NIVELES_CALIDAD.map((n) => (
        <label key={n} className={`opcion-tarjeta${valor === n ? ' activa' : ''}`}>
          <input type="radio" name={nombre} checked={valor === n} onChange={() => alCambiar(n)} />
          <span>
            <b>{CATALOGO_CALIDAD[n].nombre}</b>
            <small>{CATALOGO_CALIDAD[n].descripcion}</small>
            <small>Texto con IA: unos {usd(COSTOS[n])} por SCORM</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

const NOTA_COSTO = 'Es el costo estimado del texto (estructura, guion, pantallas, traducción y control). Más calidad cuesta más; nunca sube solo.';

/** En el kit: el nivel que heredan los cursos del cliente. */
export function NivelCalidadKit({ clienteId, kit, puedeEditar, alGuardar, alConflicto }: {
  clienteId: string; kit: Kit | null; puedeEditar: boolean; alGuardar: (k: Kit) => void; alConflicto: () => void;
}) {
  // Lo elegido y sin guardar; sin elección se muestra el del kit leído.
  const [elegido, setElegido] = useState<NivelCalidad | null>(null);
  const nivel = elegido ?? kit?.nivelCalidad ?? 'estandar';
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  if (!kit) {
    return (
      <div className="kit-bloque">
        <h3>Nivel de calidad</h3>
        <p className="sec">Guarda el kit antes de elegir el nivel de calidad de sus cursos.</p>
      </div>
    );
  }
  async function guardar() {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarNivelCalidad(clienteId, nivel, kit.version);
      alGuardar(k);
      setElegido(null);
      setAviso(`Nivel ${CATALOGO_CALIDAD[nivel].nombre} guardado: lo usan los cursos del cliente desde la próxima generación`);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar el nivel de calidad');
    }
    setGuardando(false);
  }
  return (
    <div className="kit-bloque" role="group" aria-label="Nivel de calidad del cliente">
      <h3>Nivel de calidad</h3>
      <p className="sec">Cuánto esfuerzo pone la IA en los cursos de este cliente. Cada curso puede pedir otro.</p>
      <SelectorNivelCalidad nombre="nivel-kit" valor={nivel} alCambiar={(n) => { if (n) setElegido(n); setAviso(''); }} deshabilitado={!puedeEditar || guardando} />
      <p className="sec">{NOTA_COSTO}</p>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota" role="status">{aviso}</div> : null}
      {puedeEditar ? (
        <div className="acciones-form">
          <button className="boton" type="button" disabled={guardando || nivel === kit.nivelCalidad} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar nivel'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** En el proyecto: el nivel del curso, propio o el del cliente. */
export function NivelCalidadProyecto({ proyecto, puedeEditar, alGuardar }: { proyecto: Proyecto; puedeEditar: boolean; alGuardar: (p: Proyecto) => void }) {
  // undefined: sin cambios (se muestra el del curso); null es una elección válida, «el del cliente».
  const [elegido, setElegido] = useState<NivelCalidad | null | undefined>(undefined);
  const nivel = elegido === undefined ? proyecto.nivelCalidad : elegido;
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  async function guardar() {
    setGuardando(true);
    setError('');
    try {
      const p = await api.editarProyecto(proyecto.id, { nivelCalidad: nivel });
      alGuardar(p);
      setElegido(undefined);
      setAviso(`Este curso se genera con el nivel ${CATALOGO_CALIDAD[p.nivelCalidadEfectivo].nombre} desde la próxima tarea`);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar el nivel de calidad');
    }
    setGuardando(false);
  }
  return (
    <section className="tarjeta kit-bloque" aria-label="Nivel de calidad del curso">
      <div className="kit-cabecera">
        <h2>Nivel de calidad</h2>
        <span className="chip">Se usa: {CATALOGO_CALIDAD[proyecto.nivelCalidadEfectivo].nombre}</span>
      </div>
      <SelectorNivelCalidad
        nombre="nivel-proyecto" valor={nivel} nivelCliente={proyecto.nivelCalidadCliente}
        alCambiar={(n) => { setElegido(n); setAviso(''); }} deshabilitado={!puedeEditar || guardando}
      />
      <p className="sec">{NOTA_COSTO} Lo ya generado no cambia; rehaz una etapa para aplicarlo.</p>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota" role="status">{aviso}</div> : null}
      {puedeEditar ? (
        <div className="acciones-form">
          <button className="boton" type="button" disabled={guardando || nivel === proyecto.nivelCalidad} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar nivel del curso'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
