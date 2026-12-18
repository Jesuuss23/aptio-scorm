// HU-1805 (ADR-018) · Resultado de la etapa 5 «Ilustraciones»: la dirección de arte que se usó y las imágenes. En la
// muestra se juzga la serie junta (SUP-380): aprobarla dibuja el lote; rehacerla con indicaciones dibuja otra muestra
// sin cobrar el lote. Mientras corre, las imágenes listas aparecen sin esperar al resto.
import { useEffect, useState } from 'react';
import type { IlustracionesCurso, ProveedorImagen } from '@aptio/schema/ilustraciones';
import { NOMBRE_PROVEEDOR_IMAGEN } from '@aptio/schema/ilustraciones';
import { api, ErrorApi } from '../api';
import { usd } from '../formato';

const ORIGEN: Record<IlustracionesCurso['origenDireccion'], string> = {
  curso: 'propia de este curso', kit: 'guardada en el kit', derivada: 'propuesta desde el estilo del kit', base: 'del estilo base (el cliente no tiene kit)',
};

/**
 * Cierre 4.3 · Con qué se dibujó cada imagen: el modelo y cuántas referencias del kit recibió. Sin referencias, Nano
 * Banana Pro dibuja solo con el texto y la serie sale menos pareja: se avisa en la imagen, no solo en el resumen.
 */
function dibujo(x: IlustracionesCurso['imagenes'][number]): { soloTexto: boolean; detalle: string } {
  if (x.reutilizada || !x.referencias) return { soloTexto: false, detalle: x.modelo && !x.reutilizada ? `Modelo: ${x.modelo}` : '' };
  const n = x.referencias.length;
  const con = n === 0 ? 'sin referencias del kit' : n === 1 ? 'con 1 referencia del kit' : `con ${n} referencias del kit`;
  return { soloTexto: n === 0, detalle: `${x.modelo ? `Modelo: ${x.modelo}, ` : 'Dibujada '}${con}` };
}

export function IlustracionesVista({ generacionId, clave }: { generacionId: string; clave?: string }) {
  const [d, setD] = useState<IlustracionesCurso | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    api.etapaGeneracion<IlustracionesCurso>(generacionId, 'ILUSTRACIONES').then(
      (e) => {
        if (!e.datos) return setError('La etapa todavía no tiene imágenes');
        setD(e.datos);
        for (const x of e.datos.imagenes) {
          if (urls[x.recursoId]) continue;
          api.recurso(x.recursoId).then((r) => { if (r.url) setUrls((u) => ({ ...u, [x.recursoId]: r.url! })); }, () => undefined);
        }
      },
      (e: unknown) => setError(e instanceof ErrorApi ? e.message : 'No se pudieron cargar las ilustraciones'),
    );
    // Las URL ya pedidas se conservan entre avances.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generacionId, clave]);

  if (error) return <p className="sec">{error}</p>;
  if (!d) return <p className="sec">Cargando ilustraciones…</p>;
  const costo = d.imagenes.reduce((n, x) => n + x.costoUsd, 0);
  const muestra = d.fase === 'muestra';

  return (
    <section className="ilustraciones" aria-label={muestra ? 'Muestra de ilustraciones' : 'Ilustraciones del curso'}>
      <div className="nota">
        <b>Dirección de arte</b> ({ORIGEN[d.origenDireccion]}) · {NOMBRE_PROVEEDOR_IMAGEN[d.direccion.proveedor]}
        <dl className="ilustraciones-direccion">
          <div><dt>Técnica</dt><dd>{d.direccion.tecnica}</dd></div>
          <div><dt>Luz</dt><dd>{d.direccion.luz}</dd></div>
          <div><dt>Escenario recurrente</dt><dd>{d.direccion.escenario}</dd></div>
          <div><dt>Reglas</dt><dd>{d.direccion.reglas.join(' · ')}</dd></div>
        </dl>
        {d.notas.length ? <p className="sec">Notas de las rondas anteriores: {d.notas.join(' · ')}</p> : null}
      </div>
      {muestra ? (
        <p className="sec">
          Muestra de {d.muestraIds.length} de {d.total} imágenes. Juzga la serie junta: si se ve bien, apruébala y se dibujan las demás con la misma dirección;
          si no, rehazla con tus indicaciones (solo se vuelve a pagar la muestra).
        </p>
      ) : (
        <p className="sec">{d.imagenes.length} de {d.total} imágenes{costo > 0 ? ` · ${usd(costo)}` : ''}{d.simulada ? ' · imágenes simuladas de prueba' : ''}.</p>
      )}
      {d.advertencias.map((a) => <div key={a} className="nota aviso">{a}</div>)}
      <ul className="ilustraciones-lista">
        {d.imagenes.map((x) => (
          <li key={x.pedidoId}>
            <figure>
              {urls[x.recursoId] ? <img src={urls[x.recursoId]} alt={x.decorativa ? '' : x.alt} /> : <span className="ilustracion-cargando" aria-hidden="true" />}
              <figcaption>
                <b>{x.pantallaId}</b> · {x.uso}{x.reutilizada ? <span className="chip">De la biblioteca</span> : null}{x.respaldo ? <span className="chip aviso">Del respaldo: {NOMBRE_PROVEEDOR_IMAGEN[x.respaldo as ProveedorImagen] ?? x.respaldo}</span> : null}
                {x.revisarColor?.length ? <span className="chip aviso">Revisar color</span> : null}
                {dibujo(x).soloTexto ? <span className="chip aviso">Solo con texto, sin referencias</span> : null}
                <span className="sec">{x.alt}</span>
                {dibujo(x).detalle ? <span className="sec">{dibujo(x).detalle}</span> : null}
                {x.revisarColor?.map((m) => <span key={m} className="sec">{m}</span>)}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
