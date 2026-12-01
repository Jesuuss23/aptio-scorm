// SUP-365 · Ventas › Pruebas. El superadmin invita un correo con cualquier rol de organización: la cuenta entra con un
// cliente y un proyecto LOTO de ejemplo. Elige los días, las cápsulas propias de toda la prueba y si puede descargar lo
// exportado (por defecto, 14 días, 1 cápsula y sin descarga). La lista muestra lo usado, los días que quedan, si el
// invitado ya entró y el estado; «Extender» suma días (desde hoy si ya venció). Solo el superadmin, con auditoría.
import { type InvitacionPrueba, LIMITES_PRUEBA, NOMBRE_ROL_PRUEBA, PRUEBA_POR_DEFECTO, ROLES_PRUEBA, validarInvitacionPrueba } from '@aptio/schema/pruebas';
import { Cabecera } from '@aptio/ui';
import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi, type PruebaVenta } from '../api';

const mensajeDe = (e: unknown, defecto: string) => (e instanceof ErrorApi ? e.message : defecto);
const ESTADOS: Record<PruebaVenta['estado'], { nombre: string; chip: string }> = {
  ACTIVA: { nombre: 'Activa', chip: 'validado' }, VENCIDA: { nombre: 'Vencida', chip: 'error' }, CONVERTIDA: { nombre: 'Suscrita', chip: 'validado' },
};
const fecha = (iso: string) => new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(iso));
const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

type Aviso = { tipo: 'ok' | 'error'; texto: string } | null;

export function VentasPruebas() {
  const [lista, setLista] = useState<PruebaVenta[] | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState<Aviso>(null);
  const [invitando, setInvitando] = useState(false);
  const [extendiendo, setExtendiendo] = useState<PruebaVenta | null>(null);
  const boton = useRef<HTMLButtonElement>(null);

  const cargar = () => api.pruebas().then((r) => { setLista(r.pruebas); setError(''); }, (e: unknown) => setError(mensajeDe(e, 'No se pudieron cargar las pruebas')));
  useEffect(() => { void cargar(); }, []);

  return (
    <>
      <Cabecera titulo="Pruebas" subtitulo="Invita a probar Aptio SCORM con datos de ejemplo, con días y cápsulas limitados." />
      <section className="tarjeta facturacion-panel" aria-labelledby="titulo-pruebas">
        <div className="tarjeta-cabeza">
          <h2 id="titulo-pruebas">Usuarios de prueba</h2>
          <button type="button" className="boton primario" ref={boton} onClick={() => { setAviso(null); setExtendiendo(null); setInvitando(true); }}>Invitar a probar</button>
        </div>
        <p className="sec">
          La cuenta entra con un cliente y un proyecto de ejemplo listos para generar. Ve siempre los días y las cápsulas que le quedan. Al vencer queda en solo lectura con su trabajo guardado; si se
          suscribe con el mismo correo, sigue en la misma cuenta.
        </p>
        {error ? <div className="nota error" role="alert">{error}</div> : null}
        {aviso ? <div className={`nota ${aviso.tipo === 'ok' ? 'validado' : 'error'}`} role={aviso.tipo === 'ok' ? 'status' : 'alert'}>{aviso.texto}</div> : null}
        {invitando ? (
          <FormularioInvitacion
            alCancelar={() => { setInvitando(false); boton.current?.focus(); }}
            alGuardar={async (d) => {
              try {
                const p = await api.invitarPrueba(d);
                setInvitando(false);
                setAviso({ tipo: 'ok', texto: `Se envió la invitación a ${p.correo}: ${dias(p.dias)} y ${p.capsulas} ${p.capsulas === 1 ? 'cápsula' : 'cápsulas'}${p.permiteDescarga ? ', con descarga' : ', sin descarga'}.` });
                await cargar();
                boton.current?.focus();
                return [];
              } catch (e) {
                if (e instanceof ErrorApi && e.detalles?.length) return e.detalles.map((x) => String(x.mensaje));
                return [mensajeDe(e, 'No se envió la invitación')];
              }
            }}
          />
        ) : null}
        {extendiendo ? (
          <FormularioExtension
            key={extendiendo.id}
            prueba={extendiendo}
            alCancelar={() => setExtendiendo(null)}
            alGuardar={async (n) => {
              try {
                const p = await api.extenderPrueba(extendiendo.id, n);
                setExtendiendo(null);
                setAviso({ tipo: 'ok', texto: `La prueba de ${p.correo} ahora vence el ${fecha(p.venceEn)}.` });
                await cargar();
                return [];
              } catch (e) {
                return [mensajeDe(e, 'No se pudo extender la prueba')];
              }
            }}
          />
        ) : null}
        {!lista ? (!error ? <p className="sec" role="status">Cargando las pruebas…</p> : null) : lista.length === 0 ? <p className="nota">Todavía no invitaste a nadie a probar.</p> : (
          <table className="tabla-popups tabla-comprobantes" aria-label="Usuarios de prueba">
            <thead><tr><th scope="col">Invitado</th><th scope="col">Rol</th><th scope="col" className="num">Cápsulas</th><th scope="col">Plazo</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <th scope="row" data-etiqueta="Invitado"><b>{p.nombre || p.correo}</b><br /><span className="sec">{p.correo} · {p.organizacion}</span></th>
                  <td data-etiqueta="Rol">{NOMBRE_ROL_PRUEBA[p.rol]}<br /><span className="sec">{p.permiteDescarga ? 'Con descarga' : 'Sin descarga'}</span></td>
                  <td className="num" data-etiqueta="Cápsulas">{p.usadas} / {p.capsulas}</td>
                  <td data-etiqueta="Plazo">
                    {p.estado === 'ACTIVA' ? `Quedan ${dias(p.diasRestantes)}` : p.estado === 'VENCIDA' ? 'Venció' : 'Se suscribió'}
                    <br /><span className="sec">{p.estado === 'CONVERTIDA' ? `Probó ${dias(p.dias)}` : `Vence el ${fecha(p.venceEn)}`}</span>
                  </td>
                  <td data-etiqueta="Estado">
                    <span className={`chip ${ESTADOS[p.estado].chip}`}>{ESTADOS[p.estado].nombre}</span>
                    <br /><span className="sec">{p.ingreso ? 'Ya entró' : 'Aún no entra'}</span>
                  </td>
                  <td data-etiqueta="Acciones">
                    {p.estado !== 'CONVERTIDA' ? (
                      <button type="button" className="boton" onClick={() => { setAviso(null); setInvitando(false); setExtendiendo(p); }}>Extender<span className="sr"> la prueba de {p.correo}</span></button>
                    ) : <span className="sec">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

function FormularioInvitacion({ alGuardar, alCancelar }: { alGuardar: (d: InvitacionPrueba) => Promise<string[]>; alCancelar: () => void }) {
  const [v, setV] = useState({ correo: '', nombre: '', empresa: '', rol: '', dias: String(PRUEBA_POR_DEFECTO.dias), capsulas: String(PRUEBA_POR_DEFECTO.capsulas), permiteDescarga: PRUEBA_POR_DEFECTO.permiteDescarga as boolean });
  const [errores, setErrores] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const alerta = useRef<HTMLDivElement>(null);
  useEffect(() => { titulo.current?.focus(); }, []);
  useEffect(() => { if (errores.length) alerta.current?.focus(); }, [errores]);
  const campo = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });
  const numero = (t: string) => (t.trim() === '' ? undefined : Number(t.trim()));

  function enviar() {
    const r = validarInvitacionPrueba({ ...v, dias: numero(v.dias), capsulas: numero(v.capsulas) });
    if (!r.ok) { setErrores(r.errores.map((x) => x.mensaje)); return; }
    setErrores([]);
    setOcupado(true);
    void alGuardar(r.datos).then((e) => { setErrores(e); setOcupado(false); });
  }

  return (
    <section className="tarjeta corregir-comprobante" aria-labelledby="invitar-titulo">
      <h3 id="invitar-titulo" tabIndex={-1} ref={titulo}>Invitar a probar</h3>
      <form noValidate aria-label="Invitar a probar" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        {errores.length ? <div className="nota error" role="alert" tabIndex={-1} ref={alerta}><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
        <div className="plan-campos">
          <p className="campo"><label htmlFor="prueba-correo">Correo</label><input id="prueba-correo" type="email" autoComplete="off" maxLength={LIMITES_PRUEBA.correo} value={v.correo} onChange={campo('correo')} /></p>
          <p className="campo"><label htmlFor="prueba-nombre">Nombre</label><input id="prueba-nombre" type="text" autoComplete="off" maxLength={LIMITES_PRUEBA.nombre} value={v.nombre} onChange={campo('nombre')} /></p>
          <p className="campo"><label htmlFor="prueba-empresa">Empresa</label><input id="prueba-empresa" type="text" autoComplete="off" maxLength={LIMITES_PRUEBA.empresa} value={v.empresa} onChange={campo('empresa')} /></p>
          <p className="campo">
            <label htmlFor="prueba-rol">Rol</label>
            <select id="prueba-rol" value={v.rol} onChange={campo('rol')}>
              <option value="">Elige el rol</option>
              {ROLES_PRUEBA.map((r) => <option key={r} value={r}>{NOMBRE_ROL_PRUEBA[r]}</option>)}
            </select>
          </p>
          <p className="campo"><label htmlFor="prueba-dias">Días de prueba</label><input id="prueba-dias" type="text" inputMode="numeric" maxLength={2} value={v.dias} onChange={campo('dias')} aria-describedby="prueba-dias-a" /><span id="prueba-dias-a" className="sec">De {LIMITES_PRUEBA.diasMin} a {LIMITES_PRUEBA.diasMax}.</span></p>
          <p className="campo"><label htmlFor="prueba-capsulas">Cápsulas propias</label><input id="prueba-capsulas" type="text" inputMode="numeric" maxLength={2} value={v.capsulas} onChange={campo('capsulas')} aria-describedby="prueba-capsulas-a" /><span id="prueba-capsulas-a" className="sec">En toda la prueba, de {LIMITES_PRUEBA.capsulasMin} a {LIMITES_PRUEBA.capsulasMax}. Con 0 solo recorre el ejemplo.</span></p>
        </div>
        <label className="casilla"><input type="checkbox" checked={v.permiteDescarga} onChange={(e) => setV({ ...v, permiteDescarga: e.target.checked })} /> Puede descargar lo exportado (sin esto, solo ve la vista previa)</label>
        <div className="acciones-fila">
          <button type="submit" className="boton primario" disabled={ocupado}>Enviar la invitación</button>
          <button type="button" className="boton" disabled={ocupado} onClick={alCancelar}>Cancelar</button>
        </div>
      </form>
    </section>
  );
}

function FormularioExtension({ prueba, alGuardar, alCancelar }: { prueba: PruebaVenta; alGuardar: (dias: number) => Promise<string[]>; alCancelar: () => void }) {
  const [valor, setValor] = useState('7');
  const [errores, setErrores] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { titulo.current?.focus(); }, []);

  function enviar() {
    const n = Number(valor.trim());
    if (!Number.isInteger(n) || n < 1 || n > LIMITES_PRUEBA.extensionMax) { setErrores([`Extiende de 1 a ${LIMITES_PRUEBA.extensionMax} días`]); return; }
    setErrores([]);
    setOcupado(true);
    void alGuardar(n).then((e) => { setErrores(e); setOcupado(false); });
  }

  return (
    <section className="tarjeta corregir-comprobante" aria-labelledby="extender-titulo">
      <h3 id="extender-titulo" tabIndex={-1} ref={titulo}>Extender la prueba de {prueba.correo}</h3>
      <p className="sec">{prueba.estado === 'VENCIDA' ? 'Ya venció: los días se cuentan desde hoy y la cuenta sale de solo lectura.' : `Hoy vence el ${fecha(prueba.venceEn)}.`}</p>
      <form noValidate aria-label={`Extender la prueba de ${prueba.correo}`} onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        {errores.length ? <div className="nota error" role="alert"><ul>{errores.map((x) => <li key={x}>{x}</li>)}</ul></div> : null}
        <p className="campo"><label htmlFor="extender-dias">Días que se suman</label><input id="extender-dias" type="text" inputMode="numeric" maxLength={2} value={valor} onChange={(e) => setValor(e.target.value)} /></p>
        <div className="acciones-fila">
          <button type="submit" className="boton primario" disabled={ocupado}>Extender</button>
          <button type="button" className="boton" disabled={ocupado} onClick={alCancelar}>Cancelar</button>
        </div>
      </form>
    </section>
  );
}
