// HU-0406 · Etapa 4 «Pantallas con el kit» (IA-15 v3): disposición del kit y campos por pantalla, convertidos a bloques
// del curso sin HTML; las pantallas listas se ven mientras la etapa corre (CP-043) y el curso armado valida (CP-042).
import { type CursoDoc, observacionesRegla } from '@aptio/schema/revision';
import { type ProveedorTexto, proveedorSimulado } from '@aptio/ai';
import { prisma } from '@aptio/db';
import { esCursoValido } from '@aptio/schema';
import { ETAPAS, type PantallaCompuesta, type PantallasCurso, repeticionesSeguidas } from '@aptio/schema/generacion';
import { DISPOSICIONES } from '@aptio/schema/marca';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EJECUTORES } from '../src/etapas/index.js';
import { composicionDePuntos } from '../src/etapas/ilustraciones.js';
import { bloquesDe, pedidosDeExploracion, revisarPantalla, textoPantallas, tituloDelCurso } from '../src/etapas/pantallas.js';
import { baseLista, comoReal, conteo, escenario, etapaDe, leerCaso } from './apoyo-generacion.js';

type Salida = Omit<PantallaCompuesta, 'id' | 'orden' | 'capsulaId' | 'titulo'> & { pantallaId: string; actividad?: { tipo: string } };
const SALIDAS = leerCaso('04-IA-15-pantallas.json') as Salida[];
const CURSO = leerCaso('../curso-esperado-es.json') as { modulos: { capsulas: { pantallas: { id: string; bloques: { tipo: string }[] }[] }[] }[] };
const salida = (id: string) => SALIDAS.find((s) => s.pantallaId === id)!;
const referencia = (id: string) => CURSO.modulos[0]!.capsulas[0]!.pantallas.find((p) => p.id === id)!;
const TODAS = [...DISPOSICIONES];

describe('reglas de la etapa 4', () => {
  it('QA 2026-12-31 · el título del curso no es el nombre interno del proyecto («V5»): con un solo módulo va el suyo', () => {
    const modulo = { titulo: { es: 'Bloqueo y etiquetado de energías peligrosas' } };
    expect(tituloDelCurso('V5', [modulo])).toBe('Bloqueo y etiquetado de energías peligrosas');
    expect(tituloDelCurso('Inducción de seguridad 2027', [modulo])).toBe('Inducción de seguridad 2027');
    expect(tituloDelCurso('V5', [modulo, modulo])).toBe('V5');
    expect(tituloDelCurso('V5', [{ titulo: { es: 'LOTO' } }])).toBe('V5');
  });

  it('convierte los campos de IA-15 en los mismos bloques de texto que el curso de referencia LOTO', () => {
    const origen = { tipo: 'ia' as const, revisado: false };
    for (const id of SALIDAS.map((x) => x.pantallaId)) {
      const s = salida(id);
      const textos = (b: Record<string, unknown>[]) => b.filter((x) => x.tipo === 'texto').map((x) => ({ ...x, origen }));
      expect(textos(bloquesDe({ ...s, id }, origen, { personajeRecursoId: null, videoRecursoId: null }))).toEqual(textos(referencia(id).bloques));
    }
    // El personaje es un bloque propio, solo si el kit tiene uno.
    const p04 = salida('p04');
    expect(bloquesDe({ ...p04, id: 'p04' }, { tipo: 'ia', revisado: false }, { personajeRecursoId: 'svg-ana', videoRecursoId: null }).at(-1))
      .toEqual({ id: 'p04-personaje', tipo: 'personaje', recursoId: 'svg-ana', pose: 'advirtiendo', lado: 'derecha' });
    expect(bloquesDe({ ...p04, id: 'p04' }, { tipo: 'ia', revisado: false }, { personajeRecursoId: null, videoRecursoId: null }).some((b) => b.tipo === 'personaje')).toBe(false);
  });

  it('CP-418 · la exploración siempre pide su escena y el dibujo recibe dónde va cada punto (SUP-485)', () => {
    const principal = { id: 'p04-faja3', uso: 'principal' as const, descripcion: 'La faja 3' };
    const icono = { id: 'p04-icono', uso: 'icono' as const, descripcion: 'Un candado' };
    // El caso del curso V5: la IA la llamó «principal» y la actividad quedó sin imagen.
    expect(pedidosDeExploracion('p04', [icono, principal])).toEqual([icono, { ...principal, id: 'p04-escena', uso: 'escena' }]);
    expect(pedidosDeExploracion('p04', [principal, { ...icono, uso: 'escena' }])).toEqual([principal, { ...icono, id: 'p04-escena', uso: 'escena' }]);
    expect(pedidosDeExploracion('p04', [], { alt: { es: 'Faja con motor' } })).toEqual([{ id: 'p04-escena', uso: 'escena', descripcion: 'Faja con motor' }]);
    const puntos = [{ x: 82, y: 62, titulo: { es: 'Motor' } }, { x: 18, y: 28, titulo: { es: 'Tolva' } }];
    const texto = composicionDePuntos({ actividad: { tipo: 'INT-06', consigna: '', interaccion: { datos: { puntos } } } } as never);
    expect(texto).toContain('"Motor" centered at 82% from the left and 62% from the top; "Tolva" centered at 18%');
    expect(composicionDePuntos({ actividad: { tipo: 'INT-05', consigna: '' } })).toBe('');
  });

  it('acepta las 30 pantallas LOTO y rechaza otra pantalla, la disposición sin actividad o fuera del kit y tres iguales seguidas', () => {
    const storyboard = (leerCaso('03-IA-05-storyboard.json') as { pantallas: { id: string; actividad?: { tipo: string; consigna: string } }[] }).pantallas;
    for (const p of storyboard) expect(revisarPantalla({ pantalla: p, permitidas: TODAS, vecinas: [] })(salida(p.id))).toEqual([]);

    const p08 = storyboard.find((p) => p.id === 'p08')!;
    const mala = { ...salida('p08'), pantallaId: 'p09', disposicion: 'memoria', fondo: 'primario' };
    expect(revisarPantalla({ pantalla: p08, permitidas: TODAS, vecinas: [] })(mala)).toEqual([
      'pantallaId debe ser "p08"',
      'La pantalla no tiene actividad en el guion: no uses la disposición memoria',
      'El fondo primario es solo para portada, sección y cierre',
    ]);
    expect(revisarPantalla({ pantalla: p08, permitidas: ['portada', 'lista'], vecinas: ['idea', 'idea'] })(salida('p08'))).toEqual([
      'La disposición idea no está en el kit: usa una de portada, lista',
      'Las dos pantallas anteriores ya usan idea: elige otra disposición',
    ]);
    const p10 = storyboard.find((p) => p.id === 'p10')!;
    expect(revisarPantalla({ pantalla: p10, permitidas: TODAS, vecinas: [] })({ ...salida('p10'), disposicion: 'quiz', actividad: { tipo: 'INT-05' } })).toEqual([
      'La actividad INT-02 del guion va con la disposición clasificar',
      'actividad.tipo debe ser INT-02, la del guion',
    ]);
    const p22 = storyboard.find((p) => p.id === 'p22')!;
    expect(revisarPantalla({ pantalla: p22, permitidas: TODAS, vecinas: [] })({ ...salida('p22'), campos: { ...salida('p22').campos, correcta: 3 } }))
      .toEqual(['correcta (3) no es una opción de la pantalla']);
  });

  it('marca los tramos de tres o más disposiciones iguales seguidas', () => {
    const lista = ['lista', 'lista', 'idea', 'lista', 'lista', 'lista', 'lista'].map((d, i) => ({ id: `p0${i + 1}`, disposicion: d as 'lista' }));
    expect(repeticionesSeguidas(lista)).toEqual([{ ids: ['p04', 'p05', 'p06', 'p07'], disposicion: 'lista' }]);
    expect(repeticionesSeguidas(SALIDAS.map((s) => ({ id: s.pantallaId, disposicion: s.disposicion })))).toEqual([]);
    expect(textoPantallas(12, 30, false)).toBe('12 de 30 pantallas listas');
    expect(textoPantallas(30, 30, true)).toBe('30 pantallas armadas con el kit · curso validado');
    expect(textoPantallas(30, 30, true, 1)).toBe('30 pantallas armadas con el kit · 1 actividad con sus datos · curso validado');
  });
});

describe.skipIf(!baseLista && !process.env.CI)('etapa 4 en el generador', () => {
  const e = escenario('pantallas');
  beforeAll(e.crear);
  afterAll(e.borrar);
  const hasta3 = { RESUMEN_MATERIAL: EJECUTORES.RESUMEN_MATERIAL!, OBJETIVOS_ESTRUCTURA: EJECUTORES.OBJETIVOS_ESTRUCTURA!, STORYBOARD_GUION: EJECUTORES.STORYBOARD_GUION! };
  const hasta4 = { ...hasta3, PANTALLAS: EJECUTORES.PANTALLAS! };

  /** Etapas 1 a 3 en modo simulado; la generación queda lista para correr la etapa 4 con otro proveedor. */
  async function conGuion() {
    const preparado = await e.preparar();
    expect(await e.correr(preparado.generacionId, proveedorSimulado(), hasta3)).toEqual({ estado: 'COMPLETADO' });
    await prisma.generacion.update({ where: { id: preparado.generacionId }, data: { estado: 'EN_COLA' } });
    return preparado;
  }

  it('CP-042 · en modo simulado las 30 pantallas tienen disposición válida y el curso armado valida', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    expect(await e.correr(generacionId, proveedorSimulado(), hasta4)).toEqual({ estado: 'COMPLETADO' });
    const etapa = await etapaDe(generacionId, 'PANTALLAS');
    const { texto, datos } = etapa.detalle as unknown as { texto: string; datos: PantallasCurso };
    expect(texto).toBe('30 pantallas armadas con el kit · 9 actividades con sus datos · curso validado');
    expect(datos.pantallas.map((p) => p.id)).toEqual(SALIDAS.map((s) => s.pantallaId));
    expect(datos.pantallas.every((p) => (DISPOSICIONES as readonly string[]).includes(p.disposicion))).toBe(true);
    expect(Object.keys(datos.modelos)).toHaveLength(18);
    // Sin kit: estilo base y ningún personaje inventado.
    expect(datos.advertencias).toEqual(['El cliente no tiene kit: las pantallas usan los colores y modelos del estilo base']);
    expect(datos.pantallas.some((p) => p.personaje)).toBe(false);
    expect(datos.pantallas.find((p) => p.id === 'p10')).toMatchObject({ disposicion: 'clasificar', actividad: { tipo: 'INT-02' } });

    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(datos.curso).toEqual({ id: curso.id, version: 1 });
    expect(esCursoValido(curso.documento)).toBe(true);
    const doc = curso.documento as { modulos: { capsulas: { pantallas: { id: string; tipo: string; plantilla: string; estado: string; bloques: { id: string; origen?: unknown }[]; narracion?: { porIdioma: { es: { estado: string } } } }[] }[] }[] };
    const pantallas = doc.modulos[0]!.capsulas[0]!.pantallas;
    expect(pantallas).toHaveLength(30);
    expect(pantallas.every((p) => p.estado === 'propuesta-ia' && p.narracion?.porIdioma.es.estado === 'pendiente')).toBe(true);
    expect(pantallas.find((p) => p.id === 'p06')).toMatchObject({ tipo: 'contenido', plantilla: 'base-lista' });
    // El texto del documento del cliente guarda su archivo y página.
    expect(pantallas.find((p) => p.id === 'p06')!.bloques[0]!.origen).toMatchObject({ tipo: 'documento', paginas: [13], revisado: false });
    expect(await prisma.cursoVersion.count({ where: { cursoId: curso.id } })).toBe(1);
    // HU-0501: las observaciones por reglas quedan guardadas con el curso.
    const reglas = observacionesRegla(curso.documento as unknown as CursoDoc);
    expect(await prisma.observacion.count({ where: { cursoId: curso.id, origen: 'regla' } })).toBe(reglas.length);
  });

  // ADR-033 · CP-374 · El personaje dice la narración y después la información adicional del guion.
  it('CP-374 · con la información adicional pedida, el curso la narra después de la narración de la pantalla', async () => {
    const { generacionId, proyectoId } = await e.preparar(undefined, { pantallas: 30, publico: 'Operarios de planta', porcentajeActividades: 40, informacionAdicional: true });
    expect(await e.correr(generacionId, proveedorSimulado(), hasta4)).toEqual({ estado: 'COMPLETADO' });
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(esCursoValido(curso.documento)).toBe(true);
    const pantallas = (curso.documento as unknown as { modulos: { capsulas: { pantallas: { id: string; narracion?: { texto: { es: string } } }[] }[] }[] }).modulos[0]!.capsulas[0]!.pantallas;
    expect(pantallas.find((p) => p.id === 'p08')!.narracion!.texto.es).toBe('Después de apagar puede quedar energía residual: presión, carga o un resorte tenso. Esa energía se libera o se bloquea antes de intervenir: se purga, se descarga, se baja o se calza.');
    // Una pantalla sin información adicional dice solo su narración.
    expect(pantallas.find((p) => p.id === 'p05')!.narracion!.texto.es).toBe('Es cualquier energía que puede mover, calentar o liberar algo de forma inesperada.');
  });

  it('HU-0604 · Generar de nuevo conserva los retoques: extras siempre y ajustes si la disposición sigue igual', async () => {
    const { generacionId, proyectoId } = await e.preparar();
    expect(await e.correr(generacionId, proveedorSimulado(), hasta4)).toEqual({ estado: 'COMPLETADO' });
    type Pd = { id: string; disposicion: string; ajustes?: object; extras?: object[] };
    const pantallasDe = (d: unknown) => (d as { modulos: { capsulas: { pantallas: Pd[] }[] }[] }).modulos[0]!.capsulas[0]!.pantallas;
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    const doc = structuredClone(curso.documento) as object;
    const extras = [{ id: 'p05-boton', tipo: 'boton', texto: { es: 'Ver ejemplo' }, x: 70, y: 80, ancho: 20, alClic: 'retroalimentacion' }];
    const p05 = pantallasDe(doc).find((p) => p.id === 'p05')!;
    Object.assign(p05, { ajustes: { 'p05-texto': { desplazamiento: { x: 12.5, y: -3, dispositivo: 'todos' } }, 'p05-boton': { color: 'acento' }, 'ya-no-existe': { escala: 2 } }, extras });
    // p06 se retocó con otra disposición: al volver la del generador, sus ajustes se reinician y el extra queda.
    const p06 = pantallasDe(doc).find((p) => p.id === 'p06')!;
    Object.assign(p06, { disposicion: 'idea', ajustes: { 'p06-titulo': { color: 'acento' } }, extras: [{ ...extras[0], id: 'p06-boton' }] });
    await prisma.curso.update({ where: { id: curso.id }, data: { documento: doc } });

    const otra = await prisma.generacion.create({
      data: { organizacionId: e.ids.orgId, proyectoId, iniciadoPorId: e.ids.usuarioId, parametros: { pantallas: 30, publico: 'Operarios de planta', porcentajeActividades: 40 }, etapas: { create: ETAPAS.map((etapa, i) => ({ etapa, orden: i + 1 })) } },
    });
    expect(await e.correr(otra.id, proveedorSimulado(), hasta4)).toEqual({ estado: 'COMPLETADO' });
    const nuevo = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(nuevo.version).toBe(curso.version + 1);
    expect(esCursoValido(nuevo.documento)).toBe(true);
    const n05 = pantallasDe(nuevo.documento).find((p) => p.id === 'p05')!;
    expect(n05.ajustes).toEqual({ 'p05-texto': { desplazamiento: { x: 12.5, y: -3, dispositivo: 'todos' } }, 'p05-boton': { color: 'acento' } });
    expect(n05.extras).toEqual(extras);
    const n06 = pantallasDe(nuevo.documento).find((p) => p.id === 'p06')!;
    expect(n06.disposicion).toBe('lista');
    expect(n06.ajustes).toBeUndefined();
    expect(n06.extras).toEqual([{ ...extras[0], id: 'p06-boton' }]);
    expect(pantallasDe(nuevo.documento).filter((p) => p.ajustes || p.extras).map((p) => p.id)).toEqual(['p05', 'p06']);
  });

  it('CP-043 · cada pantalla lista se guarda mientras la etapa corre; con proveedor real se reintenta la que rompe una regla', async () => {
    const { generacionId, proyectoId } = await conGuion();
    // El cliente tiene kit con personaje y el proyecto, un video: aparecen el personaje y el bloque de video.
    const svg = await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, clienteId: e.ids.clienteId, tipo: 'SVG', origen: 'SUBIDO', claveS3: `k/${generacionId}`, mime: 'image/svg+xml', bytes: 1, hash: 'x', nombre: 'ana.svg' } });
    await prisma.kitMarca.create({
      data: {
        clienteId: e.ids.clienteId, estilo: 'Industrial', paleta: { primario: '#0F2A44', secundario: '#1F7A5C', acento: '#F2A900', fondo: '#F5F7FA', texto: '#102033' },
        tipografias: { titulos: 'Archivo', textos: 'Source Sans 3' }, voces: { es: { proveedor: 'google', voz: 'es-US-Neural2-A', velocidad: 1 } },
        personaje: { recursoId: svg.id, nombre: 'Ana', poses: ['explicando', 'advirtiendo', 'celebrando'] },
      },
    });
    const video = await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, proyectoId, tipo: 'VIDEO', origen: 'CLIENTE', claveS3: `v/${generacionId}`, mime: 'video/mp4', bytes: 1, hash: 'x', nombre: 'procedimiento.mp4' } });
    await prisma.materialFuente.create({ data: { proyectoId, tipo: 'VIDEO', recursoId: video.id, estado: 'listo' } });

    const vistas: number[] = [];
    // Las pantallas se piden en paralelo: las lecturas van en cadena para que se anoten en el orden en que se hicieron.
    let lecturas = Promise.resolve();
    const base = comoReal({}, async (tarea) => {
      if (tarea !== 'IA-15') return;
      lecturas = lecturas.then(async () => {
        const d = (await etapaDe(generacionId, 'PANTALLAS')).detalle as { datos?: PantallasCurso } | null;
        vistas.push(d?.datos?.pantallas.length ?? -1);
      });
      await lecturas;
    });
    let forzada = false;
    const proveedor: ProveedorTexto = {
      ...base,
      async completar(x) {
        const r = await base.completar(x);
        if (x.tarea === 'IA-15' && !forzada && x.mensajes[0]!.texto.includes('pantallaId = "p08"')) {
          forzada = true;
          return { ...r, texto: r.texto.replace('"fondo":"fondo"', '"fondo":"primario"') };
        }
        return r;
      },
    };
    expect(await e.correr(generacionId, proveedor, hasta4)).toEqual({ estado: 'COMPLETADO' });

    // Antes de terminar ya había pantallas guardadas, y su número solo crece.
    expect(vistas.some((n) => n > 0 && n < 30)).toBe(true);
    expect(vistas).toEqual([...vistas].sort((a, b) => a - b));
    const p08 = base.llamadas.filter((l) => l.tarea === 'IA-15' && l.mensajes[0]!.texto.includes('pantallaId = "p08"'));
    expect(p08).toHaveLength(2);
    expect(p08[1]!.mensajes.at(-1)!.texto).toContain('El fondo primario es solo para portada, sección y cierre');
    const pedido = p08[0]!.mensajes[0]!.texto;
    expect(pedido).toContain('Personaje del kit: Ana (poses: explicando, advirtiendo, celebrando)');
    expect(pedido).toContain('<material_cliente archivo="guion de la etapa 3">');
    expect(pedido).toMatch(/Disposiciones permitidas por el kit Minera Andina: portada, .*video/);

    const { datos } = (await etapaDe(generacionId, 'PANTALLAS')).detalle as unknown as { datos: PantallasCurso };
    expect(datos.kit).toMatchObject({ personaje: 'Ana', tipografias: { titulos: 'Archivo' } });
    expect(datos.advertencias).toEqual([]);
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(esCursoValido(curso.documento)).toBe(true);
    const pantallas = (curso.documento as { modulos: { capsulas: { pantallas: { id: string; bloques: Record<string, unknown>[]; narracion?: { personajeBloqueId?: string } }[] }[] }[] }).modulos[0]!.capsulas[0]!.pantallas;
    expect(pantallas.find((p) => p.id === 'p04')!.bloques.at(-1)).toEqual({ id: 'p04-personaje', tipo: 'personaje', recursoId: svg.id, pose: 'advirtiendo', lado: 'derecha' });
    expect(pantallas.find((p) => p.id === 'p04')!.narracion?.personajeBloqueId).toBe('p04-personaje');
    expect(pantallas.find((p) => p.id === 'p18')!.bloques.at(-1)).toMatchObject({ tipo: 'video', recursoId: video.id });

    const trabajos = await prisma.trabajoIA.findMany({ where: { generacionId, tarea: 'IA-15' } });
    expect(trabajos).toHaveLength(30);
    expect(trabajos.every((t) => t.versionPrompt === 'IA-15.v3' && t.estado === 'COMPLETADO')).toBe(true);
    expect(await conteo(generacionId)).toMatchObject({ 'IA-15': 30, 'IA-07': 9 });
    await prisma.kitMarca.delete({ where: { clienteId: e.ids.clienteId } });
  });

  it('al continuar una etapa 4 cancelada se reutilizan las pantallas ya compuestas: no se piden ni se pagan de nuevo', async () => {
    const { generacionId, proyectoId } = await conGuion();
    // El guion LOTO tiene una pantalla de video: el proyecto trae el video del cliente.
    const video = await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, proyectoId, tipo: 'VIDEO', origen: 'CLIENTE', claveS3: `v/${generacionId}`, mime: 'video/mp4', bytes: 1, hash: 'x', nombre: 'procedimiento.mp4' } });
    await prisma.materialFuente.create({ data: { proyectoId, tipo: 'VIDEO', recursoId: video.id, estado: 'listo' } });
    // Primer intento: a la pantalla 13 pedida, la cancelan como lo hace la API (CP-045).
    let pedidas = 0;
    const primero = comoReal({}, async (tarea) => {
      if (tarea !== 'IA-15' || ++pedidas !== 13) return;
      await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'CANCELADO', terminadoEn: new Date() } });
      await prisma.generacionEtapa.updateMany({ where: { generacionId, estado: { in: ['EN_COLA', 'EN_CURSO'] } }, data: { estado: 'CANCELADO' } });
    });
    expect(await e.correr(generacionId, primero, hasta4)).toEqual({ estado: 'CANCELADO' });
    const cancelada = await etapaDe(generacionId, 'PANTALLAS');
    const parcial = (cancelada.detalle as unknown as { datos: PantallasCurso }).datos;
    const guardadas = parcial.pantallas.map((p) => p.id);
    expect(guardadas.length).toBeGreaterThan(0);
    expect(guardadas.length).toBeLessThan(30);
    expect(Object.keys(parcial.huellas ?? {}).sort()).toEqual([...guardadas].sort());
    const antes = await conteo(generacionId);

    // Mientras estaba cancelada cambió el guion de una de las pantallas ya compuestas: esa sí se compone de nuevo.
    const cambiada = guardadas[0]!;
    const etapa3 = await etapaDe(generacionId, 'STORYBOARD_GUION');
    const d3 = structuredClone(etapa3.detalle) as { texto: string; datos: { capsulas: { pantallas: { id: string; titulo: string }[] }[] } };
    d3.datos.capsulas.flatMap((c) => c.pantallas).find((p) => p.id === cambiada)!.titulo += ' (revisado)';
    await prisma.generacionEtapa.update({ where: { id: etapa3.id }, data: { detalle: d3 } });

    // Continuar (HU-0408) deja la etapa en cola con lo que ya había avanzado, como lo hace la API.
    await prisma.generacionEtapa.update({ where: { id: cancelada.id }, data: { estado: 'EN_COLA', detalle: { texto: 'Se retoma con lo que ya estaba listo', datos: parcial as object } } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA', terminadoEn: null } });
    const segundo = comoReal();
    expect(await e.correr(generacionId, segundo, hasta4)).toEqual({ estado: 'COMPLETADO' });

    const pedidasAhora = segundo.llamadas.filter((l) => l.tarea === 'IA-15').map((l) => /pantallaId = "(p\d+)"/.exec(l.mensajes[0]!.texto)?.[1]);
    const reutilizadas = guardadas.filter((id) => id !== cambiada);
    expect(pedidasAhora).toHaveLength(30 - reutilizadas.length);
    expect(pedidasAhora).toContain(cambiada);
    expect(pedidasAhora.some((id) => reutilizadas.includes(id!))).toBe(false);
    // Las actividades reutilizadas tampoco vuelven a pedir sus datos (IA-07).
    const conActividad = (ids: string[]) => ids.filter((id) => parcial.pantallas.find((p) => p.id === id)?.actividad).length;
    const despues = await conteo(generacionId);
    expect(despues['IA-15']! - antes['IA-15']!).toBe(30 - reutilizadas.length);
    expect((despues['IA-07'] ?? 0) - (antes['IA-07'] ?? 0)).toBe(9 - conActividad(reutilizadas));

    const { texto, datos } = (await etapaDe(generacionId, 'PANTALLAS')).detalle as unknown as { texto: string; datos: PantallasCurso };
    expect(texto).toContain(`${reutilizadas.length} ${reutilizadas.length === 1 ? 'reutilizada' : 'reutilizadas'} del intento anterior`);
    expect(datos.pantallas.map((p) => p.id)).toEqual(SALIDAS.map((s) => s.pantallaId));
    expect(datos.pantallas.find((p) => p.id === cambiada)!.titulo).toMatch(/\(revisado\)$/);
    for (const id of reutilizadas) expect(datos.pantallas.find((p) => p.id === id)).toEqual(parcial.pantallas.find((p) => p.id === id));
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    expect(esCursoValido(curso.documento)).toBe(true);
  });

  it('ADR-017 · fase 3 · rehacer con indicaciones recompone solo las pantallas citadas, con su composición anterior', async () => {
    const { generacionId, proyectoId } = await conGuion();
    const video = await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, proyectoId, tipo: 'VIDEO', origen: 'CLIENTE', claveS3: `v2/${generacionId}`, mime: 'video/mp4', bytes: 1, hash: 'x', nombre: 'procedimiento.mp4' } });
    await prisma.materialFuente.create({ data: { proyectoId, tipo: 'VIDEO', recursoId: video.id, estado: 'listo' } });
    expect(await e.correr(generacionId, comoReal(), hasta4)).toEqual({ estado: 'COMPLETADO' });
    const antes = await etapaDe(generacionId, 'PANTALLAS');
    const previo = (antes.detalle as unknown as { datos: PantallasCurso }).datos;

    // Lo que hace la API al pedir rehacer: una indicación para p10 y otra para p06.
    await prisma.revisionEtapa.create({
      data: {
        etapaId: antes.id, ronda: 1, decision: 'REHACER', autorId: e.ids.usuarioId,
        indicaciones: { quitar: [{ ref: 'p10', texto: 'el grupo «Otros»' }], agregar: [{ ref: 'p06', texto: 'un ícono por fuente' }], conservar: [{ ref: 'p01', texto: 'la portada' }] },
      },
    });
    await prisma.generacionEtapa.update({ where: { id: antes.id }, data: { estado: 'EN_COLA', inicio: null, fin: null } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });

    const proveedor = comoReal();
    expect(await e.correr(generacionId, proveedor, hasta4)).toEqual({ estado: 'COMPLETADO' });
    const pedidas = proveedor.llamadas.filter((l) => l.tarea === 'IA-15');
    expect(pedidas.map((l) => /pantallaId = "(p\d+)"/.exec(l.mensajes[0]!.texto)?.[1]).sort()).toEqual(['p06', 'p10']);
    const p10 = pedidas.find((l) => l.mensajes[0]!.texto.includes('pantallaId = "p10"'))!.mensajes[0]!.texto;
    expect(p10).toContain('<indicaciones_disenador>\n- Quitar [p10]: el grupo «Otros»\n</indicaciones_disenador>');
    expect(p10).toContain(`"disposicion":"${previo.pantallas.find((x) => x.id === 'p10')!.disposicion}"`);
    expect(p10).not.toContain('un ícono por fuente');
    // La actividad de p10 (clasificar) vuelve a pedir sus datos con los anteriores; p06 no tiene actividad.
    const ia07 = proveedor.llamadas.filter((l) => l.tarea === 'IA-07');
    expect(ia07).toHaveLength(1);
    expect(ia07[0]!.mensajes[0]!.texto).toContain('- Quitar [p10]: el grupo «Otros»');
    expect(ia07[0]!.mensajes[0]!.texto).toContain('"grupos"');

    const { texto, datos } = (await etapaDe(generacionId, 'PANTALLAS')).detalle as unknown as { texto: string; datos: PantallasCurso };
    expect(texto).toContain('28 sin cambios, como en la propuesta anterior');
    for (const x of datos.pantallas.filter((y) => !['p06', 'p10'].includes(y.id))) expect(x).toEqual(previo.pantallas.find((y) => y.id === x.id));
    expect((await prisma.trabajoIA.findFirstOrThrow({ where: { generacionId, tarea: 'IA-15' } })).versionPrompt).toBe('IA-15.v3');
    // Fase 2 · La IA revisora recibe las pantallas, sin los modelos del kit.
    const ia21 = proveedor.llamadas.find((l) => l.tarea === 'IA-21')!.mensajes[0]!.texto;
    expect(ia21).toContain('1. Conservar [p01]: la portada\n2. Quitar [p10]: el grupo «Otros»\n3. Agregar o ampliar [p06]: un ícono por fuente');
    expect(ia21).not.toContain('"modelos"');
  });

  it('HU-1822 · rehacer conserva lo editado a mano en el editor salvo que una indicación cite la pantalla', async () => {
    const { generacionId, proyectoId } = await conGuion();
    const video = await prisma.recurso.create({ data: { organizacionId: e.ids.orgId, proyectoId, tipo: 'VIDEO', origen: 'CLIENTE', claveS3: `v3/${generacionId}`, mime: 'video/mp4', bytes: 1, hash: 'x', nombre: 'procedimiento.mp4' } });
    await prisma.materialFuente.create({ data: { proyectoId, tipo: 'VIDEO', recursoId: video.id, estado: 'listo' } });
    expect(await e.correr(generacionId, comoReal(), hasta4)).toEqual({ estado: 'COMPLETADO' });
    const antes = await etapaDe(generacionId, 'PANTALLAS');
    // En el editor se reescribió p06 y p08 (el editor las deja en borrador).
    type Pd = { id: string; estado: string; bloques: { id: string; contenido?: { es?: string } }[] };
    const pantallasDe = (d: unknown) => (d as { modulos: { capsulas: { pantallas: Pd[] }[] }[] }).modulos.flatMap((m) => m.capsulas.flatMap((c) => c.pantallas));
    const curso = await prisma.curso.findUniqueOrThrow({ where: { proyectoId } });
    const doc = structuredClone(curso.documento) as object;
    for (const id of ['p06', 'p08']) {
      const p = pantallasDe(doc).find((x) => x.id === id)!;
      p.estado = 'borrador';
      p.bloques.find((b) => b.id === `${id}-titulo`)!.contenido = { es: `Título a mano de ${id}` };
    }
    await prisma.curso.update({ where: { id: curso.id }, data: { documento: doc } });

    // Un comentario general (rehace todas) y una indicación que cita p08.
    await prisma.revisionEtapa.create({
      data: { etapaId: antes.id, ronda: 1, decision: 'REHACER', autorId: e.ids.usuarioId, indicaciones: { comentario: 'Más cercano', agregar: [{ ref: 'p08', texto: 'un ejemplo' }] } },
    });
    await prisma.generacionEtapa.update({ where: { id: antes.id }, data: { estado: 'EN_COLA', inicio: null, fin: null } });
    await prisma.generacion.update({ where: { id: generacionId }, data: { estado: 'EN_COLA' } });
    const proveedor = comoReal();
    expect(await e.correr(generacionId, proveedor, hasta4)).toEqual({ estado: 'COMPLETADO' });

    const pedidas = proveedor.llamadas.filter((l) => l.tarea === 'IA-15').map((l) => /pantallaId = "(p\d+)"/.exec(l.mensajes[0]!.texto)?.[1]);
    expect(pedidas).not.toContain('p06');
    expect(pedidas).toContain('p08');
    expect(pedidas).toHaveLength(29);
    const { texto, datos } = (await etapaDe(generacionId, 'PANTALLAS')).detalle as unknown as { texto: string; datos: PantallasCurso };
    expect(texto).toContain('1 sin cambios, como en la propuesta anterior (1 editada a mano y conservada)');
    expect(datos.editadasAMano).toEqual(['p06']);
    const nuevo = pantallasDe((await prisma.curso.findUniqueOrThrow({ where: { proyectoId } })).documento);
    // p06 queda tal como se editó; p08 se citó y se recompuso.
    expect(nuevo.find((x) => x.id === 'p06')).toEqual(pantallasDe(doc).find((x) => x.id === 'p06'));
    expect(nuevo.find((x) => x.id === 'p08')!.estado).toBe('propuesta-ia');
    expect(nuevo.find((x) => x.id === 'p08')!.bloques.find((b) => b.id === 'p08-titulo')!.contenido!.es).not.toBe('Título a mano de p08');
  });

  it('sin el guion de la etapa 3 la etapa 4 queda en error y no llama a la IA', async () => {
    const { generacionId } = await e.preparar();
    const sinGuion = { ...hasta3, STORYBOARD_GUION: async () => ({ texto: 'sin datos' }), PANTALLAS: EJECUTORES.PANTALLAS! };
    const proveedor = proveedorSimulado();
    expect(await e.correr(generacionId, proveedor, sinGuion)).toEqual({ estado: 'ERROR' });
    expect(await etapaDe(generacionId, 'PANTALLAS')).toMatchObject({ estado: 'ERROR', detalle: { texto: 'Falta el resultado de la etapa 3 (Storyboard y guion)' } });
    expect(proveedor.llamadas.some((l) => l.tarea === 'IA-15')).toBe(false);
  });
});
