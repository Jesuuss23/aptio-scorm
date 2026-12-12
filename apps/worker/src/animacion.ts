// HU-1819 · Animación con intención (IA-22): con los elementos de la pantalla y la narración con las palabras numeradas
// (texto del cliente, dentro de <material_cliente>), la IA propone el orden, la entrada, la palabra con que aparece y la
// palabra con que se resalta cada elemento, y la transición. Se valida con Ajv y con `erroresAnimacion` (3 intentos en
// total) y se guarda como `Propuesta` de tipo `animacion` de la pantalla, con los ajustes ya calculados con las marcas
// de la voz y la huella de la pantalla. El curso no cambia hasta que alguien la aplica. Cola ia, tarea IA-22.
import { neutralizar, type ProveedorTexto } from '@aptio/ai';
import { type EventoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import {
  ajustesAnimacion, type CambiosAnimacion, elementosAnimables, erroresAnimacion, marcasDePantalla, type PantallaAnimable, palabrasNumeradas,
  type SalidaAnimacion, TAREA_ANIMACION, TIPO_ANIMACION,
} from '@aptio/schema/animacion';
import { huellaPantalla } from '@aptio/schema/propuesta';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import type { Redis } from 'ioredis';
import { tareaRegistrada } from './ia.js';
import type { TrabajoEnCola } from './procesar.js';

export const VERSION_PROMPT = 'v1';

export function crearAnimacion({ bd, redis, proveedor }: { bd: PrismaClient; redis: Redis; proveedor: ProveedorTexto }) {
  return async function proponerAnimacion(trabajo: TrabajoEnCola): Promise<{ propuestaId: string }> {
    const { trabajoId, organizacionId, tarea, pantallaId, propuesta: pedido } = trabajo.data;
    const emitir = (estado: EventoTrabajo['estado'], progreso: number, mensaje?: string) =>
      publicarEvento(redis, { tipo: 'estado', trabajoId, organizacionId, cola: 'ia', tarea, estado, progreso, ...(mensaje ? { mensaje } : {}), en: new Date().toISOString() });
    try {
      if (!pedido || !pantallaId) throw new Error('El trabajo no trae la pantalla');
      // El curso se busca con la organización del trabajo: nunca se propone sobre el de otra.
      const curso = await bd.curso.findFirst({ where: { id: pedido.cursoId, organizacionId } });
      if (!curso) throw new Error(`El curso ${pedido.cursoId} no existe en la organización`);
      const doc = curso.documento as unknown as CursoDoc & { objetivos?: { id: string; texto?: { es?: string } }[] };
      const pantalla = pantallasDe(doc).find((p) => p.id === pantallaId);
      if (!pantalla) throw new Error(`El curso no tiene la pantalla ${pantallaId}`);
      const animable = pantalla as unknown as PantallaAnimable;
      const marcas = marcasDePantalla(animable);
      if (!marcas.length) throw new Error('La pantalla no tiene voz en español: genera la narración primero');
      await emitir('EN_CURSO', 10);
      const objetivo = (doc.objetivos ?? []).filter((o) => pantalla.objetivoIds?.includes(o.id)).map((o) => o.texto?.es).filter(Boolean).join(' · ') || 'el de la cápsula';
      const r = await tareaRegistrada<SalidaAnimacion>(
        bd, { organizacionId, proyectoId: curso.proyectoId, trabajoId }, proveedor, TAREA_ANIMACION,
        {
          pantallaId, titulo: neutralizar(pantalla.titulo.es ?? pantallaId), tipoPantalla: pantalla.tipo, objetivo: neutralizar(objetivo),
          // Los textos salen del documento del cliente: van neutralizados dentro de <material_cliente>.
          elementos: elementosAnimables(animable).map((e) => `${e.id} · ${e.tipo} · ${neutralizar(e.texto) || '(sin texto)'}`).join('\n'),
          palabras: neutralizar(palabrasNumeradas(marcas)),
        },
        { version: VERSION_PROMPT, validarExtra: (d) => erroresAnimacion(d as SalidaAnimacion, animable, marcas) },
      );
      await emitir('EN_CURSO', 90);
      const d = r.datos;
      const cambios: CambiosAnimacion = { transicion: d.transicion, elementos: d.elementos, ajustes: ajustesAnimacion(d, marcas), huella: huellaPantalla(doc, pantallaId) };
      const resaltes = d.elementos.filter((e) => e.resaltar).length;
      const p = await bd.propuesta.create({
        data: {
          cursoId: curso.id, pantallaId, tipo: TIPO_ANIMACION,
          titulo: `Animación con intención: ${d.elementos.length} elementos${resaltes ? `, ${resaltes} ${resaltes === 1 ? 'resalte' : 'resaltes'}` : ''}`,
          descripcion: d.resumen,
          cambios: cambios as unknown as Prisma.InputJsonValue, versionBase: curso.version, trabajoIAId: trabajoId,
        },
      });
      await trabajo.updateProgress(100);
      await emitir('COMPLETADO', 100);
      return { propuestaId: p.id };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      await bd.trabajoIA.updateMany({ where: { id: trabajoId, organizacionId, estado: { not: 'ERROR' } }, data: { estado: 'ERROR', error: mensaje } });
      await emitir('ERROR', 0, mensaje);
      throw e;
    }
  };
}
