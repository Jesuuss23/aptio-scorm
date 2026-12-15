// HU-2012 (ADR-025) · El personaje propio del cliente en el kit («nuestra presentadora»): de 1 a 4 imágenes con su vista
// (la primera es la principal), su escenario típico, su voz, los rasgos fijos que van en cada prompt (en inglés) y los
// derechos. Sin titular y licencia no se guarda; basado en una persona real, exige el consentimiento firmado. La licencia
// de banco de imágenes solo avisa. Los logos nunca los genera la IA: van como capa. La ficha se aprueba aparte (HU-2013).
import { useEffect, useState } from 'react';
import {
  AVISO_STOCK, erroresPersonajeKit, LICENCIAS_PERSONAJE, LIMITES_PERSONAJE, NOMBRE_LICENCIA_PERSONAJE, NOMBRE_VISTA, type PersonajeKit, VISTAS_PERSONAJE, type VistaPersonaje,
} from '@aptio/schema/personaje-kit';
import { api, ErrorApi, type Kit, type PersonajeClienteKit as PersonajeVista } from '../api';
import { FichaPersonajeKit } from './FichaPersonajeKit';

const MIME_IMAGEN = 'image/png,image/jpeg,image/webp';
const MIME_DOCUMENTO = 'application/pdf,image/png,image/jpeg';

const vacio = (): PersonajeVista => ({
  nombre: '', descripcionPrompt: '', referencias: [], escenarioRecursoId: null, voz: null, logosComoCapa: true,
  derechos: { titular: '', licencia: 'propio', evidenciaRecursoId: null, basadoEnPersonaReal: false, consentimientoRecursoId: null }, fichaAprobada: false,
});

/** Lo que se manda a la API: sin URL ni avisos. */
const aGuardar = (p: PersonajeVista): PersonajeKit => ({
  nombre: p.nombre, descripcionPrompt: p.descripcionPrompt, referencias: p.referencias.map(({ recursoId, vista }) => ({ recursoId, vista })),
  escenarioRecursoId: p.escenarioRecursoId ?? null, voz: p.voz, logosComoCapa: true, derechos: p.derechos, fichaAprobada: false,
});

export function PersonajeClienteKit({ clienteId, kit, puedeEditar, puedeAprobar = false, alGuardar, alConflicto }: { clienteId: string; kit: Kit | null; puedeEditar: boolean; puedeAprobar?: boolean; alGuardar: (k: Kit) => void; alConflicto: () => void }) {
  const [p, setP] = useState<PersonajeVista | null>(kit?.personajeCliente ?? null);
  const [subiendo, setSubiendo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  // Nombres de los documentos subidos en esta sesión (el kit guarda solo su id).
  const [documentos, setDocumentos] = useState<Record<string, string>>({});
  useEffect(() => {
    setP(kit?.personajeCliente ?? null);
    // Solo cuando cambia el kit leído (otra versión).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit?.id, kit?.version]);

  if (!kit) {
    return (
      <div className="kit-bloque">
        <h3>Personaje del cliente</h3>
        <p className="sec">Guarda el kit antes de agregar el personaje del cliente.</p>
      </div>
    );
  }
  const cambiar = (c: Partial<PersonajeVista>) => { setP((x) => ({ ...(x ?? vacio()), ...c })); setAviso(''); };
  const derechos = (c: Partial<PersonajeVista['derechos']>) => setP((x) => { const b = x ?? vacio(); return { ...b, derechos: { ...b.derechos, ...c } }; });

  async function subir(archivo: File | undefined, destino: 'referencia' | 'escenario' | 'evidencia' | 'consentimiento') {
    if (!archivo) return;
    setSubiendo(destino);
    setError('');
    try {
      const r = await api.subir(archivo, { clienteId, origen: 'SUBIDO' });
      setAviso('');
      if (destino === 'referencia') {
        setP((x) => { const b = x ?? vacio(); return { ...b, referencias: [...b.referencias, { recursoId: r.id, vista: (b.referencias.length ? 'expresion' : 'frente') as VistaPersonaje, ...(r.url ? { url: r.url } : {}) }] }; });
      } else if (destino === 'escenario') {
        setP((x) => ({ ...(x ?? vacio()), escenarioRecursoId: r.id, ...(r.url ? { escenarioUrl: r.url } : {}) }));
      } else {
        setDocumentos((d) => ({ ...d, [r.id]: r.nombre }));
        derechos(destino === 'evidencia' ? { evidenciaRecursoId: r.id } : { consentimientoRecursoId: r.id });
      }
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo subir el archivo');
    }
    setSubiendo('');
  }

  const errores = p ? erroresPersonajeKit(aGuardar(p)) : [];
  async function guardar(quitar = false) {
    if (!kit) return;
    setGuardando(true);
    setError('');
    try {
      const k = await api.guardarPersonajeCliente(clienteId, quitar || !p ? null : aGuardar(p), kit.version);
      alGuardar(k);
      setAviso(quitar ? 'Se quitó el personaje del cliente.' : 'Personaje guardado. Su ficha queda por aprobar: hasta entonces no se genera nada con él.');
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) alConflicto();
      else setError(e instanceof ErrorApi ? e.message : 'No se pudo guardar el personaje');
    }
    setGuardando(false);
  }
  const archivo = (id: string | null | undefined) => (id ? documentos[id] ?? 'Documento guardado' : 'Sin documento');
  const subida = (destino: 'referencia' | 'escenario' | 'evidencia' | 'consentimiento', texto: string, etiqueta: string, mime: string) => (
    <label className="boton">
      {subiendo === destino ? 'Subiendo…' : texto}
      <input className="sr" type="file" accept={mime} disabled={Boolean(subiendo)} onChange={(e) => { void subir(e.target.files?.[0], destino); e.target.value = ''; }} aria-label={etiqueta} />
    </label>
  );

  return (
    <div className="kit-bloque" role="group" aria-label="Personaje del cliente">
      <div className="kit-cabecera">
        <h3>Personaje del cliente</h3>
        {p ? <span className={`chip ${kit.personajeCliente?.fichaAprobada ? 'validado' : 'aviso'}`}>{kit.personajeCliente?.fichaAprobada ? 'Ficha aprobada' : 'Ficha por aprobar'}</span> : null}
      </div>
      <p className="sec">
        El avatar propio del cliente, por ejemplo su presentadora. La IA lo pone en las ilustraciones y, en clips cortos, lo
        hace hablar. Los logos del cliente nunca los dibuja la IA: van encima, como capa.
      </p>
      {!p ? (
        puedeEditar ? <div className="acciones-form"><button className="boton" type="button" onClick={() => setP(vacio())}>Agregar personaje del cliente</button></div> : <p className="sec">Este cliente no tiene personaje propio.</p>
      ) : (
        <>
          <label className="campo">
            Nombre del personaje
            <input value={p.nombre} maxLength={LIMITES_PERSONAJE.nombre} disabled={!puedeEditar} onChange={(e) => cambiar({ nombre: e.target.value })} />
          </label>
          <label className="campo">
            Rasgos fijos (en inglés)
            <textarea value={p.descripcionPrompt} maxLength={LIMITES_PERSONAJE.rasgos} rows={3} disabled={!puedeEditar} onChange={(e) => cambiar({ descripcionPrompt: e.target.value })}
              placeholder="Same woman: dark wavy shoulder-length hair, beige blazer, white blouse, red lanyard with a blank ID badge." />
          </label>
          <h4>Imágenes del personaje</h4>
          <p className="sec">De 1 a {LIMITES_PERSONAJE.referencias}: de frente, de perfil, de espalda o con otra expresión. La primera es la principal.</p>
          {p.referencias.length ? (
            <ul className="referencias-estilo">
              {p.referencias.map((r, i) => (
                <li key={r.recursoId} className="referencia-estilo">
                  {r.url ? <img src={r.url} alt={`Imagen ${i + 1} del personaje`} /> : <span className="sec">Imagen {i + 1}</span>}
                  <label className="campo">
                    Vista de la imagen {i + 1}
                    <select value={r.vista} disabled={!puedeEditar} onChange={(e) => cambiar({ referencias: p.referencias.map((x, j) => (j === i ? { ...x, vista: e.target.value as VistaPersonaje } : x)) })}>
                      {VISTAS_PERSONAJE.map((v) => <option key={v} value={v}>{NOMBRE_VISTA[v]}</option>)}
                    </select>
                  </label>
                  {puedeEditar ? <button className="boton" type="button" onClick={() => cambiar({ referencias: p.referencias.filter((_, j) => j !== i) })}>Quitar imagen {i + 1}</button> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {puedeEditar && p.referencias.length < LIMITES_PERSONAJE.referencias ? <div className="acciones-form">{subida('referencia', 'Subir imagen del personaje', 'Archivo de la imagen del personaje', MIME_IMAGEN)}</div> : null}
          <h4>Escenario</h4>
          <p className="sec">La escena típica del cliente (su oficina, su planta, el campo). Sin ella, la IA inventa otra.</p>
          {p.escenarioUrl ? <img className="escenario-personaje" src={p.escenarioUrl} alt="Escenario del personaje" /> : null}
          {puedeEditar ? <div className="acciones-form">{subida('escenario', p.escenarioRecursoId ? 'Cambiar escenario' : 'Subir escenario', 'Archivo del escenario', MIME_IMAGEN)}</div> : null}
          <h4>Voz</h4>
          <label className="campo">
            Voz del personaje (de Eleven v4)
            <input value={p.voz?.nombre ?? ''} maxLength={LIMITES_PERSONAJE.voz} disabled={!puedeEditar} placeholder="Roxas"
              onChange={(e) => cambiar({ voz: e.target.value.trim() ? { id: e.target.value.trim().toLowerCase(), nombre: e.target.value, origen: p.voz?.origen ?? 'catalogo' } : null })} />
          </label>
          <h4>Derechos</h4>
          <label className="campo">
            Titular (quién es dueño del personaje)
            <input value={p.derechos.titular} maxLength={LIMITES_PERSONAJE.titular} disabled={!puedeEditar} onChange={(e) => derechos({ titular: e.target.value })} />
          </label>
          <label className="campo">
            Licencia
            <select value={p.derechos.licencia} disabled={!puedeEditar} onChange={(e) => derechos({ licencia: e.target.value as PersonajeKit['derechos']['licencia'] })}>
              {LICENCIAS_PERSONAJE.map((l) => <option key={l} value={l}>{NOMBRE_LICENCIA_PERSONAJE[l]}</option>)}
            </select>
          </label>
          {p.derechos.licencia === 'stock' ? <p className="nota aviso" role="note">{AVISO_STOCK}</p> : null}
          <p className="sec">Evidencia de la licencia: {archivo(p.derechos.evidenciaRecursoId)}</p>
          {puedeEditar ? <div className="acciones-form">{subida('evidencia', 'Subir contrato o licencia', 'Archivo de la evidencia de la licencia', MIME_DOCUMENTO)}</div> : null}
          <label className="casilla">
            <input type="checkbox" checked={p.derechos.basadoEnPersonaReal} disabled={!puedeEditar} onChange={(e) => derechos({ basadoEnPersonaReal: e.target.checked })} />
            Está basado en una persona real
          </label>
          {p.derechos.basadoEnPersonaReal ? (
            <>
              <p className="sec">Consentimiento firmado: {archivo(p.derechos.consentimientoRecursoId)}</p>
              {puedeEditar ? <div className="acciones-form">{subida('consentimiento', 'Subir consentimiento', 'Archivo del consentimiento', MIME_DOCUMENTO)}</div> : null}
            </>
          ) : null}
          {errores.length ? <p className="nota aviso">{errores[0]}</p> : null}
        </>
      )}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? <div className="nota validado" role="status">{aviso}</div> : null}
      {puedeEditar && p ? (
        <div className="acciones-form">
          <button className="boton primario" type="button" disabled={guardando || errores.length > 0} onClick={() => void guardar()}>{guardando ? 'Guardando…' : 'Guardar personaje'}</button>
          {kit.personajeCliente ? <button className="boton peligro" type="button" disabled={guardando} onClick={() => void guardar(true)}>Quitar personaje</button> : null}
        </div>
      ) : null}
      {kit.personajeCliente ? (
        <FichaPersonajeKit key={`${kit.id}-${kit.personajeCliente.nombre}-${kit.personajeCliente.fichaAprobada ? 'a' : 'p'}`} clienteId={clienteId} puedeGenerar={puedeEditar} puedeAprobar={puedeAprobar}
          alAprobar={() => void api.kit(clienteId).then(alGuardar).catch(() => undefined)} />
      ) : null}
    </div>
  );
}
