// @vitest-environment happy-dom
// HU-1829 · INT-09 Diálogo con el personaje: Ana dice la situación, el participante responde con un botón, Ana reacciona
// en la conversación y con un gesto (el de la respuesta, o asentir o negar según su puntaje) y sigue a la situación
// siguiente o termina; el puntaje es el promedio del camino. El foco nunca se pierde (HU-1401). Con «reducir
// movimiento» el gesto cambia sin animar, y sin personaje articulado el diálogo funciona igual.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { svgEnLinea } from '../src/boca.ts';
import type { ContextoActividad } from '../src/interacciones/comun.ts';
import { dialogo, gestoFinal, gestoReaccion } from '../src/interacciones/dialogo.ts';
import { ACTIVIDADES } from '../src/interacciones/index.ts';
import { textos } from '../src/textos.ts';
import type { ResultadoActividad } from '../src/tipos.ts';
import { datosDe } from './catalogo.ts';

const ANA = readFileSync(join(import.meta.dirname, '../../../docs/diseno/personaje/plantilla-ana.svg'), 'utf8');

function montar({ conAna = true, cambiar = (d: Record<string, unknown>) => d, idioma = 'es' as 'es' | 'en' } = {}) {
  const { id, modo, datos } = datosDe('INT-09');
  const resultados: ResultadoActividad[] = [];
  const anuncios: string[] = [];
  const ctx: ContextoActividad = {
    id, idioma, tx: textos(idioma), modo, intentosMaximos: null, urlRecurso: () => undefined,
    anunciar: (t) => anuncios.push(t), terminar: (r) => resultados.push(r), activo: () => true,
  };
  const pantalla = document.createElement('section');
  pantalla.setAttribute('data-pantalla', id);
  const figura = document.createElement('div');
  figura.className = 'ap-personaje';
  figura.setAttribute('data-bloque', 'p-dialogo-ana');
  if (conAna) figura.append(svgEnLinea(ANA, document)!);
  const juego = document.createElement('div');
  juego.className = 'ap-juego';
  pantalla.append(figura, juego);
  document.body.replaceChildren(pantalla);
  juego.append(dialogo(cambiar(structuredClone(datos)), ctx));
  return { juego, resultados, anuncios, ana: () => figura.querySelector('svg') };
}

const burbujas = (juego: Element) => [...juego.querySelectorAll('.ap-burbuja')].map((b) => `${b.querySelector('.ap-quien')!.textContent}: ${b.querySelector('.ap-dice')!.textContent}`);
const responder = async (juego: Element, id: string) => {
  const b = juego.querySelector<HTMLButtonElement>(`[data-respuesta="${id}"]`)!;
  b.focus();
  b.click();
  await Promise.resolve();
};
const seguir = async (juego: Element) => {
  const b = juego.querySelector<HTMLButtonElement>('.ap-acciones .ap-primario')!;
  b.click();
  await Promise.resolve();
};

afterEach(() => document.body.replaceChildren());

describe('INT-09 · diálogo con el personaje (HU-1829)', () => {
  it('está en el catálogo cerrado', () => {
    expect(ACTIVIDADES['INT-09']).toBe(dialogo);
  });

  it('Ana dice, el participante responde, Ana reacciona y sigue; el puntaje es el promedio del camino', async () => {
    const { juego, resultados, anuncios } = montar();
    expect(juego.querySelector('.ap-conversacion')!.getAttribute('role')).toBe('log');
    expect(burbujas(juego)).toEqual(['Ana: Vi a Luis a punto de cambiar la faja sin bloquear: dice que solo serán dos minutos. ¿Qué le dirías?']);
    expect(juego.querySelector('.ap-opciones')!.getAttribute('aria-label')).toBe('¿Qué le respondes?');
    expect([...juego.querySelectorAll('[data-respuesta]')].map((b) => b.textContent)).toEqual(['Que si es rápido, no pasa nada.', 'Que pare y bloquee primero.']);

    await responder(juego, 'dl-1b');
    // Las respuestas se van y queda la conversación; el foco pasa a «Continuar».
    expect(juego.querySelectorAll('[data-respuesta]')).toHaveLength(0);
    expect(burbujas(juego).slice(1)).toEqual(['Tú: Que pare y bloquee primero.', 'Ana: Exacto: sin bloqueo no se interviene, aunque sea un minuto.']);
    expect(juego.querySelector('.ap-reaccion')!.classList.contains('ap-buena')).toBe(true);
    const continuar = juego.querySelector<HTMLButtonElement>('.ap-acciones .ap-primario')!;
    expect(continuar.textContent).toBe('Continuar');
    expect(document.activeElement).toBe(continuar);

    await seguir(juego);
    // La situación siguiente recibe el foco, para que el lector la lea.
    expect((document.activeElement as HTMLElement).getAttribute('data-nodo')).toBe('dl-2');
    await responder(juego, 'dl-2b');
    expect(juego.querySelector('.ap-reaccion.ap-floja')).not.toBeNull();
    expect(juego.querySelector('.ap-acciones .ap-primario')!.textContent).toBe('Ver resultado');
    await seguir(juego);
    expect(resultados).toEqual([{ completada: true, puntaje: 65 }]);
    expect(anuncios.at(-1)).toContain('65');
    expect(document.activeElement!.classList.contains('ap-resultado-texto')).toBe(true);
    // Reintentar empieza la conversación de nuevo, con el foco en lo primero que dice Ana.
    [...juego.querySelectorAll('button')].find((b) => b.textContent === 'Intentar de nuevo')!.click();
    await Promise.resolve();
    expect(burbujas(juego)).toHaveLength(1);
  });

  it('Ana acompaña con gestos: el de la situación, el de la reacción (o asentir y negar) y al final celebra o se encoge', async () => {
    const { juego, ana } = montar();
    await Promise.resolve();
    expect(ana()!.getAttribute('data-gesto')).toBe('advertir');
    await responder(juego, 'dl-1a');
    expect(ana()!.getAttribute('data-gesto')).toBe('negar');
    await seguir(juego);
    expect(ana()!.getAttribute('data-gesto')).toBe('pensar');
    await responder(juego, 'dl-2a');
    expect(ana()!.getAttribute('data-gesto')).toBe('celebrar');
    await seguir(juego);
    // Camino 0 y 100 = 50: se encoge de hombros.
    expect(ana()!.getAttribute('data-gesto')).toBe('encogerse');
    expect(gestoReaccion({ puntaje: 80 })).toBe('asentir');
    expect(gestoReaccion({ puntaje: 20 })).toBe('negar');
    expect(gestoReaccion({ puntaje: 20, gesto: 'pensar' })).toBe('pensar');
    expect(gestoReaccion({ puntaje: 20, gesto: 'bailar' })).toBe('negar');
    expect(gestoFinal(70)).toBe('celebrar');
  });

  it('con «reducir movimiento» del panel el gesto cambia sin animar', async () => {
    const { juego, ana } = montar();
    document.body.classList.add('ap-sin-movimiento');
    await responder(juego, 'dl-1b');
    expect(ana()!.getAttribute('data-gesto')).toBe('asentir');
    expect(ana()!.getAttribute('data-gesto-modo')).toBe('quieto');
    document.body.classList.remove('ap-sin-movimiento');
  });

  it('sin personaje articulado (o sin nombre) el diálogo funciona igual y Ana se llama «Personaje»', async () => {
    const { juego, resultados } = montar({ conAna: false, cambiar: (d) => { delete d.nombre; return d; } });
    expect(burbujas(juego)[0]).toMatch(/^Personaje: Vi a Luis/);
    await responder(juego, 'dl-1b');
    await seguir(juego);
    await responder(juego, 'dl-2a');
    await seguir(juego);
    expect(resultados).toEqual([{ completada: true, puntaje: 100 }]);
  });

  it('en inglés: «You» y los textos del curso en inglés', () => {
    const { juego } = montar({ idioma: 'en' });
    expect(burbujas(juego)[0]).toMatch(/^Ana: I saw Luis/);
    expect(juego.querySelector('.ap-opciones')!.getAttribute('aria-label')).toBe('What do you answer?');
  });
});
