// HU-1825 · Gestos según el contenido (IA-23, ADR-024): con los elementos de la pantalla, el personaje y la narración
// con las palabras numeradas (texto del cliente, dentro de <material_cliente>), la IA arma la línea de gestos del
// personaje: qué gesto hace, con qué palabra empieza y a qué elemento señala. Se valida con Ajv y con `erroresGestos`
// (3 intentos en total) y se guarda como `Propuesta` de tipo `gestos` de la pantalla, con la línea ya calculada con las
// marcas de la voz y la huella de la pantalla. El curso no cambia hasta que alguien la aplica. Cola ia, tarea IA-23.
import { neutralizar, type ProveedorTexto } from '@aptio/ai';
import { type EventoTrabajo, publicarEvento } from '@aptio/colas';
import type { Prisma, PrismaClient } from '@aptio/db';
import { elementosAnimables, marcasDePantalla, type PantallaAnimable, palabrasNumeradas } from '@aptio/schema/animacion';
import { type CambiosGestos, erroresGestos, lineaGestos, personajesDe, type SalidaGestos, TAREA_GESTOS, TIPO_GESTOS } from '@aptio/schema/gestos';
import { huellaPantalla } from '@aptio/schema/propuesta';
import { type CursoDoc, pantallasDe } from '@aptio/schema/revision';
import type { Redis } from 'ioredis';
import { tareaRegistrada } from './ia.js';
import type { TrabajoEnCola } from './procesar.js';

export const VERSION_PROMPT = 'v1';

type PantallaConPersonaje = Parameters<typeof erroresGestos>[1];

export function crearGestos({ bd, redis, proveedor }: { bd: PrismaClient; redis: Redis; proveedor: ProveedorTexto }) {
  return async function proponerGestos(trabajo: TrabajoEnCola): Promise<{ propuestaId: string }> {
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
      const conPersonaje = pantalla as unknown as PantallaConPersonaje;
      const personajeId = personajesDe(conPersonaje)[0];
      if (!personajeId) throw new Error('La pantalla no tiene personaje: no hay quién haga los gestos');
      const marcas = marcasDePantalla(conPersonaje as PantallaAnimable);
      if (!marcas.length) throw new Error('La pantalla no tiene voz en español: genera la narración primero');
      await emitir('EN_CURSO', 10);
      const objetivo = (doc.objetivos ?? []).filter((o) => pantalla.objetivoIds?.includes(o.id)).map((o) => o.texto?.es).filter(Boolean).join(' · ') || 'el de la cápsula';
      const r = await tareaRegistrada<SalidaGestos>(
        bd, { organizacionId, proyectoId: curso.proyectoId, trabajoId }, proveedor, TAREA_GESTOS,
        {
          pantallaId, personajeId, titulo: neutralizar(pantalla.titulo.es ?? pantallaId), tipoPantalla: pantalla.tipo, objetivo: neutralizar(objetivo),
          // Los textos salen del documento del cliente: van neutralizados dentro de <material_cliente>.
          elementos: elementosAnimables(conPersonaje).map((e) => `${e.id} · ${e.tipo} · ${neutralizar(e.texto) || '(sin texto)'}`).join('\n'),
          palabras: neutralizar(palabrasNumeradas(marcas)),
        },
        { version: VERSION_PROMPT, validarExtra: (d) => erroresGestos(d as SalidaGestos, conPersonaje, personajeId, marcas) },
      );
      await emitir('EN_CURSO', 90);
      const d = r.datos;
      const cambios: CambiosGestos = { personajeId, gestos: d.gestos, linea: lineaGestos(d, marcas), huella: huellaPantalla(doc, pantallaId) };
      const senala = d.gestos.filter((g) => g.gesto === 'senalar').length;
      const p = await bd.propuesta.create({
        data: {
          cursoId: curso.id, pantallaId, tipo: TIPO_GESTOS,
          titulo: `Gestos según la narración: ${d.gestos.length} ${d.gestos.length === 1 ? 'gesto' : 'gestos'}${senala ? `, señala ${senala} ${senala === 1 ? 'vez' : 'veces'}` : ''}`,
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
