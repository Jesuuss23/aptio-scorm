// HU-1829 · INT-09 Diálogo con el personaje: el personaje dice algo, el participante elige qué responder y el personaje
// reacciona (lo dice en la conversación y lo acompaña con un gesto, HU-1824) antes de seguir a la situación siguiente o
// terminar. Puntaje = promedio del camino, como INT-08. La conversación es una lista (`role=log`) que el lector de
// pantalla va leyendo; las respuestas son botones, así que funciona con dedo, ratón y teclado. El gesto es un adorno:
// si la pantalla no tiene un personaje articulado no pasa nada, y con «reducir movimiento» cambia sin animar.
import { h, vaciar } from '../dom.ts';
import { esArticulado, esGesto, type Gesto, movimientoReducido, ponerGesto, prepararEsqueleto } from '../gestos.ts';
import { t } from '../textos.ts';
import type { TextoI18n } from '../tipos.ts';
import { type Actividad, enfocar, intentos, lista, pieResultado, sinMovimiento } from './comun.ts';
import { promedio } from './decision.ts';

type Respuesta = { id: string; texto: TextoI18n; reaccion: TextoI18n; gesto?: string; puntaje: number; siguienteId?: string };
type Nodo = { id: string; dice: TextoI18n; gesto?: string; respuestas: Respuesta[] };

/** Profundidad máxima del esquema (4) con margen: un nodo que se repite o un camino largo terminan el diálogo. */
const PASOS_MAXIMOS = 8;
/** Desde este puntaje la respuesta cuenta como buena (asiente); por debajo, niega. */
export const UMBRAL_BUENA = 70;

/** El gesto con que reacciona el personaje: el que trae la respuesta o, si no, asentir o negar según su puntaje. */
export const gestoReaccion = (r: Pick<Respuesta, 'gesto' | 'puntaje'>): Gesto =>
  (esGesto(r.gesto) ? r.gesto : r.puntaje >= UMBRAL_BUENA ? 'asentir' : 'negar');
/** Al terminar: celebra un buen camino y se encoge de hombros si no. */
export const gestoFinal = (puntaje: number): Gesto => (puntaje >= UMBRAL_BUENA ? 'celebrar' : 'encogerse');

export const dialogo: Actividad = (datos, ctx) => {
  const nodos = new Map(lista<Nodo>(datos.nodos).map((n) => [n.id, n]));
  const nombre = typeof datos.nombre === 'string' && datos.nombre.trim() ? datos.nombre.trim() : ctx.tx.personaje;
  const personajeId = typeof datos.personajeId === 'string' ? datos.personajeId : null;
  const raiz = h('div', { class: 'ap-dialogo' });
  const control = intentos(ctx);

  /** El SVG del personaje que conversa, si ya está dibujado en la pantalla y tiene esqueleto. */
  const figura = (): Element | null => {
    const pantalla = raiz.closest('[data-pantalla]');
    const contenedor = personajeId ? pantalla?.querySelector(`[data-bloque="${CSS.escape(personajeId)}"]`) : pantalla?.querySelector('.ap-personaje');
    const svg = contenedor?.querySelector('svg:not(.ap-silueta)') ?? null;
    return svg && esArticulado(svg) ? svg : null;
  };
  // Al empezar, la actividad todavía no está en la pantalla: el gesto se pone en cuanto entra.
  // Solo vale el último pedido, para que un gesto en espera no tape uno posterior.
  let pendiente: Gesto | null = null;
  const hacer = (gesto: Gesto) => {
    const svg = figura();
    if (!svg) return;
    prepararEsqueleto(svg);
    ponerGesto(svg, gesto, { quieto: sinMovimiento(raiz) || movimientoReducido(svg) });
  };
  const gesticular = (gesto: Gesto) => {
    if (raiz.isConnected) { pendiente = null; hacer(gesto); return; }
    const programado = pendiente !== null;
    pendiente = gesto;
    if (programado) return;
    queueMicrotask(() => {
      const g = pendiente;
      pendiente = null;
      if (g) hacer(g);
    });
  };

  const burbuja = (de: 'personaje' | 'alumno', texto: string, extra: Record<string, unknown> = {}) =>
    h('div', { class: `ap-burbuja ap-de-${de}`, ...extra },
      h('span', { class: 'ap-quien' }, de === 'personaje' ? nombre : ctx.tx.tu),
      h('span', { class: 'ap-dice' }, texto));

  const empezar = (vuelta: number) => {
    const camino: number[] = [];
    const visitados = new Set<string>();
    const conversacion = h('div', { class: 'ap-conversacion', role: 'log', 'aria-label': ctx.tx.conversacion, id: `${ctx.id}-dialogo-${vuelta}` });
    const respuestas = h('div', { class: 'ap-opciones', role: 'group', 'aria-label': ctx.tx.queResponder });
    const acciones = h('div', { class: 'ap-acciones' });
    vaciar(raiz, conversacion, respuestas, acciones);

    const fin = () => {
      control.sumar();
      const puntaje = promedio(camino);
      ctx.terminar({ completada: true, puntaje });
      gesticular(gestoFinal(puntaje));
      vaciar(respuestas);
      vaciar(acciones, pieResultado(ctx, puntaje, control.quedan(), () => empezar(vuelta + 1)));
    };
    /** El personaje dice la situación `id`; `enfocarla`: al pasar a otra, el foco va a lo que dice (HU-1401). */
    const decir = (id: string, enfocarla = false) => {
      const nodo = nodos.get(id);
      if (!nodo || visitados.has(id) || camino.length >= PASOS_MAXIMOS) { fin(); return; }
      visitados.add(id);
      const dice = burbuja('personaje', t(nodo.dice, ctx.idioma), { tabindex: -1, 'data-enfocar': '', 'data-nodo': nodo.id });
      conversacion.append(dice);
      gesticular(esGesto(nodo.gesto) ? nodo.gesto : 'explicar');
      vaciar(acciones);
      vaciar(respuestas, ...nodo.respuestas.map((r) => h('button', {
        type: 'button', class: 'ap-opcion', 'data-respuesta': r.id,
        onclick: () => {
          camino.push(r.puntaje);
          vaciar(respuestas);
          conversacion.append(
            burbuja('alumno', t(r.texto, ctx.idioma)),
            burbuja('personaje', t(r.reaccion, ctx.idioma), { class: `ap-burbuja ap-de-personaje ap-reaccion ${r.puntaje >= UMBRAL_BUENA ? 'ap-buena' : 'ap-floja'}` }),
          );
          gesticular(gestoReaccion(r));
          const sigue = r.siguienteId !== undefined && nodos.has(r.siguienteId) && !visitados.has(r.siguienteId);
          const boton = h('button', { type: 'button', class: 'ap-boton ap-primario', onclick: () => (sigue ? decir(r.siguienteId!, true) : fin()) }, sigue ? ctx.tx.continuar : ctx.tx.verResultado);
          vaciar(acciones, boton);
          enfocar(boton);
        },
      }, t(r.texto, ctx.idioma))));
      if (enfocarla) enfocar(dice);
    };
    decir(String(datos.inicioId));
  };
  empezar(0);
  return raiz;
};
