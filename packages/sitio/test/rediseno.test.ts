import { describe, expect, it } from 'vitest';
import type { Instantanea } from '@aptio/schema/sitio-versiones';
import { instantaneaDeEjemplo } from '../src/ejemplo.js';
import { CSS_SITIO } from '../src/estilos.js';
import { imagenes, leerImagen } from '../src/imagenes.js';
import { temaDeCapacidad } from '../src/muestras.js';
import { renderizarPagina } from '../src/render.js';
import { cabecerasSitio, resolverPedido } from '../src/servir.js';

const op = { entorno: 'produccion' as const, sitioUrl: 'https://aptioscorm.com', base: '/s', anio: 2026 };
const inicio = (idioma = 'es') => renderizarPagina(instantaneaDeEjemplo(), '/', idioma, op)!;

describe('rediseño del sitio público (HU-2021)', () => {
  it('CP-404 · las secciones siguen el orden de los bloques y conservan sus textos', () => {
    const html = inicio();
    const titulos = [...html.matchAll(/<h2 id="[^"]+">([^<]+)<\/h2>/g)].map((m) => m[1]);
    expect(titulos).toEqual(['Del material a un paquete SCORM en tres pasos', 'Qué hace Aptio SCORM por tu equipo', 'Funciona con tu LMS', 'Pensado para cómo capacita tu sector', 'Equipos que pasaron de semanas a días', 'Preguntas frecuentes', 'Produce tu próxima cápsula con Aptio SCORM']);
    // El menú lleva a «Cómo funciona» por su ancla.
    expect(html).toContain('<section class="bg-ice" id="pasos"');
    expect(html).toContain('<th scope="row">Moodle 4.5</th><td>Con recomendaciones</td>');
    expect(html).not.toMatch(/Validado|Especificación verificada/);
  });

  it('CP-405 · la muestra de cada capacidad sale de su etiqueta y, si no dice nada, de su título', () => {
    expect(['Revisión', 'Personaje', 'Idiomas', 'Accesibilidad', 'Navegación', 'Entregas', 'Generación con IA', 'Languages'].map((e) => temaDeCapacidad(e, ''))).toEqual(['revision', 'personaje', 'idiomas', 'interaccion', 'navegacion', 'entrega', 'generacion', 'idiomas']);
    expect(temaDeCapacidad('Producto', 'Español e inglés')).toBe('idiomas');
    expect(temaDeCapacidad('Soporte', 'Te acompañamos')).toBeNull();
    const base = instantaneaDeEjemplo();
    const inst = { ...base, paginas: base.paginas.map((p) => ({ ...p, bloques: p.bloques.map((b) => (b.tipo === 'funcionalidades' ? { ...b, elementos: [{ ...b.elementos![0]!, datos: { etiqueta: 'Soporte', titulo: 'Te acompañamos', texto: 'x' } }] } : b)) })) } as Instantanea;
    expect(renderizarPagina(inst, '/', 'es', op)).toContain('<li class="sola">');
  });

  it('CP-406 · las imágenes propias llevan su hash, su tamaño y se guardan un año', () => {
    const html = inicio();
    for (const i of imagenes()) {
      expect(html).toContain(`src="/s/_imagenes/${i.archivo}" alt="" width="${i.ancho}" height="${i.alto}"`);
      expect(resolverPedido(`/_imagenes/${i.archivo}`)).toEqual({ tipo: 'imagen', archivo: i.archivo });
      expect(leerImagen(i.archivo)!.byteLength).toBeLessThan(60_000);
      expect(cabecerasSitio('imagen', leerImagen(i.archivo)!)).toMatchObject({ 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' });
    }
    expect(resolverPedido('/_imagenes/../x.webp')).toBeNull();
    expect(leerImagen('ana-00000000.webp')).toBeNull();
  });

  it('CP-407 · sin degradados ni sombras, y las preguntas abren de a una sin JavaScript', () => {
    expect(CSS_SITIO).not.toMatch(/gradient|box-shadow:0 /);
    expect(inicio()).toMatch(/<details name="b-\d+" open="">/);
    expect(inicio('en')).toContain('Isolate the source and place a personal lock');
  });
});
