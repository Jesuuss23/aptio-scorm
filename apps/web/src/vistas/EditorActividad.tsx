// HU-1814 (ADR-020, SUP-384) · Editar la actividad de una pantalla a mano: el quiz (enunciado, opciones, respuesta
// correcta y retroalimentación), verdadero o falso (afirmaciones) y la decisión (situaciones, opciones, consecuencias y
// puntaje). Se usa en el editor y en Revisión (también por el revisor del cliente si su cliente lo permite). Guardar
// valida antes de enviar; la pantalla vuelve a borrador.
import {
  type DatosDecision, type DatosDeslizar, type DatosQuiz, erroresActividad, idNuevo, LARGO_MAX_TEXTO_ACTIVIDAD, NOMBRE_ACTIVIDAD,
  type PreguntaActividad,
} from '@aptio/schema/actividad';
import type { PantallaDoc } from '@aptio/schema/revision';
import { useState } from 'react';
import { api, ErrorApi } from '../api';
import { actividadDe } from './actividad';

const LIMITES = { preguntas: [3, 15], opciones: [2, 6], afirmaciones: [4, 12] } as const;

export function EditorActividad({ cursoId, version, pantalla, alGuardar }: {
  cursoId: string;
  version: number;
  pantalla: PantallaDoc;
  alGuardar: (aviso: string) => void | Promise<void>;
}) {
  const actividad = actividadDe(pantalla);
  const [instruccion, setInstruccion] = useState(actividad?.interaccion.instruccion?.es ?? '');
  const [datos, setDatos] = useState<unknown>(() => structuredClone(actividad?.interaccion.datos ?? null));
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (!actividad) return null;
  const { tipo } = actividad;
  const sumativa = actividad.interaccion.modo === 'sumativa';

  const cambiar = (f: (d: never) => void) => {
    const d = structuredClone(datos) as never;
    f(d);
    setDatos(d);
  };

  async function guardar() {
    const conInstruccion = instruccion.trim() ? { es: instruccion.trim() } : actividad!.interaccion.instruccion ? { es: '' } : undefined;
    const errores = erroresActividad(tipo, datos, conInstruccion);
    if (errores.length) return setError(errores[0]!);
    setOcupado(true);
    setError('');
    try {
      await api.editarActividad(cursoId, pantalla.id, { version, bloqueId: actividad!.bloqueId, ...(conInstruccion ? { instruccion: conInstruccion } : {}), datos });
      await alGuardar('Actividad guardada: la pantalla vuelve a borrador para revisarla.');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar la actividad');
    } finally {
      setOcupado(false);
    }
  }

  const texto = (etiqueta: string, valor: string | undefined, alCambiar: (v: string) => void, filas = 2) => (
    <label className="campo">
      {etiqueta}
      <textarea rows={filas} maxLength={LARGO_MAX_TEXTO_ACTIVIDAD} value={valor ?? ''} onChange={(e) => alCambiar(e.target.value)} />
    </label>
  );

  return (
    <form className="tarjeta kit-bloque editor-actividad" aria-label="Actividad" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <h2>Actividad · {NOMBRE_ACTIVIDAD[tipo]}{sumativa ? ' (evaluación con nota)' : ''}</h2>
      <p className="sec">Corrige lo que verá el participante. Al guardar, la pantalla vuelve a borrador y el cambio queda registrado.</p>
      <label className="campo">
        Instrucción
        <input maxLength={LARGO_MAX_TEXTO_ACTIVIDAD} value={instruccion} onChange={(e) => setInstruccion(e.target.value)} />
      </label>

      {tipo === 'INT-05' ? (
        <>
          {(datos as DatosQuiz).preguntas.map((p, i) => (
            <fieldset key={p.id} className="grupo-actividad">
              <legend>Pregunta {i + 1}</legend>
              {texto('Enunciado', p.enunciado.es, (v) => cambiar((d: DatosQuiz) => { d.preguntas[i]!.enunciado = { ...d.preguntas[i]!.enunciado, es: v }; }))}
              <label className="casilla">
                <input type="checkbox" checked={Boolean(p.seleccionMultiple)} onChange={(e) => cambiar((d: DatosQuiz) => { d.preguntas[i]!.seleccionMultiple = e.target.checked; })} /> Varias respuestas correctas
              </label>
              <div role="group" aria-label={`Opciones de la pregunta ${i + 1}`} className="opciones-actividad">
                {p.opciones.map((o, j) => (
                  <div key={o.id} className="fila-opcion">
                    <input
                      type={p.seleccionMultiple ? 'checkbox' : 'radio'} name={`correcta-${p.id}`} checked={o.correcta} aria-label={`Opción ${j + 1} es correcta`}
                      onChange={(e) => cambiar((d: DatosQuiz) => {
                        const q = d.preguntas[i]!;
                        q.opciones.forEach((x, k) => { if (k === j) x.correcta = e.target.checked; else if (!q.seleccionMultiple) x.correcta = false; });
                      })}
                    />
                    {o.contenido.recursoId ? (
                      <span className="sec">Imagen: {o.contenido.alt?.es ?? 'sin descripción'}</span>
                    ) : (
                      <input aria-label={`Opción ${j + 1}`} maxLength={LARGO_MAX_TEXTO_ACTIVIDAD} value={o.contenido.texto?.es ?? ''}
                        onChange={(e) => cambiar((d: DatosQuiz) => { d.preguntas[i]!.opciones[j]!.contenido = { ...d.preguntas[i]!.opciones[j]!.contenido, texto: { ...d.preguntas[i]!.opciones[j]!.contenido.texto, es: e.target.value } }; })} />
                    )}
                    <button type="button" className="boton" disabled={p.opciones.length <= LIMITES.opciones[0]} aria-label={`Quitar la opción ${j + 1} de la pregunta ${i + 1}`}
                      onClick={() => cambiar((d: DatosQuiz) => { d.preguntas[i]!.opciones.splice(j, 1); })}>Quitar</button>
                  </div>
                ))}
                <button type="button" className="boton" disabled={p.opciones.length >= LIMITES.opciones[1]}
                  onClick={() => cambiar((d: DatosQuiz) => { const q = d.preguntas[i]!; q.opciones.push({ id: idNuevo('o', q.opciones.map((x) => x.id)), contenido: { texto: { es: '' } }, correcta: false }); })}>
                  Agregar opción
                </button>
              </div>
              {texto('Retroalimentación al acertar', p.retroalimentacion.correcta.es, (v) => cambiar((d: DatosQuiz) => { d.preguntas[i]!.retroalimentacion.correcta = { ...d.preguntas[i]!.retroalimentacion.correcta, es: v }; }))}
              {texto('Retroalimentación al fallar', p.retroalimentacion.incorrecta.es, (v) => cambiar((d: DatosQuiz) => { d.preguntas[i]!.retroalimentacion.incorrecta = { ...d.preguntas[i]!.retroalimentacion.incorrecta, es: v }; }))}
              <button type="button" className="boton" disabled={(datos as DatosQuiz).preguntas.length <= LIMITES.preguntas[0]}
                onClick={() => cambiar((d: DatosQuiz) => { d.preguntas.splice(i, 1); })}>Quitar la pregunta {i + 1}</button>
            </fieldset>
          ))}
          <button type="button" className="boton" disabled={(datos as DatosQuiz).preguntas.length >= LIMITES.preguntas[1]}
            onClick={() => cambiar((d: DatosQuiz) => {
              const nueva: PreguntaActividad = {
                id: idNuevo(`${pantalla.id}-q`, d.preguntas.map((x) => x.id)), enunciado: { es: '' },
                opciones: [{ id: 'o1', contenido: { texto: { es: '' } }, correcta: true }, { id: 'o2', contenido: { texto: { es: '' } }, correcta: false }],
                retroalimentacion: { correcta: { es: '' }, incorrecta: { es: '' } },
              };
              d.preguntas.push(nueva);
            })}>
            Agregar pregunta
          </button>
        </>
      ) : null}

      {tipo === 'INT-07' ? (
        <>
          {(datos as DatosDeslizar).afirmaciones.map((a, i) => (
            <fieldset key={a.id} className="grupo-actividad">
              <legend>Afirmación {i + 1}</legend>
              {texto('Afirmación', a.texto.es, (v) => cambiar((d: DatosDeslizar) => { d.afirmaciones[i]!.texto = { ...d.afirmaciones[i]!.texto, es: v }; }))}
              <div role="radiogroup" aria-label={`Respuesta de la afirmación ${i + 1}`} className="opciones-actividad">
                <label className="casilla"><input type="radio" name={`v-${a.id}`} checked={a.verdadera} onChange={() => cambiar((d: DatosDeslizar) => { d.afirmaciones[i]!.verdadera = true; })} /> Verdadera</label>
                <label className="casilla"><input type="radio" name={`v-${a.id}`} checked={!a.verdadera} onChange={() => cambiar((d: DatosDeslizar) => { d.afirmaciones[i]!.verdadera = false; })} /> Falsa</label>
              </div>
              {texto('Retroalimentación', a.retroalimentacion.es, (v) => cambiar((d: DatosDeslizar) => { d.afirmaciones[i]!.retroalimentacion = { ...d.afirmaciones[i]!.retroalimentacion, es: v }; }))}
              <button type="button" className="boton" disabled={(datos as DatosDeslizar).afirmaciones.length <= LIMITES.afirmaciones[0]}
                onClick={() => cambiar((d: DatosDeslizar) => { d.afirmaciones.splice(i, 1); })}>Quitar la afirmación {i + 1}</button>
            </fieldset>
          ))}
          <button type="button" className="boton" disabled={(datos as DatosDeslizar).afirmaciones.length >= LIMITES.afirmaciones[1]}
            onClick={() => cambiar((d: DatosDeslizar) => { d.afirmaciones.push({ id: idNuevo(`${pantalla.id}-a`, d.afirmaciones.map((x) => x.id)), texto: { es: '' }, verdadera: true, retroalimentacion: { es: '' } }); })}>
            Agregar afirmación
          </button>
        </>
      ) : null}

      {tipo === 'INT-08' ? (
        (datos as DatosDecision).nodos.map((n, i) => (
          <fieldset key={n.id} className="grupo-actividad">
            <legend>Situación {i + 1}</legend>
            {texto('Situación', n.situacion.es, (v) => cambiar((d: DatosDecision) => { d.nodos[i]!.situacion = { ...d.nodos[i]!.situacion, es: v }; }), 3)}
            {n.opciones.map((o, j) => (
              <fieldset key={o.id} className="grupo-actividad">
                <legend>Opción {j + 1} de la situación {i + 1}</legend>
                {texto('Lo que elige el participante', o.texto.es, (v) => cambiar((d: DatosDecision) => { d.nodos[i]!.opciones[j]!.texto = { ...d.nodos[i]!.opciones[j]!.texto, es: v }; }))}
                {texto('Consecuencia', o.consecuencia.es, (v) => cambiar((d: DatosDecision) => { d.nodos[i]!.opciones[j]!.consecuencia = { ...d.nodos[i]!.opciones[j]!.consecuencia, es: v }; }))}
                <label className="campo">
                  Puntaje (0 a 100)
                  <input type="number" min={0} max={100} value={o.puntaje}
                    onChange={(e) => cambiar((d: DatosDecision) => { d.nodos[i]!.opciones[j]!.puntaje = Math.max(0, Math.min(100, Number(e.target.value) || 0)); })} />
                </label>
              </fieldset>
            ))}
          </fieldset>
        ))
      ) : null}

      {error ? <div className="nota error" role="alert">{error}</div> : null}
      <div className="acciones-form">
        <button className="boton primario" type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar la actividad'}</button>
        <button className="boton" type="button" disabled={ocupado} onClick={() => { setDatos(structuredClone(actividad.interaccion.datos)); setInstruccion(actividad.interaccion.instruccion?.es ?? ''); setError(''); }}>
          Descartar cambios
        </button>
      </div>
    </form>
  );
}
