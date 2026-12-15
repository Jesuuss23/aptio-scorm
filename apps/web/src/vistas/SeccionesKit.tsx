// SUP-439 · Piezas del kit por secciones: el índice lateral fijo y cada sección que se contrae. El contenido de una
// sección cerrada sigue montado (solo se oculta), para no perder lo que se estaba editando.
import type { ReactNode } from 'react';
import { type Abiertas, idSeccionKit, SECCIONES_KIT, type SeccionKit, todasAbiertas } from './secciones-kit';

export function IndiceKit({
  abiertas,
  alIr,
  alTodas,
  resumen,
}: {
  abiertas: Abiertas;
  alIr: (id: SeccionKit) => void;
  alTodas: (abierta: boolean) => void;
  resumen: Partial<Record<SeccionKit, string>>;
}) {
  const todasA = todasAbiertas(abiertas);
  return (
    <nav className="kit-indice" aria-label="Secciones del kit">
      <ol>
        {SECCIONES_KIT.map((s) => (
          <li key={s.id}>
            <a
              href={`#${idSeccionKit(s.id)}`}
              aria-current={abiertas[s.id] ? 'true' : undefined}
              onClick={(e) => {
                e.preventDefault();
                alIr(s.id);
              }}
            >
              <span>{s.titulo}</span>
              {resumen[s.id] ? <small>{resumen[s.id]}</small> : null}
            </a>
          </li>
        ))}
      </ol>
      <button type="button" className="boton" onClick={() => alTodas(!todasA)}>
        {todasA ? 'Contraer todo' : 'Abrir todo'}
      </button>
    </nav>
  );
}

/** `bloqueado` desactiva los campos de la sección, no su título: quien solo ve el kit también puede abrirla. */
export function SeccionKitPlegable({
  id,
  abierta,
  alAlternar,
  resumen,
  bloqueado = false,
  children,
}: {
  id: SeccionKit;
  abierta: boolean;
  alAlternar: () => void;
  resumen?: string | undefined;
  bloqueado?: boolean;
  children: ReactNode;
}) {
  const titulo = SECCIONES_KIT.find((s) => s.id === id)!.titulo;
  const cuerpo = `${idSeccionKit(id)}-cuerpo`;
  return (
    <div className="kit-seccion" id={idSeccionKit(id)} data-abierta={abierta}>
      <h3 className="kit-seccion-titulo">
        <button type="button" aria-expanded={abierta} aria-controls={cuerpo} onClick={alAlternar}>
          <span className="kit-seccion-flecha" aria-hidden="true">
            {abierta ? '▾' : '▸'}
          </span>
          <span>{titulo}</span>
          {!abierta && resumen ? <small className="sec">{resumen}</small> : null}
        </button>
      </h3>
      <fieldset className="sin-borde kit-seccion-cuerpo" id={cuerpo} hidden={!abierta} disabled={bloqueado}>
        {children}
      </fieldset>
    </div>
  );
}
