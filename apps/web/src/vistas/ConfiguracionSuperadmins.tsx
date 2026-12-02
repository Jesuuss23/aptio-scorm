// SUP-367 · Configuración › Superadmins. Un superadmin invita a otros con su nombre y correo: el invitado recibe un enlace
// para crear su clave y, en su primer ingreso, configura su aplicación de autenticación. Se puede reenviar la invitación
// mientras no cree la clave, desactivar (cierra sus sesiones) y reactivar. Nadie se desactiva a sí mismo.
import { Cabecera } from '@aptio/ui';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api, ErrorApi, type Superadmin } from '../api';

const mensajeDe = (e: unknown, defecto: string) => (e instanceof ErrorApi ? e.message : defecto);
const fecha = (iso: string) => new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' }).format(new Date(iso));
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Aviso = { tipo: 'ok' | 'error'; texto: string } | null;

export function ConfiguracionSuperadmins() {
  const [lista, setLista] = useState<Superadmin[] | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState<Aviso>(null);

  const cargar = () => api.superadmins().then((r) => { setLista(r); setError(''); }, (e: unknown) => setError(mensajeDe(e, 'No se pudo cargar la lista de superadmins')));
  useEffect(() => { void cargar(); }, []);
  const alCambiar = async (a: Aviso) => { setAviso(a); await cargar(); };

  return (
    <>
      <Cabecera titulo="Superadmins" subtitulo="Quién administra la plataforma: el sitio, la captación, las ventas y la configuración." />
      <section className="tarjeta facturacion-panel" aria-labelledby="titulo-invitar">
        <h2 id="titulo-invitar">Invitar a un superadmin</h2>
        <p className="sec">
          Le llega un correo con un enlace para crear su clave (vale 60 minutos). En su primer ingreso configura una aplicación de autenticación, que le pediremos cada vez que ingrese.
          Tendrá los mismos permisos que tú.
        </p>
        {aviso ? <div className={`nota ${aviso.tipo === 'ok' ? 'validado' : 'error'}`} role={aviso.tipo === 'ok' ? 'status' : 'alert'}>{aviso.texto}</div> : null}
        <Invitar alCambiar={alCambiar} />
      </section>
      <section className="tarjeta facturacion-panel" aria-labelledby="titulo-superadmins">
        <h2 id="titulo-superadmins">Superadmins</h2>
        {error ? <div className="nota error" role="alert">{error}</div> : null}
        {!lista ? (!error ? <p className="sec" role="status">Cargando…</p> : null) : (
          <ul className="superadmins-lista">
            {lista.map((s) => <Fila key={s.id} superadmin={s} alCambiar={alCambiar} />)}
          </ul>
        )}
      </section>
    </>
  );
}

function Invitar({ alCambiar }: { alCambiar: (a: Aviso) => Promise<void> }) {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [errores, setErrores] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const primerCampo = useRef<HTMLInputElement>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const faltan = [
      ...(nombre.trim().length < 2 ? ['Escribe su nombre (al menos 2 letras).'] : []),
      ...(!CORREO.test(email.trim()) ? ['Escribe un correo válido.'] : []),
    ];
    setErrores(faltan);
    if (faltan.length) return;
    setOcupado(true);
    try {
      const s = await api.invitarSuperadmin({ nombre: nombre.trim(), email: email.trim() });
      setNombre('');
      setEmail('');
      await alCambiar({ tipo: 'ok', texto: `Se invitó a ${s.nombre}. Le enviamos el enlace a ${s.email}.` });
      primerCampo.current?.focus();
    } catch (err) {
      setErrores([mensajeDe(err, 'No se pudo enviar la invitación')]);
    }
    setOcupado(false);
  }

  return (
    <form noValidate aria-label="Invitar a un superadmin" onSubmit={(e) => void enviar(e)}>
      {errores.length ? <div className="nota error" role="alert"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
      <div className="superadmins-form">
        <p className="campo">
          <label htmlFor="superadmin-nombre">Nombre</label>
          <input id="superadmin-nombre" ref={primerCampo} autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} />
        </p>
        <p className="campo">
          <label htmlFor="superadmin-email">Correo</label>
          <input id="superadmin-email" type="email" autoComplete="off" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
        </p>
        <button type="submit" className="boton primario" disabled={ocupado}>{ocupado ? 'Enviando…' : 'Enviar invitación'}</button>
      </div>
    </form>
  );
}

function Fila({ superadmin: s, alCambiar }: { superadmin: Superadmin; alCambiar: (a: Aviso) => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const confirmar = useRef<HTMLButtonElement>(null);
  const id = `superadmin-${s.id}`;
  useEffect(() => { if (confirmando) confirmar.current?.focus(); }, [confirmando]);

  async function hacer(accion: () => Promise<unknown>, ok: string, defecto: string) {
    setOcupado(true);
    try {
      await accion();
      setConfirmando(false);
      await alCambiar({ tipo: 'ok', texto: ok });
    } catch (e) {
      setConfirmando(false);
      await alCambiar({ tipo: 'error', texto: mensajeDe(e, defecto) });
    }
    setOcupado(false);
  }

  const estado = !s.activo ? <span className="chip error">Desactivado</span>
    : !s.claveCreada ? <span className="chip aviso">Invitado: falta crear la clave</span>
      : <span className="chip validado">Activo</span>;

  return (
    <li className="superadmin" aria-labelledby={`${id}-nombre`}>
      <div className="superadmin-cabeza">
        <span className="superadmin-nombre" id={`${id}-nombre`}><b>{s.nombre}</b>{s.actual ? ' (tú)' : ''} <span className="sec">{s.email}</span></span>
        <span className="superadmin-marcas">
          {estado}
          {s.claveCreada ? (s.segundoFactor ? <span className="chip validado">Autenticador ✓</span> : <span className="chip aviso">Autenticador pendiente</span>) : null}
        </span>
      </div>
      <p className="sec">{s.ultimoIngreso ? `Último ingreso: ${fecha(s.ultimoIngreso)}.` : 'Todavía no ingresa.'} Alta: {fecha(s.creadoEn)}.</p>
      {s.actual ? null : confirmando ? (
        <div className="nota aviso" role="group" aria-label={`Desactivar a ${s.nombre}`}>
          <p>¿Desactivar a {s.nombre}? Se cierran sus sesiones y no podrá ingresar hasta que lo reactiven.</p>
          <div className="acciones-fila">
            <button type="button" className="boton primario" ref={confirmar} disabled={ocupado}
              onClick={() => void hacer(() => api.activarSuperadmin(s.id, false), `Se desactivó a ${s.nombre}.`, 'No se pudo desactivar')}>
              Sí, desactivar<span className="sr"> a {s.nombre}</span>
            </button>
            <button type="button" className="boton" disabled={ocupado} onClick={() => setConfirmando(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="acciones-fila">
          {s.activo && !s.claveCreada ? (
            <button type="button" className="boton" disabled={ocupado}
              onClick={() => void hacer(() => api.reenviarInvitacionSuperadmin(s.id), `Se reenvió la invitación a ${s.email}.`, 'No se pudo reenviar la invitación')}>
              Reenviar invitación<span className="sr"> a {s.nombre}</span>
            </button>
          ) : null}
          {s.activo ? (
            <button type="button" className="boton" disabled={ocupado} onClick={() => setConfirmando(true)}>Desactivar<span className="sr"> a {s.nombre}</span></button>
          ) : (
            <button type="button" className="boton" disabled={ocupado}
              onClick={() => void hacer(() => api.activarSuperadmin(s.id, true), `Se reactivó a ${s.nombre}.`, 'No se pudo reactivar')}>
              Reactivar<span className="sr"> a {s.nombre}</span>
            </button>
          )}
        </div>
      )}
    </li>
  );
}
