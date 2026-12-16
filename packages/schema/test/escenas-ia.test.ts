// ADR-028, entrega 2 · CP-301 · El pedido y el prompt de una escena generada con IA.
import { describe, expect, it } from 'vitest';
import { costoEscenaIa, entradaEscena, erroresPedidoEscena, promptEscena, zonaEnPalabras } from '../src/escenas-ia.js';
import { ZONAS_ESCENA_PREDEFINIDAS } from '../src/escenas-kit.js';

const paleta = { primario: '#1F3A93', secundario: '#F2994A', acento: '#27AE60', fondo: '#F7F7F2', texto: '#1A1A1A' };
const direccion = { tecnica: 'Ilustración vectorial plana', luz: 'Luz difusa de oficina' };
const pedido = { descripcion: 'Oficina de atención\ncon una pizarra.', zona: { ...ZONAS_ESCENA_PREDEFINIDAS.pizarra.zona }, personaje: 'izquierda' as const };

describe('escenas generadas con IA (CP-301)', () => {
  it('valida la descripción, la zona y el lado', () => {
    expect(erroresPedidoEscena(pedido)).toEqual([]);
    expect(erroresPedidoEscena({ ...pedido, descripcion: '  ' })).toEqual(['Describe qué se ve en la escena']);
    expect(erroresPedidoEscena({ ...pedido, descripcion: 'x'.repeat(301) })).toEqual(['La descripción de la escena pasa de 300 caracteres']);
    expect(erroresPedidoEscena({ ...pedido, zona: { x: 80, y: 0, ancho: 30, alto: 50 } })).toEqual(['La zona del contenido se sale de la imagen']);
    expect(erroresPedidoEscena({ ...pedido, zona: { x: 0, y: 0, ancho: 20, alto: 50 } })[0]).toMatch(/muy chica/);
    expect(erroresPedidoEscena({ ...pedido, personaje: 'arriba' as never })).toEqual(['El lado del narrador no es válido']);
    expect(erroresPedidoEscena(null)).toHaveLength(1);
  });

  it('el prompt pide la escena con el estilo y la paleta del kit, la zona libre y el suelo del narrador, sin personas ni texto', () => {
    const p = promptEscena(pedido, direccion, paleta, false);
    expect(zonaEnPalabras(pedido.zona)).toBe('from 30% to 92% of the width and from 12% to 78% of the height');
    expect(p).toContain('Scene: Oficina de atención con una pizarra.');
    expect(p).toContain('Technique: Ilustración vectorial plana. Lighting: Luz difusa de oficina.');
    expect(p).toContain('background #F7F7F2');
    expect(p).toContain('empty area from 30% to 92% of the width');
    expect(p).toContain('open floor space on the left side');
    expect(p).toContain('No people');
    expect(p).not.toContain('reference image');
    expect(promptEscena({ ...pedido, personaje: 'derecha' }, direccion, paleta, true)).toMatch(/same visual style as the reference image.*on the right side/);
  });

  it('elige el endpoint por las referencias y cobra el doble a 4K', () => {
    expect(entradaEscena('p', [], '2K')).toEqual({ endpoint: 'fal-ai/nano-banana-pro', entrada: { prompt: 'p', aspect_ratio: '16:9', resolution: '2K', output_format: 'png', num_images: 1 } });
    const conRef = entradaEscena('p', ['a', 'b', 'c', 'd'], '4K');
    expect(conRef.endpoint).toBe('fal-ai/nano-banana-pro/edit');
    expect(conRef.entrada.image_urls).toEqual(['a', 'b', 'c']);
    expect([costoEscenaIa('2K'), costoEscenaIa('4K')]).toEqual([0.15, 0.3]);
  });
});
