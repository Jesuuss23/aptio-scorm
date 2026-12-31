// HU-1202 · Entrega (PNT-13): exportar el SCORM 1.2, seguir su avance y descargarlo, con el historial de exportaciones.
// El perfil del LMS destino solo agrega recomendaciones: el paquete cumple el estándar y es el mismo para todos (RN-12-1).
// Cada exportación queda ligada a la versión del curso (RN-12-4). El avance llega por SSE con consulta cada 2 s de respaldo.
// HU-1201 · «Verificación automática»: peso estimado contra el límite del destino (advierte con alternativas y nunca
// bloquea, RN-12-2, CP-090), suspend_data, archivos y pantallas sin aprobar. Los errores de esquema deshabilitan Exportar;
// con pantallas sin aprobar se pide confirmación (RN-12-3). Se vuelve a validar al cambiar el LMS destino.
// HU-1203 · Formato HTML autocontenido: sin LMS destino, sin límite de subida ni suspend_data; la confirmación sigue.
// HU-1406 · «Créditos y licencias»: la procedencia de cada recurso generado y los créditos que llevará el paquete.
// HU-0804 · «Idioma»: español o ES + EN en el mismo paquete. En el bilingüe la verificación cuenta los textos en inglés
// (sin todos, no se exporta) y avisa de los desbordes y de la falta de voz en inglés, que no bloquean.
// HU-1205 · «Kit de gamificación para el LMS» (PNT-16): se pide aparte y aparece en el mismo historial.
// HU-1901 · «Video corto para redes»: el guion de IA-24 se revisa y se exporta en 9:16, 1:1 o 16:9; va al mismo historial.
// HU-1815 (ADR-021) · «SCORM 1.2 dinámico»: el envoltorio se sube una vez y cada exportación publica la versión actual en
// el servidor. Una línea explica la diferencia con el autocontenido; «SCORM dinámico publicado» lista lo que ven los
// participantes y permite desactivarlo o volver a activarlo.
// ADR-009 · «Entrega al cliente»: con un paquete listo, «Marcar como entregado» cierra el proyecto y programa el borrado de
// los documentos que subió el cliente según su retención; el curso y los paquetes se conservan.
import { Cabecera } from '@aptio/ui';
import { perfilPropuesto } from '@aptio/schema/proyecto';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api, type Curso, ErrorApi, EXPORTAN, type Exportacion, type FormatoExportacion, type ModoIdiomaExportacion, type PerfilExportacion, type Proyecto, type PublicacionDinamica, type Rol, type Validacion } from '../api';
import { navegar } from '../ruta';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import { urlEditor, usoDeRecurso } from './ir-a-corregir';
import { CompartirMaterial } from './CompartirMaterial';
import { CreditosLicencias } from './CreditosLicencias';
import { KitGamificacion } from './KitGamificacion';
import { VideoCorto } from './VideoCorto';
import { ElegirMusica } from './ElegirMusica';
import type { TonoMusica } from '@aptio/schema/biblioteca-audio';
import { duracion, esAvisoIngles, esFaltaIngles, EXPLICA_FORMATO, FORMATOS, LIMITE_SUSPEND, mb, megas, MODOS_IDIOMA, NOMBRE_FORMATO, PERFILES } from './entrega';

const CONSULTA_MS = 2000;
const ACTIVAS = new Set<Exportacion['estado']>(['EN_COLA', 'EN_CURSO']);

const NOMBRE_ESTADO: Record<Exportacion['estado'], string> = {
  EN_COLA: 'En cola', EN_CURSO: 'Armando el paquete…', COMPLETADO: 'Listo', ERROR: 'Error', CANCELADO: 'Cancelado',
};

const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });

export function EntregaVista({ proyectoId, rol, alCargar }: { proyectoId: string; rol: Rol; alCargar: (nombre: string) => void }) {
  const [proyecto, setProyecto] = useState<Proyecto | null>(null);
  const [curso, setCurso] = useState<Curso | null>(null);
  const [sinCurso, setSinCurso] = useState(false);
  const [lista, setLista] = useState<Exportacion[]>([]);
  const [publicaciones, setPublicaciones] = useState<PublicacionDinamica[]>([]);
  const [cambiando, setCambiando] = useState('');
  const [perfil, setPerfil] = useState<PerfilExportacion>('generico');
  const [formato, setFormato] = useState<FormatoExportacion>('SCORM12');
  const [modoIdioma, setModoIdioma] = useState<ModoIdiomaExportacion>('unico');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [compartiendo, setCompartiendo] = useState<Exportacion | null>(null);
  /** La última validación y para qué formato y LMS fue: si no coincide con lo elegido, se está validando de nuevo. */
  const [validada, setValidada] = useState<{ clave: string; v: Validacion } | null>(null);
  const confirmar = useRef<HTMLDialogElement>(null);
  const confirmarEntrega = useRef<HTMLDialogElement>(null);
  const [entregando, setEntregando] = useState(false);
  const puedeExportar = EXPORTAN.includes(rol);
  // El historial es del equipo: el revisor del cliente no lo ve (la API responde 403).
  const veHistorial = rol !== 'REVISOR_CLIENTE';
  const cursoId = curso?.id;
  const html = formato === 'HTML';
  const dinamico = formato === 'SCORM12_DINAMICO';
  // HU-1816 · El video no va a un LMS y se arma en un solo idioma.
  const video = formato === 'VIDEO';
  // HU-2011 · La música del video del curso: «Corporativo» por defecto y la pista aprobada que se elija.
  const [tonoVideo, setTonoVideo] = useState<TonoMusica>('corporativo');
  const [musicaVideo, setMusicaVideo] = useState<string | null>(null);
  const sinLms = html || video;
  const modo: ModoIdiomaExportacion = video ? 'unico' : modoIdioma;
  // En HTML y en el video el LMS no cambia nada: la validación es la misma para cualquier perfil.
  const clave = `${sinLms ? formato : `${formato}|${perfil}`}|${modo}`;
  const validacion = validada?.clave === clave ? validada.v : null;
  const validando = validada?.clave !== clave;

  useEffect(() => {
    api.proyecto(proyectoId).then((p) => {
      setProyecto(p);
      alCargar(p.nombre);
      setPerfil(perfilPropuesto(p.datosTecnicos).toLowerCase() as PerfilExportacion);
      api.curso(proyectoId).then(setCurso, (e: unknown) => {
        if (e instanceof ErrorApi && e.estado === 404) setSinCurso(true);
        else setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar el curso');
      });
    }, (e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar el proyecto'));
  }, [proyectoId, alCargar]);

  // HU-1201 · Validar el curso para el LMS elegido (la vista del revisor del cliente no valida: no exporta ni ve el historial).
  useEffect(() => {
    if (!cursoId || !veHistorial) return;
    let vigente = true;
    api.validar(cursoId, { formato, perfilLms: sinLms ? 'generico' : perfil, modoIdioma: modo }).then(
      (v) => { if (vigente) setValidada({ clave, v }); },
      (e: unknown) => { if (vigente) setError(e instanceof ErrorApi ? e.message : 'No se pudo validar el curso'); },
    );
    return () => { vigente = false; };
  }, [cursoId, perfil, sinLms, formato, modo, clave, veHistorial]);

  const recargar = useCallback(() => {
    if (!cursoId || !veHistorial) return;
    api.exportaciones(cursoId).then(setLista, (e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar el historial'));
  }, [cursoId, veHistorial]);
  useEffect(recargar, [recargar]);

  // HU-1815 · Lo publicado del SCORM dinámico; se vuelve a pedir cuando termina una exportación dinámica.
  const dinamicasListas = lista.filter((e) => e.formato === 'SCORM12_DINAMICO' && e.estado === 'COMPLETADO').length;
  useEffect(() => {
    if (!cursoId || !veHistorial) return;
    // Sin publicaciones (o si no se pudieron leer) la sección no aparece: no impide exportar.
    api.publicaciones(cursoId).then(setPublicaciones, () => setPublicaciones([]));
  }, [cursoId, veHistorial, dinamicasListas]);

  // En vivo: un evento de una exportación de la lista la vuelve a pedir; la consulta cada 2 s cubre un SSE caído.
  const activa = lista.some((e) => ACTIVAS.has(e.estado));
  const ids = useRef(new Set<string>());
  useEffect(() => {
    ids.current = new Set(lista.map((e) => e.id));
  }, [lista]);
  useEffect(() => {
    if (!activa) return;
    let fuente: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      fuente = new EventSource('/api/v1/eventos');
      fuente.addEventListener('trabajo', (ev) => {
        try {
          const dato = JSON.parse((ev as MessageEvent<string>).data) as { trabajoId?: string };
          if (dato.trabajoId && ids.current.has(dato.trabajoId)) recargar();
        } catch {
          // Un evento que no se entiende no cambia nada: la consulta periódica sigue.
        }
      });
      fuente.onerror = () => fuente?.close();
    }
    const t = setInterval(recargar, CONSULTA_MS);
    return () => {
      clearInterval(t);
      fuente?.close();
    };
  }, [activa, recargar]);

  /** Con pantallas sin aprobar se confirma antes de exportar (RN-12-3); el peso nunca frena (RN-12-2). */
  function pedirExportar() {
    if (validacion?.pantallasSinAprobar && confirmar.current) confirmar.current.showModal();
    else void exportar();
  }

  async function exportar() {
    confirmar.current?.close();
    if (!cursoId) return;
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      const nueva = await api.exportar(cursoId, { formato, perfilLms: sinLms ? 'generico' : perfil, modoIdioma: modo, ...(video ? { musica: { piezaId: musicaVideo } } : {}) });
      setLista((l) => [nueva, ...l]);
      setAviso(dinamico
        ? `Exportación pedida: se publica la versión ${nueva.versionCurso} del curso. Si el SCORM dinámico ya está en el LMS, no hace falta volver a subirlo.`
        : `Exportación pedida: se arma ${html ? 'la carpeta HTML' : video ? 'el video' : 'el paquete'} con la versión ${nueva.versionCurso} del curso.`);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo exportar');
    } finally {
      setOcupado(false);
    }
  }

  async function entregar() {
    confirmarEntrega.current?.close();
    setEntregando(true);
    setError('');
    setAviso('');
    try {
      const r = await api.entregarProyecto(proyectoId);
      setProyecto(r.proyecto);
      const cuando = new Date(r.eliminarDocumentosEn).toLocaleDateString('es-PE', { dateStyle: 'long' });
      setAviso(r.documentos
        ? `Proyecto entregado. ${r.documentos === 1 ? 'El documento que subió el cliente se borra' : `Los ${r.documentos} documentos que subió el cliente se borran`} el ${cuando} (${r.retencionDias} días de retención).`
        : 'Proyecto entregado. No había documentos del cliente por borrar.');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo marcar el proyecto como entregado');
    } finally {
      setEntregando(false);
    }
  }

  /** HU-1815 · Desactivar (el envoltorio dice que el curso no está disponible) o volver a activar una publicación. */
  async function cambiarPublicacion(p: PublicacionDinamica) {
    setCambiando(p.id);
    setError('');
    setAviso('');
    try {
      const nueva = await api.cambiarPublicacion(p.id, !p.activa);
      setPublicaciones((l) => l.map((x) => (x.id === nueva.id ? nueva : x)));
      setAviso(nueva.activa ? 'SCORM dinámico activado: los participantes vuelven a ver el curso.' : 'SCORM dinámico desactivado: el curso ya no abre desde el LMS hasta que lo actives.');
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo cambiar la publicación');
    } finally {
      setCambiando('');
    }
  }

  const urlProbar = (id: string) => `/probar-scorm?exportacion=${id}&proyecto=${proyectoId}`;
  async function descargar(id: string) {
    setError('');
    try {
      const e = await api.exportacion(id);
      if (!e.descargaUrl) throw new Error('sin enlace');
      window.location.assign(e.descargaUrl);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo descargar el paquete');
    }
  }

  const volver = (
    <a className="boton" href={`/proyectos/${proyectoId}`} onClick={(e) => { e.preventDefault(); navegar(`/proyectos/${proyectoId}`); }}>Volver al proyecto</a>
  );
  if (error && !proyecto) return <div className="nota error" role="alert">{error}</div>;
  if (sinCurso) {
    return (
      <>
        <Cabecera titulo="Entrega" subtitulo={proyecto?.nombre} accion={volver} />
        <p className="nota">Este proyecto aún no tiene pantallas. Genera el SCORM y, cuando termine, vuelve aquí para exportarlo.</p>
      </>
    );
  }
  if (!proyecto || !curso) return <p className="sec" role="status">Cargando entrega…</p>;

  const elegido = PERFILES.find((p) => p.id === perfil)!;
  const v = validacion;
  const total = v?.pantallasTotal ?? proyecto.avance.total;
  const sinAprobar = v ? v.pantallasSinAprobar : Math.max(0, proyecto.avance.total - proyecto.avance.aprobadas);
  const conErrores = Boolean(v?.errores.length);
  const faltaIngles = v?.errores.find(esFaltaIngles);
  const erroresEsquema = v?.errores.filter((e) => !esFaltaIngles(e)) ?? [];
  const avisosIngles = v?.advertencias.filter(esAvisoIngles) ?? [];
  const bilingue = v?.modoIdioma === 'mismo-paquete' && v.textosIngles;
  const otrasAdvertencias = v?.advertencias.filter((a) => /^Falta/.test(a)) ?? [];
  // HU-1816 · Lo que el video muestra distinto que el SCORM (pantallas quietas, sin voz); advierte, no bloquea.
  const avisosVideo = video ? v?.advertencias.filter((a) => /^El video muestra|en el video/.test(a) && !/^Falta/.test(a)) ?? [] : [];
  const sinAlinear = v?.objetivosSinAlinear ?? 0;
  // SUP-452 · «Ir a corregir» del primer archivo que falta: la pantalla que lo usa, con ese elemento elegido.
  const usoFaltante = v?.recursosFaltantes?.length ? usoDeRecurso(pantallasDe(curso.documento as unknown as CursoDoc), v.recursosFaltantes[0]!) : null;
  const hayPaquete = lista.some((e) => e.estado === 'COMPLETADO' && e.formato !== 'KIT_GAMIFICACION');
  const irARevision = (
    <a href={`/proyectos/${proyectoId}/revision`} onClick={(e) => { e.preventDefault(); navegar(`/proyectos/${proyectoId}/revision`); }}>Ir a revisión</a>
  );
  return (
    <>
      <Cabecera titulo="Entrega" subtitulo={`${proyecto.nombre} · versión ${curso.version} del curso`} accion={volver} />
      <p className="sec">Paquetes para cualquier LMS. El paquete cumple el estándar de forma estricta, para que funcione también en LMS que no conoces.</p>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota" role="status">{aviso}</div> : null}
      <div className="columnas">
        <section className="tarjeta kit-bloque" aria-label="Exportar">
          <h2>Formato</h2>
          <div className="opciones" role="group" aria-label="Formato">
            {FORMATOS.map((f) => (
              <button key={f.id} type="button" className="opcion" aria-pressed={formato === f.id} onClick={() => setFormato(f.id)}>{f.nombre}</button>
            ))}
          </div>
          <h2>Idioma</h2>
          <div className="opciones" role="group" aria-label="Idioma">
            {MODOS_IDIOMA.filter((m) => !video || m.id === 'unico').map((m) => (
              <button key={m.id} type="button" className="opcion" aria-pressed={modo === m.id} onClick={() => setModoIdioma(m.id)}>{m.nombre}</button>
            ))}
          </div>
          {EXPLICA_FORMATO[formato] ? <p className="nota" aria-live="polite" data-formato={formato}>{EXPLICA_FORMATO[formato]}</p> : null}
          <p className="sec">{video ? 'El video se arma en el idioma del curso, con su voz y sus subtítulos.' : modo === 'mismo-paquete' ? 'El paquete abre en español y lleva un botón EN / ES para cambiar sin perder el avance.' : 'SCORM 2004 y un paquete separado por idioma llegan en las próximas entregas.'}</p>
          {html ? (
            <p className="nota" aria-live="polite" data-formato="HTML">Una carpeta que abre con doble clic en <span className="num">index.html</span>, sin internet y sin LMS. No guarda el avance ni la nota: para el seguimiento, exporta SCORM 1.2.</p>
          ) : video ? (
            <ElegirMusica tono={tonoVideo} alCambiarTono={setTonoVideo} alCambiarPieza={setMusicaVideo} />
          ) : (
            <>
              <h2>LMS destino</h2>
              <div className="opciones" role="group" aria-label="LMS destino">
                {PERFILES.map((p) => (
                  <button key={p.id} type="button" className="opcion" aria-pressed={perfil === p.id} onClick={() => setPerfil(p.id)}>{p.nombre}</button>
                ))}
              </div>
              <p className="nota" aria-live="polite" data-perfil={elegido.id}>{elegido.recomendacion}</p>
            </>
          )}
          {veHistorial ? (
            <section className="verificacion" aria-label="Verificación automática" aria-busy={validando}>
              <h2>Verificación automática</h2>
              {v ? (
                <>
                  <div className="cifras-entrega">
                    <div className={v.superaLimite ? 'aviso' : ''}><span>Peso estimado</span><b className="num">{mb(v.pesoEstimadoMb)} MB</b><small>{video && typeof v.duracionS === 'number' ? <>video de <span className="num" data-duracion>{duracion(v.duracionS)}</span> · sin LMS</> : v.limiteMb === null ? 'sin límite de subida: no hay LMS' : `de ${v.limiteMb} MB ${v.origenLimite === 'ficha' ? 'según la ficha del cliente' : 'de referencia'}`}</small></div>
                    <div className={sinAprobar ? 'aviso' : ''}><span>Pantallas aprobadas</span><b className="num">{total - sinAprobar} / {total}</b></div>
                    {bilingue ? (
                      <div className={faltaIngles ? 'error' : ''} data-cifra="ingles"><span>Textos en inglés</span><b className="num">{bilingue.traducidos} / {bilingue.total}</b></div>
                    ) : null}
                  </div>
                  <ul className="comprobaciones">
                    {bilingue ? (
                      <Comprobacion ok={!faltaIngles} grave>
                        {faltaIngles ? <>{faltaIngles}. <a href={`/proyectos/${proyectoId}/idiomas`} onClick={(e) => { e.preventDefault(); navegar(`/proyectos/${proyectoId}/idiomas`); }}>Ir a Idiomas</a></> : 'Todos los textos tienen su inglés'}
                      </Comprobacion>
                    ) : null}
                    {avisosIngles.map((a) => <Comprobacion key={a} ok={false}>{a}</Comprobacion>)}
                    <Comprobacion ok={!erroresEsquema.length} grave>
                      {erroresEsquema.length ? (
                        <>El curso no cumple el esquema: corrígelo antes de exportar.<ul>{erroresEsquema.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul></>
                      ) : html ? 'Carpeta HTML autocontenida: abre sin internet y sin LMS · el curso cumple el esquema' : video ? 'Video MP4 con cada pantalla en movimiento, su voz y sus subtítulos · el curso cumple el esquema' : dinamico ? 'Envoltorio SCORM 1.2 de un solo SCO · el curso cumple el esquema (perfil estricto)' : 'Manifiesto SCORM 1.2 de un solo SCO · el curso cumple el esquema (perfil estricto)'}
                    </Comprobacion>
                    {v.limiteMb === null || v.suspendDataCaracteres === null ? null : (
                      <>
                        <Comprobacion ok={!v.superaLimite}>
                          {v.superaLimite ? v.advertencias.find((a) => a.startsWith('El paquete pesaría')) : `El peso cabe en el límite de subida del destino (${v.limiteMb} MB)`}
                        </Comprobacion>
                        <Comprobacion ok={v.suspendDataCaracteres <= LIMITE_SUSPEND}>
                          Avance, nota y reanudación caben en <span className="num">suspend_data</span> ({v.suspendDataCaracteres.toLocaleString('es-PE')} de {LIMITE_SUSPEND.toLocaleString('es-PE')} caracteres)
                        </Comprobacion>
                      </>
                    )}
                    {avisosVideo.map((a) => <Comprobacion key={a} ok={false}>{a}</Comprobacion>)}
                    <Comprobacion ok={!otrasAdvertencias.length}>
                      {otrasAdvertencias[0] ?? 'Están todos los archivos del idioma exportado'}
                      {otrasAdvertencias.length && usoFaltante ? (
                        <> <a href={urlEditor(proyectoId, usoFaltante.pantallaId, usoFaltante.elementoId)} onClick={(e) => { e.preventDefault(); navegar(urlEditor(proyectoId, usoFaltante.pantallaId, usoFaltante.elementoId)); }}>Ir a corregir en {usoFaltante.pantallaId}</a></>
                      ) : null}
                    </Comprobacion>
                    <Comprobacion ok={!sinAprobar}>
                      {sinAprobar ? <>{sinAprobar} de {total} pantallas sin aprobar. Puedes exportar igual; revísalas antes de entregar al cliente. {irARevision}</> : 'Todas las pantallas están aprobadas'}
                    </Comprobacion>
                    <Comprobacion ok={!sinAlinear}>
                      {sinAlinear ? <>{sinAlinear} {sinAlinear === 1 ? 'objetivo sin alinear' : 'objetivos sin alinear'}. Puedes exportar igual; revísalos antes de entregar al cliente. <a href={`/proyectos/${proyectoId}/alineacion`} onClick={(e) => { e.preventDefault(); navegar(`/proyectos/${proyectoId}/alineacion`); }}>Ir a Alineación</a></> : 'Todos los objetivos se presentan, se practican y se evalúan a su nivel'}
                    </Comprobacion>
                  </ul>
                  {v.listaControl?.length ? (
                    <div className="lista-control">
                      <h3 id="lista-control-titulo">Lista de control del paquete</h3>
                      <p className="sec" data-cifra="lista-control">
                        {v.listaControl.filter((i) => i.estado === 'falla').length
                          ? `${v.listaControl.filter((i) => i.estado === 'falla').length} de ${v.listaControl.length} puntos por arreglar. Puedes exportar igual; conviene arreglarlos antes de entregar.`
                          : `Los ${v.listaControl.length} puntos están en orden.`}
                      </p>
                      <ul className="comprobaciones" aria-labelledby="lista-control-titulo">
                        {v.listaControl.map((i) => (
                          <Comprobacion key={i.id} ok={i.estado !== 'falla'}>
                            <b>{i.titulo}{i.estado === 'no-aplica' ? ' (no aplica)' : ''}.</b> {i.detalle}{i.arreglo ? <> <span className="arreglo">Cómo arreglarlo: {i.arreglo}</span></> : null}
                          </Comprobacion>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {v.superaLimite ? (
                    <div className="nota aviso alternativas-peso">
                      <p><b>Alternativas para un paquete pesado</b></p>
                      <ol>{v.alternativas.map((a) => <li key={a}>{a}</li>)}</ol>
                      <table aria-label="Recursos que más pesan">
                        <thead><tr><th scope="col">Recurso</th><th scope="col">Peso</th></tr></thead>
                        <tbody>{v.recursosPesados.map((r) => <tr key={r.id}><td>{r.nombre}</td><td className="num">{megas(r.bytes)}</td></tr>)}</tbody>
                      </table>
                    </div>
                  ) : null}
                </>
              ) : <p className="sec" role="status">Validando el curso…</p>}
            </section>
          ) : null}
          {puedeExportar ? (
            <div className="acciones-form">
              <button className="boton primario" type="button" disabled={ocupado || conErrores || !v} onClick={pedirExportar}>{ocupado ? 'Exportando…' : html ? 'Exportar HTML' : video ? 'Exportar video' : dinamico ? 'Exportar SCORM dinámico' : 'Exportar SCORM 1.2'}</button>
            </div>
          ) : <p className="sec">Solo administración, diseño instruccional y producción exportan.</p>}
          <dialog ref={confirmar} className="confirmar-exportar" aria-labelledby="confirmar-exportar-titulo" aria-describedby="confirmar-exportar-detalle">
            <h2 id="confirmar-exportar-titulo">¿Exportar con pantallas sin aprobar?</h2>
            <p id="confirmar-exportar-detalle">{sinAprobar} de {total} pantallas no están aprobadas. {html ? 'La carpeta HTML' : video ? 'El video' : 'El paquete'} saldrá con su contenido actual; revísalas antes de entregarlo al cliente.</p>
            <div className="acciones-form">
              <button className="boton" type="button" autoFocus onClick={() => confirmar.current?.close()}>Cancelar</button>
              <button className="boton primario" type="button" onClick={() => void exportar()}>Exportar igual</button>
            </div>
          </dialog>
        </section>

        <section className="tarjeta kit-bloque" aria-label="Historial de exportaciones">
          <h2>Historial</h2>
          {!veHistorial ? <p className="sec">El historial y la descarga son del equipo de producción.</p> : lista.length ? (
            <div className="tabla-entrega">
              <table>
                <thead>
                  <tr><th scope="col">Fecha</th><th scope="col">Formato</th><th scope="col">Versión</th><th scope="col">LMS</th><th scope="col">Estado</th><th scope="col">Peso</th><th scope="col"><span className="sr">Acciones</span></th></tr>
                </thead>
                <tbody>
                  {lista.map((e) => (
                    <tr key={e.id} data-exportacion={e.id}>
                      <td>{fecha(e.creadoEn)}</td>
                      <td>{NOMBRE_FORMATO[e.formato] ?? e.formato}{e.relacion ? ` · ${e.relacion}` : ''}{e.modoIdioma === 'mismo-paquete' ? ' · ES + EN' : ''}</td>
                      <td>v{e.versionCurso}</td>
                      <td>{e.formato === 'HTML' || e.formato === 'VIDEO' || e.formato === 'VIDEO_CORTO' ? '—' : (PERFILES.find((p) => p.id === e.perfilLms)?.nombre ?? e.perfilLms)}</td>
                      <td>
                        <span role={ACTIVAS.has(e.estado) ? 'status' : undefined}>{NOMBRE_ESTADO[e.estado]}</span>
                        {e.estado === 'ERROR' && e.motivo ? <div className="sec">{e.motivo}</div> : null}
                        {e.estado === 'COMPLETADO' && e.informe?.advertencias.length ? (
                          <details>
                            <summary>{e.informe.advertencias.length} advertencias</summary>
                            <ul>{e.informe.advertencias.map((a) => <li key={a}>{a}</li>)}</ul>
                          </details>
                        ) : null}
                      </td>
                      <td>{megas(e.bytes)}</td>
                      <td>
                        {e.estado === 'COMPLETADO' ? (
                          <div className="kit-fila">
                            {/* HU-2023 · El paquete se abre en «Probar SCORM» sin descargarlo. */}
                            {e.formato === 'SCORM12' || e.formato === 'HTML' ? (
                              <a className="boton" href={urlProbar(e.id)} onClick={(ev) => { ev.preventDefault(); navegar(urlProbar(e.id)); }} aria-label={`Probar ${e.nombreArchivo ?? 'paquete'}`}>Probar</a>
                            ) : null}
                            {puedeExportar && (e.formato === 'SCORM12' || e.formato === 'HTML') ? (
                              <button className="boton" type="button" onClick={() => setCompartiendo(e)} aria-label={`Compartir ${e.nombreArchivo ?? 'paquete'}`}>{e.enlace ? 'Compartido' : 'Compartir'}</button>
                            ) : null}
                            <button className="boton" type="button" onClick={() => void descargar(e.id)} aria-label={`Descargar ${e.nombreArchivo ?? 'paquete'}`}>Descargar</button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="sec">Todavía no hay exportaciones de este curso.</p>}
        </section>
      </div>
      {veHistorial && publicaciones.length ? (
        <section className="tarjeta kit-bloque" aria-label="SCORM dinámico publicado">
          <h2>SCORM dinámico publicado</h2>
          <p className="sec">Lo que ven hoy los participantes desde el LMS. Para publicar una corrección, exporta de nuevo el SCORM dinámico: el envoltorio que ya está en el LMS no cambia.</p>
          <div className="tabla-entrega">
            <table>
              <thead><tr><th scope="col">Idioma</th><th scope="col">Versión publicada</th><th scope="col">Actualizada</th><th scope="col">Estado</th><th scope="col"><span className="sr">Acciones</span></th></tr></thead>
              <tbody>
                {publicaciones.map((p) => {
                  const idioma = MODOS_IDIOMA.find((m) => m.id === p.modoIdioma)?.nombre ?? p.modoIdioma;
                  return (
                    <tr key={p.id} data-publicacion={p.id}>
                      <td>{idioma}</td>
                      <td>v{p.versionCurso}</td>
                      <td>{fecha(p.actualizadoEn)}</td>
                      <td>{p.activa ? 'Activa' : 'Desactivada'}</td>
                      <td>
                        {puedeExportar ? (
                          <button className="boton" type="button" disabled={cambiando === p.id} onClick={() => void cambiarPublicacion(p)} aria-label={`${p.activa ? 'Desactivar' : 'Activar'} el SCORM dinámico en ${idioma}`}>{p.activa ? 'Desactivar' : 'Activar'}</button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {veHistorial ? (
        <section className="tarjeta kit-bloque" aria-label="Entrega al cliente">
          <h2>Entrega al cliente</h2>
          {proyecto.estado === 'ENTREGADO' ? (
            <p className="nota" data-estado="ENTREGADO">Proyecto entregado. Los documentos que subió el cliente se borran al cumplirse su retención; el curso y los paquetes se conservan.</p>
          ) : puedeExportar ? (
            <>
              <p className="sec">
                {proyecto.estado !== 'REVISION' ? 'Se marca como entregado cuando el proyecto está en revisión.' : !hayPaquete ? 'Exporta un paquete antes de marcar el proyecto como entregado.' : 'Cuando el cliente reciba el paquete, marca el proyecto como entregado: sus documentos se borrarán al cumplirse los días de retención del cliente.'}
              </p>
              <div className="acciones-form">
                <button className="boton" type="button" disabled={entregando || proyecto.estado !== 'REVISION' || !hayPaquete} onClick={() => confirmarEntrega.current?.showModal()}>{entregando ? 'Marcando…' : 'Marcar como entregado'}</button>
              </div>
            </>
          ) : null}
          <dialog ref={confirmarEntrega} className="confirmar-exportar" aria-labelledby="confirmar-entrega-titulo" aria-describedby="confirmar-entrega-detalle">
            <h2 id="confirmar-entrega-titulo">¿Marcar el proyecto como entregado?</h2>
            <p id="confirmar-entrega-detalle">El proyecto se cierra y los documentos que subió el cliente se borrarán al cumplirse los días de retención del cliente. El curso, los recursos generados y los paquetes exportados se conservan.</p>
            <div className="acciones-form">
              <button className="boton" type="button" autoFocus onClick={() => confirmarEntrega.current?.close()}>Cancelar</button>
              <button className="boton primario" type="button" onClick={() => void entregar()}>Marcar como entregado</button>
            </div>
          </dialog>
        </section>
      ) : null}
      {veHistorial ? (
        <VideoCorto curso={curso} puedeExportar={puedeExportar} alPedir={(e) => setLista((l) => [e, ...l])} />
      ) : null}
      {veHistorial ? (
        <KitGamificacion cursoId={curso.id} version={curso.version} perfilInicial={perfilPropuesto(proyecto.datosTecnicos).toLowerCase() as PerfilExportacion} puedeExportar={puedeExportar} alPedir={(e) => setLista((l) => [e, ...l])} />
      ) : null}
      <CreditosLicencias proyectoId={proyectoId} documento={curso.documento} creditos={veHistorial && v ? (v.creditos ?? null) : undefined} conVistaPrevia={veHistorial} />
      {compartiendo ? <CompartirMaterial exportacion={compartiendo} alCambiar={(enlace) => setLista((l) => l.map((x) => (x.id === compartiendo.id ? { ...x, enlace } : x)))} alCerrar={() => setCompartiendo(null)} /> : null}
    </>
  );
}

/** Una línea de la verificación: ✓ si está bien; «!» si es advertencia o, con `grave`, error que impide exportar. */
function Comprobacion({ ok, grave, children }: { ok: boolean; grave?: boolean; children: ReactNode }) {
  return (
    <li className={ok ? 'ok' : grave ? 'error' : 'aviso'}>
      <span className="icono" aria-hidden="true">{ok ? '✓' : '!'}</span>
      <span className="sr">{ok ? 'Correcto: ' : grave ? 'Error: ' : 'Advertencia: '}</span>
      <span>{children}</span>
    </li>
  );
}
