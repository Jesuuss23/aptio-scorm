// SUP-445 · Recursos descargables del curso: PDF que el participante descarga desde «Recursos» en el reproductor. Se
// suben al proyecto, cada uno con su título en los idiomas del curso, y se guardan con la navegación.
import { useState } from 'react';
import { MAX_DESCARGABLES, MIME_DESCARGABLE } from '@aptio/schema/descargables';
import { api, type DescargableCurso, ErrorApi } from '../api';

const NOMBRE = { es: 'español', en: 'inglés' } as const;
/** Id del descargable desde el nombre del archivo, sin repetir. */
const idDe = (nombre: string, usados: Set<string>) => {
  const base = (nombre.replace(/\.pdf$/i, '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'recurso').padEnd(2, '0');
  let id = base;
  for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
  return id;
};

export function EditorDescargables({ proyectoId, descargables, idiomas, editan, cambiar }: {
  proyectoId: string; descargables: DescargableCurso[]; idiomas: ('es' | 'en')[]; editan: boolean; cambiar: (d: DescargableCurso[]) => void;
}) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const bilingue = idiomas.length > 1;

  async function subir(archivo: File | undefined) {
    if (!archivo) return;
    setError('');
    if (archivo.type !== MIME_DESCARGABLE) {
      setError('Sube un archivo PDF');
      return;
    }
    setSubiendo(true);
    try {
      const r = await api.subir(archivo, { proyectoId, origen: 'SUBIDO' });
      const titulo = r.nombre.replace(/\.pdf$/i, '');
      cambiar([...descargables, { id: idDe(r.nombre, new Set(descargables.map((x) => x.id))), recursoId: r.id, titulo: { [idiomas[0]!]: titulo }, nombre: r.nombre }]);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo subir el PDF');
    }
    setSubiendo(false);
  }
  const poner = (i: number, idioma: 'es' | 'en', valor: string) => cambiar(descargables.map((x, k) => (k !== i ? x : { ...x, titulo: { ...x.titulo, [idioma]: valor } })));
  const mover = (i: number) => { const x = [...descargables]; [x[i - 1], x[i]] = [x[i]!, x[i - 1]!]; cambiar(x); };

  return (
    <fieldset className="editor-glosario editor-descargables" disabled={!editan}>
      <legend>Recursos descargables</legend>
      <p className="sec">
        El participante los descarga desde «Recursos» en el curso, por ejemplo una guía o una ficha. Solo PDF, hasta {MAX_DESCARGABLES}.
        Los documentos del cliente que usaste para crear el curso no se incluyen.
      </p>
      {descargables.length ? (
        <ol className="lista-glosario">
          {descargables.map((x, i) => (
            <li key={x.id} className="termino-glosario">
              <p className="sec">Archivo: {x.nombre || 'PDF'}</p>
              {idiomas.map((idioma) => (
                <div key={idioma}>
                  <label htmlFor={`descargable-${i}-${idioma}`}>Título del recurso {i + 1}{bilingue ? ` en ${NOMBRE[idioma]}` : ''}</label>
                  <input id={`descargable-${i}-${idioma}`} type="text" maxLength={120} value={x.titulo[idioma] ?? ''} onChange={(e) => poner(i, idioma, e.target.value)} />
                </div>
              ))}
              <div className="acciones-form">
                <button type="button" className="boton" disabled={i === 0} onClick={() => mover(i)}>Subir el recurso {i + 1}</button>
                <button type="button" className="boton" onClick={() => cambiar(descargables.filter((_, k) => k !== i))}>Quitar el recurso {i + 1}</button>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="sec">Sin recursos: el botón «Recursos» no aparece en el curso.</p>}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {descargables.length < MAX_DESCARGABLES ? (
        <label className="boton">
          {subiendo ? 'Subiendo…' : '+ Subir PDF'}
          <input className="sr" type="file" accept={MIME_DESCARGABLE} disabled={subiendo || !editan} aria-label="Archivo PDF del recurso" onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      ) : null}
    </fieldset>
  );
}
