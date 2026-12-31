// @vitest-environment happy-dom
// HU-1824 · Personaje articulado (ADR-024): catálogo de gestos, las 5 poses como gestos, la línea de gestos, la
// transformación sobre el punto de giro, la transición desde donde está cada articulación y «reducir movimiento».
// El movimiento real en el navegador (sin saltos y con la boca sincronizada) está en apps/web/e2e/personaje-articulado.spec.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { svgEnLinea } from '../src/boca.ts';
import {
  ARTICULACIONES, CATALOGO_GESTOS, esArticulado, GESTO_DE_POSE, gestoBase, gestoEn, gestoOrientadoEn, GESTOS, orientar, pasoEn, pivoteDe, ponerGesto, posturas, prepararEsqueleto, TRANSICION_GESTO_MS, transformacion,
} from '../src/gestos.ts';
import { type ContextoPantalla, dibujarPantalla } from '../src/pantalla.ts';
import { textos } from '../src/textos.ts';
import type { Pantalla, RolColor } from '../src/tipos.ts';

const ANA = readFileSync(join(import.meta.dirname, '../../../docs/diseno/personaje/plantilla-ana.svg'), 'utf8');
const ana = () => svgEnLinea(ANA, document)!;

afterEach(() => vi.restoreAllMocks());

describe('catálogo de gestos (HU-1824)', () => {
  it('tiene 13 gestos y las 5 poses de antes son gestos del catálogo', () => {
    expect(GESTOS).toHaveLength(13);
    expect(Object.keys(CATALOGO_GESTOS).sort()).toEqual([...GESTOS].sort());
    expect(GESTO_DE_POSE).toEqual({ neutral: 'reposo', explicando: 'explicar', celebrando: 'celebrar', pensando: 'pensar', advirtiendo: 'advertir' });
    expect(gestoBase(undefined, 'explicando')).toBe('explicar');
    expect(gestoBase({ gesto: 'saludar' }, 'explicando')).toBe('saludar');
    expect(gestoBase({ gesto: 'bailar' }, undefined)).toBe('reposo');
  });

  it('la línea de gestos da el último que ya empezó; antes del primero, el de base', () => {
    const linea = [{ gesto: 'saludar', s: 0.5 }, { gesto: 'senalar_derecha', s: 3 }, { gesto: 'inventado', s: 4 }];
    expect(gestoEn('reposo', linea, 0)).toBe('reposo');
    expect(gestoEn('reposo', linea, 0.5)).toBe('saludar');
    expect(gestoEn('reposo', linea, 3.2)).toBe('senalar_derecha');
    expect(gestoEn('reposo', linea, 9)).toBe('senalar_derecha');
    expect(gestoEn('explicar', undefined, 9)).toBe('explicar');
  });

  it('HU-1825 · al señalar un elemento, el lado sale de dónde quedó respecto del personaje', () => {
    const caja = (left: number, width: number, clase = '') => ({ getBoundingClientRect: () => ({ left, width }), classList: { contains: (c: string) => c === clase } }) as unknown as Element;
    const ana = caja(400, 200);
    expect(orientar('senalar_derecha', caja(0, 300), ana)).toBe('senalar_izquierda');
    expect(orientar('senalar_izquierda', caja(700, 100), ana)).toBe('senalar_derecha');
    // Sin el elemento, o sin medidas (todavía no aparece), queda el lado guardado; los demás gestos no cambian.
    expect(orientar('senalar_derecha', null, ana)).toBe('senalar_derecha');
    expect(orientar('senalar_derecha', caja(0, 0), ana)).toBe('senalar_derecha');
    expect(orientar('explicar', caja(0, 300), ana)).toBe('explicar');
    // Casi encima o debajo (el celular apila): hacia el centro de la pantalla según el lado del personaje.
    expect(orientar('senalar_derecha', caja(380, 260), caja(400, 200, 'ap-lado-derecha'))).toBe('senalar_izquierda');
    expect(orientar('senalar_izquierda', caja(380, 260), caja(400, 200, 'ap-lado-izquierda'))).toBe('senalar_derecha');
    expect(orientar('senalar_izquierda', caja(380, 260), ana)).toBe('senalar_izquierda');
    const linea = [{ gesto: 'advertir', s: 0 }, { gesto: 'senalar_derecha', s: 1.69, hacia: 'dato' }];
    expect(pasoEn(linea, 1)).toEqual({ gesto: 'advertir', s: 0 });
    const buscar = vi.fn<(id: string) => Element | null>(() => caja(0, 300));
    expect(gestoOrientadoEn('reposo', linea, 2, ana, buscar)).toBe('senalar_izquierda');
    expect(buscar).toHaveBeenCalledWith('dato');
    expect(gestoOrientadoEn('reposo', linea, 0.5, ana, buscar)).toBe('advertir');
    expect(gestoOrientadoEn('pensar', [], 0.5, ana, buscar)).toBe('pensar');
  });

  it('cada articulación gira sobre su pivote con las mismas funciones (así se interpola sin saltos); la cabeza sigue al torso', () => {
    expect(transformacion([54, 58], { r: -145 })).toBe('translate(54px, 58px) rotate(-145deg) translate(-54px, -58px)');
    expect(transformacion([36, 54])).toBe('translate(36px, 54px) rotate(0deg) translate(-36px, -54px)');
    const p = posturas({ torso: { y: -0.6 }, cabeza: { r: 4 }, ojos: { x: 2 } });
    expect(p.cabeza).toEqual({ r: 4, x: 0, y: -0.6 });
    expect(p.ojosCerrados).toEqual({ x: 2 });
    expect(p.brazoIzq).toEqual({});
  });
});

describe('esqueleto de Ana', () => {
  it('la plantilla tiene esqueleto completo con sus pivotes; prepararlo oculta las poses fijas', () => {
    const svg = ana();
    expect(esArticulado(svg)).toBe(true);
    expect(pivoteDe(svg.querySelector('[id="art_brazo_der"]')!, 'brazoDer')).toEqual([54, 58]);
    expect(pivoteDe(svg.querySelector('[id="cabeza"]')!, 'cabeza')).toEqual([36, 54]);
    prepararEsqueleto(svg);
    expect(svg.querySelector<SVGElement>('[id="esqueleto"]')!.style.display).toBe('inline');
    for (const pose of svg.querySelectorAll<SVGElement>('[id^="pose_"]')) expect(pose.style.display).toBe('none');
  });

  it('sin esqueleto, o con uno a medias, no es articulado; un pivote que no son dos números usa el de la plantilla', () => {
    const sin = svgEnLinea(ANA.replace(/<g id="esqueleto"[\s\S]*?\n {4}<\/g>\n/, ''), document)!;
    expect(sin.querySelector('[id="art_torso"]')).toBeNull();
    expect(esArticulado(sin)).toBe(false);
    const aMedias = svgEnLinea(ANA.replace('id="art_mano_der"', 'id="otra_mano"'), document)!;
    expect(esArticulado(aMedias)).toBe(false);
    const raro = svgEnLinea(ANA.replace('data-pivote="54 58"', 'data-pivote="url(x)"'), document)!;
    expect(pivoteDe(raro.querySelector('[id="art_brazo_der"]')!, 'brazoDer')).toEqual([54, 58]);
  });

  it('quieto (editor o «reducir movimiento»): pone la postura del gesto sin animar', () => {
    const svg = ana();
    const animar = vi.fn<() => void>();
    for (const el of svg.querySelectorAll('g')) (el as unknown as { animate: typeof animar }).animate = animar;
    ponerGesto(svg, 'senalar_derecha', { quieto: true });
    expect(svg.getAttribute('data-gesto')).toBe('senalar_derecha');
    expect(svg.querySelector<SVGElement>('[id="art_brazo_der"]')!.style.transform).toBe(transformacion([54, 58], { r: -95 }));
    expect(svg.querySelector<SVGElement>('[id="ojos_abiertos"]')!.style.transform).toBe(transformacion([0, 0], { x: 0.75 }));
    expect(animar).not.toHaveBeenCalled();
  });

  it('CP-437 · con iris y blanco, mirar a un lado mueve los iris y no los ojos, y al volver se centran', () => {
    const svg = svgEnLinea(readFileSync(join(import.meta.dirname, '../../db/recursos/kit-listo/narradora.svg'), 'utf8'), document)!;
    const ojos = svg.querySelector<SVGElement>('[id="ojos_abiertos"]')!;
    const iris = () => new Set([...ojos.querySelectorAll('circle')].map((c) => c.style.transform));
    ponerGesto(svg, 'senalar_izquierda', { quieto: true });
    expect(ojos.style.transform).toBe(transformacion([0, 0]));
    expect(iris()).toEqual(new Set(['translate(-0.75px, 0px)']));
    ponerGesto(svg, 'reposo', { quieto: true });
    expect(iris()).toEqual(new Set(['translate(0px, 0px)']));
  });

  it('al cambiar de gesto cada articulación va de donde está a su postura en 400 ms y luego empieza el vaivén', () => {
    const svg = ana();
    const llamadas: { id: string; cuadros: Keyframe[]; opciones: KeyframeAnimationOptions }[] = [];
    for (const el of svg.querySelectorAll('g')) {
      (el as unknown as { animate: unknown }).animate = (cuadros: Keyframe[], opciones: KeyframeAnimationOptions) => {
        llamadas.push({ id: el.id, cuadros, opciones });
        return { cancel: vi.fn<() => void>() } as unknown as Animation;
      };
    }
    ponerGesto(svg, 'reposo');
    // El primero no tiene de dónde venir: solo el vaivén de la respiración (torso y cabeza), sin espera.
    expect(llamadas.map((x) => x.id)).toEqual(['art_torso', 'cabeza']);
    expect(llamadas[0]!.opciones).toMatchObject({ iterations: Infinity, direction: 'alternate', delay: 0 });
    llamadas.length = 0;
    const brazo = svg.querySelector<SVGElement>('[id="art_brazo_der"]')!;
    vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({ transform: 'matrix(1, 0, 0, 1, 0, 0)' }) as CSSStyleDeclaration);
    ponerGesto(svg, 'saludar');
    const transicion = llamadas.find((x) => x.id === 'art_brazo_der' && x.opciones.iterations === undefined)!;
    expect(transicion.cuadros).toEqual([{ transform: 'matrix(1, 0, 0, 1, 0, 0)' }, { transform: transformacion([54, 58], { r: -145 }) }]);
    expect(transicion.opciones).toMatchObject({ duration: TRANSICION_GESTO_MS, easing: 'ease-in-out' });
    expect(brazo.style.transform).toBe(transformacion([54, 58], { r: -145 }));
    // Saludar mueve el antebrazo: su vaivén empieza al terminar la transición.
    const vaiven = llamadas.find((x) => x.id === 'art_antebrazo_der' && x.opciones.iterations === Infinity)!;
    expect(vaiven.opciones).toMatchObject({ delay: TRANSICION_GESTO_MS, duration: 300, direction: 'alternate' });
    expect(vaiven.cuadros).toEqual([{ transform: transformacion([57, 70], { r: -10 }) }, { transform: transformacion([57, 70], { r: 15, x: 0, y: 0 }) }]);
    // Todas las articulaciones del esqueleto pasan por la transición; pedir el mismo gesto otra vez no hace nada.
    expect(new Set(llamadas.filter((x) => x.opciones.iterations === undefined).map((x) => x.id))).toEqual(new Set(Object.values(ARTICULACIONES)));
    llamadas.length = 0;
    ponerGesto(svg, 'saludar');
    expect(llamadas).toEqual([]);
  });
});

describe('en la pantalla', () => {
  const paleta = { primario: '#0b3d91', secundario: '#1b7f3a', acento: '#ffb000', fondo: '#ffffff', texto: '#102033', blanco: '#ffffff' } as Record<RolColor, string>;
  const ctx = (extra: Partial<ContextoPantalla> = {}): ContextoPantalla => ({
    idioma: 'es', tx: textos('es'), paleta, urlRecurso: () => undefined, revision: false, actividad: () => document.createElement('div'),
    cargarSvg: async () => ANA, ...extra,
  });
  const pantalla = (ajustes: Pantalla['ajustes'] = {}): Pantalla => ({
    id: 'p1', tipo: 'contenido', titulo: { es: 'Bloqueo' }, ajustes,
    bloques: [{ id: 'p1-pj', tipo: 'personaje', recursoId: 'svg-ana', pose: 'advirtiendo' }],
  } as Pantalla);
  const dibujado = async (p: Pantalla, c: ContextoPantalla) => {
    const el = dibujarPantalla(p, c);
    document.body.append(el);
    await vi.waitFor(() => expect(el.querySelector('.ap-personaje svg:not(.ap-silueta)')).not.toBeNull());
    return el.querySelector('.ap-personaje svg:not(.ap-silueta)')!;
  };
  afterEach(() => document.body.replaceChildren());

  it('Ana entra con el gesto de su pose; el gesto elegido en el editor manda; con línea, el del segundo 0', async () => {
    expect((await dibujado(pantalla(), ctx())).getAttribute('data-gesto')).toBe('advertir');
    expect((await dibujado(pantalla({ 'p1-pj': { gesto: 'pensar' } }), ctx())).getAttribute('data-gesto')).toBe('pensar');
    expect((await dibujado(pantalla({ 'p1-pj': { gesto: 'pensar', gestos: [{ gesto: 'saludar', s: 0 }, { gesto: 'negar', s: 2 }] } }), ctx())).getAttribute('data-gesto')).toBe('saludar');
  });

  it('en el editor (capas quietas) y con «reducir movimiento» del panel queda quieto', async () => {
    expect((await dibujado(pantalla(), ctx({ capasQuietas: true }))).getAttribute('data-gesto-modo')).toBe('quieto');
    const raiz = document.createElement('div');
    raiz.className = 'ap-r ap-sin-movimiento';
    document.body.append(raiz);
    const el = dibujarPantalla(pantalla(), ctx());
    raiz.append(el);
    await vi.waitFor(() => expect(el.querySelector('.ap-personaje svg:not(.ap-silueta)')?.getAttribute('data-gesto-modo')).toBe('quieto'));
  });

  it('un personaje sin esqueleto sigue con su pose fija', async () => {
    const sinEsqueleto = ANA.replace(/<g id="esqueleto"[\s\S]*?\n {4}<\/g>\n/, '');
    const svg = await dibujado(pantalla(), ctx({ cargarSvg: async () => sinEsqueleto }));
    expect(svg.getAttribute('data-gesto')).toBeNull();
    expect(svg.querySelector<SVGElement>('[id="pose_advirtiendo"]')!.style.display).toBe('inline');
    expect(svg.querySelector<SVGElement>('[id="pose_neutral"]')!.style.display).toBe('none');
  });
});
