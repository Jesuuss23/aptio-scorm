// HU-2016 (ADR-025) · Voces diseñadas en el kit: se describe cómo debe sonar la voz (por ejemplo, la narradora peruana
// que faltaba) y la IA la crea con una frase de muestra. Antes de ofrecerla se prueba en Eleven v4; si pasa, se escuchan
// la muestra y la prueba y se puede poner como voz principal del idioma. Mientras se hace, la vista consulta cada 2 s.
import { useEffect, useState } from 'react';
import { costoVozDisenadaUsd, DESCRIPCION_VOZ_PERUANA, erroresVozDisenada, TEXTO_MUESTRA_VOZ } from '@aptio/schema/voz-disenada';
import { api, ErrorApi, type Kit, type VozDisenada } from '../api';

const ESTADO: Record<string, { texto: string; tono: string }> = {
  GENERANDO: { texto: 'Diseñándose', tono: 'aviso' },
  COMPROBANDO: { texto: 'Probando en Eleven v4', tono: 'aviso' },
  LISTA: { texto: 'Lista', tono: 'validado' },
  ERROR: { texto: 'Error', tono: 'error' },
};
const usd = (n: number) => `US$ ${n.toFixed(3)}`;

export function VocesDisenadasKit({ clienteId, kit, puedeEditar, conIngles, alUsar, alConflicto }: {
  clienteId: string; kit: Kit; puedeEditar: boolean; conIngles: boolean; alUsar: (k: Kit) => void; alConflicto: () => void;
}) {
  const [voces, setVoces] = useState<VozDisenada[] | null>(null);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState(DESCRIPCION_VOZ_PERUANA);
  const [texto, setTexto] = useState(TEXTO_MUESTRA_VOZ);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  // Si no se pueden leer, la tarjeta no aparece (el resto del kit sigue funcionando).
  useEffect(() => { api.vocesDisenadas(clienteId).then(setVoces, () => undefined); }, [clienteId]);
  const enCurso = voces?.some((v) => v.estado === 'GENERANDO' || v.estado === 'COMPROBANDO') ?? false;
  useEffect(() => {
    if (!enCurso) return;
    const t = setTimeout(() => { api.vocesDisenadas(clienteId).then(setVoces, () => undefined); }, 2000);
    return () => clearTimeout(t);
  }, [clienteId, enCurso, voces]);

  if (!voces) return null;
  const errores = erroresVozDisenada({ nombre, descripcion, texto });

  async function disenar() {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      await api.disenarVoz(clienteId, { nombre, descripcion, texto });
      setAviso(`Se está diseñando «${nombre.trim()}». Tarda unos segundos: luego se prueba en Eleven v4.`);
      setNombre('');
      setVoces(await api.vocesDisenadas(clienteId));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo diseñar la voz.');
    } finally {
      setOcupado(false);
    }
  }

  async function usar(v: VozDisenada, idioma: 'es' | 'en') {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      alUsar(await api.usarVozDisenada(clienteId, v.id, { idioma, version: kit.version }));
      setAviso(`«${v.nombre}» es ahora la voz principal en ${idioma === 'es' ? 'español' : 'inglés'}.`);
      setVoces(await api.vocesDisenadas(clienteId));
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'KIT_DESACTUALIZADO') alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo usar la voz.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="kit-bloque voces-disenadas" aria-labelledby="voces-disenadas-titulo">
      <h3 id="voces-disenadas-titulo">Voces diseñadas</h3>
      <p className="sec">
        Describe cómo debe sonar la voz y la IA la crea con la frase de muestra. Antes de ofrecerla, se prueba con Eleven v4,
        la voz de las narraciones. La descripción funciona mejor en inglés.
      </p>
      {puedeEditar ? (
        <>
          <label className="campo">
            Nombre de la voz
            <input value={nombre} maxLength={60} placeholder="Lucía, narradora peruana" onChange={(e) => setNombre(e.target.value)} />
          </label>
          <label className="campo">
            Cómo debe sonar
            <textarea rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </label>
          <label className="campo">
            Frase de muestra
            <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          {nombre && errores.length ? <p className="sec">{errores[0]}.</p> : null}
          <div className="acciones-form">
            <button className="boton ia" type="button" disabled={ocupado || enCurso || errores.length > 0} onClick={() => void disenar()}>
              {`✦ Diseñar la voz (unos ${usd(costoVozDisenadaUsd(texto))})`}
            </button>
          </div>
        </>
      ) : null}
      {aviso ? <p className="nota validado" role="status">{aviso}</p> : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {voces.length ? (
        <ul className="voces-lista" aria-label="Voces diseñadas del cliente">
          {voces.map((v) => (
            <li key={v.id} aria-label={`Voz ${v.nombre}`}>
              <div className="voz-cabeza">
                <span><strong>{v.nombre}</strong>{v.enUso ? ' · en uso en el kit' : ''}</span>
                <span className={`chip ${ESTADO[v.estado]?.tono ?? ''}`}>{ESTADO[v.estado]?.texto ?? v.estado}</span>
              </div>
              <p className="sec">{v.descripcion}</p>
              {v.estado === 'ERROR' && v.motivo ? <p className="sec">{v.motivo}</p> : null}
              {v.muestraUrl ? <audio controls preload="none" src={v.muestraUrl} aria-label={`Muestra de ${v.nombre}`} /> : null}
              {v.pruebaUrl ? <audio controls preload="none" src={v.pruebaUrl} aria-label={`${v.nombre} con Eleven v4`} /> : null}
              {v.estado === 'LISTA' && puedeEditar ? (
                <div className="acciones-form">
                  <button className="boton" type="button" disabled={ocupado} onClick={() => void usar(v, 'es')}>Usar como voz principal en español</button>
                  {conIngles ? <button className="boton" type="button" disabled={ocupado} onClick={() => void usar(v, 'en')}>Usar como voz principal en inglés</button> : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
