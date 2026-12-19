// HU-0401 y HU-0408 · Generar el SCORM desde el proyecto: las 11 etapas con su estado, detalle y costo, en vivo
// (SSE con consulta periódica de respaldo). Se cancela conservando lo hecho (CP-045) y se continúa desde la etapa
// con error o cancelada. Una sola generación activa por proyecto (CP-037).
import { esLimiteGasto } from '@aptio/schema/conexiones';
import { DETALLE_PROXIMAMENTE, NOMBRE_ETAPA } from '@aptio/schema/generacion';
import { Fragment, type ReactNode, useCallback, useEffect, useState } from 'react';
import { api, type CuotaCapsulas, ErrorApi, type EtapaGeneracion, type Generacion, type PersonajeHablado } from '../api';
import { AvisoCuotaAgotada } from './CuotaCapsulas';
import { usd } from '../formato';
import { navegar } from '../ruta';
import { EstructuraVista } from './EstructuraVista';
import { GuionVista } from './GuionVista';
import { IlustracionesVista } from './IlustracionesVista';
import { PantallasVista } from './PantallasVista';
import { VozVista } from './VozVista';
import { sinCodigoLimite } from './conexiones-ia';
import { ResumenMaterialVista } from './ResumenMaterialVista';
import { RevisionEtapa } from './RevisionEtapa';
import { avisoGeneracionDetenida, claveEspera, enEspera } from './progreso';

const ACTIVAS = new Set<Generacion['estado']>(['EN_COLA', 'EN_CURSO']);
const NOMBRE_ESTADO: Record<Generacion['estado'], string> = {
  EN_COLA: 'En espera', EN_CURSO: 'Trabajando…', EN_REVISION: 'Para revisar', COMPLETADO: 'Lista', ERROR: 'Con error', CANCELADO: 'Cancelada',
};
const CHIP: Partial<Record<Generacion['estado'], string>> = { EN_CURSO: 'ia', EN_REVISION: 'aviso', COMPLETADO: 'validado', ERROR: 'error', CANCELADO: 'aviso' };
const CONSULTA_MS = 2000;
/** ADR-033 · Cada cuánto se miran los clips del personaje cuando la generación ya no está activa. */
const CONSULTA_CLIPS_MS = 5000;
/** SUP-435 · Cada cuánto se vuelve a mirar si la generación sigue en espera sin arrancar. */
const RELOJ_MS = 15_000;
/**
 * Etapas cuyo resultado se puede abrir desde la lista (cada historia agrega la suya). Las `enVivo` se muestran solas
 * mientras corren (CP-043) y se vuelven a pedir con cada avance (`clave`).
 */
const RESULTADOS: Partial<Record<EtapaGeneracion['etapa'], {
  ver: string; ocultar: string; enVivo?: boolean; Vista: (p: { generacionId: string; clave?: string; proyectoId?: string; puedeRegenerar?: boolean; alRegenerar?: () => void }) => ReactNode;
}>> = {
  RESUMEN_MATERIAL: { ver: 'Ver resumen', ocultar: 'Ocultar resumen', Vista: ResumenMaterialVista },
  OBJETIVOS_ESTRUCTURA: { ver: 'Ver estructura', ocultar: 'Ocultar estructura', Vista: EstructuraVista },
  STORYBOARD_GUION: { ver: 'Ver guion', ocultar: 'Ocultar guion', Vista: GuionVista },
  PANTALLAS: { ver: 'Ver pantallas', ocultar: 'Ocultar pantallas', enVivo: true, Vista: PantallasVista },
  ILUSTRACIONES: { ver: 'Ver ilustraciones', ocultar: 'Ocultar ilustraciones', enVivo: true, Vista: IlustracionesVista },
  VOZ_ES: { ver: 'Escuchar narraciones', ocultar: 'Ocultar narraciones', enVivo: true, Vista: VozVista },
};

function titulo(g: Generacion): string {
  if (g.estado === 'EN_COLA') return 'En cola: el generador empieza en unos segundos';
  if (g.estado === 'EN_CURSO') return 'Armando tu SCORM…';
  if (g.estado === 'EN_REVISION') return 'Una etapa espera tu revisión: la generación sigue cuando la apruebes.';
  if (g.estado === 'CANCELADO') return 'Generación cancelada. Lo terminado se conserva.';
  if (g.estado === 'ERROR') return 'La generación se detuvo por un error. Puedes continuar desde esa etapa.';
  return g.avance === 100 ? 'Tu SCORM está listo para revisar.' : 'Se completaron las etapas disponibles.';
}

/**
 * Piloto LOTO · Las etapas 9 y 11 no corren en la generación: el inglés se hace en Idiomas y el paquete en Entrega. En
 * lugar del viejo «Se habilita en un sprint siguiente», dicen dónde se hacen y llevan allí.
 */
const FUERA_DE_LA_GENERACION: Partial<Record<EtapaGeneracion['etapa'], { texto: string; boton: string; sub: string }>> = {
  VERSION_EN: { texto: 'Se hace en Idiomas: traduce, revisa y genera la voz en inglés.', boton: 'Ir a Idiomas', sub: 'idiomas' },
  PAQUETE: { texto: 'Se hace en Entrega: valida y exporta el paquete para el LMS.', boton: 'Ir a Entrega', sub: 'entrega' },
};
/**
 * Piloto LOTO · La voz en inglés se genera con las mismas filas de voz, boca y subtítulos: mientras la última corrida
 * fue en inglés, la etapa lo dice en su nombre (antes decía «Voz en español · 10 narraciones en inglés listas»).
 */
const NOMBRE_EN_INGLES: Partial<Record<EtapaGeneracion['etapa'], string>> = { VOZ_ES: 'Voz en inglés', BOCA: 'Boca del personaje en inglés', SUBTITULOS: 'Subtítulos en inglés' };
const vozEnIngles = (g: Pick<Generacion, 'parametros'>) => (g.parametros?.regenerarVoz as { idioma?: string } | undefined)?.idioma === 'en';
const nombreEtapa = (e: Pick<EtapaGeneracion, 'etapa'>, ingles: boolean) => (ingles ? NOMBRE_EN_INGLES[e.etapa] : undefined) ?? NOMBRE_ETAPA[e.etapa];

const fueraDeLaGeneracion = (e: EtapaGeneracion) => (e.detalle === DETALLE_PROXIMAMENTE ? FUERA_DE_LA_GENERACION[e.etapa] : undefined);

/** El chip ya dice el estado: la línea de detalle solo aparece cuando agrega algo. */
function detalle(e: EtapaGeneracion): string {
  const fuera = fueraDeLaGeneracion(e);
  if (fuera) return fuera.texto;
  if (e.detalle) return sinCodigoLimite(e.detalle);
  return e.estado === 'CANCELADO' ? 'Se detuvo antes de terminar; no se guardó nada de esta etapa' : '';
}

/**
 * ADR-033 · El paso «Personaje hablado»: va después de la voz en español, porque el clip mueve la boca con esa voz. No es
 * una etapa de la cola: los clips se piden al aprobar la voz y se siguen (o se vuelven a generar) en Personaje y voz.
 */
function pasoPersonaje(p: PersonajeHablado): { chip: string; clase: string; detalle: string; hecho: boolean } {
  const clips = (n: number) => (n === 1 ? '1 clip' : `${n} clips`);
  if (!p.disponible) return { chip: 'Falta el personaje', clase: 'aviso', detalle: p.motivo ?? 'El kit no tiene la imagen del personaje para los clips.', hecho: false };
  if (!p.pantallas && !p.porRegenerar) return { chip: 'En espera', clase: '', detalle: 'Se hace al aprobar la voz en español: el personaje mueve la boca con esa voz.', hecho: false };
  const partes = [`${p.listos} de ${p.pantallas} pantallas con su clip listo`];
  if (p.enCurso) partes.push(`${clips(p.enCurso)} haciéndose`);
  if (p.porRegenerar) partes.push(`${clips(p.porRegenerar)} por volver a generar (cambió el texto o la voz)`);
  if (p.conError) partes.push(`${clips(p.conError)} con error`);
  if (p.pendientes) partes.push(`${p.pendientes === 1 ? 'falta 1 pantalla' : `faltan ${p.pendientes} pantallas`} (unos ${usd(p.costoPendientesUsd)})`);
  const detalle = `${partes.join(' · ')}.`;
  if (p.enCurso) return { chip: 'Trabajando…', clase: 'ia', detalle, hecho: false };
  if (p.conError) return { chip: 'Con error', clase: 'error', detalle, hecho: false };
  if (p.porRegenerar || p.pendientes) return { chip: 'Por generar', clase: 'aviso', detalle, hecho: false };
  return { chip: 'Lista', clase: 'validado', detalle, hecho: true };
}

export function GeneracionScorm({ proyectoId, puedeGenerar, puedeRegenerar = false, materialListo, alCambiar }: {
  proyectoId: string;
  puedeGenerar: boolean;
  /** HU-0703: el equipo puede regenerar las narraciones «Por regenerar»; el aviso lo ve cualquiera. */
  puedeRegenerar?: boolean;
  /** Hay material leído y nada en lectura (la API lo vuelve a verificar). */
  materialListo: boolean;
  /** Avisa al detalle del proyecto para refrescar su estado y costo. */
  alCambiar: () => void;
}) {
  const [g, setG] = useState<Generacion | null | undefined>(undefined);
  // ADR-027 · Los clips del personaje del cliente pedidos al aprobar la voz.
  const [clipsPedidos, setClipsPedidos] = useState<{ pedidos: number; costoEstimadoUsd: number } | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // SUP-461 · Las etapas 9 y 11 dentro de la generación, solo si se marcan al lanzarla.
  const [conIngles, setConIngles] = useState(false);
  const [conPaquete, setConPaquete] = useState(false);
  const [conAdicional, setConAdicional] = useState(false);
  /** HU-1705 · 402 CUOTA_AGOTADA al lanzar la primera generación: la cuota con la oferta de adicionales. */
  const [agotada, setAgotada] = useState<CuotaCapsulas | null>(null);
  const [abierta, setAbierta] = useState<EtapaGeneracion['etapa'] | null>(null);
  const activa = Boolean(g && ACTIVAS.has(g.estado));
  /** ADR-017: detenida esperando una revisión; sigue abierta (se puede cancelar, no lanzar otra). */
  const abiertaGen = activa || g?.estado === 'EN_REVISION';
  // SUP-435 · Desde cuándo se ve en espera sin que ninguna etapa trabaje; si pasa de unos minutos, se avisa qué hacer.
  const claveEsperaActual = g && activa && enEspera(g) ? claveEspera(g) : null;
  const [espera, setEspera] = useState<{ clave: string; desde: number; ahora: number } | null>(null);
  useEffect(() => {
    if (!claveEsperaActual) return;
    const marcar = () => setEspera((e) => {
      const ahora = Date.now();
      return e?.clave === claveEsperaActual ? { ...e, ahora } : { clave: claveEsperaActual, desde: ahora, ahora };
    });
    const primero = setTimeout(marcar, 0);
    const t = setInterval(marcar, RELOJ_MS);
    return () => { clearTimeout(primero); clearInterval(t); };
  }, [claveEsperaActual]);
  const detenida = g && espera && espera.clave === claveEsperaActual ? avisoGeneracionDetenida(g, espera.desde, espera.ahora) : null;

  useEffect(() => {
    api.generaciones(proyectoId).then((l) => setG(l[0] ?? null), (e: unknown) => {
      setG(null);
      setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar la generación');
    });
  }, [proyectoId]);

  const refrescar = useCallback((id: string) => {
    api.generacion(id).then((nueva) => {
      setG((antes) => {
        if (antes && antes.estado !== nueva.estado) alCambiar();
        return nueva;
      });
    }, () => undefined);
  }, [alCambiar]);

  // En vivo: cada evento de etapa trae de nuevo la generación; la consulta periódica cubre un SSE caído.
  const id = g?.id;
  useEffect(() => {
    if (!id || !activa) return;
    let fuente: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      fuente = new EventSource(`/api/v1/generaciones/${id}/eventos`);
      fuente.addEventListener('etapa', () => refrescar(id));
      fuente.onerror = () => fuente?.close();
    }
    const t = setInterval(() => refrescar(id), CONSULTA_MS);
    return () => {
      clearInterval(t);
      fuente?.close();
    };
  }, [id, activa, refrescar]);

  // ADR-033 · Los clips siguen haciéndose aunque la generación ya haya terminado: mientras haya alguno, se vuelve a mirar.
  const clipsEnCurso = Boolean(g?.personajeHablado?.enCurso);
  useEffect(() => {
    if (!id || activa || !clipsEnCurso) return;
    const t = setInterval(() => refrescar(id), CONSULTA_CLIPS_MS);
    return () => clearInterval(t);
  }, [id, activa, clipsEnCurso, refrescar]);
  /** Las respuestas de una acción no traen el paso del personaje: se conserva el último hasta la siguiente consulta. */
  const poner = (nueva: Generacion) => setG((antes) => (nueva.personajeHablado || antes?.id !== nueva.id ? nueva : { ...nueva, personajeHablado: antes.personajeHablado }));

  async function accion(hacer: () => Promise<Generacion>, mensajeError: string) {
    setOcupado(true);
    setError('');
    setAviso('');
    setAgotada(null);
    try {
      poner(await hacer());
      alCambiar();
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'CUOTA_AGOTADA' && e.detalles[0]) {
        setAgotada(e.detalles[0] as unknown as CuotaCapsulas);
      } else if (e instanceof ErrorApi && e.codigo === 'GENERACION_ACTIVA') {
        // CP-037: otra persona ya la lanzó; se muestra la que está en curso.
        setAviso(e.message);
        api.generaciones(proyectoId).then((l) => setG(l[0] ?? null), () => undefined);
      } else {
        setError(e instanceof ErrorApi ? e.message : mensajeError);
      }
    } finally {
      setOcupado(false);
    }
  }

  const retomable = g && (g.estado === 'ERROR' || g.estado === 'CANCELADO');
  // HU-1304 · CP-100: la etapa se detuvo por el límite de gasto del mes (RN-04-7).
  const porLimite = g?.estado === 'ERROR' ? g.etapas.find((e) => e.estado === 'ERROR' && esLimiteGasto(e.detalle)) : undefined;
  const pendientes = g?.etapas.filter((e) => e.detalle === DETALLE_PROXIMAMENTE && !FUERA_DE_LA_GENERACION[e.etapa]).length ?? 0;
  return (
    <section className="tarjeta kit-bloque" aria-label="Generación del SCORM">
      <div className="fila-titulo">
        <h2>Generación del SCORM</h2>
        {puedeGenerar ? (
          <div className="fila-chips">
            {abiertaGen ? (
              <button className="boton" type="button" disabled={ocupado} onClick={() => void accion(() => api.cancelarGeneracion(g!.id), 'No se pudo cancelar')}>Cancelar</button>
            ) : null}
            {retomable ? (
              <button className="boton" type="button" disabled={ocupado} onClick={() => void accion(() => api.continuarGeneracion(g.id), 'No se pudo continuar')}>Continuar</button>
            ) : null}
            {!abiertaGen ? (
              <button className="boton primario" type="button" disabled={ocupado || !materialListo} onClick={() => void accion(() => api.generar(proyectoId, { ingles: conIngles, paquete: conPaquete }, conAdicional), 'No se pudo lanzar la generación')}>
                {g ? 'Generar de nuevo' : 'Generar SCORM'}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {puedeGenerar && !abiertaGen ? (
        <fieldset className="generacion-a-pedido">
          <legend>Hacer también dentro de la generación</legend>
          <label><input type="checkbox" checked={conIngles} onChange={(ev) => setConIngles(ev.target.checked)} /> Traducir al inglés (etapa 9, si el proyecto tiene inglés)</label>
          <label><input type="checkbox" checked={conPaquete} onChange={(ev) => setConPaquete(ev.target.checked)} /> Armar el paquete de prueba (etapa 11)</label>
          <p className="sec">Sin marcar, el inglés se hace en Idiomas y el paquete en Entrega, como hasta ahora. La voz en inglés siempre se pide en Idiomas.</p>
        </fieldset>
      ) : null}
      {puedeGenerar && !abiertaGen ? (
        <fieldset className="generacion-a-pedido">
          <legend>Lo que dice el personaje</legend>
          <label><input type="checkbox" checked={conAdicional} onChange={(ev) => setConAdicional(ev.target.checked)} /> Agregar información del material que no va en pantalla</label>
          <p className="sec">La IA la propone en el guion (etapa 3), pantalla por pantalla, y la revisas antes de la voz. El personaje habla más: sube el costo de la voz y, con el personaje del cliente en video, el de sus clips.</p>
        </fieldset>
      ) : null}
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {agotada ? <AvisoCuotaAgotada cuota={agotada} alAcreditar={(_c, m) => { setAgotada(null); setAviso(m); }} /> : null}
      {aviso ? <div className="nota aviso" role="status">{aviso}</div> : null}
      {clipsPedidos ? (
        <div className="nota" role="status">
          Se {clipsPedidos.pedidos === 1 ? 'está haciendo 1 clip' : `están haciendo ${clipsPedidos.pedidos} clips`} del personaje del cliente (unos {usd(clipsPedidos.costoEstimadoUsd)}). Sigue su avance en{' '}
          <a href={`/proyectos/${proyectoId}/voz`} onClick={(ev) => { ev.preventDefault(); navegar(`/proyectos/${proyectoId}/voz`); }}>Personaje y voz</a>.
        </div>
      ) : null}
      {detenida ? <div className="nota aviso" role="alert">{detenida}</div> : null}
      {porLimite ? (
        <div className="nota aviso limite-gasto" role="alert">
          <span>
            <b>Se alcanzó el límite de gasto de IA del mes</b> en «{NOMBRE_ETAPA[porLimite.etapa]}». Administración puede subirlo en Empresa › Conexiones IA; luego continúa desde esta etapa sin repetir lo hecho.
          </span>
          {puedeGenerar ? (
            <button className="boton" type="button" disabled={ocupado} onClick={() => void accion(() => api.continuarGeneracion(g!.id), 'No se pudo continuar')}>Continuar</button>
          ) : null}
        </div>
      ) : null}
      {g === undefined ? <p className="sec" role="status">Cargando generación…</p> : g === null ? (
        <p className="sec">
          {materialListo
            ? 'Todo listo. La IA arma estructura, guion, pantallas, voz, inglés y el paquete; tu equipo revisa y ajusta.'
            : 'Agrega el material del cliente o el tema y espera a que termine su lectura para generar.'}
        </p>
      ) : (
        <>
          <div className="generacion-resumen">
            <p className="generacion-titulo" role="status">{titulo(g)}</p>
            <dl className="generacion-cifras">
              <div><dt>Avance</dt><dd className="num">{g.avance} %</dd></div>
              <div><dt>Costo de IA</dt><dd className="num">{usd(g.costoUsd)}</dd></div>
            </dl>
          </div>
          <span className="barra" aria-hidden="true"><i style={{ width: `${g.avance}%` }} /></span>
          <ol className="etapas" aria-label="Etapas de la generación">
            {g.etapas.map((e) => {
              const resultado = e.estado === 'COMPLETADO' ? RESULTADOS[e.etapa] : undefined;
              // ADR-017: la propuesta en revisión se muestra abierta, con el panel para aprobar o rehacer.
              const enRevision = e.estado === 'EN_REVISION' && g.estado === 'EN_REVISION';
              const propuesta = enRevision ? RESULTADOS[e.etapa] : undefined;
              const enVivo = e.estado === 'EN_CURSO' && RESULTADOS[e.etapa]?.enVivo ? RESULTADOS[e.etapa] : undefined;
              const fuera = fueraDeLaGeneracion(e);
              // SUP-461 · Si la etapa corrió dentro de la generación, su resultado se revisa en el mismo lugar de siempre.
              const destino = !fuera && (e.estado === 'COMPLETADO' || e.estado === 'EN_REVISION') ? FUERA_DE_LA_GENERACION[e.etapa] : undefined;
              const nombre = nombreEtapa(e, vozEnIngles(g));
              const personaje = e.etapa === 'VOZ_ES' && g.personajeHablado ? pasoPersonaje(g.personajeHablado) : null;
              return (
              <Fragment key={e.etapa}>
              <li className={`etapa ${e.estado === 'COMPLETADO' ? 'hecha' : e.estado === 'EN_CURSO' ? 'en-curso' : enRevision ? 'en-revision' : ''}`} aria-label={nombre}>
                <span className="etapa-numero" aria-hidden="true">{e.estado === 'COMPLETADO' ? '✓' : e.orden}</span>
                <span className="etapa-texto">
                  <b>{nombre}</b>
                  {detalle(e) ? <span className={e.estado === 'ERROR' ? 'sec texto-error' : 'sec'}>{detalle(e)}</span> : null}
                </span>
                <span className="etapa-estado">
                  <span className={`chip ${fuera ? '' : CHIP[e.estado] ?? ''}`}>{fuera ? 'Aparte' : NOMBRE_ESTADO[e.estado]}</span>
                  {e.costoUsd > 0 ? <span className="sec num">{usd(e.costoUsd)}</span> : null}
                </span>
                {fuera ? (
                  <a className="boton etapa-ver" href={`/proyectos/${proyectoId}/${fuera.sub}`} onClick={(ev) => { ev.preventDefault(); navegar(`/proyectos/${proyectoId}/${fuera.sub}`); }}>{fuera.boton}</a>
                ) : null}
                {destino ? (
                  <a className="boton etapa-ver" href={`/proyectos/${proyectoId}/${destino.sub}`} onClick={(ev) => { ev.preventDefault(); navegar(`/proyectos/${proyectoId}/${destino.sub}`); }}>{destino.boton}</a>
                ) : null}
                {resultado ? (
                  <button className="boton etapa-ver" type="button" aria-expanded={abierta === e.etapa} onClick={() => setAbierta(abierta === e.etapa ? null : e.etapa)}>
                    {abierta === e.etapa ? resultado.ocultar : resultado.ver}
                  </button>
                ) : null}
                {resultado && abierta === e.etapa ? <div className="etapa-resultado"><resultado.Vista generacionId={g.id} proyectoId={proyectoId} puedeRegenerar={puedeRegenerar} alRegenerar={() => { setAbierta(null); refrescar(g.id); }} /></div> : null}
                {enVivo ? <div className="etapa-resultado"><enVivo.Vista generacionId={g.id} clave={e.detalle ?? ''} /></div> : null}
                {enRevision ? (
                  <div className="etapa-resultado">
                    {propuesta ? <propuesta.Vista key={`${e.etapa}-${e.rondas ?? 0}-${e.fin ?? ''}`} generacionId={g.id} proyectoId={proyectoId} clave={`revision-${e.rondas ?? 0}-${e.fin ?? ''}`} /> : null}
                    <RevisionEtapa key={`r-${e.etapa}-${e.rondas ?? 0}-${e.fin ?? ''}`} generacionId={g.id} proyectoId={proyectoId} etapa={e.etapa} puedeDecidir={puedeGenerar} alDecidir={(nueva) => { poner(nueva); if (nueva.clipsPersonaje?.pedidos) setClipsPedidos({ pedidos: nueva.clipsPersonaje.pedidos, costoEstimadoUsd: nueva.clipsPersonaje.costoEstimadoUsd }); alCambiar(); }} />
                  </div>
                ) : null}
              </li>
              {personaje ? (
                <li className={`etapa ${personaje.hecho ? 'hecha' : personaje.clase === 'ia' ? 'en-curso' : ''}`} aria-label="Personaje hablado">
                  <span className="etapa-numero" aria-hidden="true">{personaje.hecho ? '✓' : `${e.orden}b`}</span>
                  <span className="etapa-texto">
                    <b>Personaje hablado</b>
                    <span className={personaje.clase === 'error' ? 'sec texto-error' : 'sec'}>{personaje.detalle}</span>
                  </span>
                  <span className="etapa-estado"><span className={`chip ${personaje.clase}`}>{personaje.chip}</span></span>
                  <a className="boton etapa-ver" href={`/proyectos/${proyectoId}/voz`} onClick={(ev) => { ev.preventDefault(); navegar(`/proyectos/${proyectoId}/voz`); }}>Ver los clips</a>
                </li>
              ) : null}
              </Fragment>
              );
            })}
          </ol>
          {pendientes ? <p className="sec">{pendientes} etapas se habilitan en los próximos sprints; por ahora quedan en espera.</p> : null}
        </>
      )}
    </section>
  );
}
