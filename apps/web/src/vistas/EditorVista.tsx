// HU-0601 · Editor (PNT-21), esqueleto (SUP-40): barra superior, lienzo con el reproductor y tira de pantallas.
// CP-056 · Edición en el lugar: doble clic (o Tab y Enter o F2) en un texto, escribir y Enter guarda; Esc cancela.
// Clic fuera también guarda. Cada texto guardado crea una versión y deja la pantalla en borrador (RN-05-2).
// HU-0602 · Un clic (o Tab y Espacio) elige un elemento: la barra contextual y el panel de Propiedades cambian su tamaño,
// su color del kit, su alineación y su animación (CP-057). Se guardan en `ajustes` de la pantalla (RN-06-1).
// HU-0603 · En modo Libre se arrastra un elemento (desde 4 px) o se mueve con las flechas de a 0,5 %; se guarda su
// `desplazamiento` en % del ancho (CP-058, RN-06-2). El modo no se guarda en el curso (SUP-42).
// HU-0605 · Panel «Diseños»: la misma pantalla en otra composición de contenido; los ajustes se reinician y los extras
// quedan (RN-06-3). «Deshacer» vuelve a la disposición anterior con sus ajustes (SUP-44).
// HU-0606 · Panel izquierdo con pestañas Diseños · Agregar · Capas: un elemento agregado aparece elegido y en modo Libre
// (CP-061); en Capas se elige, se oculta o se muestra cada elemento. Los extras se eliminan (también con Supr); los
// bloques del contenido solo se ocultan (SUP-45). Lo oculto se ve tenue en el editor y no se ve en el curso.
// HU-0607 · Deshacer y rehacer (↶ ↷, Ctrl+Z, Ctrl+Shift+Z o Ctrl+Y): cada cambio guarda antes una foto de la pantalla
// (hasta 60). Deshacer se ve al instante y se guarda 1 s después de la última pulsación, en un solo PATCH (RN-06-5,
// SUP-46); si la foto es de otra pantalla, el editor va a ella. Si otra persona guardó antes (409), se recarga y se
// vacía el historial. Mientras se escribe, Ctrl+Z es el del texto.
// HU-0608 · Línea de tiempo bajo el lienzo: narración palabra por palabra, subtítulos, boca y una barra por elemento que
// se arrastra (CP-064, CP-065); la aguja deja el lienzo en ese segundo, con solo lo activo (CP-066). El lienzo se monta
// con `sinTiempos` (todo a la vista) hasta que se mueve la aguja; ■ vuelve a mostrar todo. Los tiempos van en `ajustes`
// y pasan por el historial como cualquier retoque.
// HU-0608 PR 2 · «✦ Sincronizar con la voz» (SUP-48) calcula la propuesta aquí, sin IA: se ve en la franja morada con
// las barras donde quedarían; Aplicar la guarda en un solo PATCH y Ctrl+Z la deshace (CP-068). Las barras de los
// elementos que perdieron su palabra al cambiar la narración muestran «⚠ revisar tiempo» (CP-067).
// HU-0609 · Pestaña «Imágenes» (piezas del kit, subir y la biblioteca del proyecto) y soltar un archivo de imagen sobre
// el lienzo: se sube, queda centrado donde se soltó (en %, dentro de la pantalla), elegido y en modo Libre, y la API lo
// suma a los recursos del curso en el mismo cambio (CP-070). Su texto alternativo empieza con el nombre del archivo.
import { useSoloLectura } from '../cobranza';
import { type AjusteElemento, type CursoReproductor, type Disparador, duracionDe, leerVtt, montar, PALETA_BASE, type Pantalla, type Reproductor, type RolColor, tiemposDe } from '@aptio/player';
import { elementoRevisarTiempo, marcasPalabra, ORIGEN_REVISAR_TIEMPO, sincronizarConVoz, type TiempoSincronizado } from '@aptio/schema/tiempos';
import { type PiezaKit, posicionSoltada } from '@aptio/schema/biblioteca';
import { type CursoDoc, type PantallaDoc, pantallasDe } from '@aptio/schema/revision';
import { type DragEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api, type Curso, EDITAN_PANTALLAS, ErrorApi, type Kit, type Propuesta, type Recurso, type Rol } from '../api';
import type { EstadoTrabajo } from '@aptio/schema/generacion';
import { navegar } from '../ruta';
import {
  ajusteCon, cambioDesplazamiento, controlesDe, desplazado, escalaSiguiente, FLECHAS, NOMBRE_GESTO, nombreElemento, PASO_FLECHA, pxAPorcentaje, seRetoca,
  tamanoSiguiente, UMBRAL_ARRASTRE_PX,
} from './ajustes-elemento';
import { type CambioTexto, edicionDe, esEditable } from './edicion-texto';
import { capasDe, extraNuevo, nombreExtra, type PantallaConExtras, sinExtra, TIPOS_EXTRA, type TipoExtra } from './extras';
import { cambioHacia, conFoto, type Foto, fotoDe, type Historial, HISTORIAL_VACIO, mover as moverHistorial, registrar } from './historial';
import { type AnimacionVista, type GestosVista, LineaTiempo, type PistaGestos } from './LineaTiempo';
import type { PasoGesto } from '@aptio/schema/gestos';
import { type CambioTiempo, tramosBoca, tramosSubtitulos } from './linea-tiempo';
import { altPorRevisar, ANCHO_IMAGEN, extraImagen, motivoImagen } from './imagenes';
import { PanelImagenes } from './panel-imagenes';
import { PanelIzquierdo, type PestanaIzquierda } from './panel-izquierdo';
import { PanelDisenos } from './disenos';
import { PanelDisparadores } from './PanelDisparadores';
import { actividadDe } from './actividad';
import { EditorActividad } from './EditorActividad';
import { marcasDisparo } from './disparadores-panel';
import { nombreDiseno } from './disenos-pantalla';
import { type AccionesRetoque, BarraElemento, PanelPropiedades } from './propiedades';
import { MovimientoIlustracion } from './MovimientoIlustracion';
import './fuentes-kit';
import { kitReproductor } from './kit-reproductor';

const NOMBRE_ESTADO: Record<string, string> = { borrador: 'Borrador', 'propuesta-ia': 'Propuesta de la IA', aprobado: 'Aprobada' };
const mensajeDe = (e: unknown, otro: string) => (e instanceof ErrorApi ? e.message : otro);
/** HU-2025 · Lo que el editor lee de una imagen del curso. */
type BloqueConImagen = { id: string; tipo: string; recursoId?: string; alt?: { es?: string }; movimiento?: { recursoId: string; de: string } };
/** HU-1819 · Cada cuánto se pregunta por el trabajo de la IA y hasta cuándo se espera. */
const CADA_MS = 1500;
const LIMITE_MS = 120_000;
const NOMBRE_ENTRADA: Record<string, string> = { aparecer: 'aparece', deslizar: 'se desliza', zoom: 'con zoom', rebotar: 'rebota', ninguna: 'sin movimiento' };
const TERMINADOS: EstadoTrabajo[] = ['ERROR', 'CANCELADO'];
/** HU-1819 · La animación propuesta que espera aplicarse en la pantalla, si hay una. */
const animacionDe = (l: Propuesta[], pantallaId: string) => l.find((x) => x.tipo === 'animacion' && x.estado === 'PENDIENTE' && x.pantallaId === pantallaId) ?? null;
/** HU-1825 · La línea de gestos propuesta que espera aplicarse en la pantalla, si hay una. */
const gestosDe = (l: Propuesta[], pantallaId: string) => l.find((x) => x.tipo === 'gestos' && x.estado === 'PENDIENTE' && x.pantallaId === pantallaId) ?? null;

/** Estilos del lienzo editable: van dentro del reproductor, que dibuja en su propia sombra. */
const ESTILOS_EDICION = `
[data-editable] { cursor: text; border-radius: 4px; outline: 2px dashed transparent; outline-offset: 3px; }
[data-editable]:hover, [data-editable]:focus-visible { outline-color: currentColor; }
[data-editable][contenteditable] { outline: 2px solid currentColor; cursor: auto; }
[data-retocable] { cursor: pointer; outline: 2px dashed transparent; outline-offset: 3px; }
[data-retocable]:hover, [data-retocable]:focus-visible { outline-color: currentColor; }
[data-elegido] { outline: 2px solid var(--color-naranja, #ff6b35) !important; }
.ap-r[data-libre] [data-retocable] { cursor: move; touch-action: none; user-select: none; }
.ap-r[data-libre] [contenteditable] { cursor: auto; user-select: text; }
.ap-r .ap-oculto-el { display: revert !important; opacity: 0.35; outline: 2px dashed currentColor; outline-offset: 3px; }
`;

/** SUP-492 · El ancho del que salen los porcentajes: el del lienzo escalado o, si la pantalla va apilada, el del reproductor. */
const anchoPantalla = (sombra: ShadowRoot) =>
  (sombra.querySelector<HTMLElement>('.ap-r[data-escenario] .ap-lienzo') ?? sombra.querySelector<HTMLElement>('.ap-r'))?.clientWidth ?? 0;
/** Cuántos píxeles de la ventana es el 100 % del ancho para este elemento: se mide, porque el lienzo y su zona van escalados. */
function anchoEnPantalla(el: HTMLElement): number {
  const antes = el.style.translate;
  const transicion = el.style.transition;
  el.style.transition = 'none';
  el.style.translate = '0cqw 0cqw';
  const x0 = el.getBoundingClientRect().left;
  el.style.translate = '100cqw 0cqw';
  const ancho = el.getBoundingClientRect().left - x0;
  el.style.translate = antes;
  el.style.transition = transicion;
  return ancho;
}

type PantallaConAjustes = PantallaDoc & { ajustes?: Record<string, AjusteElemento> };
type CambioPantalla = CambioTexto | { ajustes: Record<string, AjusteElemento | null> } | { disposicion: string; ajustes?: Record<string, AjusteElemento | null> } | { disparadores: Disparador[] } | { imagenes: Record<string, string> };
/** HU-0607 · Lo que se ve y falta guardar de una pantalla tras deshacer o rehacer. */
type Pendiente = { foto: Foto; motivo: 'deshacer' | 'rehacer' };
/** Espera tras la última pulsación de deshacer o rehacer antes de guardar (RN-06-5). */
const ESPERA_GUARDADO_MS = 1000;

type Guardar = (pantalla: PantallaDoc, bloqueId: string, escrito: string) => Promise<boolean>;

export function EditorVista({ proyectoId, pantallaId, elementoId = null, rol, alCargar }: {
  proyectoId: string; pantallaId: string | null;
  /** SUP-452 · «Ir a corregir»: el elemento que llega elegido. */
  elementoId?: string | null;
  rol: Rol; alCargar: (nombre: string) => void;
}) {
  const [curso, setCurso] = useState<Curso | null>(null);
  // undefined: el kit aún no llega. El lienzo espera al kit para no volver a montarse a mitad de una edición.
  const [kit, setKit] = useState<Kit | null | undefined>(undefined);
  const [sinCurso, setSinCurso] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  // HU-1814 · El formulario de la actividad (quiz, verdadero o falso y decisión) se abre bajo el lienzo.
  const [conActividad, setConActividad] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // HU-0602 · Elemento elegido (de una pantalla) y el tamaño que se veía al elegirlo; «Ver animación» vuelve a montar.
  // SUP-452 · «Ir a corregir» llega con el elemento ya elegido (si no está en la pantalla, no se marca nada).
  const [elegido, setElegido] = useState<{ pantallaId: string; bloqueId: string; tamanoVisto: number } | null>(
    () => (pantallaId && elementoId ? { pantallaId, bloqueId: elementoId, tamanoVisto: 2 } : null));
  // SUP-452 · «Reemplazar imagen»: la imagen elegida espera la nueva en el panel Imágenes.
  const [reemplazando, setReemplazando] = useState<string | null>(null);
  const [repeticion, setRepeticion] = useState(0);
  // HU-0603 · Modo de trabajo del editor (SUP-42): en Automático la disposición acomoda; en Libre se mueve.
  const [modo, setModo] = useState<'auto' | 'libre'>('auto');
  // HU-0607 · Historial de la sesión (SUP-46), lo que falta guardar y el indicador «Guardando… / Guardado».
  const [historial, setHistorial] = useState<Historial>(HISTORIAL_VACIO);
  const [pendientes, setPendientes] = useState<Record<string, Pendiente>>({});
  const [guardado, setGuardado] = useState<'guardando' | 'guardado' | null>(null);
  const historialRef = useRef(historial);
  const pendientesRef = useRef(pendientes);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ponerHistorial = (h: Historial) => {
    historialRef.current = h;
    setHistorial(h);
  };
  const ponerPendientes = (p: Record<string, Pendiente>) => {
    pendientesRef.current = p;
    setPendientes(p);
  };
  const panelDisenos = useRef<HTMLDivElement>(null);
  const [pestana, setPestana] = useState<PestanaIzquierda>('disenos');
  // HU-0609 · Biblioteca del proyecto, si se está subiendo una imagen y si hay un archivo encima del lienzo.
  const [biblioteca, setBiblioteca] = useState<Recurso[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [soltando, setSoltando] = useState(false);
  // HU-0608 · La aguja (null: se ve todo), si está corriendo y si la línea de tiempo se ve.
  // Van con el id de la pantalla: otra pantalla empieza con todo a la vista.
  const [aguja, setAguja] = useState<{ pantallaId: string; s: number } | null>(null);
  const [corriendo, setCorriendo] = useState<string | null>(null);
  const [conLinea, setConLinea] = useState(true);
  const agujaRef = useRef<{ pantallaId: string; s: number } | null>(null);
  // HU-0608 PR 2 · La propuesta de «Sincronizar con la voz» (de una pantalla) y los elementos con «Revisar tiempo».
  const [sincro, setSincro] = useState<{ pantallaId: string; tiempos: Record<string, TiempoSincronizado>; encontrados: number; total: number } | null>(null);
  const [revisar, setRevisar] = useState<Set<string>>(new Set());
  // HU-1819 · La animación propuesta por la IA (IA-22) que espera aplicarse, y el pedido mientras la IA trabaja.
  const [animacionIa, setAnimacionIa] = useState<Propuesta | null>(null);
  const [pedidoAnimacion, setPedidoAnimacion] = useState<{ trabajoId: string; pantallaId: string; desde: number } | null>(null);
  // HU-1825 · La línea de gestos propuesta por la IA (IA-23) que espera aplicarse, y el pedido mientras la IA trabaja.
  const [gestosIa, setGestosIa] = useState<Propuesta | null>(null);
  const [pedidoGestos, setPedidoGestos] = useState<{ trabajoId: string; pantallaId: string; desde: number } | null>(null);
  const reproductor = useRef<Reproductor | null>(null);
  const lienzo = useRef<HTMLDivElement>(null);
  /** Texto que recupera el foco cuando el lienzo se redibuja tras guardar con Enter (teclado). */
  const reenfocar = useRef<string | null>(null);
  // HU-1708 · Con la cuenta suspendida, el editor queda en solo lectura.
  const soloLectura = useSoloLectura();
  const editan = EDITAN_PANTALLAS.includes(rol) && !soloLectura;

  /** El último curso leído, para guardar con su versión aunque el estado de React aún no se haya actualizado. */
  const cursoRef = useRef<Curso | null>(null);
  const recargar = useCallback(async () => {
    const c = await api.curso(proyectoId);
    cursoRef.current = c;
    setCurso(c);
    // «Revisar tiempo» (CP-067) se marca en las barras; si no se pueden leer las observaciones, el editor sigue.
    api.observaciones(c.id).then(
      (obs) => setRevisar(new Set(obs.filter((o) => o.origen === ORIGEN_REVISAR_TIEMPO && o.pantallaId).map((o) => `${o.pantallaId}:${elementoRevisarTiempo(o.mensaje) ?? ''}`))),
      () => setRevisar(new Set()),
    );
  }, [proyectoId]);

  useEffect(() => {
    api.proyecto(proyectoId).then(
      (p) => {
        alCargar(p.nombre);
        api.kit(p.clienteId).then(setKit, () => setKit(null));
        api.bibliotecaProyecto(proyectoId).then(setBiblioteca, () => setBiblioteca([]));
        recargar().catch((e: unknown) => {
          if (e instanceof ErrorApi && e.estado === 404) setSinCurso(true);
          else setError(mensajeDe(e, 'No se pudo cargar el curso'));
        });
      },
      (e: unknown) => setError(mensajeDe(e, 'No se pudo cargar el proyecto')),
    );
  }, [proyectoId, alCargar, recargar]);

  // Lo que se ve: el curso guardado con las pantallas que esperan guardarse tras deshacer o rehacer.
  const documento = useMemo(() => {
    const doc = curso ? (curso.documento as unknown as CursoDoc) : null;
    if (!doc || !Object.keys(pendientes).length) return doc;
    return {
      ...doc,
      modulos: doc.modulos.map((m) => ({
        ...m, capsulas: m.capsulas.map((c) => ({ ...c, pantallas: c.pantallas.map((p) => (pendientes[p.id] ? conFoto(p, pendientes[p.id]!.foto) : p)) })),
      })),
    } as CursoDoc;
  }, [curso, pendientes]);
  const pantallas = documento ? pantallasDe(documento) : [];
  const actual = pantallas.find((p) => p.id === pantallaId) ?? pantallas[0];

  // HU-1819 · La animación propuesta vigente de la pantalla, al abrirla y al terminar el trabajo de la IA.
  const cursoId = curso?.id;
  const pantallaActualId = actual?.id;
  useEffect(() => {
    if (!cursoId || !pantallaActualId || !editan) return;
    let vigente = true;
    api.propuestas(cursoId).then((l) => {
      if (!vigente) return;
      setAnimacionIa(animacionDe(l, pantallaActualId));
      setGestosIa(gestosDe(l, pantallaActualId));
    }, () => undefined);
    return () => { vigente = false; };
  }, [cursoId, pantallaActualId, editan]);
  useEffect(() => {
    if (!pedidoAnimacion || !cursoId) return;
    const t = setTimeout(async () => {
      try {
        const trabajo = await api.trabajo(pedidoAnimacion.trabajoId);
        if (trabajo.estado === 'COMPLETADO') {
          setPedidoAnimacion(null);
          setAviso('La IA propuso la animación: revísala en la línea de tiempo y aplícala si te sirve.');
          setAnimacionIa(animacionDe(await api.propuestas(cursoId).catch(() => [] as Propuesta[]), pedidoAnimacion.pantallaId));
        } else if (TERMINADOS.includes(trabajo.estado) || Date.now() - pedidoAnimacion.desde > LIMITE_MS) {
          setPedidoAnimacion(null);
          setAviso('');
          setError(trabajo.estado === 'ERROR' ? 'La IA no pudo proponer la animación. Intenta de nuevo.' : 'La propuesta tarda más de lo normal; vuelve a pedirla más tarde.');
        } else setPedidoAnimacion((x) => (x ? { ...x } : x));
      } catch {
        setPedidoAnimacion((x) => (x ? { ...x } : x));
      }
    }, CADA_MS);
    return () => clearTimeout(t);
  }, [pedidoAnimacion, cursoId]);

  // HU-1825 · Espera a que la IA termine la línea de gestos.
  useEffect(() => {
    if (!pedidoGestos || !cursoId) return;
    const t = setTimeout(async () => {
      try {
        const trabajo = await api.trabajo(pedidoGestos.trabajoId);
        if (trabajo.estado === 'COMPLETADO') {
          setPedidoGestos(null);
          setAviso('La IA propuso los gestos: revísalos en la pista «Gestos» y aplícalos si te sirven.');
          setGestosIa(gestosDe(await api.propuestas(cursoId).catch(() => [] as Propuesta[]), pedidoGestos.pantallaId));
        } else if (TERMINADOS.includes(trabajo.estado) || Date.now() - pedidoGestos.desde > LIMITE_MS) {
          setPedidoGestos(null);
          setAviso('');
          setError(trabajo.estado === 'ERROR' ? 'La IA no pudo proponer los gestos. Intenta de nuevo.' : 'La propuesta tarda más de lo normal; vuelve a pedirla más tarde.');
        } else setPedidoGestos((x) => (x ? { ...x } : x));
      } catch {
        setPedidoGestos((x) => (x ? { ...x } : x));
      }
    }, CADA_MS);
    return () => clearTimeout(t);
  }, [pedidoGestos, cursoId]);

  /** Si otra persona guardó antes (409), se trae la última versión y el historial se vacía: sus fotos ya no valen. */
  const fallo = async (e: unknown, otro: string) => {
    ponerPendientes({});
    setGuardado(null);
    if (e instanceof ErrorApi && e.estado === 409) {
      await recargar().catch(() => undefined);
      ponerHistorial(HISTORIAL_VACIO);
      setError('Otra persona cambió el curso mientras editabas. Se cargó la última versión; vuelve a hacer tu cambio.');
    } else {
      setError(mensajeDe(e, otro));
    }
  };
  /** HU-0607 · Guarda lo deshecho o rehecho: un PATCH por pantalla, de lo guardado a la foto elegida. */
  const guardarPendientes = async () => {
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
    const lista = Object.entries(pendientesRef.current);
    if (!lista.length) return true;
    setOcupado(true);
    setGuardado('guardando');
    try {
      for (const [id, { foto, motivo }] of lista) {
        const c = cursoRef.current!;
        const guardada = pantallasDe(c.documento as unknown as CursoDoc).find((p) => p.id === id);
        const cambio = guardada ? cambioHacia(guardada, foto) : null;
        if (!cambio) continue;
        await api.editarPantalla(c.id, id, { version: c.version, ...cambio, motivo });
        await recargar();
      }
      ponerPendientes({});
      setGuardado('guardado');
      return true;
    } catch (e) {
      await fallo(e, 'No se pudo guardar lo deshecho');
      if (!(e instanceof ErrorApi && e.estado === 409)) ponerHistorial(HISTORIAL_VACIO);
      return false;
    } finally {
      setOcupado(false);
    }
  };
  /** Envía un cambio de la pantalla con la versión leída; devuelve si quedó guardado. Antes guarda lo deshecho. */
  const enviar = async (pantalla: PantallaDoc, cambio: CambioPantalla, listo: string) => {
    if (!curso || !(await guardarPendientes())) return false;
    setError('');
    setAviso('');
    setOcupado(true);
    setGuardado('guardando');
    try {
      const estaba = pantalla.estado;
      const antes = fotoDe(pantalla);
      await api.editarPantalla(curso.id, pantalla.id, { version: cursoRef.current!.version, ...cambio });
      await recargar();
      ponerHistorial(registrar(historialRef.current, { pantallaId: pantalla.id, foto: antes }));
      setGuardado('guardado');
      setAviso(estaba === 'aprobado' ? `${listo} La pantalla volvió a borrador: apruébala de nuevo en Revisión.` : listo);
      return true;
    } catch (e) {
      await fallo(e, 'No se pudo guardar el cambio');
      return false;
    } finally {
      setOcupado(false);
    }
  };
  /** Guarda lo escrito; devuelve si quedó guardado (si no, el lienzo vuelve al texto de antes). */
  const guardar: Guardar = async (pantalla, bloqueId, escrito) => {
    const r = edicionDe(pantalla, bloqueId, escrito);
    if (r.tipo === 'sin-cambios') return false;
    if (r.tipo === 'vacio') {
      setAviso('');
      setError('Un texto no puede quedar vacío; se dejó el que tenía.');
      return false;
    }
    return enviar(pantalla, r.cambio, 'Texto guardado.');
  };
  // El lienzo se monta una vez por versión; lee siempre la última función de guardado.
  /** HU-0603 · Guarda el desplazamiento de un elemento (lo llama el lienzo al soltar o tras las flechas). */
  const mover = (pantalla: PantallaDoc, bloqueId: string, d: { x: number; y: number }) => {
    const previo = (pantalla as PantallaConAjustes).ajustes?.[bloqueId];
    return enviar(pantalla, { ajustes: { [bloqueId]: ajusteCon(previo, cambioDesplazamiento(d)) } }, 'Posición guardada.');
  };
  /** HU-0606 · Elimina un extra (solo los extras; los bloques del contenido se ocultan). */
  const quitar = (pantalla: PantallaDoc, id: string) => {
    setElegido(null);
    return enviar(pantalla, { extras: sinExtra(pantalla as PantallaConExtras, id) }, 'Elemento eliminado.');
  };
  /** HU-0607 · Deshacer o rehacer: se ve al instante y se guarda 1 s después de la última pulsación. */
  const paso = (hacia: 'deshacer' | 'rehacer') => {
    if (ocupado || escribiendo || !cursoRef.current) return;
    // Con refs y no con lo dibujado: varias pulsaciones seguidas pueden llegar antes de que React vuelva a dibujar.
    const guardadas = pantallasDe(cursoRef.current.documento as unknown as CursoDoc);
    const ahora = (id: string) => pendientesRef.current[id]?.foto ?? fotoDe(guardadas.find((p) => p.id === id)!);
    const destino = historialRef.current[hacia].at(-1);
    const pantalla = destino && guardadas.find((p) => p.id === destino.pantallaId);
    if (!pantalla) return;
    const r = moverHistorial(historialRef.current, hacia, ahora);
    if (!r) return;
    ponerHistorial(r.historial);
    ponerPendientes({ ...pendientesRef.current, [pantalla.id]: { foto: r.entrada.foto, motivo: hacia } });
    setError('');
    setAviso(hacia === 'deshacer' ? 'Se deshizo el último cambio.' : 'Se rehízo el cambio.');
    setGuardado('guardando');
    const sigue = elegido && (pantalla.bloques.some((b) => b.id === elegido.bloqueId) || r.entrada.foto.extras.some((e) => e.id === elegido.bloqueId));
    if (!sigue) setElegido(null);
    if (pantalla.id !== actual?.id) navegar(`/proyectos/${proyectoId}/editor?pantalla=${pantalla.id}`);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => void guardarPendientesRef.current(), ESPERA_GUARDADO_MS);
  };
  const guardarRef = useRef(guardar);
  const moverRef = useRef(mover);
  const quitarRef = useRef(quitar);
  const modoRef = useRef(modo);
  // HU-0608 · La aguja de la línea de tiempo: ir a un segundo, reproducir, pausar y ■ (ver todo).
  const tiempo = aguja && aguja.pantallaId === actual?.id ? aguja.s : null;
  const reproduciendo = corriendo !== null && corriendo === actual?.id;
  const ponerTiempo = (s: number | null) => {
    const a = s === null || !actual ? null : { pantallaId: actual.id, s };
    agujaRef.current = a;
    setAguja(a);
  };
  const irTiempo = (s: number) => {
    setCorriendo(null);
    ponerTiempo(s);
    reproductor.current?.irA(s);
  };
  const pausarTiempo = () => {
    reproductor.current?.pausar();
    setCorriendo(null);
  };
  const detenerTiempo = () => {
    reproductor.current?.verTodo();
    setCorriendo(null);
    ponerTiempo(null);
  };
  const reproducirTiempo = () => {
    const r = reproductor.current;
    if (!r || !actual) return;
    const desde = tiempo !== null && tiempo < r.duracion() - 0.05 ? tiempo : 0;
    setCorriendo(actual.id);
    let ultimo = -1;
    r.reproducir(desde, (s, fin) => {
      agujaRef.current = { pantallaId: actual.id, s };
      // La aguja se redibuja cada 50 ms: React no necesita cada cuadro.
      if (fin || Math.abs(s - ultimo) >= 0.05) {
        ultimo = s;
        setAguja({ pantallaId: actual.id, s });
      }
      if (fin) setCorriendo(null);
    });
  };
  const espacioRef = useRef(() => {});
  const pasoRef = useRef(paso);
  const guardarPendientesRef = useRef(guardarPendientes);
  // Con el dibujo y no después de pintar: un Ctrl+Z justo tras «Cambio guardado.» debe encontrar el `paso` de ese dibujo,
  // no el anterior, que aún se veía ocupado y descartaba la tecla.
  useLayoutEffect(() => {
    guardarRef.current = guardar;
    moverRef.current = mover;
    quitarRef.current = quitar;
    modoRef.current = modo;
    pasoRef.current = paso;
    guardarPendientesRef.current = guardarPendientes;
    espacioRef.current = () => (reproduciendo ? pausarTiempo() : reproducirTiempo());
  });

  // HU-0607 · Atajos: Ctrl+Z deshace; Ctrl+Shift+Z o Ctrl+Y rehacen. En un campo o mientras se escribe, son los del texto.
  // Al salir del editor se guarda lo que esperaba; si se cierra la página antes, el navegador pregunta.
  useEffect(() => {
    const alTecla = (k: KeyboardEvent) => {
      // HU-0608 · Espacio reproduce o pausa la línea de tiempo (en la página o en sus barras, no en un botón o campo).
      if (k.key === ' ' && !k.ctrlKey && !k.metaKey && !k.altKey) {
        const el = k.composedPath()[0];
        if (el === document.body || (el instanceof HTMLElement && el.closest('.linea-tiempo') && !el.closest('button, input, select, textarea'))) {
          k.preventDefault();
          espacioRef.current();
        }
        return;
      }
      if (!(k.ctrlKey || k.metaKey) || k.altKey) return;
      const tecla = k.key.toLowerCase();
      if (tecla !== 'z' && tecla !== 'y') return;
      const el = k.composedPath()[0];
      if (el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      k.preventDefault();
      pasoRef.current(tecla === 'y' || k.shiftKey ? 'rehacer' : 'deshacer');
    };
    const alCerrar = (ev: BeforeUnloadEvent) => {
      if (Object.keys(pendientesRef.current).length) ev.preventDefault();
    };
    document.addEventListener('keydown', alTecla);
    window.addEventListener('beforeunload', alCerrar);
    return () => {
      document.removeEventListener('keydown', alTecla);
      window.removeEventListener('beforeunload', alCerrar);
      if (temporizador.current) void guardarPendientesRef.current();
    };
  }, []);

  // Una sola pantalla, como la verá el participante, con sus textos editables.
  useEffect(() => {
    if (!documento || !actual || !lienzo.current || kit === undefined) return;
    const r = montar(lienzo.current, documento as unknown as CursoReproductor, {
      kit: kitReproductor(kit),
      revision: true,
      marco: false,
      inicio: actual.id,
      sinAcciones: true,
      sinTiempos: true,
      conMovimientos: true,
      // HU-0610 · Con ▶ Reproducir, un «ir a otra pantalla» se avisa sin salir del editor.
      alSalto: ({ pantallaId }) => {
        const todas = pantallasDe(documento);
        const i = todas.findIndex((p) => p.id === pantallaId);
        const destino = todas[i];
        setAviso(`◆ Aquí la cápsula iría a la pantalla ${i + 1}${destino ? ` «${destino.titulo.es ?? destino.titulo.en ?? ''}»` : ''}; en el editor no se cambia de pantalla.`);
      },
      urlRecurso: (id) => cursoRef.current?.urlsRecursos?.[id],
      cargarSvg: async (id) => cursoRef.current?.svgPersonajes?.[id],
      cargarSubtitulos: async (id) => cursoRef.current?.subtitulos?.[id],
    });
    reproductor.current = r;
    // Tras guardar, el lienzo nuevo queda en el mismo segundo de la aguja.
    if (agujaRef.current?.pantallaId === actual.id) r.irA(agujaRef.current.s);
    const sombra = lienzo.current.shadowRoot;
    if (!sombra || !editan) return () => r.destruir();
    const estilo = document.createElement('style');
    estilo.textContent = ESTILOS_EDICION;
    sombra.append(estilo);
    for (const el of sombra.querySelectorAll<HTMLElement>('[data-bloque]')) {
      const b = actual.bloques.find((x) => x.id === el.dataset.bloque) ?? (actual as PantallaConExtras).extras?.find((x) => x.id === el.dataset.bloque);
      if (!b || !seRetoca(b.tipo)) continue;
      el.dataset.retocable = '';
      el.tabIndex = 0;
      el.title = esEditable(actual, b.id) ? 'Clic para elegir · doble clic para escribir' : 'Clic para elegir';
      if (esEditable(actual, b.id)) el.dataset.editable = '';
      if (reenfocar.current === el.dataset.bloque) el.focus();
    }
    reenfocar.current = null;

    let edicion: { el: HTMLElement; antes: Node[] } | null = null;
    const empezar = (el: HTMLElement) => {
      if (edicion) return;
      edicion = { el, antes: [...el.childNodes].map((n) => n.cloneNode(true)) };
      el.contentEditable = 'plaintext-only';
      el.setAttribute('role', 'textbox');
      el.setAttribute('aria-multiline', 'false');
      el.focus();
      const rango = document.createRange();
      rango.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(rango);
      setEscribiendo(true);
    };
    const terminar = async (guardarlo: boolean) => {
      const e = edicion;
      if (!e) return;
      edicion = null;
      e.el.removeAttribute('contenteditable');
      e.el.removeAttribute('role');
      e.el.removeAttribute('aria-multiline');
      setEscribiendo(false);
      const escrito = e.el.textContent ?? '';
      const guardado = guardarlo && (await guardarRef.current(actual, e.el.dataset.bloque!, escrito));
      // Si no se guardó, vuelve el texto de antes; si se guardó, la versión nueva redibuja el lienzo.
      if (!guardado) e.el.replaceChildren(...e.antes);
    };

    const editable = (t: EventTarget | null) => (t instanceof HTMLElement ? t.closest<HTMLElement>('[data-editable]') : null);
    const retocable = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('[data-retocable]') : null);
    /** HU-0602 · Elegir: se mide el tamaño que se ve, en % del ancho de la pantalla, para que A−/A+ partan de ahí. */
    const elegir = (el: HTMLElement | null) => {
      if (!el) return setElegido(null);
      const ancho = anchoPantalla(sombra) || 1;
      const tamanoVisto = Math.round((parseFloat(getComputedStyle(el).fontSize) / ancho) * 1000) / 10;
      setElegido({ pantallaId: actual.id, bloqueId: el.dataset.bloque!, tamanoVisto });
    };
    const alClic = (ev: Event) => {
      if (!edicion) elegir(retocable(ev.target));
    };
    const alDobleClic = (ev: Event) => {
      const el = editable(ev.target);
      if (el) empezar(el);
    };
    const alTecla = (ev: Event) => {
      const k = ev as KeyboardEvent;
      if (edicion) {
        if (k.key === 'Enter' && !k.shiftKey) {
          k.preventDefault();
          const el = edicion.el;
          reenfocar.current = el.dataset.bloque!;
          void terminar(true).then(() => {
            if (el.isConnected) el.focus();
          });
        } else if (k.key === 'Escape') {
          k.preventDefault();
          k.stopPropagation();
          const el = edicion.el;
          void terminar(false).then(() => el.focus());
        }
        return;
      }
      const el = editable(k.target);
      if (el && el === k.target && (k.key === 'Enter' || k.key === 'F2')) {
        k.preventDefault();
        empezar(el);
        return;
      }
      const r = retocable(k.target);
      if (r && r === k.target && alFlecha(k, r)) return;
      if (r && r === k.target && k.key === 'Delete' && (actual as PantallaConExtras).extras?.some((x) => x.id === r.dataset.bloque)) {
        k.preventDefault();
        void quitarRef.current(actual, r.dataset.bloque!);
        return;
      }
      if (r && r === k.target && k.key === ' ') {
        k.preventDefault();
        elegir(r);
      } else if (k.key === 'Escape') {
        elegir(null);
      }
    };
    const alSalir = (ev: Event) => {
      if (edicion && ev.target === edicion.el) void terminar(true);
    };

    // HU-0603 · Arrastre en modo Libre: se ve en vivo con `translate` y se guarda al soltar, en % del ancho.
    const desplazamientoDe = (id: string) => (actual as PantallaConAjustes).ajustes?.[id]?.desplazamiento;
    const verEn = (el: HTMLElement, d: { x: number; y: number }) => {
      el.style.translate = `${d.x}cqw ${d.y}cqw`;
    };
    let arrastre: { el: HTMLElement; id: string; sx: number; sy: number; ancho: number; movido: boolean; d: { x: number; y: number } } | null = null;
    const alPresionar = (ev: Event) => {
      const p = ev as PointerEvent;
      const el = retocable(p.target);
      if (!el || edicion || modoRef.current !== 'libre' || p.button !== 0) return;
      arrastre = { el, id: el.dataset.bloque!, sx: p.clientX, sy: p.clientY, ancho: anchoEnPantalla(el), movido: false, d: desplazado(desplazamientoDe(el.dataset.bloque!), 0, 0) };
      el.setPointerCapture?.(p.pointerId);
    };
    const alMover = (ev: Event) => {
      const p = ev as PointerEvent;
      if (!arrastre) return;
      const dxPx = p.clientX - arrastre.sx;
      const dyPx = p.clientY - arrastre.sy;
      if (!arrastre.movido && Math.hypot(dxPx, dyPx) <= UMBRAL_ARRASTRE_PX) return;
      arrastre.movido = true;
      p.preventDefault();
      const { ancho } = arrastre;
      const base = desplazamientoDe(arrastre.id);
      arrastre.d = desplazado(base, pxAPorcentaje(dxPx, ancho), pxAPorcentaje(dyPx, ancho));
      verEn(arrastre.el, arrastre.d);
    };
    const alSoltar = () => {
      const a = arrastre;
      arrastre = null;
      if (!a?.movido) return;
      // El clic que sigue al arrastre solo elige el elemento.
      reenfocar.current = a.id;
      void moverRef.current(actual, a.id, a.d);
    };
    // Flechas: se mueve al instante y se guarda una sola vez, 1 s después de la última.
    let flechas: { id: string; d: { x: number; y: number }; t: ReturnType<typeof setTimeout> } | null = null;
    const alFlecha = (k: KeyboardEvent, el: HTMLElement) => {
      const dir = FLECHAS[k.key];
      if (!dir || modoRef.current !== 'libre') return false;
      k.preventDefault();
      const id = el.dataset.bloque!;
      const desde = flechas?.id === id ? flechas.d : desplazado(desplazamientoDe(id), 0, 0);
      if (flechas) clearTimeout(flechas.t);
      const d = desplazado(desde, dir[0] * PASO_FLECHA, dir[1] * PASO_FLECHA);
      verEn(el, d);
      flechas = {
        id, d, t: setTimeout(() => {
          flechas = null;
          reenfocar.current = id;
          void moverRef.current(actual, id, d);
        }, 1000),
      };
      return true;
    };
    sombra.addEventListener('click', alClic);
    sombra.addEventListener('dblclick', alDobleClic);
    sombra.addEventListener('keydown', alTecla);
    sombra.addEventListener('focusout', alSalir);
    sombra.addEventListener('pointerdown', alPresionar);
    sombra.addEventListener('pointermove', alMover);
    sombra.addEventListener('pointerup', alSoltar);
    sombra.addEventListener('pointercancel', alSoltar);
    return () => {
      sombra.removeEventListener('pointerdown', alPresionar);
      sombra.removeEventListener('pointermove', alMover);
      sombra.removeEventListener('pointerup', alSoltar);
      sombra.removeEventListener('pointercancel', alSoltar);
      if (flechas) clearTimeout(flechas.t);
      sombra.removeEventListener('click', alClic);
      sombra.removeEventListener('dblclick', alDobleClic);
      sombra.removeEventListener('keydown', alTecla);
      sombra.removeEventListener('focusout', alSalir);
      edicion = null;
      if (reproductor.current === r) reproductor.current = null;
      r.destruir();
    };
    // Se vuelve a montar con cada versión del curso (documento nuevo), al cambiar de pantalla o de kit y con «Ver animación».
  }, [documento, actual, kit, editan, repeticion]);

  // El elemento elegido se marca en el lienzo (después de montarlo).
  const elegidoId = elegido && elegido.pantallaId === actual?.id ? elegido.bloqueId : null;
  useEffect(() => {
    const sombra = lienzo.current?.shadowRoot;
    if (!sombra) return;
    for (const el of sombra.querySelectorAll<HTMLElement>('[data-retocable]')) el.toggleAttribute('data-elegido', el.dataset.bloque === elegidoId);
    sombra.querySelector('.ap-r')?.toggleAttribute('data-libre', modo === 'libre');
  }, [elegidoId, documento, actual, kit, repeticion, modo]);

  const aRevision = `/proyectos/${proyectoId}/revision`;
  const volver = (
    <a className="boton" href={aRevision} onClick={(e) => { e.preventDefault(); navegar(aRevision); }}>← Revisión</a>
  );
  if (error && !curso) return <div className="nota error" role="alert">{error}</div>;
  if (sinCurso) {
    return (
      <div className="editor">
        <div className="editor-barra">{volver}<h1>Editor</h1></div>
        <p className="nota">Este proyecto aún no tiene pantallas. Genera el SCORM y vuelve cuando la etapa «Pantallas animadas con tu marca» termine.</p>
      </div>
    );
  }
  if (!editan) {
    return (
      <div className="editor">
        <div className="editor-barra">{volver}<h1>Editor</h1></div>
        <p className="nota">El editor es del equipo de producción. Puedes ver y comentar las pantallas en Revisión.</p>
      </div>
    );
  }
  if (!curso || !actual) return <p className="sec" role="status">Cargando el editor…</p>;

  const indice = pantallas.indexOf(actual);
  const paleta: Record<RolColor, string> = { ...PALETA_BASE, ...kit?.paleta };
  const extras = (actual as PantallaConExtras).extras ?? [];
  // HU-0608 · Pistas de la línea de tiempo, con la voz en español (SUP-47).
  const narracion = (actual as unknown as Pantalla).narracion;
  const vozEs = narracion?.porIdioma?.es;
  const marcas = vozEs?.duracionMs ? marcasPalabra(narracion?.texto.es ?? '', vozEs.duracionMs) : [];
  const vtt = vozEs?.subtitulosId ? curso.subtitulos?.[vozEs.subtitulosId] : undefined;
  const subtitulosLinea = vtt ? tramosSubtitulos(leerVtt(vtt)) : [];
  const conPersonaje = actual.bloques.some((b) => b.tipo === 'personaje') || extras.some((e) => e.tipo === 'personaje');
  const bocaLinea = conPersonaje && vozEs?.bocas?.length ? tramosBoca(vozEs.bocas, vozEs.duracionMs ?? 0) : null;
  const capas = capasDe(actual as PantallaConExtras);
  // HU-0610 · Disparadores de la pantalla y lo que pueden elegir: sus elementos y las otras pantallas.
  const disparadores = (actual as PantallaConExtras & { disparadores?: Disparador[] }).disparadores ?? [];
  const opcionesElemento = capas.map((c) => ({ id: c.id, nombre: c.nombre, oculto: c.oculto }));
  const opcionesPantalla = pantallas.flatMap((p, i) => (p.id === actual.id ? [] : [{ id: p.id, nombre: `${i + 1}. ${p.titulo.es ?? p.titulo.en ?? p.id}` }]));
  const tiempos = new Map(tiemposDe(actual as unknown as Pantalla).map((x) => [x.id, x]));
  const propuesta = sincro?.pantallaId === actual.id ? sincro : null;
  const animacionVigente = animacionIa?.pantallaId === actual.id && animacionIa.animacion ? animacionIa : null;
  const barras = capas.map((c) => {
    const t = tiempos.get(c.id);
    const ia = animacionVigente?.animacion!.ajustes[c.id];
    const nuevo = propuesta?.tiempos[c.id] ?? (ia ? { retardoS: ia.retardoS } : undefined);
    const largoBarra = t?.finS != null ? t.finS - t.inicioS : null;
    // Con la propuesta a la vista, la barra se ve donde quedaría (la salida se corre con la entrada, como al arrastrar).
    const inicioS = nuevo ? nuevo.retardoS : (t?.inicioS ?? 0);
    return {
      id: c.id, nombre: c.nombre, inicioS, finS: nuevo && largoBarra !== null ? Math.round((inicioS + largoBarra) * 100) / 100 : (t?.finS ?? null), oculto: c.oculto,
      revisar: revisar.has(`${actual.id}:${c.id}`), propuesta: Boolean(nuevo),
      resaltarS: animacionVigente ? ia?.resaltarS : (actual as PantallaConAjustes).ajustes?.[c.id]?.resaltarS,
    };
  });
  // HU-1819 · La propuesta en palabras, en el orden en que aparecen los elementos.
  const nombreCapa = (id: string) => capas.find((c) => c.id === id)?.nombre ?? id;
  const animacionVista: AnimacionVista | null = animacionVigente ? {
    resumen: animacionVigente.descripcion,
    transicion: animacionVigente.animacion!.transicion,
    filas: [...animacionVigente.animacion!.elementos].sort((a, b) => a.orden - b.orden).map((e) => ({
      id: e.elementoId,
      texto: `${nombreCapa(e.elementoId)}: ${e.aparece ? `entra con «${e.aparece.palabra}»` : 'entra al inicio'}${e.resaltar ? `, ★ se resalta con «${e.resaltar.palabra}»` : ''} · ${NOMBRE_ENTRADA[e.entrada] ?? e.entrada}`,
      motivo: e.motivo,
    })),
  } : null;
  /** HU-1819 · «✦ Animar con intención»: encola IA-22; la propuesta llega a la franja cuando termina. */
  const animar = async () => {
    detenerTiempo();
    setError('');
    try {
      const t = await api.pedirAnimacion(curso.id, actual.id);
      setAnimacionIa(null);
      setPedidoAnimacion({ trabajoId: t.id, pantallaId: actual.id, desde: Date.now() });
      setAviso('La IA está leyendo la narración para animar la pantalla…');
    } catch (e) {
      setError(mensajeDe(e, 'No se pudo pedir la animación'));
    }
  };
  /** Aplica la animación propuesta en un cambio: queda en el historial y Ctrl+Z vuelve los tiempos de antes. */
  const aplicarAnimacionIa = async () => {
    if (!animacionVigente || !(await guardarPendientes())) return;
    setError('');
    setAviso('');
    setOcupado(true);
    try {
      const antes = fotoDe(actual);
      const r = await api.aplicarPropuesta(animacionVigente.id);
      await recargar();
      ponerHistorial(registrar(historialRef.current, { pantallaId: actual.id, foto: antes }));
      setAnimacionIa(null);
      setAviso(`Animación aplicada · revisa con ▶ Reproducir.${r.observaciones?.length ? ` ${r.observaciones.join(' ')}` : ''}`);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) {
        setAnimacionIa(null);
        setError('La pantalla cambió desde que se calculó la animación: vuelve a pedirla.');
      } else setError(mensajeDe(e, 'No se pudo aplicar la animación'));
    } finally {
      setOcupado(false);
    }
  };
  const descartarAnimacionIa = async () => {
    if (!animacionVigente) return;
    setAnimacionIa(null);
    await api.descartarPropuesta(animacionVigente.id).catch(() => undefined);
  };
  // HU-1825 · Pista «Gestos» del personaje de la pantalla (el primero) y la línea que propone la IA.
  const personajeId = [...actual.bloques, ...extras].find((b) => b.tipo === 'personaje')?.id;
  const gestosVigentes = gestosIa?.pantallaId === actual.id && gestosIa.gestos ? gestosIa : null;
  const lineaGuardada = (personajeId ? (actual as PantallaConAjustes).ajustes?.[personajeId]?.gestos : undefined) ?? [];
  const pistaGestos: PistaGestos | null = personajeId ? {
    personaje: kit?.personaje?.nombre ?? 'Ana',
    linea: (gestosVigentes ? gestosVigentes.gestos!.linea : lineaGuardada) as PasoGesto[],
    propuesta: Boolean(gestosVigentes),
    nombreDe: nombreCapa,
  } : null;
  const gestosVista: GestosVista | null = gestosVigentes ? {
    resumen: gestosVigentes.descripcion,
    filas: gestosVigentes.gestos!.gestos.map((g) => ({
      texto: `${g.gesto === 'senalar' ? 'Señalar' : (NOMBRE_GESTO[g.gesto] ?? g.gesto)}${g.hacia ? ` «${nombreCapa(g.hacia)}»` : ''}: ${g.palabra ? `con «${g.palabra.palabra}»` : 'al inicio'}`,
      motivo: g.motivo,
    })),
  } : null;
  /** HU-1825 · Guarda la línea de gestos que el equipo ajustó en la pista (queda en el historial). */
  const cambiarGestos = (linea: PasoGesto[]) => {
    if (!personajeId) return;
    const previo = (actual as PantallaConAjustes).ajustes?.[personajeId];
    void enviar(actual, { ajustes: { [personajeId]: ajusteCon(previo, { gestos: linea.length ? linea : undefined }) } }, 'Gestos guardados.');
  };
  /** HU-1825 · «✦ Gestos según la narración»: encola IA-23; la propuesta llega a la pista y a la franja cuando termina. */
  const pedirGestos = async () => {
    detenerTiempo();
    setError('');
    try {
      const t = await api.pedirGestos(curso.id, actual.id);
      setGestosIa(null);
      setPedidoGestos({ trabajoId: t.id, pantallaId: actual.id, desde: Date.now() });
      setAviso('La IA está leyendo la narración para proponer los gestos…');
    } catch (e) {
      setError(mensajeDe(e, 'No se pudieron pedir los gestos'));
    }
  };
  const aplicarGestosIa = async () => {
    if (!gestosVigentes || !(await guardarPendientes())) return;
    setError('');
    setAviso('');
    setOcupado(true);
    try {
      const antes = fotoDe(actual);
      const r = await api.aplicarPropuesta(gestosVigentes.id);
      await recargar();
      ponerHistorial(registrar(historialRef.current, { pantallaId: actual.id, foto: antes }));
      setGestosIa(null);
      setAviso(`Gestos aplicados · revisa con ▶ Reproducir.${r.observaciones?.length ? ` ${r.observaciones.join(' ')}` : ''}`);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 409) {
        setGestosIa(null);
        setError('La pantalla cambió desde que se propusieron los gestos: vuelve a pedirlos.');
      } else setError(mensajeDe(e, 'No se pudieron aplicar los gestos'));
    } finally {
      setOcupado(false);
    }
  };
  const descartarGestosIa = async () => {
    if (!gestosVigentes) return;
    setGestosIa(null);
    await api.descartarPropuesta(gestosVigentes.id).catch(() => undefined);
  };
  const duracion = duracionDe(actual as unknown as Pantalla, 'es');
  const cambiarTiempo = (id: string, c: CambioTiempo) => {
    const previo = (actual as PantallaConAjustes).ajustes?.[id];
    void enviar(actual, { ajustes: { [id]: ajusteCon(previo, c) } }, 'Tiempo guardado.');
  };
  /** CP-068 · Calcula la propuesta (no guarda nada hasta Aplicar). */
  const sincronizar = () => {
    detenerTiempo();
    setSincro({ pantallaId: actual.id, ...sincronizarConVoz({ bloques: actual.bloques as Parameters<typeof sincronizarConVoz>[0]['bloques'], extras: extras as Parameters<typeof sincronizarConVoz>[0]['extras'] }, marcas) });
  };
  /** Aplica la propuesta en un solo cambio: queda en el historial y Ctrl+Z la deshace. */
  const aplicarSincronizacion = async () => {
    if (!propuesta) return;
    const ajustes: Record<string, AjusteElemento | null> = {};
    for (const [id, t] of Object.entries(propuesta.tiempos)) {
      const previo = (actual as PantallaConAjustes).ajustes?.[id];
      const tiempo = tiempos.get(id);
      const largoBarra = tiempo?.finS != null && previo?.finS !== undefined ? tiempo.finS - tiempo.inicioS : null;
      const cambio = { retardoS: t.retardoS, anclaPalabra: t.anclaPalabra, ...(largoBarra !== null ? { finS: Math.round((t.retardoS + largoBarra) * 100) / 100 } : {}) };
      if (previo?.retardoS === cambio.retardoS && previo?.anclaPalabra === cambio.anclaPalabra) continue;
      ajustes[id] = ajusteCon(previo, cambio);
    }
    setSincro(null);
    if (!Object.keys(ajustes).length) {
      setAviso('Los tiempos ya estaban sincronizados con la voz.');
      return;
    }
    await enviar(actual, { ajustes }, 'Tiempos sincronizados con la voz · revisa con ▶ Reproducir.');
  };
  const bloqueElegido = elegidoId ? actual.bloques.find((b) => b.id === elegidoId) : undefined;
  const extraElegido = elegidoId ? extras.find((e) => e.id === elegidoId) : undefined;
  const bloque = bloqueElegido ?? extraElegido;
  const ajuste = bloque ? (actual as PantallaConAjustes).ajustes?.[bloque.id] : undefined;
  const control = bloque ? controlesDe(bloque.tipo) : null;
  const tamano = control?.tamano === 'escala' ? (ajuste?.escala ?? 1) : (ajuste?.tamanoCqw ?? elegido?.tamanoVisto ?? 2);
  const datosElegido = bloque
    ? { nombre: extraElegido ? nombreExtra(extraElegido) : nombreElemento(bloqueElegido!), tipo: bloque.tipo, ajuste, tamano, extra: extraElegido ?? null, pose: (bloqueElegido as { pose?: string } | undefined)?.pose }
    : null;
  /** El tamaño que se ve de un elemento, en % del ancho, para que A−/A+ partan de ahí (como al elegirlo con un clic). */
  const tamanoVistoDe = (id: string) => {
    const sombra = lienzo.current?.shadowRoot;
    const el = sombra?.querySelector<HTMLElement>(`[data-bloque="${CSS.escape(id)}"]`);
    const ancho = (sombra && anchoPantalla(sombra)) || 1;
    return el ? Math.round((parseFloat(getComputedStyle(el).fontSize) / ancho) * 1000) / 10 : 2;
  };
  const elegirCapa = (id: string) => setElegido({ pantallaId: actual.id, bloqueId: id, tamanoVisto: tamanoVistoDe(id) });
  /** HU-0606 · Agrega un elemento: aparece elegido y en modo Libre, listo para mover (CP-061). */
  const agregar = async (tipo: TipoExtra) => {
    const personajeId = pantallas.flatMap((p) => p.bloques).find((b) => b.tipo === 'personaje') as { recursoId?: string } | undefined;
    const nuevo = extraNuevo(tipo, actual as PantallaConExtras, personajeId?.recursoId);
    const nombre = TIPOS_EXTRA.find(([t]) => t === tipo)![1];
    reenfocar.current = nuevo.id;
    if (await enviar(actual, { extras: [...extras, nuevo] }, `${nombre} agregado: arrástralo donde quieras.`)) {
      setModo('libre');
      setElegido({ pantallaId: actual.id, bloqueId: nuevo.id, tamanoVisto: 2 });
    }
  };
  /** HU-0609 · Agrega una imagen (pieza del kit o imagen subida): queda elegida y en modo Libre, como lo agregado. */
  const agregarImagen = async (origen: { pieza: PiezaKit } | { recursoId: string; nombre: string }, posicion?: { x: number; y: number; ancho: number }) => {
    const nuevo = extraImagen(actual as PantallaConExtras, origen, posicion);
    reenfocar.current = nuevo.id;
    const listo = 'pieza' in origen ? `${nuevo.texto!.es} agregado: arrástralo donde quieras.` : `Imagen «${origen.nombre}» agregada. Revisa su texto alternativo en Propiedades.`;
    if (await enviar(actual, { extras: [...extras, nuevo] }, listo)) {
      setModo('libre');
      setElegido({ pantallaId: actual.id, bloqueId: nuevo.id, tamanoVisto: 2 });
    }
  };
  /** SUP-452 · La imagen elegida (un bloque de imagen o un extra imagen) que espera su reemplazo. */
  const reemplazo = reemplazando && reemplazando === elegidoId && bloque?.tipo === 'imagen' ? { id: bloque.id, nombre: datosElegido!.nombre, extra: Boolean(extraElegido) } : null;
  /** SUP-452 · Pone otra imagen en lugar de la elegida, en su mismo lugar y tamaño; Ctrl+Z devuelve la anterior. */
  const reemplazarImagen = async (origen: { pieza: PiezaKit } | { recursoId: string; nombre: string }) => {
    if (!reemplazo) return;
    const listo = 'Imagen reemplazada en su mismo lugar. Revisa su texto alternativo; Ctrl+Z devuelve la anterior.';
    let hecho: boolean;
    if (reemplazo.extra) {
      const lista = extras.map((e) => {
        if (e.id !== reemplazo.id) return e;
        const nuevo = { ...e, ...('pieza' in origen ? { pieza: origen.pieza } : { recursoId: origen.recursoId }) };
        if ('pieza' in origen) delete nuevo.recursoId;
        else delete nuevo.pieza;
        return nuevo;
      });
      hecho = await enviar(actual, { extras: lista }, listo);
    } else {
      if ('pieza' in origen) return;
      hecho = await enviar(actual, { imagenes: { [reemplazo.id]: origen.recursoId } }, listo);
    }
    if (hecho) setReemplazando(null);
  };
  /** HU-0609 · Sube una imagen propia y la agrega; soltada en el lienzo, queda centrada en ese punto (CP-070). */
  const subirImagen = async (archivo: File, punto?: { x: number; y: number; caja: { ancho: number; alto: number } }) => {
    const motivo = motivoImagen(archivo);
    if (motivo) {
      setAviso('');
      setError(motivo);
      return;
    }
    if (!(await guardarPendientes())) return;
    setError('');
    setAviso(`Subiendo «${archivo.name}»…`);
    setSubiendo(true);
    try {
      const [recurso, proporcion] = await Promise.all([api.subir(archivo, { proyectoId, origen: 'SUBIDO' }), proporcionDe(archivo)]);
      setBiblioteca((b) => [recurso, ...b.filter((x) => x.id !== recurso.id)]);
      api.bibliotecaProyecto(proyectoId).then(setBiblioteca, () => undefined);
      const posicion = punto ? posicionSoltada(punto, punto.caja, ANCHO_IMAGEN, proporcion) : undefined;
      if (reemplazo && !punto) await reemplazarImagen({ recursoId: recurso.id, nombre: recurso.nombre });
      else await agregarImagen({ recursoId: recurso.id, nombre: recurso.nombre }, posicion);
    } catch (e) {
      setAviso('');
      setError(mensajeDe(e, `No se pudo subir «${archivo.name}»`));
    } finally {
      setSubiendo(false);
    }
  };
  /** HU-0609 · Un archivo soltado sobre la pantalla: el punto relativo a la pantalla dibujada en el lienzo. */
  const soltar = (ev: DragEvent<HTMLDivElement>) => {
    if (!editan) return;
    ev.preventDefault();
    setSoltando(false);
    const archivo = ev.dataTransfer.files?.[0];
    if (!archivo || ocupado || subiendo) return;
    const pantallaEl = lienzo.current?.shadowRoot?.querySelector<HTMLElement>(`[data-pantalla="${CSS.escape(actual.id)}"]`) ?? lienzo.current;
    const caja = pantallaEl?.getBoundingClientRect();
    // SUP-492 · Con un elemento agregado, el lienzo pasa a 16:9: la altura se lleva a esa proporción para que quede donde se soltó.
    const alto = caja && pantallaEl?.closest('.ap-r[data-escenario]') ? (caja.width * 9) / 16 : caja?.height;
    const punto = caja && alto ? { x: ev.clientX - caja.left, y: ((ev.clientY - caja.top) / caja.height) * alto, caja: { ancho: caja.width, alto } } : undefined;
    void subirImagen(archivo, punto);
  };
  const arrastrandoArchivo = (ev: DragEvent<HTMLDivElement>) => {
    if (!editan || !Array.from(ev.dataTransfer.types).includes('Files')) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = 'copy';
    if (!soltando) setSoltando(true);
  };
  const alternarOculto = (id: string) => {
    const previo = (actual as PantallaConAjustes).ajustes?.[id];
    const ocultar = previo?.oculto !== true;
    void enviar(actual, { ajustes: { [id]: ajusteCon(previo, { oculto: ocultar ? true : undefined }) } }, ocultar ? 'Elemento oculto: se puede mostrar desde Capas.' : 'Elemento visible.');
  };
  /** Cambia un dato del extra elegido (la imagen, su texto alternativo o lo que hace el botón). */
  const cambiarExtra = (cambio: Partial<Pick<NonNullable<typeof extraElegido>, 'recursoId' | 'pieza' | 'decorativa' | 'texto' | 'alClic'>>) => {
    if (!extraElegido) return;
    const lista = extras.map((e) => {
      if (e.id !== extraElegido.id) return e;
      const nuevo = { ...e, ...cambio };
      if (!nuevo.recursoId) delete nuevo.recursoId;
      if (!nuevo.pieza) delete nuevo.pieza;
      if (!nuevo.decorativa) delete nuevo.decorativa;
      return nuevo;
    });
    void enviar(actual, { extras: lista }, 'Cambio guardado.');
  };
  // HU-0609 · Las imágenes y SVG del curso y las de la biblioteca del proyecto (elegir una de esta la suma al curso).
  const delCurso = ((documento?.recursos ?? []) as { id: string; tipo: string; nombre: string }[]).filter((r) => r.tipo === 'imagen' || r.tipo === 'svg');
  const imagenes = [...delCurso, ...biblioteca.filter((b) => !delCurso.some((r) => r.id === b.id))].map(({ id, nombre }) => ({ id, nombre }));
  const retocar = (cambio: Partial<Record<keyof AjusteElemento, unknown>>) => {
    if (!bloque) return;
    void enviar(actual, { ajustes: { [bloque.id]: ajusteCon(ajuste, cambio) } }, 'Cambio guardado.');
  };
  const acciones: AccionesRetoque = {
    alTamano: (paso) => retocar(control?.tamano === 'escala' ? { escala: escalaSiguiente(ajuste?.escala, paso) } : { tamanoCqw: tamanoSiguiente(tamano, paso) }),
    alTamanoValor: (v) => retocar(control?.tamano === 'escala' ? { escala: v } : { tamanoCqw: v }),
    alColor: (rol) => retocar({ color: rol }),
    alAlinear: (a) => retocar({ alineacion: a }),
    alAnimar: (a) => retocar({ animacion: a }),
    alGesto: (g) => retocar({ gesto: g ?? undefined }),
    alRestablecer: () => {
      if (bloque) void enviar(actual, { ajustes: { [bloque.id]: null } }, 'Se restableció el elemento.');
    },
    alVerAnimacion: () => setRepeticion((n) => n + 1),
    alVolverASuLugar: () => {
      if (bloque) void mover(actual, bloque.id, { x: 0, y: 0 });
    },
    alOcultar: () => {
      if (bloque) alternarOculto(bloque.id);
    },
    alEliminar: () => {
      if (extraElegido) void quitar(actual, extraElegido.id);
    },
    alReemplazarImagen: bloque?.tipo === 'imagen' && editan ? () => {
      setReemplazando(bloque.id);
      setPestana('imagenes');
    } : undefined,
  };
  /** HU-0605 · Aplica otro diseño; se deshace con el historial (HU-0607), que devuelve también sus ajustes. */
  const cambiarDiseno = (disposicion: string) => {
    setElegido(null);
    void enviar(actual, { disposicion }, `Diseño aplicado: ${nombreDiseno(disposicion)}. Ctrl+Z lo deshace.`);
  };
  const guardando = ocupado || guardado === 'guardando';
  /** HU-2025 · Las ilustraciones de la pantalla y su video, si es de esa misma imagen. No la que hace de escena de una
   * exploración (SUP-485): ahí va con sus puntos encima y el movimiento no se vería. */
  const exploracion = actual.bloques.find((b) => b.interaccion?.tipo === 'INT-06')?.interaccion;
  const enExploracion = exploracion && !curso?.urlsRecursos?.[String(exploracion.datos.imagenId ?? '')];
  const deEscena = enExploracion ? (actual.bloques as BloqueConImagen[]).find((b) => b.tipo === 'imagen' && curso?.urlsRecursos?.[b.recursoId ?? ''])?.id : null;
  const ilustraciones = (actual.bloques as BloqueConImagen[]).flatMap((b, i) => {
    if (b.tipo !== 'imagen' || !b.recursoId || b.id === deEscena || !curso?.urlsRecursos?.[b.recursoId]) return [];
    const m = b.movimiento?.de === b.recursoId ? b.movimiento : null;
    return [{ bloqueId: b.id, nombre: b.alt?.es || `Ilustración ${i + 1}`, url: (m && curso.urlsRecursos?.[m.recursoId]) ?? null }];
  });
  const irA = (id: string) => navegar(`/proyectos/${proyectoId}/editor?pantalla=${id}`);
  return (
    <div className="editor">
      <div className="editor-barra">
        {volver}
        <div className="editor-historial" role="group" aria-label="Deshacer y rehacer">
          <button type="button" className="boton" aria-label="Deshacer" title="Deshacer (Ctrl+Z)"
            disabled={!historial.deshacer.length || ocupado || escribiendo} onClick={() => paso('deshacer')}>↶ Deshacer</button>
          <button type="button" className="boton" aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z o Ctrl+Y)"
            disabled={!historial.rehacer.length || ocupado || escribiendo} onClick={() => paso('rehacer')}>↷</button>
        </div>
        <span className="num sec">{String(indice + 1).padStart(2, '0')} / {pantallas.length}</span>
        <h1>{actual.titulo.es ?? actual.titulo.en}</h1>
        <span className="sec editor-guardado" aria-live="polite">{guardando ? 'Guardando…' : guardado === 'guardado' ? '✓ Guardado' : ''}</span>
        <span className={`chip ${actual.estado === 'aprobado' ? 'validado' : actual.estado === 'propuesta-ia' ? 'ia' : ''}`}>{NOMBRE_ESTADO[actual.estado] ?? actual.estado}</span>
        <div className="opciones" role="group" aria-label="Modo de edición">
          <button type="button" className="opcion" aria-pressed={modo === 'auto'} title="La disposición acomoda los elementos" onClick={() => setModo('auto')}>Automático</button>
          <button type="button" className="opcion" aria-pressed={modo === 'libre'} title="Arrastra los elementos donde quieras" onClick={() => setModo('libre')}>Libre</button>
        </div>
        {editan && actividadDe(actual) ? (
          <button type="button" className="boton" aria-expanded={conActividad} disabled={ocupado} onClick={() => setConActividad(!conActividad)}>
            {conActividad ? 'Cerrar la actividad' : 'Editar la actividad'}
          </button>
        ) : null}
      </div>
      {error ? <div className="nota error" role="alert">{error}</div> : null}
      {aviso ? (
        <div className="nota fila-aviso" role="status">
          <span>{aviso}</span>
        </div>
      ) : null}
      <div className="editor-cuerpo">
        <div ref={panelDisenos} className="editor-col-disenos" tabIndex={-1}>
          <PanelIzquierdo pestana={pestana} alCambiarPestana={setPestana} capas={capas} elegidoId={elegidoId} ocupado={ocupado}
            alAgregar={(t) => void agregar(t)} alElegirCapa={elegirCapa} alAlternarOculto={alternarOculto}
            imagenes={<PanelImagenes paleta={paleta} biblioteca={biblioteca} ocupado={ocupado || !editan} subiendo={subiendo}
              reemplazo={reemplazo ? { nombre: reemplazo.nombre, conPiezas: reemplazo.extra } : null} alCancelarReemplazo={() => setReemplazando(null)}
              alPieza={(p) => void (reemplazo ? reemplazarImagen({ pieza: p }) : agregarImagen({ pieza: p }))} alSubir={(a) => void subirImagen(a)}
              alUsar={(r) => void (reemplazo ? reemplazarImagen({ recursoId: r.id, nombre: r.nombre }) : agregarImagen({ recursoId: r.id, nombre: r.nombre }))} />}
            disenos={<PanelDisenos curso={curso} documento={documento!} pantalla={actual} kit={kit ?? null} ocupado={ocupado} alElegir={cambiarDiseno} />} />
        </div>
        <section className="editor-lienzo" aria-label={`Lienzo de la pantalla ${actual.id}`}>
          {datosElegido && !escribiendo ? (
            <BarraElemento elegido={datosElegido} paleta={paleta} ocupado={ocupado} acciones={acciones} />
          ) : (
            <p className="editor-ctx" aria-live="polite">
              {escribiendo ? 'Escribiendo… Enter para terminar · Esc para cancelar' : ocupado ? 'Guardando…' : 'Clic en un elemento para cambiarlo; doble clic en un texto para escribir (o Tab hasta él y Espacio o Enter).'}
            </p>
          )}
          <div className={`revision-escenario${modo === 'libre' ? ' libre' : ''}${soltando ? ' soltando' : ''}`} onDragOver={arrastrandoArchivo} onDragEnter={arrastrandoArchivo}
            onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setSoltando(false); }} onDrop={soltar}>
            <div ref={lienzo} className="revision-reproductor" />
            {soltando ? <p className="editor-soltar" aria-hidden="true">Suelta la imagen donde quieras ponerla</p> : null}
          </div>
          <p className="editor-ayuda">
            {modo === 'libre' ? 'Modo Libre: arrastra un elemento para moverlo, o elígelo y usa las flechas (0,5 % por pulsación).' : 'Modo Automático: la disposición acomoda los elementos. Cambia a Libre para moverlos.'}
          </p>
          {editan && curso && ilustraciones.length ? (
            <MovimientoIlustracion key={actual.id} cursoId={curso.id} pantallaId={actual.id} imagenes={ilustraciones} ocupado={guardando}
              alCambiar={async (texto) => { await recargar(); setAviso(texto); }} />
          ) : null}
        </section>
        <PanelPropiedades elegido={datosElegido} paleta={paleta} ocupado={ocupado} modo={modo} acciones={acciones}
          imagenes={imagenes} alCambiarExtra={cambiarExtra} revisarAlt={Boolean(extraElegido && altPorRevisar(extraElegido, imagenes))}
          avanzado={<PanelDisparadores key={actual.id} pantalla={actual as PantallaConExtras} lista={disparadores} elementos={opcionesElemento} pantallas={opcionesPantalla} editan={editan}
            alGuardar={(lista) => enviar(actual, { disparadores: lista }, lista.length ? 'Disparadores guardados.' : 'Disparadores quitados.')} />}
          tiempo={bloque && tiempos.get(bloque.id) ? {
            inicioS: tiempos.get(bloque.id)!.inicioS, finS: tiempos.get(bloque.id)!.finS, anclaPalabra: ajuste?.anclaPalabra, palabras: marcas,
            alCambiar: (c) => cambiarTiempo(bloque.id, c),
          } : null}
          diseno={nombreDiseno(actual.disposicion)} alCambiarDiseno={() => {
            setPestana('disenos');
            setTimeout(() => {
              panelDisenos.current?.scrollIntoView({ block: 'nearest' });
              panelDisenos.current?.querySelector<HTMLButtonElement>('.editor-diseno:not([disabled])')?.focus();
            }, 0);
          }} />
      </div>
      {conActividad && editan && curso && actividadDe(actual) ? (
        <EditorActividad key={`a-${actual.id}-${curso.version}`} cursoId={curso.id} version={curso.version} pantalla={actual}
          alGuardar={async (texto) => { await recargar(); setAviso(texto); }} />
      ) : null}
      {conLinea ? (
        <LineaTiempo key={actual.id} barras={barras} disparos={marcasDisparo(disparadores, opcionesElemento, opcionesPantalla)} marcas={marcas} subtitulos={subtitulosLinea} boca={bocaLinea} vozS={(vozEs?.duracionMs ?? 0) / 1000}
          duracion={duracion} tiempo={tiempo} reproduciendo={reproduciendo} elegidoId={elegidoId} ocupado={ocupado}
          alIr={irTiempo} alReproducir={reproducirTiempo} alPausar={pausarTiempo} alDetener={detenerTiempo} alCambiar={cambiarTiempo}
          alElegir={elegirCapa} alAlternarOculto={alternarOculto} alOcultar={() => { detenerTiempo(); setConLinea(false); }}
          sincronizacion={propuesta ? { encontrados: propuesta.encontrados, total: propuesta.total } : null}
          alSincronizar={sincronizar} alAplicarSincronizacion={() => void aplicarSincronizacion()} alDescartarSincronizacion={() => setSincro(null)}
          animacion={animacionVista} animando={pedidoAnimacion?.pantallaId === actual.id}
          alAnimar={editan ? () => void animar() : undefined} alAplicarAnimacion={() => void aplicarAnimacionIa()} alDescartarAnimacion={() => void descartarAnimacionIa()}
          gestos={pistaGestos} alCambiarGestos={cambiarGestos} gestosIa={gestosVista} pidiendoGestos={pedidoGestos?.pantallaId === actual.id}
          alPedirGestos={editan ? () => void pedirGestos() : undefined} alAplicarGestos={() => void aplicarGestosIa()} alDescartarGestos={() => void descartarGestosIa()} />
      ) : (
        <section className="tarjeta linea-tiempo linea-tiempo-plegada" aria-label="Línea de tiempo">
          <b>Línea de tiempo</b>
          <span className="sec">Voz, subtítulos, boca y cuándo aparece cada elemento</span>
          <button type="button" className="boton" onClick={() => setConLinea(true)}>Mostrar</button>
        </section>
      )}
      <nav className="editor-tira" aria-label="Pantallas">
        <ol>
          {pantallas.map((p, i) => (
            <li key={p.id}>
              <button type="button" className="editor-miniatura" aria-current={p.id === actual.id} disabled={ocupado} onClick={() => irA(p.id)}>
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
                <span>{p.titulo.es ?? p.titulo.en}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

/** HU-0609 · Alto / ancho de la imagen, para centrarla en el punto donde se soltó; 1 si no se puede leer. */
function proporcionDe(archivo: File): Promise<number> {
  return new Promise((resolver) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    const fin = (v: number) => { URL.revokeObjectURL(url); resolver(v); };
    img.onload = () => fin(img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalHeight / img.naturalWidth : 1);
    img.onerror = () => fin(1);
    img.src = url;
  });
}
