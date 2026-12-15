// HU-0304, HU-0305 y HU-1402 · Material del cliente: subir PDF, Word o PowerPoint y ver el texto por página (las
// escaneadas pasan por OCR, CP-033), o video y audio y ver su transcripción con marcas de tiempo (CP-035). Se avisa del
// texto que parece una instrucción para la IA, que se trata como dato (CP-102). El tipo real del archivo lo verifica la
// API al confirmar la subida (CP-034). HU-2018: un curso anterior de Storyline (.zip) se lee por diapositiva, con sus
// medios, sin ejecutar su JavaScript (CP-276). SUP-434: se ve el avance de la subida y de la lectura, se avisa si algo
// se queda en cola y se puede quitar un material subido por error.
import { useEffect, useState } from 'react';
import { api, ErrorApi, type Material } from '../api';
import { tiempo } from '../formato';
import { avisoMaterialDetenido, type ProgresoSubida, textoSubida } from './progreso';

const EXTENSIONES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
};
const ACEPTA = [...Object.keys(EXTENSIONES).map((e) => `.${e}`), ...new Set(Object.values(EXTENSIONES))].join(',');
const MEDIO = new Set<Material['tipo']>(['VIDEO', 'AUDIO']);
const NOMBRE_TIPO: Record<Material['tipo'], string> = {
  PDF: 'PDF', WORD: 'Word', POWERPOINT: 'PowerPoint', VIDEO: 'Video', AUDIO: 'Audio', TEMA: 'Tema', STORYLINE: 'Storyline',
};
/** En las presentaciones y en Storyline cada página es una diapositiva. */
const POR_DIAPOSITIVA = new Set<Material['tipo']>(['POWERPOINT', 'STORYLINE']);
const EN_CURSO = new Set<Material['estado']>(['pendiente', 'procesando']);

/** Algunos navegadores no informan el tipo de .docx o .pptx: se toma de la extensión; la API verifica el contenido real. */
function conTipo(archivo: File): File {
  // Windows informa el ZIP como application/x-zip-compressed: la API espera application/zip.
  if (archivo.type === 'application/x-zip-compressed') return new File([archivo], archivo.name, { type: 'application/zip' });
  if (archivo.type) return archivo;
  const tipo = EXTENSIONES[archivo.name.split('.').pop()?.toLowerCase() ?? ''];
  return tipo ? new File([archivo], archivo.name, { type: tipo }) : archivo;
}

function resumen(m: Material): string {
  if (m.tipo === 'TEMA') return 'Sin archivo: la IA parte del tema';
  const medio = MEDIO.has(m.tipo);
  if (m.estado === 'pendiente') return medio ? 'En cola para transcribir' : 'En cola para extraer el texto';
  if (m.estado === 'procesando') return medio ? 'Transcribiendo…' : 'Extrayendo el texto…';
  if (m.estado === 'error') return m.error ?? 'No se pudo leer el archivo';
  if (medio) {
    const n = m.transcripcion.length;
    return `Transcripción${m.duracionS !== null ? ` de ${tiempo(m.duracionS)}` : ''} · ${n} ${n === 1 ? 'fragmento' : 'fragmentos'} con marca de tiempo`;
  }
  const ocr = m.paginas.filter((p) => p.escaneada).length;
  const unidad = POR_DIAPOSITIVA.has(m.tipo) ? 'diapositiva' : 'página';
  const medios = new Set(m.paginas.flatMap((p) => p.medios ?? [])).size;
  return `${m.paginas.length} ${unidad}${m.paginas.length === 1 ? '' : 's'}${ocr ? ` · ${ocr} con OCR` : ''}${medios ? ` · ${medios} ${medios === 1 ? 'medio' : 'medios'}` : ''}`;
}

export function MaterialCliente({ proyectoId, puedeEditar, alCambiar }: { proyectoId: string; puedeEditar: boolean; alCambiar?: (materiales: Material[]) => void }) {
  const [materiales, setMateriales] = useState<Material[] | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [progreso, setProgreso] = useState<ProgresoSubida | null>(null);
  /** El material que se va a quitar (se confirma en la misma fila) y el aviso de lo quitado. */
  const [porQuitar, setPorQuitar] = useState<string | null>(null);
  const [quitando, setQuitando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [tema, setTema] = useState('');
  const [abierto, setAbierto] = useState<string | null>(null);
  const enCurso = Boolean(materiales?.some((m) => EN_CURSO.has(m.estado)));
  /** SUP-434 · La hora con la que se mide cuánto lleva en cola un material (se actualiza mientras hay alguno en curso). */
  const [ahora, setAhora] = useState(0);
  useEffect(() => {
    if (!enCurso) return;
    const marcar = () => setAhora(Date.now());
    const primero = setTimeout(marcar, 0);
    const t = setInterval(marcar, 15_000);
    return () => { clearTimeout(primero); clearInterval(t); };
  }, [enCurso]);

  useEffect(() => {
    api.materiales(proyectoId).then(setMateriales, (e: unknown) =>
      setErrores([e instanceof ErrorApi ? e.message : 'No se pudo cargar el material']));
  }, [proyectoId]);

  useEffect(() => {
    if (materiales) alCambiar?.(materiales);
  }, [materiales, alCambiar]);

  // Mientras el worker extrae el texto, se consulta cada 2 s.
  useEffect(() => {
    if (!enCurso) return;
    const t = setInterval(() => {
      api.materiales(proyectoId).then(setMateriales, () => undefined);
    }, 2000);
    return () => clearInterval(t);
  }, [enCurso, proyectoId]);

  const sumar = (m: Material) => setMateriales((l) => [...(l ?? []).filter((x) => x.id !== m.id), m]);

  async function subir(lista: FileList | null) {
    if (!lista?.length) return;
    setSubiendo(true);
    setErrores([]);
    setAviso('');
    const fallos: string[] = [];
    const archivos = Array.from(lista);
    for (const [i, archivo] of archivos.entries()) {
      const base = { nombre: archivo.name, indice: i + 1, total: archivos.length };
      setProgreso({ ...base, paso: 'subiendo', fraccion: null });
      try {
        const recurso = await api.subir(conTipo(archivo), { proyectoId, origen: 'CLIENTE' }, {
          enviado: (fraccion) => setProgreso({ ...base, paso: 'subiendo', fraccion }),
          verificando: () => setProgreso({ ...base, paso: 'verificando', fraccion: null }),
        });
        setProgreso({ ...base, paso: 'agregando', fraccion: null });
        sumar(await api.agregarMaterial(proyectoId, { recursoId: recurso.id }));
      } catch (e) {
        fallos.push(`«${archivo.name}» no se agregó: ${e instanceof ErrorApi ? e.message : 'error inesperado'}`);
      }
    }
    setErrores(fallos);
    setProgreso(null);
    setSubiendo(false);
  }

  async function quitar(m: Material) {
    setQuitando(true);
    setErrores([]);
    try {
      await api.quitarMaterial(proyectoId, m.id);
      setMateriales((l) => (l ?? []).filter((x) => x.id !== m.id));
      if (abierto === m.id) setAbierto(null);
      setAviso(`Se quitó «${m.nombre ?? m.tema ?? 'el material'}» del proyecto.`);
    } catch (e) {
      setErrores([e instanceof ErrorApi ? e.message : 'No se pudo quitar el material']);
    }
    setPorQuitar(null);
    setQuitando(false);
  }

  async function agregarTema() {
    setErrores([]);
    try {
      sumar(await api.agregarMaterial(proyectoId, { tema: tema.trim() }));
      setTema('');
    } catch (e) {
      setErrores([e instanceof ErrorApi ? e.message : 'No se pudo agregar el tema']);
    }
  }

  const conContenido = (m: Material) => m.estado === 'listo' && (m.paginas.length > 0 || m.transcripcion.length > 0);
  const visto = materiales?.find((m) => m.id === abierto && conContenido(m));

  return (
    <section className="tarjeta kit-bloque" aria-label="Material del cliente">
      <h2>Material del cliente</h2>
      <p className="sec">PDF, Word, PowerPoint, un curso anterior de Storyline (.zip), video o audio. Los documentos se leen por página (las escaneadas pasan por OCR), el curso de Storyline por diapositiva y el video y el audio se transcriben con marcas de tiempo.</p>
      {errores.length ? <div className="nota error" role="alert"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
      {aviso ? <div className="nota" role="status">{aviso}</div> : null}
      {puedeEditar ? (
        <>
          <div className="acciones-form">
            <label className="boton primario">
              {subiendo ? 'Subiendo…' : 'Subir material'}
              <input className="sr" type="file" multiple accept={ACEPTA} disabled={subiendo} aria-label="Archivos del material"
                onChange={(e) => { void subir(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
          {progreso ? (
            <div className="subida-material" role="status" aria-label="Avance de la subida">
              <span className="sec">{textoSubida(progreso)}</span>
              <span className={`barra${progreso.fraccion === null ? ' indeterminada' : ''}`} role="progressbar" aria-label={`Subida de ${progreso.nombre}`}
                aria-valuemin={0} aria-valuemax={100} {...(progreso.fraccion === null ? {} : { 'aria-valuenow': Math.round(progreso.fraccion * 100) })}>
                <i style={progreso.fraccion === null ? undefined : { width: `${Math.round(progreso.fraccion * 100)}%` }} />
              </span>
            </div>
          ) : null}
          <div className="kit-fila">
            <label className="campo material-tema">
              O escribe solo el tema (si el cliente no tiene material)
              <input value={tema} maxLength={500} placeholder="Uso correcto de extintores para personal de oficina" onChange={(e) => setTema(e.target.value)} />
            </label>
            <button className="boton material-agregar" type="button" disabled={tema.trim().length < 3} onClick={() => void agregarTema()}>Agregar tema</button>
          </div>
        </>
      ) : null}

      {materiales === null ? <p className="sec" role="status">Cargando material…</p> : !materiales.length ? (
        <p className="sec">Aún no hay material. Sin material, la IA parte solo del tema.</p>
      ) : (
        <ul className="lista-material" aria-label="Material">
          {materiales.map((m) => {
            const medio = MEDIO.has(m.tipo);
            const avisos = (medio ? m.transcripcion : m.paginas).filter((p) => p.posibleInstruccion).length;
            const unidad = medio ? 'fragmento' : 'página';
            const detenido = avisoMaterialDetenido(m, ahora);
            const nombre = m.nombre ?? m.tema ?? 'el material';
            return (
              <li key={m.id} className="fila-material">
                <span className="chip">{NOMBRE_TIPO[m.tipo]}</span>
                <span className="material-nombre">
                  <b>{m.nombre ?? m.tema}</b>
                  <span className={m.estado === 'error' ? 'sec texto-error' : 'sec'} role={EN_CURSO.has(m.estado) ? 'status' : undefined}>{resumen(m)}</span>
                  {EN_CURSO.has(m.estado) ? <span className="barra indeterminada" role="progressbar" aria-label={`Lectura de ${nombre}`}><i /></span> : null}
                  {detenido ? <span className="sec texto-aviso" role="alert">{detenido}</span> : null}
                </span>
                {avisos ? <span className="chip aviso">{avisos === 1 ? `1 ${unidad} con posible instrucción` : `${avisos} ${unidad}s con posible instrucción`}</span> : null}
                {conContenido(m) ? (
                  <button className="boton" type="button" aria-expanded={abierto === m.id} onClick={() => setAbierto(abierto === m.id ? null : m.id)}>
                    {abierto === m.id ? (medio ? 'Ocultar transcripción' : 'Ocultar texto') : (medio ? 'Ver transcripción' : 'Ver texto')}
                  </button>
                ) : null}
                {puedeEditar && porQuitar !== m.id ? (
                  <button className="boton" type="button" disabled={quitando} aria-label={`Quitar ${nombre}`} onClick={() => setPorQuitar(m.id)}>Quitar</button>
                ) : null}
                {puedeEditar && porQuitar === m.id ? (
                  <span className="fila-chips material-confirmar" role="group" aria-label={`Confirmar quitar ${nombre}`}>
                    <span className="sec">¿Quitar del proyecto? Lo ya generado no cambia.</span>
                    <button className="boton peligro" type="button" disabled={quitando} onClick={() => void quitar(m)}>{quitando ? 'Quitando…' : 'Sí, quitar'}</button>
                    <button className="boton" type="button" disabled={quitando} onClick={() => setPorQuitar(null)}>No</button>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {visto && MEDIO.has(visto.tipo) ? (
        <ol className="paginas-material transcripcion" role="region" aria-label={`Transcripción de ${visto.nombre ?? 'el material'}`}>
          {visto.transcripcion.map((s) => (
            <li key={s.desde} className="segmento" aria-label={`Desde ${tiempo(s.desde)}`}>
              <span className="num sec segmento-tiempo">{tiempo(s.desde)}–{tiempo(s.hasta)}</span>
              <span className="segmento-texto">
                {s.texto}
                {s.posibleInstruccion ? <span className="chip aviso">Posible instrucción: se usa como contenido y la IA no la obedece</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : visto ? (
        <div className="paginas-material" role="region" aria-label={`Texto de ${visto.nombre ?? 'el material'}`}>
          {visto.paginas.map((p) => (
            <article key={p.n} className="pagina-material" aria-label={`${POR_DIAPOSITIVA.has(visto.tipo) ? 'Diapositiva' : 'Página'} ${p.n}`}>
              <header className="fila-chips">
                <b>{POR_DIAPOSITIVA.has(visto.tipo) ? 'Diapositiva' : 'Página'} {p.n}</b>
                {p.escaneada ? <span className="chip ia">Escaneada (OCR)</span> : null}
                {p.posibleInstruccion ? <span className="chip aviso">Posible instrucción</span> : null}
              </header>
              {p.posibleInstruccion ? (
                <p className="nota aviso">Este texto parece una orden para la IA. Se usa como contenido del cliente y la IA no lo obedece; revisa si debe quedar en el curso.</p>
              ) : null}
              <p className="texto-pagina">{p.texto || 'Página sin texto'}</p>
              {p.medios?.length ? (
                <ul className="fila-chips" aria-label={`Medios de la diapositiva ${p.n}`}>
                  {p.medios.map((x) => <li key={x} className="chip">{x}</li>)}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
