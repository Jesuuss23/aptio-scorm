// HU-1814 (ADR-020, SUP-384) · Editar la actividad de una pantalla a mano: el quiz (enunciado, opciones, respuesta
// correcta y retroalimentación), verdadero o falso (afirmaciones) y la decisión (situaciones, opciones, consecuencias y
// puntaje) y el diálogo con el personaje (HU-1829: lo que dice, las respuestas, sus reacciones y gestos; una decisión en
// una pantalla con personaje se convierte en diálogo). Se usa en el editor y en Revisión (también por el revisor del
// cliente si su cliente lo permite). Guardar valida antes de enviar; la pantalla vuelve a borrador.
// ADR-029 · La sopa de letras (INT-10): palabras con pista opcional. Una actividad formativa se cambia por una sopa (la IA
// no la propone); una evaluación con nota, no.
// SUP-475 · Ordenar pasos (INT-03) y tarjetas (INT-04); unas tarjetas se cambian por ordenar pasos con sus mismos textos.
import {
  CANTIDAD_PASOS, CANTIDAD_TARJETAS, type DatosDecision, type DatosDeslizar, type DatosDialogo, type DatosOrdenarPasos, type DatosQuiz, type DatosSopa, type DatosTarjetas, decisionADialogo, erroresActividad, idNuevo, LARGO_MAX_TEXTO_ACTIVIDAD,
  NOMBRE_ACTIVIDAD, type PreguntaActividad, sopaNueva, tarjetasAPasos, type TipoActividadEditable,
} from '@aptio/schema/actividad';
import { LETRAS_SOPA, PALABRAS_SOPA } from '@aptio/schema/sopa';
import { GESTOS_CATALOGO, NOMBRE_GESTO } from '@aptio/schema/gestos';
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
  // HU-1829 · La decisión convertida en diálogo (o, ADR-029, la actividad cambiada por una sopa) se guarda con su tipo nuevo.
  const [convertida, setConvertida] = useState<'INT-03' | 'INT-09' | 'INT-10' | null>(null);
  if (!actividad) return null;
  const tipo: TipoActividadEditable = convertida ?? actividad.tipo;
  const sumativa = actividad.interaccion.modo === 'sumativa';
  const personajes = (pantalla.bloques as { id: string; tipo: string; nombre?: string }[]).filter((b) => b.tipo === 'personaje');
  const nombre = (datos as DatosDialogo | null)?.nombre || 'el personaje';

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
      await api.editarActividad(cursoId, pantalla.id, { version, bloqueId: actividad!.bloqueId, ...(conInstruccion ? { instruccion: conInstruccion } : {}), ...(convertida ? { tipo: convertida } : {}), datos });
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
  const gesto = (etiqueta: string, valor: string | undefined, alCambiar: (v: string | undefined) => void) => (
    <label className="campo">
      {etiqueta}
      <select value={valor ?? ''} onChange={(e) => alCambiar(e.target.value || undefined)}>
        <option value="">Automático</option>
        {GESTOS_CATALOGO.map((g) => <option key={g} value={g}>{NOMBRE_GESTO[g]}</option>)}
      </select>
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

      {tipo === 'INT-03' ? (
        <>
          {convertida === 'INT-03' ? <p className="nota" role="status">Cambiada por ordenar pasos: revisa que estén en el orden correcto y guarda. La pantalla quedará con el título, el personaje y la actividad. Para volver a las tarjetas, descarta los cambios.</p> : null}
          <p className="sec">Escribe los pasos en su orden correcto: el participante los ve mezclados y los arrastra a su lugar.</p>
          {(datos as DatosOrdenarPasos).pasos.map((p, i, todos) => {
            const mover = (a: number) => cambiar((d: DatosOrdenarPasos) => { d.pasos.splice(a, 0, ...d.pasos.splice(i, 1)); });
            return (
              <div key={p.id} role="group" aria-label={`Paso ${i + 1}`} className="fila-opcion">
                <span aria-hidden="true">{i + 1}.</span>
                {p.contenido.recursoId ? <span className="sec">Imagen: {p.contenido.alt?.es ?? 'sin descripción'}</span> : (
                  <input aria-label={`Texto del paso ${i + 1}`} maxLength={LARGO_MAX_TEXTO_ACTIVIDAD} value={p.contenido.texto?.es ?? ''}
                    onChange={(e) => cambiar((d: DatosOrdenarPasos) => { d.pasos[i]!.contenido.texto = { ...d.pasos[i]!.contenido.texto, es: e.target.value }; })} />
                )}
                <button type="button" className="boton" disabled={i === 0} aria-label={`Subir el paso ${i + 1}`} onClick={() => mover(i - 1)}>↑</button>
                <button type="button" className="boton" disabled={i === todos.length - 1} aria-label={`Bajar el paso ${i + 1}`} onClick={() => mover(i + 1)}>↓</button>
                <button type="button" className="boton" disabled={todos.length <= CANTIDAD_PASOS.minimo} aria-label={`Quitar el paso ${i + 1}`}
                  onClick={() => cambiar((d: DatosOrdenarPasos) => { d.pasos.splice(i, 1); })}>Quitar</button>
              </div>
            );
          })}
          <button type="button" className="boton" disabled={(datos as DatosOrdenarPasos).pasos.length >= CANTIDAD_PASOS.maximo}
            onClick={() => cambiar((d: DatosOrdenarPasos) => { d.pasos.push({ id: idNuevo(`${pantalla.id}-s`, d.pasos.map((x) => x.id)), contenido: { texto: { es: '' } } }); })}>
            Agregar paso
          </button>
        </>
      ) : null}

      {tipo === 'INT-04' ? (
        <>
          {(datos as DatosTarjetas).tarjetas.length >= CANTIDAD_PASOS.minimo ? (
            <div className="nota">
              <p>Las tarjetas se voltean con un clic. Si el participante debe poner estos textos en orden, cámbialas por ordenar pasos.</p>
              <button type="button" className="boton" onClick={() => { setDatos(tarjetasAPasos(datos as DatosTarjetas)); setConvertida('INT-03'); setInstruccion('Arrastra los pasos al orden correcto, del primero al último.'); setError(''); }}>
                Cambiar por ordenar pasos
              </button>
            </div>
          ) : null}
          {(datos as DatosTarjetas).tarjetas.map((t, i) => (
            <fieldset key={t.id} className="grupo-actividad">
              <legend>Tarjeta {i + 1}</legend>
              {(['frente', 'reverso'] as const).map((lado) => (t[lado].recursoId
                ? <p key={lado} className="sec">Imagen: {t[lado].alt?.es ?? 'sin descripción'}</p>
                : <div key={lado}>{texto(lado === 'frente' ? 'Frente' : 'Reverso', t[lado].texto?.es, (v) => cambiar((d: DatosTarjetas) => { d.tarjetas[i]![lado].texto = { ...d.tarjetas[i]![lado].texto, es: v }; }))}</div>))}
              <button type="button" className="boton" disabled={(datos as DatosTarjetas).tarjetas.length <= CANTIDAD_TARJETAS.minimo}
                onClick={() => cambiar((d: DatosTarjetas) => { d.tarjetas.splice(i, 1); })}>Quitar la tarjeta {i + 1}</button>
            </fieldset>
          ))}
          <button type="button" className="boton" disabled={(datos as DatosTarjetas).tarjetas.length >= CANTIDAD_TARJETAS.maximo}
            onClick={() => cambiar((d: DatosTarjetas) => { d.tarjetas.push({ id: idNuevo(`${pantalla.id}-t`, d.tarjetas.map((x) => x.id)), frente: { texto: { es: '' } }, reverso: { texto: { es: '' } } }); })}>
            Agregar tarjeta
          </button>
        </>
      ) : null}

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

      {tipo === 'INT-08' && personajes.length && !sumativa ? (
        <div className="nota">
          <p>La pantalla tiene un personaje: la decisión puede ser una conversación con él, con sus reacciones y gestos.</p>
          <button type="button" className="boton" onClick={() => { setDatos(decisionADialogo(datos as DatosDecision, personajes[0]!.id)); setConvertida('INT-09'); setError(''); }}>
            Convertir en diálogo
          </button>
        </div>
      ) : null}

      {tipo === 'INT-09' ? (
        <>
          {convertida === 'INT-09' ? <p className="nota" role="status">Convertida en diálogo: guarda para aplicarlo o descarta los cambios para volver a la decisión.</p> : null}
          {(datos as DatosDialogo).nodos.map((n, i) => (
            <fieldset key={n.id} className="grupo-actividad">
              <legend>Turno {i + 1}</legend>
              {texto(`Lo que dice ${nombre}`, n.dice.es, (v) => cambiar((d: DatosDialogo) => { d.nodos[i]!.dice = { ...d.nodos[i]!.dice, es: v }; }), 3)}
              {gesto(`Gesto al decirlo`, n.gesto, (v) => cambiar((d: DatosDialogo) => { if (v) d.nodos[i]!.gesto = v; else delete d.nodos[i]!.gesto; }))}
              {n.respuestas.map((r, j) => (
                <fieldset key={r.id} className="grupo-actividad">
                  <legend>Respuesta {j + 1} del turno {i + 1}</legend>
                  {texto('Lo que responde el participante', r.texto.es, (v) => cambiar((d: DatosDialogo) => { d.nodos[i]!.respuestas[j]!.texto = { ...d.nodos[i]!.respuestas[j]!.texto, es: v }; }))}
                  {texto(`Cómo reacciona ${nombre}`, r.reaccion.es, (v) => cambiar((d: DatosDialogo) => { d.nodos[i]!.respuestas[j]!.reaccion = { ...d.nodos[i]!.respuestas[j]!.reaccion, es: v }; }))}
                  {gesto('Gesto de la reacción', r.gesto, (v) => cambiar((d: DatosDialogo) => { if (v) d.nodos[i]!.respuestas[j]!.gesto = v; else delete d.nodos[i]!.respuestas[j]!.gesto; }))}
                  <label className="campo">
                    Puntaje (0 a 100)
                    <input type="number" min={0} max={100} value={r.puntaje}
                      onChange={(e) => cambiar((d: DatosDialogo) => { d.nodos[i]!.respuestas[j]!.puntaje = Math.max(0, Math.min(100, Number(e.target.value) || 0)); })} />
                  </label>
                </fieldset>
              ))}
            </fieldset>
          ))}
        </>
      ) : null}

      {tipo === 'INT-10' ? (
        <>
          {convertida === 'INT-10' ? <p className="nota" role="status">Cambiada por una sopa de letras: escribe las palabras y guarda para aplicarlo, o descarta los cambios para volver a la actividad anterior.</p> : null}
          <p className="sec">De {PALABRAS_SOPA.minimo} a {PALABRAS_SOPA.maximo} palabras, cada una de {LETRAS_SOPA.minimo} a {LETRAS_SOPA.maximo} letras y sin espacios. Con pista, el participante ve la pista y busca la palabra.</p>
          {(datos as DatosSopa).palabras.map((p, i) => (
            <fieldset key={p.id} className="grupo-actividad">
              <legend>Palabra {i + 1}</legend>
              <label className="campo">
                Palabra
                <input maxLength={LETRAS_SOPA.maximo + 4} value={p.texto.es ?? ''} onChange={(e) => cambiar((d: DatosSopa) => { d.palabras[i]!.texto = { ...d.palabras[i]!.texto, es: e.target.value }; })} />
              </label>
              {texto('Pista (opcional)', p.pista?.es, (v) => cambiar((d: DatosSopa) => { if (v) d.palabras[i]!.pista = { ...d.palabras[i]!.pista, es: v }; else delete d.palabras[i]!.pista; }), 1)}
              <button type="button" className="boton" disabled={(datos as DatosSopa).palabras.length <= PALABRAS_SOPA.minimo}
                onClick={() => cambiar((d: DatosSopa) => { d.palabras.splice(i, 1); })}>Quitar la palabra {i + 1}</button>
            </fieldset>
          ))}
          <button type="button" className="boton" disabled={(datos as DatosSopa).palabras.length >= PALABRAS_SOPA.maximo}
            onClick={() => cambiar((d: DatosSopa) => { d.palabras.push({ id: idNuevo(`${pantalla.id}-w`, d.palabras.map((x) => x.id)), texto: { es: '' } }); })}>
            Agregar palabra
          </button>
        </>
      ) : null}

      {!sumativa && !convertida && tipo !== 'INT-10' ? (
        <div className="nota">
          <p>¿Prefieres que practique con una sopa de letras? Cambia esta actividad por una y escribe sus palabras.</p>
          <button type="button" className="boton" onClick={() => { setDatos(sopaNueva(pantalla.id)); setConvertida('INT-10'); setInstruccion('Encuentra las palabras en la sopa de letras.'); setError(''); }}>
            Cambiar por una sopa de letras
          </button>
        </div>
      ) : null}

      {error ? <div className="nota error" role="alert">{error}</div> : null}
      <div className="acciones-form">
        <button className="boton primario" type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar la actividad'}</button>
        <button className="boton" type="button" disabled={ocupado} onClick={() => { setDatos(structuredClone(actividad.interaccion.datos)); setConvertida(null); setInstruccion(actividad.interaccion.instruccion?.es ?? ''); setError(''); }}>
          Descartar cambios
        </button>
      </div>
    </form>
  );
}
