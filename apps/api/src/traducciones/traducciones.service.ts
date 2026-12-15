// HU-0802 · Traducción con glosario (M08, RN-08-1, RN-08-2). Las filas de Traduccion se ponen al día con los textos del
// curso al listar y al pedir la traducción (huella del español: si cambió, vuelve a Pendiente aunque estuviera revisada).
// «Traducir pendientes» encola IA-10 en la cola ia; editar el inglés guarda una versión del curso y lo deja Revisado.
// HU-0803 · Desbordes (RN-08-3, CP-078): cada texto trae su límite; un inglés de la IA o de una persona que no cabe queda
// en Desborde (la persona puede aceptarlo con «Marcar revisado» o usar la versión corta propuesta).
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { type Prisma, recalcularReglas } from '@aptio/db';
import { desborda, type EstadoTraduccion, huellaTexto, sincronizarFilas, TAREA_TRADUCIR, type TextoCurso, textosDe } from '@aptio/schema/traduccion';
import { resolverPuntero } from '@aptio/schema/voz';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { CursosService } from '../cursos/cursos.service.js';
import type { Trabajo202Dto } from '../cursos/propuesta.dto.js';
import { ColasService } from '../trabajos/colas.service.js';
import type { FiltroTraduccionesDto, RevisionMasivaDto, TraduccionCambioDto, TraduccionDto } from './traduccion.dto.js';

const IDIOMA = 'en';
type Fila = { id: string; ruta: string; textoOrigenHash: string; estado: string; propuesta: string | null };
const CAMPOS = { id: true, ruta: true, textoOrigenHash: true, estado: true, propuesta: true } as const;

@Injectable()
export class TraduccionesService {
  constructor(
    private readonly baseDatos: BaseDatosService,
    private readonly cursos: CursosService,
    private readonly colas: ColasService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  /** Pone las filas al día con los textos del curso y las devuelve. */
  private async sincronizar(cursoId: string, textos: readonly TextoCurso[]): Promise<Fila[]> {
    return this.bd.$transaction(async (tx: Prisma.TransactionClient) => {
      const filas = await tx.traduccion.findMany({ where: { cursoId, idioma: IDIOMA }, select: CAMPOS });
      const { crear, reiniciar, borrar, desbordar } = sincronizarFilas(textos, filas.map((f) => ({ ...f, estado: f.estado as EstadoTraduccion })));
      if (!crear.length && !reiniciar.length && !borrar.length && !desbordar.length) return filas;
      if (borrar.length) await tx.traduccion.deleteMany({ where: { id: { in: borrar } } });
      if (crear.length) await tx.traduccion.createMany({ data: crear.map((c) => ({ cursoId, idioma: IDIOMA, ...c })), skipDuplicates: true });
      for (const r of reiniciar) await tx.traduccion.update({ where: { id: r.id }, data: { textoOrigenHash: r.textoOrigenHash, estado: 'PENDIENTE', propuesta: null } });
      if (desbordar.length) await tx.traduccion.updateMany({ where: { id: { in: desbordar } }, data: { estado: 'DESBORDE' } });
      return tx.traduccion.findMany({ where: { cursoId, idioma: IDIOMA }, select: CAMPOS });
    });
  }

  async listar(u: UsuarioSesion, cursoId: string, f: FiltroTraduccionesDto): Promise<TraduccionDto[]> {
    const c = await this.cursos.buscar(u, cursoId);
    const textos = textosDe(c.documento);
    const porRuta = new Map((await this.sincronizar(c.id, textos)).map((x) => [x.ruta, x]));
    return textos
      .map((t) => ({ t, fila: porRuta.get(t.ruta)! }))
      .filter(({ fila }) => fila && (!f.estado || fila.estado === f.estado))
      .map(({ t, fila }) => aDto(fila, t, t.en, fila.estado, fila.propuesta));
  }

  /** RN-08-2 · Encola IA-10: el worker traduce solo los Pendientes. */
  async traducir(u: UsuarioSesion, cursoId: string): Promise<Trabajo202Dto> {
    const c = await this.cursos.buscar(u, cursoId);
    await this.sincronizar(c.id, textosDe(c.documento));
    const t = await this.bd.trabajoIA.create({
      data: { organizacionId: c.organizacionId, proyectoId: c.proyectoId, tarea: TAREA_TRADUCIR, tipo: 'TEXTO', proveedor: '-', modelo: '-' },
    });
    try {
      await this.colas.encolar('ia', { trabajoId: t.id, organizacionId: c.organizacionId, tarea: TAREA_TRADUCIR, traduccion: { cursoId: c.id } });
    } catch (e) {
      // Sin Redis no queda un trabajo EN_COLA que nadie va a procesar.
      await this.bd.trabajoIA.update({ where: { id: t.id }, data: { estado: 'ERROR', error: 'No se pudo encolar' } });
      throw e;
    }
    return { id: t.id, estado: 'EN_COLA', eventos: '/api/v1/eventos' };
  }

  /**
   * SUP-436 · «Marcar todo como revisado»: todo lo traducido por la IA pasa a Revisado de una vez, cuando el equipo
   * decide no revisarlo texto por texto. Lo Pendiente (sin inglés) sigue Pendiente y los Desbordes quedan para decidir
   * uno por uno, porque no caben en su espacio. Queda auditado con cuántos se marcaron.
   */
  async revisarTodo(u: UsuarioSesion, cursoId: string): Promise<RevisionMasivaDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const textos = textosDe(c.documento);
    await this.sincronizar(c.id, textos);
    // Solo los que ya tienen inglés en el curso (lo mismo que exige «Marcar revisado» de a uno).
    const conIngles = textos.filter((t) => t.en?.trim()).map((t) => t.ruta);
    const { count: revisadas } = await this.bd.traduccion.updateMany({
      where: { cursoId: c.id, idioma: IDIOMA, estado: 'TRADUCIDA_IA', ruta: { in: conIngles } }, data: { estado: 'REVISADA', propuesta: null },
    });
    const [desbordes, pendientes] = await Promise.all([
      this.bd.traduccion.count({ where: { cursoId: c.id, idioma: IDIOMA, estado: 'DESBORDE' } }),
      this.bd.traduccion.count({ where: { cursoId: c.id, idioma: IDIOMA, estado: 'PENDIENTE' } }),
    ]);
    await this.bd.auditoria.create({
      data: { organizacionId: c.organizacionId, usuarioId: u.id, accion: 'TRADUCCIONES_REVISADAS', entidad: 'Curso', entidadId: c.id, datos: { idioma: IDIOMA, revisadas, desbordes, pendientes } },
    });
    return { revisadas, desbordes, pendientes };
  }

  /**
   * Editar el inglés crea una versión del curso y deja el texto Revisado, o en Desborde si no cabe (CP-078); marcar
   * Revisado exige que haya inglés y acepta también uno largo (decide la persona). Usar la versión corta es editar el
   * inglés con la propuesta.
   */
  async cambiar(u: UsuarioSesion, traduccionId: string, dto: TraduccionCambioDto): Promise<TraduccionDto> {
    if (dto.en === undefined && dto.estado === undefined) {
      throw new UnprocessableEntityException({ codigo: 'SIN_CAMBIOS', mensaje: 'Indica el inglés o el estado' });
    }
    const fila = await this.bd.traduccion.findUnique({ where: { id: traduccionId }, select: { id: true, cursoId: true, ruta: true, idioma: true, propuesta: true } });
    if (!fila || fila.idioma !== IDIOMA) throw new NotFoundException('Traducción no encontrada');
    // buscar aplica la organización (y el cliente del revisor): una traducción de otra organización da 404.
    const c = await this.cursos.buscar(u, fila.cursoId).catch(() => { throw new NotFoundException('Traducción no encontrada'); });
    const texto = textosDe(c.documento).find((t) => t.ruta === fila.ruta);
    if (!texto) throw new NotFoundException('El texto ya no está en el curso: recarga la lista');
    let en = texto.en;
    const nuevo = dto.en;
    if (nuevo !== undefined && nuevo !== texto.en) {
      await this.cursos.guardar(u, c.id, null, 'traducción', (doc) => {
        (resolverPuntero(doc, fila.ruta) as { en?: string }).en = nuevo;
        return {};
      });
      en = nuevo;
    } else if (!en) {
      throw new UnprocessableEntityException({ codigo: 'SIN_TRADUCCION', mensaje: 'Escribe o traduce el inglés antes de marcarlo como revisado' });
    }
    // Contra el español de ahora. Un inglés que no cabe queda en Desborde con su propuesta, salvo que se marque Revisado.
    const largo = dto.estado !== 'REVISADA' && desborda(en, texto.limite);
    const estado = largo ? 'DESBORDE' : 'REVISADA';
    const propuesta = largo ? fila.propuesta : null;
    await this.bd.traduccion.update({ where: { id: fila.id }, data: { estado, propuesta, textoOrigenHash: huellaTexto(texto.es) } });
    // HU-0505 · El Desborde cambió: las observaciones de reglas lo reflejan.
    await recalcularReglas(this.bd, c.id, (await this.bd.curso.findUniqueOrThrow({ where: { id: c.id }, select: { documento: true } })).documento);
    return aDto(fila, texto, en, estado, propuesta);
  }
}

/** La fila con su texto, el límite de su componente y los caracteres del inglés (HU-0803). */
function aDto(fila: { id: string }, t: TextoCurso, en: string | null, estado: string, propuesta: string | null): TraduccionDto {
  return {
    id: fila.id, ruta: t.ruta, pantallaId: t.pantallaId, es: t.es, en, estado,
    limite: t.limite ?? null, caracteres: en === null ? null : en.trim().length, propuesta,
  };
}
