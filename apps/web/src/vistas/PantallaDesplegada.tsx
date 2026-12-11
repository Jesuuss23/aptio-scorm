// HU-1821 · Desplegar una pantalla durante la revisión: al terminar la etapa Pantallas, cada miniatura se abre en grande
// con el mismo reproductor de la vista previa (voz incluida cuando ya la hay), en modo revisión para ir a cualquier
// pantalla sin salir del panel. HU-1822 (parte 1) · «Editar esta pantalla» lleva al editor sobre la pantalla que se ve.
import { type CursoReproductor, montar, type Reproductor } from '@aptio/player';
import { useEffect, useRef, useState } from 'react';
import { api, type Curso, ErrorApi, type Kit } from '../api';
import { navegar } from '../ruta';
import './fuentes-kit';

const DISPOSITIVOS = [
  { id: 'celular', nombre: 'Celular' },
  { id: 'escritorio', nombre: 'Escritorio' },
] as const;
type Dispositivo = (typeof DISPOSITIVOS)[number]['id'];

export function PantallaDesplegada({ proyectoId, pantallaId, alCerrar }: { proyectoId: string; pantallaId: string; alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const contenedor = useRef<HTMLDivElement>(null);
  const reproductor = useRef<Reproductor | null>(null);
  const [curso, setCurso] = useState<Curso | null>(null);
  const [kit, setKit] = useState<Kit | null>(null);
  const [error, setError] = useState('');
  const [dispositivo, setDispositivo] = useState<Dispositivo>('escritorio');
  const [actual, setActual] = useState(pantallaId);
  // Al cambiar de dispositivo el reproductor se vuelve a montar en la pantalla que se estaba viendo.
  const ultima = useRef(pantallaId);

  useEffect(() => {
    dialogo.current?.showModal();
    api.proyecto(proyectoId).then((p) => api.kit(p.clienteId).then(setKit, () => setKit(null)), () => setKit(null));
    api.curso(proyectoId).then(setCurso, (e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar la pantalla'));
  }, [proyectoId]);

  useEffect(() => {
    if (!curso || !contenedor.current) return;
    const r = montar(contenedor.current, curso.documento as unknown as CursoReproductor, {
      kit: kit ? { paleta: kit.paleta, tipografias: kit.tipografias, personaje: kit.personaje?.nombre ?? null } : {},
      revision: true,
      inicio: ultima.current,
      urlRecurso: (id) => curso.urlsRecursos?.[id],
      cargarSvg: async (id) => curso.svgPersonajes?.[id],
      cargarSubtitulos: async (id) => curso.subtitulos?.[id],
      alCambiar: (e) => {
        ultima.current = e.pantallaId;
        setActual(e.pantallaId);
      },
    });
    reproductor.current = r;
    return () => {
      r.destruir();
      reproductor.current = null;
    };
  }, [curso, kit, dispositivo]);

  const pantallas = curso ? (curso.documento as unknown as CursoReproductor).modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas)) : [];
  const vista = pantallas.find((p) => p.id === actual);
  const editor = `/proyectos/${proyectoId}/editor?pantalla=${encodeURIComponent(actual)}`;

  return (
    <dialog ref={dialogo} className="confirmar-exportar dialogo-pantalla" aria-labelledby="pantalla-desplegada-titulo" onClose={alCerrar}>
      <div className="dialogo-pantalla-cabecera">
        <h2 id="pantalla-desplegada-titulo">Pantalla {actual}{vista ? ` · ${vista.titulo.es ?? vista.titulo.en ?? ''}` : ''}</h2>
        <button className="boton" type="button" onClick={() => dialogo.current?.close()}>Cerrar</button>
      </div>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {!curso && !error ? <p className="sec" role="status">Cargando la pantalla…</p> : null}
      <div className="kit-fila">
        <div className="opciones" role="group" aria-label="Dispositivo">
          {DISPOSITIVOS.map((x) => (
            <button key={x.id} type="button" className="opcion" aria-pressed={dispositivo === x.id} onClick={() => setDispositivo(x.id)}>{x.nombre}</button>
          ))}
        </div>
        {pantallas.length ? (
          <label className="campo vista-previa-ir">
            Ir a la pantalla
            <select value={actual} onChange={(e) => reproductor.current?.ir(e.target.value)}>
              {pantallas.map((p, i) => <option key={p.id} value={p.id}>{String(i + 1).padStart(2, '0')} · {p.id} · {p.titulo.es ?? p.titulo.en}</option>)}
            </select>
          </label>
        ) : null}
      </div>
      <div className={`vista-previa-marco ${dispositivo}`}>
        <div ref={contenedor} className="vista-previa-reproductor" data-dispositivo={dispositivo} />
      </div>
      <p className="sec">Así se verá en el LMS. Para cambiar textos, posiciones o la imagen, edita la pantalla; al volver, apruébala o pide rehacerla.</p>
      <div className="acciones-form">
        <a className="boton primario" href={editor} onClick={(e) => { e.preventDefault(); dialogo.current?.close(); navegar(editor); }}>Editar esta pantalla</a>
      </div>
    </dialog>
  );
}
