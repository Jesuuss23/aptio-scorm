// INT-02 · Clasificar: los elementos salen de un mazo, de a uno y en grande, y se llevan a su grupo tocando el grupo
// (dedo, ratón o teclado) o arrastrando la carta hasta él; al comprobar se marcan aciertos y errores con su
// retroalimentación. Puntaje = % bien clasificados.
// ADR-036 · Un elemento a la vez: con 8 elementos y 4 grupos, la lista de filas no cabía y escondía «Comprobar». El alto
// ya no depende de cuántos elementos haya. Tocar una ficha ya puesta la devuelve al mazo.
// SUP-31 · Con el ratón se arrastra la carta entera; con el dedo, desde su asa (⠿).
import { barajar, h, vaciar } from '../dom.ts';
import { t } from '../textos.ts';
import type { TextoI18n, Visual } from '../tipos.ts';
import { arrastrable, bajoPuntero } from './arrastre.ts';
import { type Actividad, enfocar, intentos, latir, lista, marca, pieResultado, porcentaje, textoVisual, visual } from './comun.ts';

type Grupo = { id: string; etiqueta: TextoI18n };
type Elemento = { id: string; contenido: Visual; grupoCorrecto: string; retroalimentacion?: TextoI18n };

export const clasificar: Actividad = (datos, ctx) => {
  const grupos = lista<Grupo>(datos.grupos);
  const raiz = h('div', { class: 'ap-clasificar' });
  const control = intentos(ctx);
  const nombreDe = (e: Elemento) => textoVisual(e.contenido, ctx.idioma);
  const etiquetaDe = (id: string | undefined) => t(grupos.find((g) => g.id === id)?.etiqueta, ctx.idioma);

  const empezar = (vuelta: number) => {
    const elementos = barajar(lista<Elemento>(datos.elementos), `${ctx.id}-clasificar-${vuelta}`);
    const elegido = new Map<string, string>();
    /** Lo que falta poner, en orden: el primero es la carta que se ve. */
    let mazo = [...elementos];
    let fin = false;
    const comprobar = h('button', { type: 'button', class: 'ap-boton ap-primario', disabled: true }, ctx.tx.comprobar);
    const acciones = h('div', { class: 'ap-acciones' }, comprobar);
    const lugarCarta = h('div', { class: 'ap-mazo' });
    const retro = h('div', { class: 'ap-retro', 'aria-live': 'polite' });

    const botones = grupos.map((g) => h('button', { type: 'button', class: 'ap-opcion ap-grupo', 'data-grupo': g.id, onclick: () => poner(g.id) }, t(g.etiqueta, ctx.idioma)));
    const fichas = grupos.map(() => h('ul', { class: 'ap-fichas' }));
    const zonas = grupos.map((g, i) => h('div', { class: 'ap-cubo ap-soltar', 'data-zona': g.id }, botones[i]!, fichas[i]!));
    const cubos = h('div', { class: 'ap-grupos', role: 'group' }, zonas);
    const grupoEn = (x: number, y: number): string | null => {
      const z = bajoPuntero(x, y, raiz)?.closest<HTMLElement>('[data-zona]');
      return z && raiz.contains(z) ? (z.dataset.zona ?? null) : null;
    };
    const marcarZona = (g: string | null) => { for (const z of zonas) z.classList.toggle('ap-sobre', z.dataset.zona === g); };

    const poner = (g: string) => {
      const e = mazo[0];
      if (!e || fin) return;
      mazo = mazo.slice(1);
      elegido.set(e.id, g);
      dibujar();
      latir(zonas[grupos.findIndex((x) => x.id === g)]!);
      const sigue = mazo[0];
      ctx.anunciar(`${nombreDe(e)}: ${etiquetaDe(g)}. ${sigue ? nombreDe(sigue) : ctx.tx.todoClasificado}`);
      // Los grupos se desactivan al terminar: el foco pasa a «Comprobar».
      if (!sigue) enfocar(comprobar);
    };
    const devolver = (e: Elemento) => {
      elegido.delete(e.id);
      mazo = [e, ...mazo.filter((x) => x !== e)];
      dibujar();
      enfocar(botones[0]);
    };

    const carta = (e: Elemento): HTMLElement => {
      const asa = h('span', { class: 'ap-asa', 'aria-hidden': 'true', title: ctx.tx.arrastrar }, '⠿');
      const contenido = h('div', { class: 'ap-elemento-contenido' }, visual(e.contenido, ctx));
      const el = h('div', { class: 'ap-elemento', 'data-elemento': e.id }, asa, contenido);
      const op = {
        fantasma: () => el,
        activo: () => !fin,
        alEmpezar: () => el.classList.add('ap-levantada'),
        alMover: (x: number, y: number) => marcarZona(grupoEn(x, y)),
        alSoltar: (x: number, y: number) => { const g = grupoEn(x, y); if (g) poner(g); },
        alTerminar: () => { el.classList.remove('ap-levantada'); marcarZona(null); },
      };
      arrastrable(asa, op);
      arrastrable(el, { ...op, entero: true });
      return el;
    };
    /** Una ficha ya puesta: antes de comprobar, tocarla la devuelve; después, muestra por qué estaba bien o mal. */
    const ficha = (e: Elemento): HTMLElement => {
      const bien = elegido.get(e.id) === e.grupoCorrecto;
      return h('li', {}, h('button', {
        type: 'button', class: `ap-ficha${fin ? (bien ? ' ap-acierto' : ' ap-error') : ''}`, 'data-ficha': e.id, 'aria-pressed': fin ? 'false' : null,
        'aria-label': fin ? `${nombreDe(e)}: ${bien ? ctx.tx.correcto : ctx.tx.incorrecto}` : ctx.tx.cambiarGrupo(nombreDe(e)),
        onclick: () => (fin ? explicar(e) : devolver(e)),
      }, fin ? h('span', { class: bien ? 'ap-marca ap-bien' : 'ap-marca ap-mal', 'aria-hidden': 'true' }, bien ? '✓' : '✗') : null, visual(e.contenido, ctx)));
    };
    const explicar = (e: Elemento) => {
      const bien = elegido.get(e.id) === e.grupoCorrecto;
      for (const b of cubos.querySelectorAll<HTMLElement>('.ap-ficha')) b.setAttribute('aria-pressed', String(b.dataset.ficha === e.id));
      vaciar(retro,
        h('p', { class: 'ap-retro-titulo' }, marca(bien, ctx.tx), ` ${nombreDe(e)}`),
        h('p', {}, bien ? '' : `${ctx.tx.vaEn(etiquetaDe(e.grupoCorrecto))} `, t(e.retroalimentacion, ctx.idioma)));
    };
    const dibujar = () => {
      const e = mazo[0];
      vaciar(lugarCarta, ...(e
        ? [h('p', { class: 'ap-marcador' }, ctx.tx.elementoDe(elementos.length - mazo.length + 1, elementos.length)), carta(e)]
        : [h('p', { class: 'ap-mazo-listo' }, ctx.tx.todoClasificado)]));
      lugarCarta.style.setProperty('--ap-quedan', String(Math.min(mazo.length - 1, 2)));
      cubos.setAttribute('aria-label', e ? ctx.tx.grupoDe(nombreDe(e)) : ctx.tx.todoClasificado);
      grupos.forEach((g, i) => {
        botones[i]!.disabled = !e || fin;
        vaciar(fichas[i]!, ...elementos.filter((x) => elegido.get(x.id) === g.id).map(ficha));
      });
      comprobar.disabled = mazo.length > 0;
    };

    comprobar.addEventListener('click', () => {
      fin = true;
      dibujar();
      acciones.remove();
      control.sumar();
      const fallos = elementos.filter((e) => elegido.get(e.id) !== e.grupoCorrecto);
      const puntaje = porcentaje(elementos.length - fallos.length, elementos.length);
      ctx.terminar({ completada: true, puntaje });
      vaciar(lugarCarta, pieResultado(ctx, puntaje, control.quedan(), () => empezar(vuelta + 1)), retro);
      lugarCarta.classList.add('ap-mazo-final');
      const primero = fallos[0] ?? elementos[0];
      if (primero) explicar(primero);
    });
    dibujar();
    vaciar(raiz, lugarCarta, cubos, acciones);
  };
  empezar(0);
  return raiz;
};
