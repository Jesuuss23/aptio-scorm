// HU-1901 · «Video corto para redes» en Entrega (IA-24, ADR-023): la IA propone el guion de un video de 30 a 90 s (el
// gancho, las pantallas del curso en el orden del video con un rótulo cada una y el cierre); el equipo lo ajusta aquí
// (textos, orden, quitar o agregar pantallas) y lo exporta en uno o varios formatos. Cada formato es una exportación del
// historial. Las reglas (duración, pantallas que pueden ir) son las mismas que valida la API: `@aptio/schema/video-corto`.
// HU-1902 · Antes de pedir el guion se elige la plantilla (dato impactante, mito o realidad, paso a paso, pregunta o
// caso); el guion la guarda y sus reglas se comprueban aquí y al exportar.
// ADR-027 fase 4 · La plantilla «Historia» y el llamado a la acción (texto, enlace y dónde va: después del gancho, en
// medio o al final), que el video graba como una tarjeta más.
// ADR-027 fase 4, entrega 2 · Con «Historia», la voz del video: la del curso (sin costo) o la historia narrada con voz
// nueva (la narración de cada pantalla la propone la IA y se edita aquí); el costo se ve y se confirma antes de exportar.
// Entrega 3 · Cada pantalla dice qué se verá: el clip del personaje, la ilustración en grande o la pantalla del curso.
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import {
  DURACIONES_OBJETIVO, duracionEscena, EXPLICA_PLANTILLA, NOMBRE_PLANTILLA, type PlantillaCorto, PLANTILLAS, duracionGuion, erroresGuionCorto, formatoSegundos, type GuionCorto, LARGO, NOMBRE_POSICION_LLAMADO, NOMBRE_RELACION, NOMBRE_VOZ_CORTO, POSICIONES_LLAMADO, costoNarracionHistoria, VOCES_CORTO, escenaCorto, NOMBRE_ESCENA_CORTO, pantallasElegibles, type Relacion, RELACIONES,
} from '@aptio/schema/video-corto';
import { useEffect, useMemo, useState } from 'react';
import { api, type Curso, ErrorApi, type Exportacion, type Propuesta } from '../api';
import { ElegirMusica } from './ElegirMusica';
import type { TonoMusica } from '@aptio/schema/biblioteca-audio';

const CADA_MS = 1500;
const LIMITE_MS = 3 * 60_000;

/** La última propuesta de guion pendiente del curso. */
const guionDe = (lista: Propuesta[]) => lista.find((p) => p.tipo === 'video-corto' && p.estado === 'PENDIENTE' && p.videoCorto) ?? null;

export function VideoCorto({ curso, puedeExportar, alPedir }: { curso: Curso; puedeExportar: boolean; alPedir: (e: Exportacion) => void }) {
  const doc = curso.documento as unknown as CursoDoc;
  const idioma = (curso.documento.idiomas as string[] | undefined)?.[0] === 'en' ? 'en' : 'es';
  const titulos = useMemo(() => new Map(pantallasDe(doc).map((p, i) => [p.id, `${i + 1}. ${p.titulo[idioma] ?? p.titulo.es ?? p.id}`])), [doc, idioma]);
  const elegibles = useMemo(() => pantallasElegibles(doc, idioma), [doc, idioma]);
  const [objetivo, setObjetivo] = useState<number>(45);
  const [plantilla, setPlantilla] = useState<PlantillaCorto>('libre');
  const [guion, setGuion] = useState<GuionCorto | null>(null);
  const [motivos, setMotivos] = useState<Record<string, string>>({});
  const [relaciones, setRelaciones] = useState<Relacion[]>([...RELACIONES]);
  const [pedido, setPedido] = useState<{ trabajoId: string; desde: number } | null>(null);
  const [agregar, setAgregar] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // HU-2011 · La pista de música aprobada del tono del guion; null: sin música.
  const [musica, setMusica] = useState<string | null>(null);
  const [propuestoIa, setPropuestoIa] = useState<TonoMusica | undefined>(undefined);
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string } | null>(null);
  // ADR-027 fase 4 · El costo de la voz nueva que el equipo confirmó (si cambia el texto, hay que confirmarlo de nuevo).
  const [confirmado, setConfirmado] = useState<number | null>(null);

  const cargar = (lista: Propuesta[]) => {
    const p = guionDe(lista);
    if (!p?.videoCorto) return false;
    setGuion(p.videoCorto.guion);
    setPropuestoIa(p.videoCorto.guion.tonoMusica);
    setMotivos(p.videoCorto.motivos);
    setObjetivo(p.videoCorto.duracionObjetivoS);
    setPlantilla(p.videoCorto.plantilla ?? p.videoCorto.guion.plantilla ?? 'libre');
    return true;
  };
  // Al entrar, el último guion propuesto (si hay uno pendiente).
  useEffect(() => {
    api.propuestas(curso.id).then(cargar, () => undefined);
  }, [curso.id]);

  // Mientras la IA escribe el guion: se consulta el trabajo cada 1,5 s.
  useEffect(() => {
    if (!pedido) return;
    const t = setTimeout(async () => {
      try {
        const trabajo = await api.trabajo(pedido.trabajoId);
        if (trabajo.estado === 'COMPLETADO') {
          setPedido(null);
          const hay = cargar(await api.propuestas(curso.id).catch(() => [] as Propuesta[]));
          setMensaje(hay ? { error: false, texto: 'La IA propuso el guion: revísalo, ajústalo y expórtalo.' } : { error: true, texto: 'No se encontró el guion propuesto. Intenta de nuevo.' });
        } else if (trabajo.estado === 'ERROR' || trabajo.estado === 'CANCELADO' || Date.now() - pedido.desde > LIMITE_MS) {
          setPedido(null);
          setMensaje({ error: true, texto: trabajo.estado === 'ERROR' ? 'La IA no pudo proponer el guion. Intenta de nuevo.' : 'El guion tarda más de lo normal; vuelve a pedirlo más tarde.' });
        } else setPedido((x) => (x ? { ...x } : x));
      } catch {
        setPedido((x) => (x ? { ...x } : x));
      }
    }, CADA_MS);
    return () => clearTimeout(t);
  }, [pedido, curso.id]);

  async function proponer() {
    setMensaje(null);
    try {
      const t = await api.pedirVideoCorto(curso.id, objetivo, plantilla);
      setPedido({ trabajoId: t.id, desde: Date.now() });
    } catch (e) {
      setMensaje({ error: true, texto: e instanceof ErrorApi ? e.message : 'No se pudo pedir el guion' });
    }
  }

  const errores = guion ? erroresGuionCorto(guion, doc, idioma) : [];
  const conVozNueva = guion?.voz === 'historia';
  const costo = guion ? costoNarracionHistoria(guion, doc, idioma) : { caracteres: 0, usd: 0 };
  const costoConfirmado = !conVozNueva || confirmado === costo.usd;
  const ofreceVoz = Boolean(guion && (guion.plantilla === 'historia' || guion.escenas.some((e) => e.narracion)));
  const usd = (n: number) => `US$ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  const duracion = guion ? duracionGuion(guion, doc, idioma) : 0;
  const cambiar = (c: Partial<GuionCorto>) => setGuion((g) => (g ? { ...g, ...c } : g));
  const escenas = guion?.escenas ?? [];
  const mover = (i: number, d: -1 | 1) => {
    const lista = [...escenas];
    const [e] = lista.splice(i, 1);
    lista.splice(i + d, 0, e!);
    cambiar({ escenas: lista });
  };
  const disponibles = elegibles.filter((p) => !escenas.some((e) => e.pantallaId === p.id));

  async function exportar() {
    if (!guion) return;
    setOcupado(true);
    setMensaje(null);
    const pedidas: string[] = [];
    try {
      for (const relacion of relaciones) {
        alPedir(await api.exportar(curso.id, { formato: 'VIDEO_CORTO', perfilLms: 'generico', modoIdioma: 'unico', videoCorto: { relacion, guion, ...(conVozNueva ? { confirmaCostoUsd: costo.usd } : {}) }, musica: { piezaId: musica } }));
        pedidas.push(relacion);
      }
      setMensaje({ error: false, texto: `Video corto pedido en ${pedidas.join(', ')} con la versión ${curso.version} del curso: aparece en el historial cuando esté listo.` });
    } catch (e) {
      const texto = e instanceof ErrorApi ? e.message : 'No se pudo exportar el video corto';
      setMensaje({ error: true, texto: pedidas.length ? `Se pidió en ${pedidas.join(', ')}, pero no en los demás formatos: ${texto}` : texto });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="tarjeta kit-bloque video-corto" aria-labelledby="video-corto-titulo">
      <h2 id="video-corto-titulo">Video corto para redes</h2>
      <p className="sec">Un video de 30 a 90 s para historias, reels o el muro, con el kit del cliente. La IA elige las pantallas que mejor cuentan el tema, con su voz y su animación, y escribe el gancho y el cierre; los subtítulos van dibujados en el video. Revísalo antes de exportar.</p>
      <h3>Plantilla</h3>
      <div className="opciones" role="group" aria-label="Plantilla del video corto">
        {PLANTILLAS.map((x) => (
          <button key={x} type="button" className="opcion" aria-pressed={plantilla === x} onClick={() => setPlantilla(x)}>{NOMBRE_PLANTILLA[x]}</button>
        ))}
      </div>
      <p className="sec" data-plantilla={plantilla}>{EXPLICA_PLANTILLA[plantilla]}</p>
      <h3>Duración</h3>
      <div className="opciones" role="group" aria-label="Duración del video corto">
        {DURACIONES_OBJETIVO.map((s) => (
          <button key={s} type="button" className="opcion" aria-pressed={objetivo === s} onClick={() => setObjetivo(s)}>{s} s</button>
        ))}
      </div>
      {puedeExportar ? (
        <div className="acciones-form">
          <button className="boton" type="button" disabled={Boolean(pedido) || elegibles.length < 2} onClick={() => void proponer()}>{pedido ? 'La IA está escribiendo el guion…' : guion ? '✦ Proponer otro guion' : '✦ Proponer guion'}</button>
        </div>
      ) : null}
      {elegibles.length < 2 ? <p className="nota aviso">El curso necesita al menos 2 pantallas con narración y sin actividades: genera la voz primero.</p> : null}
      {pedido ? <p className="sec" role="status">La IA está leyendo el curso para proponer el guion…</p> : null}
      {guion ? (
        <div className="guion-corto" aria-label="Guion del video corto" role="group">
          {guion.plantilla && guion.plantilla !== 'libre' ? <p className="nota" data-guion-plantilla={guion.plantilla}>Plantilla <b>{NOMBRE_PLANTILLA[guion.plantilla]}</b>: {EXPLICA_PLANTILLA[guion.plantilla]} Sus reglas se comprueban mientras lo editas y al exportar.</p> : null}
          <label className="campo">
            <span>Gancho (el inicio, 2,5 s)</span>
            <input value={guion.gancho} maxLength={LARGO.gancho} onChange={(e) => cambiar({ gancho: e.target.value })} />
          </label>
          {ofreceVoz ? (
            <>
              <h3>Voz del video</h3>
              <div className="opciones" role="group" aria-label="Voz del video corto">
                {VOCES_CORTO.map((v) => (
                  <button key={v} type="button" className="opcion" aria-pressed={(guion.voz ?? 'curso') === v} onClick={() => cambiar({ voz: v === 'curso' ? undefined : v })}>{NOMBRE_VOZ_CORTO[v]}</button>
                ))}
              </div>
              <p className="sec">{conVozNueva ? 'Cada pantalla se dice con su narración de la historia y con la misma voz que tiene en el curso, con su boca y sus subtítulos. La voz nueva se paga en cada formato que exportes.' : 'Cada pantalla lleva la narración que ya tiene en el curso: no se paga voz.'}</p>
            </>
          ) : null}
          <h3>Pantallas · {escenas.length}</h3>
          <ol className="escenas-corto">
            {escenas.map((e, i) => {
              const p = pantallasDe(doc).find((x) => x.id === e.pantallaId);
              const nombre = titulos.get(e.pantallaId) ?? e.pantallaId;
              return (
                <li key={e.pantallaId} data-escena={e.pantallaId}>
                  <div className="escena-cabecera">
                    <b>{nombre}</b>
                    <span className="sec">{p ? formatoSegundos(duracionEscena(p, idioma)) : '—'}</span>
                    {p ? <span className="sec" data-escena-tipo={escenaCorto(p, conVozNueva)}>{NOMBRE_ESCENA_CORTO[escenaCorto(p, conVozNueva)]}</span> : null}
                    <span className="acciones-escena">
                      <button type="button" className="boton" disabled={i === 0} aria-label={`Subir ${nombre}`} onClick={() => mover(i, -1)}>↑</button>
                      <button type="button" className="boton" disabled={i === escenas.length - 1} aria-label={`Bajar ${nombre}`} onClick={() => mover(i, 1)}>↓</button>
                      <button type="button" className="boton" aria-label={`Quitar ${nombre}`} onClick={() => cambiar({ escenas: escenas.filter((x) => x.pantallaId !== e.pantallaId) })}>✕</button>
                    </span>
                  </div>
                  <label className="campo">
                    <span>Rótulo (opcional)</span>
                    <input value={e.rotulo ?? ''} maxLength={LARGO.rotulo} aria-label={`Rótulo de ${nombre}`} onChange={(ev) => cambiar({ escenas: escenas.map((x) => (x.pantallaId === e.pantallaId ? { ...x, rotulo: ev.target.value || null } : x)) })} />
                  </label>
                  {conVozNueva ? (
                    <label className="campo">
                      <span>Narración de la historia</span>
                      <textarea rows={3} value={e.narracion ?? ''} maxLength={LARGO.narracion} aria-label={`Narración de ${nombre}`} onChange={(ev) => cambiar({ escenas: escenas.map((x) => (x.pantallaId === e.pantallaId ? { ...x, narracion: ev.target.value } : x)) })} />
                    </label>
                  ) : null}
                  {motivos[e.pantallaId] ? <small className="sec">✦ {motivos[e.pantallaId]}</small> : null}
                </li>
              );
            })}
          </ol>
          {disponibles.length ? (
            <div className="agregar-escena">
              <label className="campo">
                <span>Agregar pantalla</span>
                <select value={agregar} onChange={(e) => setAgregar(e.target.value)}>
                  <option value="">Elige una pantalla…</option>
                  {disponibles.map((p) => <option key={p.id} value={p.id}>{titulos.get(p.id)} · {formatoSegundos(duracionEscena(p, idioma))}</option>)}
                </select>
              </label>
              <button type="button" className="boton" disabled={!agregar} onClick={() => { cambiar({ escenas: [...escenas, { pantallaId: agregar, rotulo: null }] }); setAgregar(''); }}>Agregar</button>
            </div>
          ) : null}
          <label className="campo">
            <span>Cierre (el final, 3 s)</span>
            <input value={guion.cierre} maxLength={LARGO.cierre} onChange={(e) => cambiar({ cierre: e.target.value })} />
          </label>
          <fieldset className="editor-glosario llamado-corto">
            <legend>Llamado a la acción</legend>
            <label className="casilla">
              <input type="checkbox" checked={Boolean(guion.llamado)} onChange={(e) => cambiar({ llamado: e.target.checked ? { texto: '', posicion: 'final' } : undefined })} />
              <span>Agregar un llamado a la acción (una tarjeta de 3 s)</span>
            </label>
            {guion.llamado ? (
              <>
                <label className="campo">
                  <span>Texto del llamado</span>
                  <input value={guion.llamado.texto} maxLength={LARGO.llamado} placeholder="Por ejemplo: Inscríbete en el curso completo" onChange={(e) => cambiar({ llamado: { ...guion.llamado!, texto: e.target.value } })} />
                </label>
                <label className="campo">
                  <span>Enlace (opcional)</span>
                  <input value={guion.llamado.enlace ?? ''} maxLength={LARGO.enlace} onChange={(e) => { const { enlace: _e, ...resto } = guion.llamado!; cambiar({ llamado: e.target.value ? { ...resto, enlace: e.target.value } : resto }); }} />
                </label>
                <div className="opciones" role="group" aria-label="Dónde va el llamado a la acción">
                  {POSICIONES_LLAMADO.map((x) => (
                    <button key={x} type="button" className="opcion" aria-pressed={guion.llamado!.posicion === x} onClick={() => cambiar({ llamado: { ...guion.llamado!, posicion: x } })}>{NOMBRE_POSICION_LLAMADO[x]}</button>
                  ))}
                </div>
              </>
            ) : null}
          </fieldset>
          <label className="campo">
            <span>Título de la publicación</span>
            <input value={guion.titulo} maxLength={LARGO.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} />
          </label>
          {conVozNueva ? (
            <div className="nota" data-costo-voz={costo.usd}>
              <p>La voz nueva cuesta unos <b>{usd(costo.usd)}</b> por formato ({costo.caracteres} caracteres){relaciones.length > 1 ? `; con ${relaciones.length} formatos, ${usd(costo.usd * relaciones.length)}` : ''}. Es un estimado: el costo real queda en Costos.</p>
              <label className="casilla">
                <input type="checkbox" checked={costoConfirmado} onChange={(ev) => setConfirmado(ev.target.checked ? costo.usd : null)} />
                <span>Confirmo el costo de la voz nueva</span>
              </label>
            </div>
          ) : null}
          <p className={errores.length ? 'nota aviso' : 'nota'} data-duracion={duracion} aria-live="polite">
            Dura <b>{formatoSegundos(duracion)}</b> (pediste {objetivo} s).{errores.length ? ` ${errores[0]}` : ' Listo para exportar.'}
          </p>
          {puedeExportar ? (
            <ElegirMusica tono={guion.tonoMusica ?? 'corporativo'} propuesto={propuestoIa} alCambiarTono={(t) => cambiar({ tonoMusica: t })} alCambiarPieza={setMusica} />
          ) : null}
          <h3>Formatos</h3>
          <div className="opciones" role="group" aria-label="Formatos del video corto">
            {RELACIONES.map((r) => (
              <button key={r} type="button" className="opcion" aria-pressed={relaciones.includes(r)} onClick={() => setRelaciones((l) => (l.includes(r) ? l.filter((x) => x !== r) : RELACIONES.filter((x) => x === r || l.includes(x))))}>{NOMBRE_RELACION[r]}</button>
            ))}
          </div>
          {puedeExportar ? (
            <div className="acciones-form">
              <button className="boton primario" type="button" disabled={ocupado || errores.length > 0 || !relaciones.length || !costoConfirmado} onClick={() => void exportar()}>
                {ocupado ? 'Pidiendo el video…' : `Exportar video corto${relaciones.length > 1 ? ` (${relaciones.length} formatos)` : ''}`}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {mensaje ? <div className={mensaje.error ? 'nota error' : 'nota'} role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</div> : null}
      {!puedeExportar ? <p className="sec">Solo administración, diseño instruccional y producción exportan.</p> : null}
    </section>
  );
}
