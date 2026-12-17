// ADR-032 · CP-351 · El personaje del cliente animado dentro del curso: los 8 cuadros y su costo, la boca de cada marca,
// los prompts (el base desde las referencias; los demás, editando el base), el recorte del verde y el modo del kit, que
// pide la ficha aprobada y la animación lista.
import { describe, expect, it } from 'vitest';
import { VERDE_CROMA } from '../src/ficha-personaje.js';
import { erroresModoPersonaje, MODOS_PERSONAJE, modoPersonajeEfectivo, NOMBRE_MODO_PERSONAJE } from '../src/modo-personaje.js';
import {
  animacionLista, COSTO_ANIMACION_USD, CUADROS_ANIMACION, CUADROS_DESDE_BASE, cuadroDeBoca, cuadroDeToma, cuadrosDeTomas, entradaCuadro, esTomaAnimacion, estadoAnimacion,
  promptCuadro, recortarVerde, tomaDeCuadro,
} from '../src/personaje-animado.js';

const P = { descripcionPrompt: 'Same orange cat mascot with a blue vest and a long tail.' };
const toma = (c: string, estado = 'LISTA') => ({ toma: `anim_${c}`, estado, recursoId: estado === 'LISTA' ? `r-${c}` : null });

describe('cuadros del personaje animado (CP-351)', () => {
  it('son 8 cuadros, a US$ 1.20 una sola vez, y viven como tomas anim_* de la ficha', () => {
    expect(CUADROS_ANIMACION).toEqual(['neutral', 'boca_media', 'boca_abierta', 'boca_o', 'parpadeo', 'saluda', 'senala', 'piensa']);
    expect(COSTO_ANIMACION_USD).toBe(1.2);
    expect(CUADROS_DESDE_BASE).not.toContain('neutral');
    expect(tomaDeCuadro('boca_o')).toBe('anim_boca_o');
    expect(cuadroDeToma('anim_saluda')).toBe('saluda');
    expect(cuadroDeToma('plano_verde')).toBeNull();
    expect(esTomaAnimacion('anim_otra')).toBe(false);
  });

  it('cada boca del reconocedor (A–H, X) tiene su cuadro', () => {
    expect(['A', 'X'].map(cuadroDeBoca)).toEqual(['neutral', 'neutral']);
    expect(['B', 'G', 'H'].map(cuadroDeBoca)).toEqual(['boca_media', 'boca_media', 'boca_media']);
    expect(['C', 'D'].map(cuadroDeBoca)).toEqual(['boca_abierta', 'boca_abierta']);
    expect(['E', 'F'].map(cuadroDeBoca)).toEqual(['boca_o', 'boca_o']);
  });

  it('el base sale de las referencias, de cuerpo entero y sobre verde; los demás editan el base', () => {
    const base = entradaCuadro('neutral', P, { personaje: ['https://a/1', 'https://a/2', 'https://a/3'], base: null });
    expect(base).toMatchObject({ endpoint: 'fal-ai/nano-banana-pro/edit', entrada: { aspect_ratio: '3:4', resolution: '2K', output_format: 'png', num_images: 1, image_urls: ['https://a/1', 'https://a/2'] } });
    expect(base.entrada.prompt).toContain(P.descripcionPrompt);
    expect(base.entrada.prompt).toContain('from head to feet');
    expect(base.entrada.prompt).toContain('nothing is cut off (ears, tail');
    expect(base.entrada.prompt).toContain(VERDE_CROMA);
    const boca = entradaCuadro('boca_abierta', P, { personaje: ['https://a/1'], base: 'https://a/base' });
    expect(boca.entrada.image_urls).toEqual(['https://a/base']);
    expect(boca.entrada.prompt).toContain('Keep everything exactly the same');
    expect(boca.entrada.prompt).toContain('wide open');
    expect(promptCuadro('parpadeo', P)).toContain('both eyes are closed');
    expect(promptCuadro('senala', P)).toContain('the right side of the image');
    for (const c of CUADROS_ANIMACION) expect(promptCuadro(c, P)).toContain('No text');
  });

  it('el recorte deja el verde transparente, el personaje opaco y baja el verde del borde', () => {
    const d = new Uint8ClampedArray([0, 177, 64, 255, 242, 163, 65, 255, 29, 53, 87, 255, 255, 255, 255, 255, 120, 170, 110, 255]);
    recortarVerde(d);
    expect(d[3]).toBe(0);
    expect([...d.slice(4, 8)]).toEqual([242, 163, 65, 255]);
    expect([...d.slice(8, 12)]).toEqual([29, 53, 87, 255]);
    expect([...d.slice(12, 16)]).toEqual([255, 255, 255, 255]);
    expect(d[17]!).toBeLessThan(170);
  });

  it('la animación está lista con el base y dos bocas; un gesto fallido no la detiene', () => {
    expect(estadoAnimacion([{ toma: 'frente', estado: 'LISTA', recursoId: 'x' }])).toBe('SIN_GENERAR');
    expect(estadoAnimacion(CUADROS_ANIMACION.map((c) => toma(c, 'GENERANDO')))).toBe('GENERANDO');
    const conFallo = [...['neutral', 'boca_media', 'boca_abierta'].map((c) => toma(c)), toma('saluda', 'ERROR')];
    expect(estadoAnimacion(conFallo)).toBe('LISTA');
    expect(cuadrosDeTomas(conFallo)).toEqual({ neutral: 'r-neutral', boca_media: 'r-boca_media', boca_abierta: 'r-boca_abierta' });
    expect(estadoAnimacion([toma('neutral'), toma('boca_media', 'ERROR')])).toBe('ERROR');
    expect(animacionLista({ neutral: 'a', boca_media: 'b' })).toBe(false);
    expect(animacionLista(null)).toBe(false);
  });
});

describe('modo «personaje del cliente animado» (CP-351)', () => {
  it('es un modo del kit, entre el narrador y el video', () => {
    expect(MODOS_PERSONAJE).toEqual(['narrador', 'animado', 'cliente']);
    expect(NOMBRE_MODO_PERSONAJE.animado).toBe('Personaje del cliente animado');
  });

  it('pide la ficha aprobada y la animación generada', () => {
    const m = { modo: 'animado', zona: 'izquierda' };
    expect(erroresModoPersonaje(m, false)).toEqual(['Para usar el personaje del cliente animado, primero aprueba su ficha']);
    expect(erroresModoPersonaje(m, true, false)).toEqual(['Para usar el personaje del cliente animado, primero genera su animación']);
    expect(erroresModoPersonaje(m, true, true)).toEqual([]);
  });

  it('sin la animación lista, el curso se arma con el narrador', () => {
    expect(modoPersonajeEfectivo({ modo: 'animado', zona: 'izquierda' }, true, false).modo).toBe('narrador');
    expect(modoPersonajeEfectivo({ modo: 'animado', zona: 'izquierda' }, false, true).modo).toBe('narrador');
    expect(modoPersonajeEfectivo({ modo: 'animado', zona: 'izquierda' }, true, true).modo).toBe('animado');
    // El video no depende de la animación.
    expect(modoPersonajeEfectivo({ modo: 'cliente', zona: 'izquierda' }, true).modo).toBe('cliente');
  });
});
