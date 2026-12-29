/**
 * HU-2021 · Muestras del producto dibujadas en HTML (no son imágenes de pantalla): el reproductor del curso en la
 * portada y una por capacidad. La capacidad es administrable, así que su muestra se elige por el tema de su etiqueta y,
 * si no dice nada, de su título; una capacidad de otro tema sale sin muestra, a todo el ancho. Son decorativas para el
 * lector de pantalla: lo que cuentan ya está en el texto de al lado o en el pie de la figura.
 */
import { createElement as h, type ReactNode } from 'react';
import { CARPETA_IMAGENES, imagen, type ImagenSitio } from './imagenes.js';
import { type Idioma, MUESTRAS, SUBTITULOS_MUESTRA, TEXTOS } from './textos.js';

export interface OpcionesMuestra { base: string; idioma: Idioma }

const TEMAS = [
  ['idiomas', /idioma|language|ingles|english/],
  ['personaje', /personaje|\bvoz\b|character|voice/],
  ['navegacion', /navega|navigat/],
  ['revision', /revis|review/],
  ['interaccion', /interacc|interact|accesib|accessib/],
  ['entrega', /entrega|deliver|scorm|paquete|package/],
  ['generacion', /genera|\bia\b|\bai\b/],
] as const;
export type TemaMuestra = (typeof TEMAS)[number][0];

export function temaDeCapacidad(etiqueta: string, titulo: string): TemaMuestra | null {
  for (const t of [etiqueta, titulo]) {
    const limpio = t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const tema = TEMAS.find(([, re]) => re.test(limpio));
    if (tema) return tema[0];
  }
  return null;
}

const trazo = (d: string, clase = 'ico') => h('svg', { className: clase, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d }));
export const CHECK = trazo('M4 12.5 9 17.5 20 6.5');
const FLECHA = trazo('M5 12h12M13 7l5 5-5 5');

/** Una imagen fija. La de la portada se pide enseguida; las demás, al acercarse. */
function Imagen({ clave, alt, o, clase, diferida = true }: { clave: ImagenSitio['clave']; alt: string; o: OpcionesMuestra; clase: string; diferida?: boolean }) {
  const i = imagen(clave);
  return h('img', { className: clase, src: `${o.base}/${CARPETA_IMAGENES}/${i.archivo}`, alt, width: i.ancho, height: i.alto, ...(diferida ? { loading: 'lazy' } : {}), decoding: 'async' });
}

const Onda = () => h('span', { className: 'onda' }, [6, 11, 14, 8, 12, 5, 10, 13, 7].map((alto, k) => h('i', { key: k, style: { height: alto } })));

function Temario({ idioma }: { idioma: Idioma }) {
  const M = MUESTRAS[idioma];
  return h('div', { className: 'temario' }, h('b', null, M.temario),
    M.pantallas.map((p, k) => h('span', { key: p, className: k < 2 ? 'hecha' : k === 2 ? 'activa' : undefined }, h('i', null, String(k + 1).padStart(2, '0')), p)));
}
const Avance = ({ idioma }: { idioma: Idioma }) => h('div', { className: 'repro-pie' },
  h('span', { className: 'avance' }, Array.from({ length: 8 }, (_, k) => h('i', { key: k, className: k < 2 ? 'hecho' : k === 2 ? 'actual' : undefined }))),
  h('span', { className: 'mono' }, '03 / 08'), h('span', { className: 'btn-mini' }, MUESTRAS[idioma].siguiente, FLECHA));

/** La captura de la portada: el reproductor con su temario, la pantalla, la pista de voz, el subtítulo y el avance. */
export function MuestraPortada(o: OpcionesMuestra): ReactNode {
  const C = TEXTOS[o.idioma].HERO.captura;
  const M = MUESTRAS[o.idioma];
  return h('figure', { className: 'shot' },
    h('div', { className: 'captura destacada', 'aria-hidden': 'true' },
      h('div', { className: 'cap-barra' }, h('span', null, C.archivo), h('span', { className: 'chip marca' }, C.formato)),
      h('div', { className: 'repro' }, h(Temario, { idioma: o.idioma }),
        h('div', { className: 'lienzo' },
          h('div', { className: 'escena' }, h(Imagen, { clave: 'ana', alt: '', o, clase: 'personaje', diferida: false })),
          h('div', null,
            h('b', { className: 'cap-titulo' }, C.titulo), h('p', { className: 'cap-texto' }, C.texto),
            h('div', { className: 'opcion correcta' }, h('span', null, M.opcionBien), h('span', { className: 'chip ok' }, CHECK, M.correcto)),
            h('div', { className: 'opcion' }, h('span', null, M.opcionOtra)),
            h('div', { className: 'pista' }, h('span', { className: 'mono' }, '01:42'), h(Onda), h('span', { className: 'mono' }, C.etiqueta))))),
      h('p', { className: 'subs' }, C.subtitulo),
      h(Avance, { idioma: o.idioma })),
    h('figcaption', null, C.pie));
}

function Filas({ idioma, estados }: { idioma: Idioma; estados: boolean }) {
  const M = MUESTRAS[idioma];
  return h('div', { className: 'lista-fina' }, M.filas.map(([nombre, tiempo], k) => h('div', { key: nombre, className: k === 1 ? 'activa' : undefined },
    h('span', { className: 'mono' }, String(k + 1).padStart(2, '0')), h('b', null, nombre),
    estados ? h('span', { className: `chip ${k === 0 ? 'ok' : 'marca'}` }, k === 0 ? M.aprobado : M.revisar) : h('span', { className: 'mono' }, tiempo))));
}

export function Muestra({ tema, ...o }: OpcionesMuestra & { tema: TemaMuestra }): ReactNode {
  const M = MUESTRAS[o.idioma];
  const caja = (clase: string, ...hijos: ReactNode[]) => h('div', { className: clase, 'aria-hidden': 'true' }, ...hijos);
  const ilustracion = h('div', null, h(Imagen, { clave: 'ilustracion', alt: '', o, clase: 'ilustracion' }), h('p', { className: 'pie-figura' }, M.ilustracion));
  switch (tema) {
    case 'generacion':
      return caja('captura relleno',
        h('div', { className: 'flujo' }, h('div', { className: 'hoja' }, ['t', '', '', 'c', '', 'c'].map((x, k) => h('i', { key: k, className: x || undefined }))), FLECHA, ilustracion),
        h(Filas, { idioma: o.idioma, estados: false }));
    case 'revision':
      return caja('captura relleno', ilustracion, h(Filas, { idioma: o.idioma, estados: true }));
    case 'personaje':
      return caja('captura destacada',
        h('div', { className: 'cap-barra' }, h('span', null, `${M.pantallaN} · ${M.narracion}`), h('span', { className: 'chip ok' }, M.sincronizado)),
        h('div', { className: 'lienzo relleno' },
          h('div', { className: 'escena cuadrada' }, h(Imagen, { clave: 'ana', alt: '', o, clase: 'personaje' })),
          h('div', null, h('b', { className: 'rot' }, M.subtituloEnPantalla), h('p', null, M.cita),
            h('div', { className: 'pista' }, h('span', { className: 'bocas' }, ['A', 'E', 'F', 'X'].map((b) => h('i', { key: b, className: b === 'E' ? 'on' : undefined }, b))), h(Onda), h('span', { className: 'mono' }, 'ES · EN')))));
    case 'navegacion':
      return caja('captura', h('div', { className: 'repro ancha' }, h(Temario, { idioma: o.idioma }), h('div', { className: 'mapa' }, M.pantallas.map((p, k) => h('i', { key: p, className: k < 2 ? 'hecho' : k === 2 ? 'actual' : undefined }, k + 1)))), h(Avance, { idioma: o.idioma }));
    case 'interaccion':
      return caja('captura relleno sutil', h('b', { className: 'rot azul' }, `${M.ejercicio} · ${M.pantallaN}`), h('p', { className: 'cap-titulo' }, M.pregunta),
        h('div', { className: 'dos' },
          h('div', { className: 'opcion' }, h('span', null, h('b', { className: 'rot' }, M.opcionA), M.textoA)),
          h('div', { className: 'opcion correcta' }, h('span', null, h('b', { className: 'rot' }, M.opcionB), M.textoB))));
    case 'idiomas':
      return caja('captura', h('div', { className: 'tabla-idiomas' },
        h('b', null, M.tiempo), h('b', null, M.espanol), h('b', null, M.ingles),
        SUBTITULOS_MUESTRA.flatMap(([t, es, en]) => [h('span', { key: t, className: 'mono' }, t), h('span', { key: `${t}es` }, es), h('span', { key: `${t}en`, className: 'en' }, en)])));
    case 'entrega':
      return caja('paquete', h('div', { className: 'cab' }, h('span', { className: 'mono' }, TEXTOS[o.idioma].HERO.captura.archivo), h('span', { className: 'chip ok' }, M.aprobado)),
        h('div', { className: 'datos' }, [[M.manifiesto, 'imsmanifest.xml'], [M.formatos, 'SCORM 1.2 / HTML'], [M.idiomas, 'ES / EN']].map(([k, v]) => h('div', { key: k }, h('b', null, k), h('span', { className: 'mono' }, v)))));
  }
}
