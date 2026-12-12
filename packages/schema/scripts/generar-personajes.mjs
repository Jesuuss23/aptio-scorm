// HU-1826 (ADR-024) · Genera los 4 personajes base del catálogo desde la plantilla técnica de Ana
// (docs/diseno/personaje/plantilla-ana.svg): mismas capas, bocas y esqueleto, con otra piel, otro peinado o tocado y
// dos estilos (plano e ilustrado). Escribe src/personajes-base.generado.ts y docs/diseno/personaje/catalogo/*.svg.
// Es arte provisional hasta que el equipo gráfico entregue el definitivo con las mismas capas (SUP-407).
// Uso: node scripts/generar-personajes.mjs   ·   --comprobar falla si los archivos no están al día.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(raiz, '../../docs/diseno/personaje');
const plantilla = readFileSync(join(docs, 'plantilla-ana.svg'), 'utf8');

const PIEL_ANA = '#C68B62';
const CASCO = /<g id="casco">.*?<\/g>/;
const CARA = /<circle id="cara" cx="36" cy="38" r="17" fill="#C68B62"\/>/;
const CONTORNO = 'stroke="#102033" stroke-width="1.2"';

/** Lo que cambia en cada personaje: piel, lo que lleva en la cabeza (detrás y delante de la cara) y el estilo. */
export const DEFINICIONES = [
  { id: 'ana', nombre: 'Ana', estilo: 'plano', piel: PIEL_ANA, papel: 'Supervisora de seguridad, con casco', detras: '', delante: null },
  {
    id: 'luis', nombre: 'Luis', estilo: 'plano', piel: '#8D5A3B', papel: 'Compañero de trabajo, con cabello corto',
    detras: '', delante: '<g id="cabello"><path d="M19 34a17 16 0 0 1 34 0q-4-5-9-5q-4 3-11 1q-7 0-14 4z" fill="#1E140E"/></g>',
  },
  {
    id: 'rosa', nombre: 'Rosa', estilo: 'ilustrado', piel: '#E0AC85', papel: 'Facilitadora, con cabello largo',
    detras: '<g id="cabello"><path d="M16 38a20 20 0 0 1 40 0v20q-3 3-7 1v-17h-26v17q-4 2-7-1z" fill="#3B2417" stroke="#102033" stroke-width="1.2"/></g>',
    delante: '<g id="flequillo"><path d="M19 34a17 16 0 0 1 34 0q-8-7-17-4q-9-3-17 4z" fill="#3B2417"/></g>',
  },
  {
    id: 'mateo', nombre: 'Mateo', estilo: 'ilustrado', piel: '#A86B4A', papel: 'Técnico de campo, con gorra del color de acento',
    detras: '',
    delante: '<g id="gorra"><path d="M19 30a17 15 0 0 1 34 0z" fill="#FE0000" stroke="#102033" stroke-width="1.2"/><path d="M36 29h22q2 0 1 2l-1 1h-22z" fill="#FE0000" stroke="#102033" stroke-width="1.2"/></g>',
  },
];

/** El SVG de un personaje base. */
export function svgPersonaje(d) {
  let svg = plantilla
    .replace('id="ana"', `id="${d.id}"`)
    .replace(/<title>.*?<\/title>/, `<title>${d.nombre} · personaje base ${d.estilo} de Aptio (provisional, mismas capas que Ana)</title>`)
    .replaceAll(PIEL_ANA, d.piel);
  if (d.delante !== null) svg = svg.replace(CASCO, d.delante);
  const cara = `<circle id="cara" cx="36" cy="38" r="17" fill="${d.piel}"${d.estilo === 'ilustrado' ? ` ${CONTORNO}` : ''}/>`;
  // El estilo ilustrado suma contorno al cuerpo y a la cara, y mejillas.
  const mejillas = d.estilo === 'ilustrado' ? '<g id="mejillas"><circle cx="27" cy="42" r="2.6" fill="#D9776A" opacity=".55"/><circle cx="45" cy="42" r="2.6" fill="#D9776A" opacity=".55"/></g>' : '';
  svg = svg.replace(new RegExp(CARA.source.replace(PIEL_ANA, d.piel)), `${d.detras}${cara}${mejillas}`);
  if (d.estilo === 'ilustrado') svg = svg.replaceAll('rx="12" fill="#0000FE"/>', `rx="12" fill="#0000FE" ${CONTORNO}/>`);
  return svg;
}

function archivoTs() {
  const lineas = DEFINICIONES.map((d) => `  ${d.id}: ${JSON.stringify(svgPersonaje(d))},`);
  return [
    '/* Archivo generado con `node packages/schema/scripts/generar-personajes.mjs` desde docs/diseno/personaje/plantilla-ana.svg. No editar a mano. */',
    '/** HU-1826 · El SVG de cada personaje base del catálogo, por id. */',
    'export const SVG_PERSONAJE_BASE: Record<string, string> = {',
    ...lineas,
    '};',
    '',
  ].join('\n');
}

const archivos = () => [
  [join(raiz, 'src/personajes-base.generado.ts'), archivoTs()],
  ...DEFINICIONES.map((d) => [join(docs, 'catalogo', `${d.id}.svg`), svgPersonaje(d)]),
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const comprobar = process.argv.includes('--comprobar');
  let viejos = 0;
  for (const [ruta, contenido] of archivos()) {
    let actual = '';
    try { actual = readFileSync(ruta, 'utf8'); } catch { /* no existe */ }
    if (actual === contenido) continue;
    if (comprobar) { console.error(`Desactualizado: ${ruta}`); viejos++; continue; }
    mkdirSync(dirname(ruta), { recursive: true });
    writeFileSync(ruta, contenido);
    console.log(`Escrito: ${ruta}`);
  }
  process.exit(viejos ? 1 : 0);
}
