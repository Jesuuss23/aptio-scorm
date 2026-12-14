// HU-1827 (ADR-024) · «Generar con IA» en el personaje del kit: la IA (IA-25) propone 3 personajes armados con piezas
// sobre la plantilla de Ana, con los colores y el estilo del kit y lo que pide el equipo. El diseñador elige uno, cambia
// las piezas que quiera (piel, cabeza, ropa, accesorio, estilo, nombre) con la vista previa al instante y lo usa: se
// guarda como el personaje del kit, con las mismas capas y el mismo esqueleto que Ana, así que se anima con los gestos.
import {
  ACCESORIOS, CABEZAS, COLORES_KIT, COLORES_PIEZA, type DisenoPersonaje, disenoDe, erroresDiseno, LARGO_PERSONAJE, NOMBRE_ACCESORIO, NOMBRE_CABEZA, NOMBRE_COLOR,
  NOMBRE_PIEL, PIELES, type Piel, type PropuestaPersonaje, svgPersonajeDiseno,
} from '@aptio/schema/personaje-ia';
import type { Paleta } from '@aptio/schema/marca';
import { ESTILOS_PERSONAJE, type EstiloPersonaje, NOMBRE_ESTILO_PERSONAJE, svgConColores } from '@aptio/schema/personajes-base';
import { useEffect, useState } from 'react';
import { api, ErrorApi, type PropuestaPersonajes } from '../api';

const CADA_MS = 1500;
const LIMITE_MS = 3 * 60_000;
const KIT = Object.keys(COLORES_KIT) as (keyof typeof COLORES_KIT)[];

const imagen = (d: DisenoPersonaje, paleta: Paleta) => `data:image/svg+xml,${encodeURIComponent(svgConColores(svgPersonajeDiseno(d), paleta))}`;

export function PersonajeIA({ clienteId, paleta, hayKit, ocupado, alUsar }: {
  clienteId: string;
  paleta: Paleta;
  hayKit: boolean;
  ocupado: boolean;
  alUsar: (d: DisenoPersonaje, trabajoId: string | undefined) => Promise<boolean>;
}) {
  const [descripcion, setDescripcion] = useState('');
  const [estilo, setEstilo] = useState<EstiloPersonaje | null>(null);
  const [propuesta, setPropuesta] = useState<PropuestaPersonajes | null>(null);
  const [pedido, setPedido] = useState<{ desde: number } | null>(null);
  const [elegido, setElegido] = useState<{ indice: number; diseno: DisenoPersonaje } | null>(null);
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string } | null>(null);

  // Al entrar, los últimos personajes propuestos (si hay).
  useEffect(() => {
    api.personajesPropuestos(clienteId).then((p) => {
      setPropuesta(p);
      if (p.estado === 'procesando') setPedido({ desde: Date.now() });
    }, () => undefined);
  }, [clienteId]);

  // Mientras la IA propone: se consulta cada 1,5 s.
  useEffect(() => {
    if (!pedido) return;
    const t = setTimeout(async () => {
      try {
        const p = await api.personajesPropuestos(clienteId);
        setPropuesta(p);
        if (p.estado === 'lista') {
          setPedido(null);
          setMensaje({ error: false, texto: 'La IA propuso 3 personajes: elige uno, ajústalo y úsalo.' });
        } else if (p.estado === 'error' || Date.now() - pedido.desde > LIMITE_MS) {
          setPedido(null);
          setMensaje({ error: true, texto: p.error?.mensaje ?? 'La IA tarda más de lo normal; vuelve a pedirlo más tarde.' });
        } else setPedido((x) => (x ? { ...x } : x));
      } catch {
        setPedido((x) => (x ? { ...x } : x));
      }
    }, CADA_MS);
    return () => clearTimeout(t);
  }, [pedido, clienteId]);

  async function generar() {
    setMensaje(null);
    setElegido(null);
    try {
      await api.generarPersonajes(clienteId, { ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}), ...(estilo ? { estilo } : {}) });
      setPropuesta(null);
      setPedido({ desde: Date.now() });
    } catch (e) {
      setMensaje({ error: true, texto: e instanceof ErrorApi ? e.message : 'No se pudieron pedir los personajes' });
    }
  }

  async function descartar() {
    try {
      await api.descartarPersonajes(clienteId);
      setPropuesta(null);
      setElegido(null);
      setMensaje(null);
    } catch (e) {
      setMensaje({ error: true, texto: e instanceof ErrorApi ? e.message : 'No se pudieron descartar' });
    }
  }

  const propuestas: PropuestaPersonaje[] = propuesta?.estado === 'lista' ? propuesta.propuestas ?? [] : [];
  const d = elegido?.diseno ?? null;
  const errores = d ? erroresDiseno(d) : [];
  const cambiar = (c: Partial<DisenoPersonaje>) => setElegido((x) => (x ? { ...x, diseno: { ...x.diseno, ...c } } : x));

  async function usar() {
    if (!d || errores.length) return;
    const ok = await alUsar(d, propuesta?.trabajoId);
    if (ok) setMensaje({ error: false, texto: `${d.nombre} es ahora el personaje del kit.` });
  }

  return (
    <section className="kit-bloque personaje-ia" aria-labelledby="personaje-ia-titulo">
      <h4 id="personaje-ia-titulo">✦ Generar con IA</h4>
      <p className="sec">La IA propone 3 personajes con los colores y el estilo del kit, armados sobre la plantilla de Ana: se animan con los mismos gestos. Revísalos y ajusta las piezas antes de usar uno.</p>
      <label className="campo">
        <span>Cómo debe ser (opcional)</span>
        <textarea value={descripcion} maxLength={LARGO_PERSONAJE.descripcion} rows={2} placeholder="Por ejemplo: personal de planta de una minera, cercano y con equipo de seguridad" onChange={(e) => setDescripcion(e.target.value)} />
      </label>
      <div className="opciones" role="group" aria-label="Estilo de los personajes">
        <button type="button" className="opcion" aria-pressed={estilo === null} onClick={() => setEstilo(null)}>Que elija la IA</button>
        {ESTILOS_PERSONAJE.map((x) => (
          <button key={x} type="button" className="opcion" aria-pressed={estilo === x} onClick={() => setEstilo(x)}>{NOMBRE_ESTILO_PERSONAJE[x]}</button>
        ))}
      </div>
      <div className="acciones-form">
        <button className="boton" type="button" disabled={!hayKit || Boolean(pedido) || ocupado} onClick={() => void generar()}>
          {pedido ? 'La IA está proponiendo…' : propuestas.length ? '✦ Proponer otros 3' : '✦ Generar con IA'}
        </button>
        {propuestas.length ? <button className="boton" type="button" onClick={() => void descartar()}>Descartar propuestas</button> : null}
      </div>
      {!hayKit ? <p className="nota aviso">Guarda el kit primero: la IA usa sus colores y su estilo.</p> : null}
      {pedido ? <p className="sec" role="status">La IA está proponiendo 3 personajes…</p> : null}
      {propuestas.length ? (
        <ul className="kit-personajes-base" aria-label="Personajes propuestos por la IA">
          {propuestas.map((p, i) => (
            <li key={`${p.nombre}-${i}`}>
              <button type="button" className="kit-personaje-base" aria-pressed={elegido?.indice === i} onClick={() => setElegido({ indice: i, diseno: disenoDe(p) })}>
                <img src={imagen(p, paleta)} alt="" />
                <b>{p.nombre}</b>
                <span className="chip">{NOMBRE_ESTILO_PERSONAJE[p.estilo]}</span>
                <span className="sec">{p.papel}</span>
                <small className="sec">✦ {p.motivo}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {d ? (
        <div className="personaje-ia-ajuste" role="group" aria-label="Ajustar el personaje">
          <img src={imagen(d, paleta)} alt={`Vista previa de ${d.nombre || 'el personaje'}`} />
          <div className="personaje-ia-piezas">
            <label className="campo"><span>Nombre</span><input value={d.nombre} maxLength={LARGO_PERSONAJE.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} /></label>
            <label className="campo"><span>Papel</span><input value={d.papel} maxLength={LARGO_PERSONAJE.papel} onChange={(e) => cambiar({ papel: e.target.value })} /></label>
            <label className="campo"><span>Estilo</span>
              <select value={d.estilo} onChange={(e) => cambiar({ estilo: e.target.value as EstiloPersonaje })}>
                {ESTILOS_PERSONAJE.map((x) => <option key={x} value={x}>{NOMBRE_ESTILO_PERSONAJE[x]}</option>)}
              </select>
            </label>
            <label className="campo"><span>Piel</span>
              <select value={d.piel} onChange={(e) => cambiar({ piel: e.target.value as Piel })}>
                {(Object.keys(PIELES) as Piel[]).map((x) => <option key={x} value={x}>{NOMBRE_PIEL[x]}</option>)}
              </select>
            </label>
            <label className="campo"><span>Cabeza</span>
              <select value={d.cabeza.pieza} onChange={(e) => cambiar({ cabeza: { ...d.cabeza, pieza: e.target.value as DisenoPersonaje['cabeza']['pieza'] } })}>
                {CABEZAS.map((x) => <option key={x} value={x}>{NOMBRE_CABEZA[x]}</option>)}
              </select>
            </label>
            <label className="campo"><span>Color de la cabeza</span>
              <select value={d.cabeza.color} onChange={(e) => cambiar({ cabeza: { ...d.cabeza, color: e.target.value as DisenoPersonaje['cabeza']['color'] } })}>
                {COLORES_PIEZA.map((x) => <option key={x} value={x}>{NOMBRE_COLOR[x]}</option>)}
              </select>
            </label>
            <label className="campo"><span>Ropa</span>
              <select value={d.ropa.principal} onChange={(e) => cambiar({ ropa: { ...d.ropa, principal: e.target.value as DisenoPersonaje['ropa']['principal'] } })}>
                {KIT.map((x) => <option key={x} value={x}>{NOMBRE_COLOR[x]}</option>)}
              </select>
            </label>
            <label className="campo"><span>Cuello</span>
              <select value={d.ropa.detalle} onChange={(e) => cambiar({ ropa: { ...d.ropa, detalle: e.target.value as DisenoPersonaje['ropa']['detalle'] } })}>
                {KIT.map((x) => <option key={x} value={x}>{NOMBRE_COLOR[x]}</option>)}
              </select>
            </label>
            <label className="campo"><span>Accesorio</span>
              <select value={d.accesorio} onChange={(e) => cambiar({ accesorio: e.target.value as DisenoPersonaje['accesorio'] })}>
                {ACCESORIOS.map((x) => <option key={x} value={x}>{NOMBRE_ACCESORIO[x]}</option>)}
              </select>
            </label>
          </div>
          {errores.length ? <p className="nota aviso" role="alert">{errores[0]}</p> : null}
          <div className="acciones-form">
            <button className="boton primario" type="button" disabled={ocupado || errores.length > 0 || !hayKit} onClick={() => void usar()}>{ocupado ? 'Guardando…' : 'Usar este personaje'}</button>
          </div>
        </div>
      ) : null}
      {mensaje ? <div className={mensaje.error ? 'nota error' : 'nota'} role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</div> : null}
    </section>
  );
}
