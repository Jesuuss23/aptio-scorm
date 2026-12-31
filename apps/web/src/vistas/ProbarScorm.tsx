// HU-2023 · «Probar SCORM»: abre el zip que exporta Aptio y lo muestra como en un LMS, con lo que se reporta al lado. El
// zip se lee en el navegador y no se guarda. Desde Entrega llega con `?exportacion=` y abre ese paquete sin descargarlo.
import { Cabecera } from '@aptio/ui';
import { anotarLlamada, lmsNuevo, type LmsSimulado, segundosDe, volverAEntrar } from '@aptio/schema/probar-scorm';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import { api, ErrorApi, EXPORTAN, type Exportacion, type Rol } from '../api';
import { navegar } from '../ruta';
import { CompartirMaterial } from './CompartirMaterial';
import { megas } from './entrega';
import { abrirZip, type PaqueteAbierto } from './probar-scorm';
import { type ManejoVisor, VisorPaquete } from './VisorPaquete';

const DISPOSITIVOS = [{ id: 'escritorio', nombre: 'Computadora' }, { id: 'tableta', nombre: 'Tableta' }, { id: 'celular', nombre: 'Celular' }] as const;
const NOMBRE_ESTADO: Record<string, string> = { 'not attempted': 'Sin empezar', incomplete: 'Incompleto', completed: 'Completado', passed: 'Aprobado', failed: 'No aprobado', browsed: 'Revisado' };
const tiempo = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);

export function ProbarScorm({ parametros, rol }: { parametros: URLSearchParams; rol: Rol }) {
  const exportacionId = parametros.get('exportacion');
  const proyectoId = /^[0-9a-f-]{36}$/i.test(parametros.get('proyecto') ?? '') ? parametros.get('proyecto') : null;
  const [paquete, setPaquete] = useState<PaqueteAbierto | null>(null);
  const [abriendo, setAbriendo] = useState(Boolean(exportacionId));
  const [error, setError] = useState('');
  const [fallas, setFallas] = useState<string[]>([]);
  const [lms, setLms] = useState<LmsSimulado>(lmsNuevo);
  const [sesion, setSesion] = useState(0);
  const [listo, setListo] = useState(false);
  const [dispositivo, setDispositivo] = useState<(typeof DISPOSITIVOS)[number]['id']>('escritorio');
  const [encima, setEncima] = useState(false);
  const [exportacion, setExportacion] = useState<Exportacion | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const archivo = useRef<Blob | null>(null);
  const manejo = useRef<ManejoVisor>(null);
  const pedido = useRef(0);

  type Lectura = () => Promise<{ zip: Blob; nombre: string; exportacion?: Exportacion }>;
  function abrir(leer: Lectura) {
    setAbriendo(true);
    setError('');
    setFallas([]);
    setPaquete(null);
    setListo(false);
    void cargar(leer);
  }
  async function cargar(leer: Lectura) {
    const turno = ++pedido.current;
    try {
      const { zip, nombre, exportacion: deEntrega } = await leer();
      const p = await abrirZip(zip, nombre);
      if (turno !== pedido.current) return;
      if (p.revision.motivo) setError(p.revision.motivo);
      else {
        setLms(lmsNuevo());
        setSesion((n) => n + 1);
        setPaquete(p);
        archivo.current = zip;
        setExportacion(deEntrega ?? null);
      }
    } catch (e) {
      if (turno === pedido.current) setError(e instanceof Error ? e.message : 'No se pudo abrir el paquete');
    } finally {
      if (turno === pedido.current) setAbriendo(false);
    }
  }
  const abrirArchivo = (f: File | undefined) => { if (f) abrir(async () => ({ zip: f, nombre: f.name })); };

  useEffect(() => {
    if (!exportacionId) return;
    void cargar(async () => {
      const e = await api.exportacion(exportacionId).catch((x: unknown) => { throw new Error(x instanceof ErrorApi ? x.message : 'No se pudo leer la exportación'); });
      if (!e.descargaUrl) throw new Error('Ese paquete todavía no está listo.');
      const r = await fetch(e.descargaUrl).catch(() => null);
      if (!r?.ok) throw new Error('No se pudo leer el paquete del almacén. Descárgalo desde Entrega y ábrelo aquí.');
      return { zip: await r.blob(), nombre: e.nombreArchivo ?? 'paquete.zip', exportacion: e };
    });
  }, [exportacionId]);

  /** Sale del paquete (se despide del LMS) y vuelve a entrar con lo guardado o de cero. */
  async function reentrar(deCero: boolean) {
    await manejo.current?.cerrar();
    setListo(false);
    setFallas([]);
    setLms((l) => (deCero ? lmsNuevo() : volverAEntrar(l)));
    setSesion((n) => n + 1);
  }

  /** HU-2024 · Un zip abierto a mano se busca en el historial por su huella; el archivo no se sube. */
  async function compartir() {
    setError('');
    try {
      if (!exportacion) {
        const huella = await crypto.subtle.digest('SHA-256', await archivo.current!.arrayBuffer());
        setExportacion(await api.exportacionPorHuella([...new Uint8Array(huella)].map((b) => b.toString(16).padStart(2, '0')).join('')));
      }
      setCompartiendo(true);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo preparar el enlace. Compártelo desde Entrega.');
    }
  }

  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setEncima(false);
    abrirArchivo(e.dataTransfer.files[0]);
  };
  const elegir = (texto: string, primario: boolean) => (
    <label className={primario ? 'boton primario' : 'boton'}>
      {texto}
      <input className="sr" type="file" accept=".zip,application/zip" onChange={(e) => { abrirArchivo(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );
  const ruta = proyectoId ? `/proyectos/${proyectoId}/entrega` : null;
  const v = lms.valores;
  const conLms = paquete?.revision.tipo === 'scorm12';
  const avisos = [...(paquete?.revision.observaciones ?? []), ...lms.problemas.map((texto) => ({ nivel: 'error' as const, texto })), ...fallas.map((texto) => ({ nivel: 'error' as const, texto: `El curso mostró un error: ${texto}` }))];

  return (
    <>
      <Cabecera titulo="Probar SCORM" subtitulo={paquete ? `${paquete.revision.titulo} · ${paquete.nombre} · ${megas(paquete.bytes)}` : 'Abre un zip exportado y recórrelo como lo verá el alumno en su LMS.'}
        accion={ruta ? <a className="boton" href={ruta} onClick={(e) => { e.preventDefault(); navegar(ruta); }}>Volver a Entrega</a> : undefined} />
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {abriendo ? <p className="sec" role="status">Abriendo el paquete…</p> : null}
      {!paquete && !abriendo ? (
        <div className={encima ? 'tarjeta probar-zona encima' : 'tarjeta probar-zona'} onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)} onDrop={soltar}>
          <h2>Arrastra aquí el zip</h2>
          <p className="sec">SCORM 1.2 o HTML exportado desde Aptio. Se abre en este navegador: no se sube ni se guarda.</p>
          {elegir('Elegir el zip', true)}
        </div>
      ) : null}
      {paquete ? (
        <>
          <div className="kit-fila vista-previa-controles probar-controles">
            <div className="opciones" role="group" aria-label="Dispositivo">
              {DISPOSITIVOS.map((x) => <button key={x.id} type="button" className="opcion" aria-pressed={dispositivo === x.id} onClick={() => setDispositivo(x.id)}>{x.nombre}</button>)}
            </div>
            <button type="button" className="boton" onClick={() => manejo.current?.pantallaCompleta()}>Pantalla completa</button>
            {conLms ? <button type="button" className="boton" disabled={!listo} onClick={() => void reentrar(false)}>Salir y volver a entrar</button> : null}
            <button type="button" className="boton" onClick={() => void reentrar(true)}>Empezar de cero</button>
            {EXPORTAN.includes(rol) ? <button type="button" className="boton" onClick={() => void compartir()}>Compartir</button> : null}
            {elegir('Abrir otro zip', false)}
          </div>
          <div className="vista-previa">
            <div className={`vista-previa-marco ${dispositivo}`}>
              <VisorPaquete key={sesion} paquete={paquete} valores={v} dispositivo={dispositivo} manejo={manejo}
                alLlamar={(l) => setLms((x) => anotarLlamada(x, l))} alAbrir={() => setListo(true)}
                alFallar={(m, grave) => { if (grave) setError(m); else setFallas((f) => (f.includes(m) ? f : [...f, m].slice(-5))); }} />
            </div>
            <aside className="probar-lado">
              <section className="tarjeta vista-previa-seguimiento" aria-label="Lo que recibe el LMS">
                <h2>Lo que recibe el LMS</h2>
                {conLms ? (
                  <>
                    <dl className="resumen">
                      <div><dt>Estado</dt><dd><span className="chip">{NOMBRE_ESTADO[v['cmi.core.lesson_status'] ?? ''] ?? v['cmi.core.lesson_status']}</span></dd></div>
                      <div><dt>Nota</dt><dd className="num">{v['cmi.core.score.raw'] ? `${v['cmi.core.score.raw']} de 100` : 'Sin nota aún'}{paquete.revision.notaMinima === null ? '' : ` (mínima ${paquete.revision.notaMinima})`}</dd></div>
                      <div><dt>Pantalla guardada</dt><dd className="num">{v['cmi.core.lesson_location'] || 'Ninguna'}</dd></div>
                      <div><dt>Tiempo</dt><dd className="num">{tiempo(segundosDe(v['cmi.core.total_time']) + segundosDe(v['cmi.core.session_time']))}</dd></div>
                      <div><dt>Veces que guardó</dt><dd className="num">{lms.guardados}</dd></div>
                      <div><dt>Ingresos</dt><dd className="num">{lms.ingresos}</dd></div>
                    </dl>
                    <details>
                      <summary>Ver el detalle técnico</summary>
                      <ol className="probar-registro">
                        {lms.registro.slice().reverse().map((l, i) => <li key={lms.registro.length - i}><code>{l.metodo}{l.elemento ? ` ${l.elemento} = ${l.valor || '(vacío)'}` : ''}</code></li>)}
                      </ol>
                    </details>
                  </>
                ) : <p className="sec">Es un paquete HTML: funciona sin LMS, así que no reporta nota ni avance.</p>}
              </section>
              <section className="tarjeta vista-previa-seguimiento" aria-label="Revisión del paquete">
                <h2>Revisión del paquete</h2>
                <p className="sec">{paquete.revision.pantallas} pantallas · {paquete.revision.idiomas.map((i) => (i === 'en' ? 'inglés' : 'español')).join(' y ')}</p>
                {avisos.length ? <ul className="probar-avisos">{avisos.map((a) => <li key={a.texto} className={a.nivel === 'error' ? 'nota error' : 'nota'}>{a.texto}</li>)}</ul>
                  : <p>No se encontraron problemas en el zip.</p>}
                <p className="sec">Es un LMS simulado. Antes de una entrega importante, pruébalo también en el LMS del cliente.</p>
              </section>
            </aside>
          </div>
        </>
      ) : null}
      {compartiendo && exportacion ? <CompartirMaterial exportacion={exportacion} alCambiar={(enlace) => setExportacion((x) => (x ? { ...x, enlace } : x))} alCerrar={() => setCompartiendo(false)} /> : null}
    </>
  );
}
