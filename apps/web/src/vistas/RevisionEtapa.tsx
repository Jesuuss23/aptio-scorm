// ADR-017 · Revisión humana al terminar cada etapa: la generación no sigue hasta que una persona aprueba. En las etapas
// 1 a 3 también puede pedir que se rehaga con indicaciones (conservar, quitar, agregar o ampliar, contenido adicional y
// un comentario). Las contradicciones exactas (lo mismo en Conservar y en Quitar) se avisan antes de enviar. Después de
// rehacer, la IA revisora (IA-21, fase 2) informa si se cumplió cada indicación; sus mejoras se pueden pedir en otra ronda.
// Fase 3: en las etapas 1 a 3 los textos de la propuesta se corrigen a mano al aprobar, sin otra ronda de IA.
import {
  type CampoEditable, camposEditables, CAMPOS_INDICACIONES, type EdicionEtapa, type CampoIndicaciones, contradiccionesIndicaciones, type Etapa, erroresIndicaciones, type IndicacionEtapa,
  type EstadoCumplimiento, type IndicacionesEtapa, LARGO_MAX_COMENTARIO, LARGO_MAX_INDICACION, MAX_INDICACIONES_POR_CAMPO, MAX_RONDAS_REHACER,
  NOMBRE_CAMPO_INDICACIONES, NOMBRE_CONTRADICCION, NOMBRE_CUMPLIMIENTO, NOMBRE_ETAPA, NOMBRE_RECOMENDACION, normalizarIndicaciones,
  type RecomendacionVerificacion, type VerificacionEtapa,
} from '@aptio/schema/generacion';
import { useEffect, useState } from 'react';
import { type IlustracionesCurso, imagenesPrevistas } from '@aptio/schema/ilustraciones';
import { NOMBRE_KLING, type ModeloKling } from '@aptio/schema/avatar-hablado';
import { usd } from '../formato';
import { api, type ClipsPersonaje, ErrorApi, type GastoImagenes, type Generacion, type RevisionEtapa as Ronda } from '../api';
import { DecisionesImagenesForm, GastoPrevisto } from './DecisionesImagenes';

/** Qué se escribe en cada grupo; la referencia apunta a un elemento de la propuesta (p04, obj-2, t05). */
const AYUDA: Record<CampoIndicaciones, string> = {
  conservar: 'Lo que está bien y no debe cambiar.',
  quitar: 'Lo que sobra o no aplica.',
  agregar: 'Lo que falta o hay que desarrollar más.',
  contenidoAdicional: 'Datos, ejemplos o fuentes que la IA debe usar.',
};

type Filas = Record<CampoIndicaciones, IndicacionEtapa[]>;
const vacias = (): Filas => ({ conservar: [], quitar: [], agregar: [], contenidoAdicional: [] });

function resumenRonda(r: Ronda): string {
  if (r.decision === 'APROBADA') {
    const n = r.ediciones?.length ?? 0;
    return n ? `Aprobada · ${n} ${n === 1 ? 'texto corregido' : 'textos corregidos'}` : 'Aprobada';
  }
  const i = r.indicaciones ?? {};
  const partes = CAMPOS_INDICACIONES.flatMap((c) => (i[c]?.length ? [`${NOMBRE_CAMPO_INDICACIONES[c]}: ${i[c]!.length}`] : []));
  if (i.comentario) partes.push('con comentario');
  return `Rehacer${partes.length ? ` · ${partes.join(' · ')}` : ''}`;
}

const CHIP_CUMPLIMIENTO: Record<EstadoCumplimiento, string> = { cumplida: 'validado', parcial: 'aviso', no_cumplida: 'error', sin_dato: '' };
const CHIP_RECOMENDACION: Record<RecomendacionVerificacion, string> = { aprobar: 'validado', revisar: 'aviso', rehacer: 'error' };

/** Informe de la IA revisora sobre la última ronda de «rehacer». Informa: la persona decide. */
function InformeVerificacion({ v, alPedirMejoras }: { v: VerificacionEtapa; alPedirMejoras?: () => void }) {
  if (v.estado === 'error') {
    return (
      <section className="informe-revisora" aria-label="Informe de la IA revisora">
        <h4>Informe de la IA revisora</h4>
        <div className="nota aviso" role="status">{v.mensaje}. Revisa la propuesta tú mismo; puedes aprobarla o pedir otra ronda.</div>
      </section>
    );
  }
  const nombreCampo = (c: string) => (c === 'comentario' ? 'Comentario' : NOMBRE_CAMPO_INDICACIONES[c as CampoIndicaciones]);
  return (
    <section className="informe-revisora" aria-label="Informe de la IA revisora">
      <div className="fila-chips">
        <h4>Informe de la IA revisora</h4>
        <span className={`chip ${CHIP_RECOMENDACION[v.recomendacion]}`}>{NOMBRE_RECOMENDACION[v.recomendacion]}</span>
      </div>
      <p>{v.resumen}</p>
      <ol className="cumplimiento" aria-label="Cumplimiento de tus indicaciones">
        {v.indicaciones.map((x) => (
          <li key={x.numero}>
            <div className="fila-chips">
              <span className={`chip ${CHIP_CUMPLIMIENTO[x.estado]}`}>{NOMBRE_CUMPLIMIENTO[x.estado]}</span>
              <b>{nombreCampo(x.campo)}{x.ref ? ` [${x.ref}]` : ''}:</b> <span>{x.texto}</span>
            </div>
            <span className="sec">{x.explicacion}</span>
          </li>
        ))}
      </ol>
      {v.contradicciones.length ? (
        <div>
          <h5>Contradicciones</h5>
          <ul aria-label="Contradicciones">
            {v.contradicciones.map((c, n) => (
              <li key={n}><b>{NOMBRE_CONTRADICCION[c.tipo]}:</b> {c.descripcion}{c.numero ? <span className="sec"> (indicación {c.numero})</span> : null}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {v.mejoras.length ? (
        <div>
          <h5>Se podría mejorar</h5>
          <ul aria-label="Mejoras sugeridas">
            {v.mejoras.map((m, n) => <li key={n}>{m.ref ? <span className="chip">{m.ref}</span> : null} {m.descripcion}</li>)}
          </ul>
          {alPedirMejoras ? <button className="boton" type="button" onClick={alPedirMejoras}>Pedir estas mejoras en otra ronda</button> : null}
        </div>
      ) : null}
      <p className="sec">La IA revisora informa; tú decides si apruebas o pides otra ronda.</p>
    </section>
  );
}

/** ADR-017 · fase 3: cómo se aplican las indicaciones en las etapas que no se rehacen enteras. */
const AYUDA_ETAPA: Partial<Record<Etapa, string>> = {
  PANTALLAS: 'Si en Elemento citas pantallas (p04), solo se rehacen esas. Una indicación sin pantalla o el comentario general rehacen todas, menos las que pongas en Conservar.',
  CONTROL_CALIDAD: 'Por ejemplo: «no marques el tuteo, es el estilo del cliente» o «revisa con más cuidado las cifras de la pantalla p07».',
};

/** ADR-027 · En la voz en español con el personaje del cliente en video: los clips que se piden al aprobar y su costo. */
function ClipsPrevistos({ clips }: { clips: ClipsPersonaje }) {
  const n = clips.pendientes;
  const modelo = NOMBRE_KLING[clips.modelo as ModeloKling] ?? clips.modelo;
  return (
    <div className="nota aviso" role="note" aria-label="Clips del personaje del cliente">
      Al aprobar la voz se {n === 1 ? 'pide 1 clip' : `piden ${n} clips`} del personaje del cliente en video, uno por pantalla narrada: unos{' '}
      <b className="num">{usd(clips.costoEstimadoUsd)}</b> con {modelo}. Si todavía no quieres hacerlos, cambia el kit a «Narrador animado» antes de aprobar.
    </div>
  );
}

export function RevisionEtapa({ generacionId, proyectoId, etapa, puedeDecidir, alDecidir }: {
  generacionId: string;
  /** HU-1807 · Para ofrecer la biblioteca del cliente en Ilustraciones. */
  proyectoId?: string;
  etapa: Etapa;
  /** Quien puede generar decide; los demás ven que la etapa espera revisión. */
  puedeDecidir: boolean;
  alDecidir: (g: Generacion) => void;
}) {
  const [revisiones, setRevisiones] = useState<Ronda[]>([]);
  const [admite, setAdmite] = useState(false);
  const [pidiendo, setPidiendo] = useState(false);
  const [filas, setFilas] = useState<Filas>(vacias);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [admiteEdicion, setAdmiteEdicion] = useState(false);
  const [datos, setDatos] = useState<unknown>(null);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [gasto, setGasto] = useState<GastoImagenes | null>(null);
  const [clips, setClips] = useState<ClipsPersonaje | null>(null);

  useEffect(() => {
    api.etapaGeneracion(generacionId, etapa).then((e) => {
      setRevisiones(e.revisiones ?? []);
      setAdmite(Boolean(e.admiteIndicaciones));
      setAdmiteEdicion(Boolean(e.admiteEdicion));
      setDatos(e.datos);
      setGasto(e.gastoImagenes ?? null);
      setClips(e.clipsPersonaje ?? null);
    }, () => undefined);
  }, [generacionId, etapa]);

  const rehechas = revisiones.filter((r) => r.decision === 'REHACER').length;
  const quedan = MAX_RONDAS_REHACER - rehechas;
  const ultima = revisiones.at(-1);
  const informe = ultima?.decision === 'REHACER' ? ultima.verificacion ?? null : null;
  const indicaciones: IndicacionesEtapa = normalizarIndicaciones({ ...filas, comentario });
  const choques = contradiccionesIndicaciones(indicaciones);
  const campos: CampoEditable[] = admiteEdicion ? camposEditables(etapa, datos) : [];
  // HU-1805 · En Ilustraciones, aprobar la muestra dibuja el lote; rehacerla dibuja otra muestra sin cobrar el lote.
  const muestra = etapa === 'ILUSTRACIONES' && (datos as { fase?: string } | null)?.fase === 'muestra';
  // HU-1807 · En el lote, cada imagen se decide por separado.
  const lote = etapa === 'ILUSTRACIONES' && (datos as { fase?: string } | null)?.fase === 'lote' ? (datos as IlustracionesCurso) : null;
  const clave = (c: { id: string; campo: string }) => `${c.id}|${c.campo}`;
  const ediciones: EdicionEtapa[] = campos.flatMap((c) => {
    const v = textos[clave(c)];
    return v !== undefined && v.trim() !== c.valor.trim() ? [{ id: c.id, campo: c.campo, valor: v.trim() }] : [];
  });
  const grupos = [...new Set(campos.map((c) => c.grupo))];

  async function decidir(hacer: () => Promise<Generacion>, mensajeError: string) {
    setOcupado(true);
    setError('');
    try {
      alDecidir(await hacer());
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : mensajeError);
    } finally {
      setOcupado(false);
    }
  }

  function rehacer() {
    const errores = erroresIndicaciones(indicaciones);
    if (errores.length) return setError(errores[0]!);
    if (choques.length) return setError(`Las indicaciones se contradicen: ${choques.join('; ')}`);
    void decidir(() => api.rehacerEtapa(generacionId, etapa, indicaciones), 'No se pudo pedir que se rehaga');
  }

  const cambiar = (campo: CampoIndicaciones, n: number, cambio: Partial<IndicacionEtapa>) =>
    setFilas({ ...filas, [campo]: filas[campo].map((x, i) => (i === n ? { ...x, ...cambio } : x)) });

  return (
    <section className="revision-etapa" aria-label={`Revisión de ${NOMBRE_ETAPA[etapa]}`}>
      <h3>Tu revisión</h3>
      <p className="sec">
        La generación sigue cuando apruebes esta etapa.{admite ? ' Si algo no te convence, pide que se rehaga con tus indicaciones.' : ' En esta etapa por ahora solo se aprueba; los ajustes se hacen después en su vista o en el editor.'}
      </p>
      {admite && AYUDA_ETAPA[etapa] ? <p className="sec">{AYUDA_ETAPA[etapa]}</p> : null}
      {revisiones.length ? (
        <ol className="rondas-revision" aria-label="Rondas de revisión">
          {revisiones.map((r) => (
            <li key={r.ronda}><span className="num">Ronda {r.ronda}</span> · {resumenRonda(r)}{r.autor ? ` · ${r.autor}` : ''}</li>
          ))}
        </ol>
      ) : null}
      {informe ? (
        <InformeVerificacion v={informe} alPedirMejoras={puedeDecidir && admite && quedan > 0 && informe.estado === 'lista' && informe.mejoras.length ? () => {
          setPidiendo(true);
          setFilas({ ...filas, agregar: [...filas.agregar, ...informe.mejoras.map((m) => ({ ...(m.ref ? { ref: m.ref } : {}), texto: m.descripcion }))].slice(0, MAX_INDICACIONES_POR_CAMPO) });
        } : undefined} />
      ) : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {puedeDecidir ? (
        <>
          {corrigiendo ? null : <div className="acciones-form">
            <button className={pidiendo ? 'boton' : 'boton primario'} type="button" disabled={ocupado} onClick={() => void decidir(() => api.aprobarEtapa(generacionId, etapa), 'No se pudo aprobar')}>
              {muestra ? 'Aprobar la muestra y dibujar el resto' : clips ? `Aprobar y hacer ${clips.pendientes} ${clips.pendientes === 1 ? 'clip' : 'clips'}` : 'Aprobar y continuar'}
            </button>
            {admite && !pidiendo ? (
              <button className="boton" type="button" disabled={ocupado || quedan <= 0} onClick={() => setPidiendo(true)}>{muestra ? 'Rehacer la muestra con indicaciones' : 'Rehacer con indicaciones'}</button>
            ) : null}
            {campos.length && !pidiendo ? (
              <button className="boton" type="button" disabled={ocupado} onClick={() => setCorrigiendo(true)}>Corregir textos y aprobar</button>
            ) : null}
            {admite ? <span className="sec">{quedan > 0 ? `Puedes rehacerla ${quedan} ${quedan === 1 ? 'vez más' : 'veces más'}.` : 'Ya no quedan rondas: apruébala y ajústala a mano.'}</span> : null}
          </div>}
          {clips && !pidiendo && !corrigiendo ? <ClipsPrevistos clips={clips} /> : null}
          {muestra && !pidiendo ? <GastoPrevisto imagenes={imagenesPrevistas(datos as IlustracionesCurso)} gasto={gasto} /> : null}
          {lote && lote.imagenes.length && !pidiendo && !corrigiendo ? (
            <DecisionesImagenesForm generacionId={generacionId} {...(proyectoId ? { proyectoId } : {})} datos={lote} gasto={gasto} alDecidir={alDecidir} />
          ) : null}
          {corrigiendo ? (
            <form className="correcciones-etapa" aria-label="Correcciones antes de aprobar"
              onSubmit={(ev) => { ev.preventDefault(); void decidir(() => api.aprobarEtapa(generacionId, etapa, ediciones), 'No se pudo aprobar'); }}>
              <p className="sec">Corrige los textos y aprueba: las etapas siguientes usan la versión corregida{etapa === 'PANTALLAS' ? ', y el curso guarda una versión nueva con los cambios' : ''}. Para quitar, agregar o reordenar elementos, mejor rehaz la etapa con indicaciones.{etapa === 'PANTALLAS' ? ' La actividad se corrige en el editor.' : ''}</p>
              {grupos.map((grupo) => {
                const delGrupo = campos.filter((c) => c.grupo === grupo);
                const cambiados = delGrupo.filter((c) => ediciones.some((e) => clave(e) === clave(c))).length;
                return (
                  <details key={grupo} className="grupo-correcciones">
                    <summary>{grupo}{cambiados ? ` · ${cambiados} ${cambiados === 1 ? 'cambio' : 'cambios'}` : ''}</summary>
                    {delGrupo.map((c) => {
                      const valor = textos[clave(c)] ?? c.valor;
                      const cambiar = (v: string) => setTextos({ ...textos, [clave(c)]: v });
                      return (
                        <label key={clave(c)} className="campo">
                          {c.etiqueta}
                          {c.multilinea
                            ? <textarea rows={c.largoMax > 2000 ? 8 : 3} value={valor} maxLength={c.largoMax} required={!c.opcional} onChange={(ev) => cambiar(ev.target.value)} />
                            : <input value={valor} maxLength={c.largoMax} required={!c.opcional} onChange={(ev) => cambiar(ev.target.value)} />}
                        </label>
                      );
                    })}
                  </details>
                );
              })}
              <div className="acciones-form">
                <button className="boton primario" type="submit" disabled={ocupado}>
                  {ediciones.length ? `Aprobar con ${ediciones.length} ${ediciones.length === 1 ? 'cambio' : 'cambios'}` : 'Aprobar sin cambios'}
                </button>
                <button className="boton" type="button" disabled={ocupado} onClick={() => { setCorrigiendo(false); setTextos({}); setError(''); }}>Descartar cambios</button>
              </div>
            </form>
          ) : null}
          {admite && pidiendo ? (
            <form className="indicaciones-etapa" aria-label="Indicaciones para rehacer" onSubmit={(ev) => { ev.preventDefault(); rehacer(); }}>
              {CAMPOS_INDICACIONES.map((campo) => (
                <fieldset key={campo} className="grupo-indicaciones">
                  <legend>{NOMBRE_CAMPO_INDICACIONES[campo]}</legend>
                  <p className="sec">{AYUDA[campo]}</p>
                  {filas[campo].map((x, n) => (
                    <div key={n} className="fila-indicacion">
                      <label className="campo">
                        Elemento (opcional)
                        <input value={x.ref ?? ''} maxLength={60} placeholder="p04" onChange={(ev) => cambiar(campo, n, { ref: ev.target.value })}
                          aria-label={`${NOMBRE_CAMPO_INDICACIONES[campo]} ${n + 1}: elemento`} />
                      </label>
                      <label className="campo">
                        Indicación
                        <textarea rows={2} value={x.texto} maxLength={LARGO_MAX_INDICACION} onChange={(ev) => cambiar(campo, n, { texto: ev.target.value })}
                          aria-label={`${NOMBRE_CAMPO_INDICACIONES[campo]} ${n + 1}: indicación`} />
                      </label>
                      <button className="boton" type="button" aria-label={`Quitar ${NOMBRE_CAMPO_INDICACIONES[campo]} ${n + 1}`}
                        onClick={() => setFilas({ ...filas, [campo]: filas[campo].filter((_, i) => i !== n) })}>Quitar</button>
                    </div>
                  ))}
                  <button className="boton" type="button" disabled={filas[campo].length >= MAX_INDICACIONES_POR_CAMPO} aria-label={`Añadir indicación a ${NOMBRE_CAMPO_INDICACIONES[campo]}`}
                    onClick={() => setFilas({ ...filas, [campo]: [...filas[campo], { texto: '' }] })}>
                    Añadir indicación
                  </button>
                </fieldset>
              ))}
              <label className="campo">
                Comentario general
                <textarea rows={3} value={comentario} maxLength={LARGO_MAX_COMENTARIO} onChange={(ev) => setComentario(ev.target.value)} />
              </label>
              {choques.length ? (
                <div className="nota aviso" role="status">Las indicaciones se contradicen: {choques.join('; ')}. Corrígelas antes de enviar.</div>
              ) : null}
              <div className="acciones-form">
                <button className="boton primario" type="submit" disabled={ocupado || choques.length > 0}>Rehacer con estas indicaciones</button>
                <button className="boton" type="button" disabled={ocupado} onClick={() => { setPidiendo(false); setFilas(vacias()); setComentario(''); setError(''); }}>Descartar</button>
              </div>
            </form>
          ) : null}
        </>
      ) : <p className="sec">Espera a que el equipo de producción la apruebe.</p>}
    </section>
  );
}
