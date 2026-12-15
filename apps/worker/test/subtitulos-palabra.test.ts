// HU-2008 (ADR-025) · CP-239 · Subtítulos con el tiempo de cada palabra contra PostgreSQL: LOTO narrado con Eleven v4
// (fal de prueba con tiempos por carácter) y el diccionario del cliente. El subtítulo sigue la voz palabra a palabra y
// muestra lo escrito; si los tiempos no coinciden con el texto, el plan B transcribe con Scribe v2; si tampoco se
// puede, se reparte por letras y la etapa lo dice.
import { calculadorSimulado, type ClienteFal, MODELO_SCRIBE_V2, type PalabraConTiempo, proveedorSimulado, sintetizarElevenV4, type Transcripcion } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { VOCES_APTIO } from '@aptio/schema/voz';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearEtapaBoca } from '../src/etapas/boca.js';
import { EJECUTORES } from '../src/etapas/index.js';
import { crearEtapaSubtitulos } from '../src/etapas/subtitulos.js';
import { crearEtapaVoz } from '../src/etapas/voz.js';
import { baseLista, escenario, etapaDe } from './apoyo-generacion.js';

const PASO = 0.05;

/** fal de la prueba: el texto con 50 ms por carácter en bloques de 5 (no siguen las palabras). Con `distinto`, los tiempos traen otro texto. */
function falDePrueba(distinto = false): ClienteFal {
  const textos: string[] = [];
  return {
    nombre: 'fal',
    async enviar(_e, input) {
      textos.push(String(input.text));
      return { requestId: `req-sub-${textos.length}-${Math.random().toString(36).slice(2, 8)}` };
    },
    async estado() { return 'COMPLETADA'; },
    async resultado(_e, id) {
      const texto = textos[Number(id.split('-')[2]) - 1]! + (distinto ? ' Gracias.' : '');
      const chars = [...texto];
      const timestamps = [];
      for (let i = 0; i < chars.length; i += 5) {
        const t = chars.slice(i, i + 5);
        timestamps.push({ characters: t, character_start_times_seconds: t.map((_, k) => (i + k) * PASO), character_end_times_seconds: t.map((_, k) => (i + k + 1) * PASO) });
      }
      return { audio: { url: 'data:audio/mpeg;base64,SUQz', content_type: 'audio/mpeg', file_name: 'output.mp3' }, timestamps };
    },
  };
}

describe.skipIf(!baseLista && !process.env.CI)('subtítulos con tiempo por palabra (HU-2008)', () => {
  const e = escenario('subpalabra');
  const almacen = new Map<string, Uint8Array>();
  const subir = async (clave: string, cuerpo: Uint8Array) => void almacen.set(clave, cuerpo);
  const leer = async (clave: string) => almacen.get(clave)!;
  const hasta4 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION!, PANTALLAS: EJECUTORES.PANTALLAS! };
  const ejecutores = (cliente: ClienteFal, transcribir?: (clave: string) => Promise<Transcripcion>) => ({
    ...hasta4,
    VOZ_ES: crearEtapaVoz({ sintetizar: (p) => sintetizarElevenV4(p, { cliente, intervaloMs: 0, descargar: async () => new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]) }), subir, esperaMs: 0 }),
    BOCA: crearEtapaBoca({ calcular: calculadorSimulado, leer }),
    SUBTITULOS: crearEtapaSubtitulos({ subir, ...(transcribir ? { transcribir } : {}) }),
  });
  /** El VTT de la pantalla 3 (la del caso LOTO). */
  const vttP03 = async (proyectoId: string) => {
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    const n = await prisma.narracion.findFirstOrThrow({ where: { cursoId: curso.id, pantallaId: 'p03', idioma: 'es' } });
    const r = await prisma.recurso.findUniqueOrThrow({ where: { id: n.subtituloRecursoId! } });
    const audio = await prisma.recurso.findUniqueOrThrow({ where: { id: n.audioRecursoId! } });
    return { vtt: new TextDecoder().decode(almacen.get(r.claveS3)), recurso: r, audio };
  };

  beforeAll(async () => {
    await e.crear();
    await prisma.pronunciacionTermino.create({ data: { clienteId: e.ids.clienteId, idioma: 'es', escrito: 'supervisora', pronunciado: 'super visora' } });
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', tipografias: { titulos: 'Inter', textos: 'Inter' },
        paleta: { primario: '#12355B', secundario: '#2E7D6B', acento: '#F2A900', fondo: '#FFFFFF', texto: '#1A1A1A' },
        voces: { es: { proveedor: 'eleven-v4', voz: VOCES_APTIO.principal.id, respaldo: VOCES_APTIO.respaldo.id, ultimoRecurso: VOCES_APTIO.ultimoRecurso.id, velocidad: 0.9 } },
      },
    });
  });
  afterAll(async () => {
    await prisma.peticionIA.deleteMany({ where: { organizacionId: e.ids.orgId } });
    await prisma.kitMarca.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await prisma.pronunciacionTermino.deleteMany({ where: { clienteId: e.ids.clienteId } });
    await e.borrar();
  });

  it('CP-239 · los subtítulos siguen la voz palabra a palabra y muestran la palabra escrita del diccionario', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    expect(await e.correr(generacionId, proveedorSimulado(), ejecutores(falDePrueba()))).toEqual({ estado: 'COMPLETADO' });
    const { vtt, recurso, audio } = await vttP03(proyectoId);
    const m = audio.metadatos as { texto: string; rangos: { desde: number; hasta: number; escrito: string }[] };
    expect(m.texto).toContain('super visora');
    expect(m.rangos).toEqual([{ desde: m.texto.indexOf('super visora'), hasta: m.texto.indexOf('super visora') + 12, escrito: 'supervisora' }]);
    expect(vtt).toContain('supervisora');
    expect(vtt).not.toContain('super visora');
    // La primera frase termina donde la voz dice el punto de «seguridad.» (50 ms por carácter del texto dicho).
    const fin = (m.texto.indexOf('seguridad.') + 'seguridad.'.length) * PASO * 1000;
    expect(vtt).toMatch(new RegExp(`^WEBVTT\\n\\n1\\n00:00:00\\.000 --> 00:00:0${Math.floor(fin / 1000)}\\.${String(Math.round(fin % 1000)).padStart(3, '0')}\\nSoy Ana, supervisora de seguridad\\.\\n`));
    expect(recurso.metadatos).toEqual({ tiempos: 'voz' });
    expect((await etapaDe(generacionId, 'SUBTITULOS')).detalle).toMatchObject({ texto: expect.stringMatching(/ · \d+ palabra a palabra con la voz$/) });
    expect(await prisma.peticionIA.count({ where: { proyectoId, etapa: 'subtitulos' } })).toBe(0);
  });

  it('CP-239 · si el texto de los tiempos no coincide, el plan B transcribe con Scribe v2 y se registra la petición', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    const pedidas: string[] = [];
    // Scribe de la prueba: devuelve las palabras de lo que se dijo, con 100 ms cada una.
    const transcribir = async (clave: string): Promise<Transcripcion> => {
      pedidas.push(clave);
      const a = await prisma.recurso.findFirstOrThrow({ where: { claveS3: clave } });
      const palabras: PalabraConTiempo[] = String((a.metadatos as { texto: string }).texto).split(/\s+/).map((w, i) => ({ palabra: w.toLowerCase(), inicio: i * 0.1, fin: i * 0.1 + 0.08 }));
      return { palabras, requestId: `scribe-${pedidas.length}-${Math.random().toString(36).slice(2, 6)}`, endpoint: MODELO_SCRIBE_V2, entrada: { audio_url: 'firmada', language_code: 'spa' } };
    };
    expect(await e.correr(generacionId, proveedorSimulado(), ejecutores(falDePrueba(true), transcribir))).toEqual({ estado: 'COMPLETADO' });
    const { vtt, recurso } = await vttP03(proyectoId);
    expect(recurso.metadatos).toEqual({ tiempos: 'transcripcion' });
    // El guion se respeta (mayúsculas y la palabra escrita), con los tiempos de la transcripción.
    // Seis palabras dichas de 100 ms: la frase dura 0,58 s y se alarga hasta donde empieza la siguiente.
    expect(vtt).toContain('1\n00:00:00.000 --> 00:00:00.600\nSoy Ana, supervisora de seguridad.\n');
    const peticiones = await prisma.peticionIA.findMany({ where: { proyectoId, etapa: 'subtitulos' } });
    expect(peticiones).toHaveLength(pedidas.length);
    expect(peticiones[0]).toMatchObject({ plataforma: 'fal', endpoint: MODELO_SCRIBE_V2, estado: 'COMPLETADA' });
    expect((await etapaDe(generacionId, 'SUBTITULOS')).detalle).toMatchObject({ texto: expect.stringMatching(/ · \d+ con la transcripción del audio$/) });
  });

  it('CP-239 · si tampoco hay transcripción, se reparten por letras y la etapa lo dice', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    expect(await e.correr(generacionId, proveedorSimulado(), ejecutores(falDePrueba(true)))).toEqual({ estado: 'COMPLETADO' });
    const { vtt, recurso } = await vttP03(proyectoId);
    expect(recurso.metadatos).toEqual({ tiempos: 'letras' });
    expect(vtt).toContain('Soy Ana, supervisora de seguridad.');
    expect((await etapaDe(generacionId, 'SUBTITULOS')).detalle).toMatchObject({ texto: '30 narraciones con subtítulos sincronizados · WebVTT en español' });
  });
});
