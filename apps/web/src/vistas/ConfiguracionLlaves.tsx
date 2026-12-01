// HU-1801 (ADR-013) · Configuración › Llaves. El superadmin pega cada llave una vez: queda guardada y cifrada, con su
// marca «Guardada ✓», y nunca vuelve a mostrarse. Solo se prueba o se elimina; para cambiarla, se elimina y se guarda la
// nueva. Sin llave en el panel, el sistema sigue con la del .env del servidor. Una pestaña por sección.
import { validarLlave } from '@aptio/schema/llaves';
import { Cabecera } from '@aptio/ui';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { api, ErrorApi, type EstadoLlave, type Llaves, type ServicioLlaves } from '../api';

const mensajeDe = (e: unknown, defecto: string) => (e instanceof ErrorApi ? e.message : defecto);
const fecha = (iso: string) => new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' }).format(new Date(iso));
const MODOS = { kms: 'cifradas con AWS KMS', clave: 'cifradas con la clave maestra del servidor', desarrollo: 'cifradas con la clave de desarrollo (no uses llaves reales aquí)' } as const;

type Aviso = { tipo: 'ok' | 'error'; texto: string } | null;

export function ConfiguracionLlaves() {
  const [datos, setDatos] = useState<Llaves | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState<Aviso>(null);
  const [seccion, setSeccion] = useState('ia');
  const pestanas = useRef<HTMLDivElement>(null);

  const cargar = () => api.llaves().then((r) => { setDatos(r); setError(''); }, (e: unknown) => setError(mensajeDe(e, 'No se pudieron cargar las llaves')));
  useEffect(() => { void cargar(); }, []);

  // Flechas izquierda y derecha, Inicio y Fin entre pestañas (patrón ARIA de pestañas).
  function teclaPestana(e: KeyboardEvent<HTMLButtonElement>) {
    if (!datos) return;
    const ids = datos.secciones.map((s) => s.codigo);
    const i = ids.indexOf(seccion);
    const n = ids.length;
    const destino = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (destino < 0) return;
    e.preventDefault();
    setSeccion(ids[destino]!);
    pestanas.current?.querySelector<HTMLButtonElement>(`#pestana-llaves-${ids[destino]}`)?.focus();
  }

  const actual = datos?.secciones.find((s) => s.codigo === seccion);
  return (
    <>
      <Cabecera titulo="Llaves" subtitulo="Las llaves de los proveedores (IA, pagos, facturación, CRM, correo y Google), guardadas y cifradas." />
      <section className="tarjeta facturacion-panel" aria-labelledby="titulo-llaves">
        <h2 id="titulo-llaves">Bóveda de llaves</h2>
        <p className="sec">
          Pega cada llave una vez: queda guardada y cifrada, y no se vuelve a mostrar. Solo puedes probarla o eliminarla; para cambiarla, elimínala y guarda la nueva. Mientras no guardes una llave
          aquí, el sistema usa la del servidor (.env).
        </p>
        {datos ? (
          datos.boveda.disponible
            ? <p className="sec">Las llaves quedan {MODOS[datos.boveda.modo ?? 'desarrollo']}.</p>
            : <div className="nota aviso" role="status">Este servidor todavía no puede guardar llaves: define BOVEDA_CLAVE_MAESTRA (o BOVEDA_KMS_ID en la nube) y reinícialo. Mientras tanto se usan las del .env.</div>
        ) : null}
        {error ? <div className="nota error" role="alert">{error}</div> : null}
        {aviso ? <div className={`nota ${aviso.tipo === 'ok' ? 'validado' : 'error'}`} role={aviso.tipo === 'ok' ? 'status' : 'alert'}>{aviso.texto}</div> : null}
        {!datos ? (!error ? <p className="sec" role="status">Cargando las llaves…</p> : null) : (
          <>
            <div className="opciones pestanas-editor" role="tablist" aria-label="Secciones de llaves" ref={pestanas}>
              {datos.secciones.map((s) => (
                <button key={s.codigo} type="button" role="tab" id={`pestana-llaves-${s.codigo}`} className="opcion" aria-selected={seccion === s.codigo} aria-controls={`panel-llaves-${s.codigo}`}
                  tabIndex={seccion === s.codigo ? 0 : -1} onClick={() => setSeccion(s.codigo)} onKeyDown={teclaPestana}>{s.nombre}</button>
              ))}
            </div>
            {actual ? (
              <div role="tabpanel" id={`panel-llaves-${actual.codigo}`} aria-labelledby={`pestana-llaves-${actual.codigo}`} className="llaves-panel">
                {actual.servicios.map((x) => (
                  <Servicio key={x.codigo} servicio={x} puedeGuardar={datos.boveda.disponible} alCambiar={async (a) => { setAviso(a); await cargar(); }} />
                ))}
              </div>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}

function Servicio({ servicio, puedeGuardar, alCambiar }: { servicio: ServicioLlaves; puedeGuardar: boolean; alCambiar: (a: Aviso) => Promise<void> }) {
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [probando, setProbando] = useState(false);
  const id = `servicio-${servicio.codigo}`;

  async function probar() {
    setProbando(true);
    setResultado(null);
    try {
      const r = await api.probarLlaves(servicio.codigo);
      setResultado({ ok: r.ok, texto: r.mensaje });
    } catch (e) {
      setResultado({ ok: false, texto: mensajeDe(e, 'No se pudo probar') });
    }
    setProbando(false);
  }

  return (
    <section className="tarjeta llaves-servicio" aria-labelledby={`${id}-titulo`}>
      <div className="tarjeta-cabeza">
        <h3 id={`${id}-titulo`}>{servicio.nombre}</h3>
        <a className="boton" href={servicio.enlace} target="_blank" rel="noopener noreferrer">Conseguir la llave<span className="sr"> de {servicio.nombre} (se abre en otra pestaña)</span></a>
      </div>
      <ul className="llaves-lista">
        {servicio.llaves.map((l) => <Llave key={l.variable} llave={l} servicio={servicio.nombre} puedeGuardar={puedeGuardar} alCambiar={alCambiar} />)}
      </ul>
      {servicio.probar ? (
        <div className="acciones-fila">
          <button type="button" className="boton" disabled={probando} onClick={() => void probar()}>{probando ? 'Probando…' : 'Probar'}<span className="sr"> {servicio.nombre}</span></button>
        </div>
      ) : <p className="sec">Sin prueba automática: la verás funcionar al usarla.</p>}
      {resultado ? <div className={`nota ${resultado.ok ? 'validado' : 'error'}`} role={resultado.ok ? 'status' : 'alert'}>{resultado.texto}</div> : null}
    </section>
  );
}

function Llave({ llave, servicio, puedeGuardar, alCambiar }: { llave: EstadoLlave; servicio: string; puedeGuardar: boolean; alCambiar: (a: Aviso) => Promise<void> }) {
  const [valor, setValor] = useState('');
  const [errores, setErrores] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const confirmar = useRef<HTMLButtonElement>(null);
  const id = `llave-${llave.variable.toLowerCase()}`;
  const nombre = `${llave.etiqueta} de ${servicio}`;
  const enBoveda = llave.guardadaEn !== null;
  useEffect(() => { if (confirmando) confirmar.current?.focus(); }, [confirmando]);

  async function guardar() {
    const r = validarLlave(llave.variable, { valor });
    if (!r.ok) { setErrores(r.errores.map((e) => e.mensaje)); return; }
    setErrores([]);
    setOcupado(true);
    try {
      await api.guardarLlave(llave.variable, r.valor);
      setValor('');
      await alCambiar({ tipo: 'ok', texto: `Se guardó la ${nombre}. Desde ahora el sistema usa esta llave.` });
    } catch (e) {
      setErrores([mensajeDe(e, 'No se pudo guardar la llave')]);
    }
    setOcupado(false);
  }

  async function eliminar() {
    setOcupado(true);
    try {
      await api.eliminarLlave(llave.variable);
      setConfirmando(false);
      await alCambiar({ tipo: 'ok', texto: `Se eliminó la ${nombre}. Si el servidor tiene una en su .env, se usa esa.` });
    } catch (e) {
      setConfirmando(false);
      await alCambiar({ tipo: 'error', texto: mensajeDe(e, 'No se pudo eliminar la llave') });
    }
    setOcupado(false);
  }

  return (
    <li className="llave">
      <div className="llave-cabeza">
        <span className="llave-nombre"><b>{llave.etiqueta}</b> <span className="sec">{llave.variable}</span></span>
        {enBoveda && llave.origen === 'boveda' ? <span className="chip validado">Guardada ✓</span>
          : enBoveda ? <span className="chip error">Guardada, pero no se puede leer</span>
            : llave.origen === 'entorno' ? <span className="chip aviso">Desde el servidor (.env)</span>
              : <span className="chip">Sin configurar</span>}
      </div>
      {enBoveda ? (
        <>
          <p className="sec">
            Guardada el {fecha(llave.guardadaEn!)}{llave.guardadaPor ? ` por ${llave.guardadaPor}` : ''}. No se puede ver: solo probar o eliminar.
            {llave.origen !== 'boveda' ? ' Este servidor no puede descifrarla (otra clave maestra o sin KMS): elimínala y guárdala de nuevo.' : ''}
          </p>
          {llave.prueba ? <p className="sec">Última prueba ({fecha(llave.prueba.en)}): {llave.prueba.ok ? 'bien' : 'falló'}, {llave.prueba.mensaje}</p> : null}
          {confirmando ? (
            <div className="nota aviso" role="group" aria-label={`Eliminar la ${nombre}`}>
              <p>¿Eliminar la {nombre}? No se puede deshacer: tendrás que pegarla de nuevo para volver a usarla.</p>
              <div className="acciones-fila">
                <button type="button" className="boton primario" ref={confirmar} disabled={ocupado} onClick={() => void eliminar()}>Sí, eliminar<span className="sr"> la {nombre}</span></button>
                <button type="button" className="boton" disabled={ocupado} onClick={() => setConfirmando(false)}>Cancelar</button>
              </div>
            </div>
          ) : (
            <div className="acciones-fila">
              <button type="button" className="boton" onClick={() => setConfirmando(true)}>Eliminar<span className="sr"> la {nombre}</span></button>
            </div>
          )}
        </>
      ) : puedeGuardar ? (
        <form noValidate aria-label={`Guardar la ${nombre}`} onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
          {errores.length ? <div className="nota error" role="alert"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
          <div className="llave-campo">
            <p className="campo">
              <label htmlFor={id}>{llave.etiqueta}<span className="sr"> de {servicio}</span></label>
              <input id={id} type="password" autoComplete="off" spellCheck={false} value={valor} onChange={(e) => setValor(e.target.value)} placeholder={llave.formato ?? ''} aria-describedby={`${id}-ayuda`} />
              <span id={`${id}-ayuda`} className="sec">{llave.origen === 'entorno' ? 'Hoy se usa la del servidor; la que guardes aquí la reemplaza.' : 'Se guarda cifrada y no se vuelve a mostrar.'}</span>
            </p>
            <button type="submit" className="boton primario" disabled={ocupado}>Guardar<span className="sr"> la {nombre}</span></button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
