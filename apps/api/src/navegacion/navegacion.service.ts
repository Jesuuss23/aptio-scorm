// HU-1103 · Patrones de navegación (M11, PNT-17, CP-087): el patrón y las reglas viven en `navegacion` del curso; el
// preferido del cliente, en su kit de marca. Guardar crea una versión del curso con motivo «navegación».
import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { CursoDoc } from '@aptio/schema/revision';
import { idsDescargables, MIME_DESCARGABLE } from '@aptio/schema/descargables';
import { BaseDatosService } from '../base-datos/base-datos.service.js';
import type { UsuarioSesion } from '../comun/roles.js';
import { CursosService } from '../cursos/cursos.service.js';
import type { NavegacionCambioDto, NavegacionDto } from './navegacion.dto.js';

type Nav = Record<string, unknown> & { patron?: string };
type Glosario = NavegacionDto['glosario'];
type Descargable = Omit<NavegacionDto['descargables'][number], 'nombre'>;
type RecursoDoc = { id: string; tipo: string; nombre?: string };
type Doc = CursoDoc & { navegacion?: Nav; glosario?: Glosario; descargables?: Descargable[]; recursos: RecursoDoc[] };

/** Los descargables con el nombre de su archivo, para la vista. */
const conNombre = (d: Doc) => (d.descargables ?? []).map((x) => ({ ...x, nombre: d.recursos.find((r) => r.id === x.recursoId)?.nombre ?? '' }));

@Injectable()
export class NavegacionService {
  constructor(
    private readonly cursos: CursosService,
    private readonly baseDatos: BaseDatosService,
  ) {}

  private get bd() {
    return this.baseDatos.cliente;
  }

  private async kitDe(proyectoId: string) {
    const p = await this.bd.proyecto.findUnique({ where: { id: proyectoId }, select: { cliente: { select: { kit: { select: { id: true, patronPreferido: true } } } } } });
    return p?.cliente.kit ?? null;
  }

  private respuesta(nav: Nav, version: number, kit: { patronPreferido: string | null } | null, glosario: Glosario = [], descargables: NavegacionDto['descargables'] = []): NavegacionDto {
    const patronPreferido = kit?.patronPreferido ?? null;
    // Sin `navegacion` el reproductor usa Clásico con actividades obligatorias (RN-11-1).
    const patron = nav.patron ?? 'clasico';
    return { modo: 'condiciones', ...nav, patron, version, glosario, descargables, patronPreferido, patronPreferidoDelCliente: patronPreferido === patron, hayKit: Boolean(kit) };
  }

  async ver(u: UsuarioSesion, cursoId: string): Promise<NavegacionDto> {
    const c = await this.cursos.buscar(u, cursoId);
    const doc = c.documento as unknown as Doc;
    return this.respuesta(doc.navegacion ?? {}, c.version, await this.kitDe(c.proyectoId), doc.glosario ?? [], conNombre(doc));
  }

  /** 409 VERSION_CAMBIO con una versión vieja; 422 si el cambio deja el curso inválido o se pide preferido sin kit. */
  async guardar(u: UsuarioSesion, cursoId: string, dto: NavegacionCambioDto): Promise<NavegacionDto> {
    const { version: leida, patronPreferidoDelCliente: preferido, glosario, descargables, ...campos } = dto;
    const c = await this.cursos.buscar(u, cursoId);
    // SUP-445 · Cada descargable es un PDF subido a este proyecto por el equipo; el material del cliente no (SUP-52).
    const pdfs = descargables?.length
      ? await this.bd.recurso.findMany({
        where: { id: { in: descargables.map((x) => x.recursoId) }, organizacionId: c.organizacionId, proyectoId: c.proyectoId, tipo: 'DOCUMENTO', mime: MIME_DESCARGABLE, origen: { not: 'CLIENTE' } },
        select: { id: true, nombre: true, mime: true, bytes: true },
      })
      : [];
    if (descargables) {
      if (descargables.some((x) => !pdfs.some((p) => p.id === x.recursoId))) throw new UnprocessableEntityException({ codigo: 'DESCARGABLE_NO_VALIDO', mensaje: 'Cada recurso descargable debe ser un PDF subido a este proyecto' });
      if (new Set(descargables.map((x) => x.id)).size !== descargables.length || new Set(descargables.map((x) => x.recursoId)).size !== descargables.length) {
        throw new UnprocessableEntityException({ codigo: 'DESCARGABLE_REPETIDO', mensaje: 'Hay recursos descargables repetidos' });
      }
      if (descargables.some((x) => !x.titulo.es?.trim() && !x.titulo.en?.trim())) throw new UnprocessableEntityException({ codigo: 'DESCARGABLE_SIN_TITULO', mensaje: 'Cada recurso descargable necesita su título' });
    }
    const kit = await this.kitDe(c.proyectoId);
    if (preferido && !kit) throw new UnprocessableEntityException({ codigo: 'SIN_KIT', mensaje: 'El cliente aún no tiene kit de marca para guardar su patrón preferido' });
    const r = await this.cursos.guardar(u, cursoId, leida, 'navegación', (doc) => {
      const d = doc as Doc;
      // Solo los campos que vienen (el DTO trae las propiedades ausentes como undefined).
      const nav: Nav = { ...(d.navegacion ?? {}), ...Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== undefined)) };
      // El patrón personalizado solo acompaña al patrón «personalizado» (HU-1104 lo edita).
      if (nav.patron !== 'personalizado') delete nav.patronPersonalizado;
      d.navegacion = nav;
      // SUP-104 · El glosario se reemplaza entero; vacío, se quita. Los ids no se repiten.
      if (glosario !== undefined) {
        if (new Set(glosario.map((x) => x.id)).size !== glosario.length) throw new UnprocessableEntityException({ codigo: 'GLOSARIO_REPETIDO', mensaje: 'Hay términos del glosario con el mismo identificador' });
        const lleno = (x: { es?: string; en?: string }) => Boolean(x.es?.trim() || x.en?.trim());
        if (glosario.some((x) => !lleno(x.termino) || !lleno(x.definicion))) throw new UnprocessableEntityException({ codigo: 'GLOSARIO_INCOMPLETO', mensaje: 'Cada término del glosario necesita su texto y su definición' });
        if (glosario.length) d.glosario = glosario.map((x) => ({ id: x.id, termino: { ...x.termino }, definicion: { ...x.definicion } }));
        else delete d.glosario;
      }
      // SUP-445 · Los descargables se reemplazan enteros: sus PDF entran a los recursos del curso y los que se quitan salen.
      if (descargables !== undefined) {
        const antes = idsDescargables(d);
        const ahora = new Set(descargables.map((x) => x.recursoId));
        d.recursos = (d.recursos ?? []).filter((r) => !(antes.has(r.id) && !ahora.has(r.id)));
        for (const p of pdfs) {
          if (!d.recursos.some((r) => r.id === p.id)) d.recursos.push({ id: p.id, tipo: 'documento', origen: 'subido', nombre: p.nombre, mime: p.mime, bytes: Number(p.bytes) } as RecursoDoc);
        }
        if (descargables.length) d.descargables = descargables.map((x) => ({ id: x.id, recursoId: x.recursoId, titulo: Object.fromEntries(Object.entries(x.titulo).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v)) }));
        else delete d.descargables;
      }
      return { nav, glosario: d.glosario ?? [], descargables: conNombre(d) };
    });
    let kitFinal = kit;
    if (preferido && kit) {
      const patron = r.nav.patron ?? 'clasico';
      kitFinal = await this.bd.kitMarca.update({ where: { id: kit.id }, data: { patronPreferido: patron, version: { increment: 1 } }, select: { id: true, patronPreferido: true } });
    }
    return this.respuesta(r.nav, r.version, kitFinal, r.glosario, r.descargables);
  }
}
