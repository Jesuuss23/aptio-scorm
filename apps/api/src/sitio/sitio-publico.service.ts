import { Injectable, Logger } from '@nestjs/common';
import { ARCHIVO_COOKIES_JSON, ARCHIVO_REDIRECCIONES, CLAVE_ACTUAL, claveBlog, claveMarca, claveVersion, leerFuente, leerImagen, opcionesRenderDesdeEnv, type Pedido, type PunteroSitio, renderizar404, renderizarMantenimiento } from '@aptio/sitio';
import type { CookiesPublicadas } from '@aptio/schema/cookies';
import { ajustesPublicados, type AjustesSitio } from '@aptio/schema/sitio-ajustes';
import { redireccionDe } from '@aptio/schema/sitio-seo';
import { AlmacenService } from '../recursos/almacen.service.js';

/** Cuánto se confía en el puntero leído antes de volver a leerlo del bucket. La CDN, delante, guarda las páginas un minuto. */
export const PLAZO_PUNTERO_MS = 5000;
const MAX_OBJETOS = 300;

/** Falta el objeto. Que falte el bucket también responde 404 en S3, pero no es «sin publicar»: es no poder leer. */
const noExiste = (e: unknown) => {
  const nombre = (e as { name?: string }).name ?? '';
  if (nombre === 'NoSuchBucket') return false;
  return ['NoSuchKey', 'NotFound'].includes(nombre) || (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404;
};

/**
 * Cierre 2.4 · El almacén no dejó leer el sitio (llaves sin permiso, bucket que no existe, red caída). No es un 404:
 * el sitio puede estar publicado y la API no lo ve. El visitante recibe un 503 y el registro dice la causa.
 */
export class AlmacenNoLegible extends Error {
  constructor(readonly clave: string, readonly causa: string) {
    super(`No se pudo leer ${clave} del almacén: ${causa}`);
    this.name = 'AlmacenNoLegible';
  }
}
/** Cada cuánto se repite en el registro el mismo aviso del sitio (un visitante por segundo no lo llena). */
const PLAZO_AVISO_MS = 60_000;
/** Cabecera con que la respuesta dice por qué no hay página: `sin-publicar` (404) o `sin-almacen` (503). */
export const CABECERA_ESTADO_SITIO = 'X-Sitio-Estado';

export interface Respuesta {
  estado: 200 | 404 | 503; tipo: Pedido['tipo'] | '404' | '503'; cuerpo: Uint8Array; archivo?: string;
  /** Cierre 2.4 · Por qué no hay página: todavía no se publicó ninguna versión, o el almacén no se pudo leer. */
  motivo?: 'sin-publicar' | 'sin-almacen';
  /** HU-1606 · Las etiquetas publicadas en la versión de la página, para su CSP. */
  cookies?: CookiesPublicadas | null;
}
/** HU-1512 · CP-124 · Una ruta con redirección activa en la versión vigente: 301 a su destino (ruta interna). */
export interface Redireccion301 { estado: 301; hacia: string }

/**
 * HU-1508 · Sirve el sitio pre-renderizado (DA-08): lee `sitio/actual.json` para saber qué versión se ve y entrega el
 * archivo de esa versión. Las versiones son inmutables, así que lo leído se guarda en memoria por (versión, archivo);
 * el puntero, solo unos segundos. Las fuentes salen del paquete, igual que las que el worker sube al bucket.
 */
@Injectable()
export class SitioPublicoService {
  private puntero: { valor: PunteroSitio | null; hasta: number } | null = null;
  private readonly objetos = new Map<string, Uint8Array | null>();
  private readonly registro = new Logger('SitioPublico');
  private readonly avisado = new Map<string, number>();

  constructor(private readonly almacen: AlmacenService) {}

  /** Para las pruebas: olvidar el puntero leído. */
  olvidar(): void {
    this.puntero = null;
  }

  async version(): Promise<number | null> {
    const ahora = Date.now();
    if (!this.puntero || this.puntero.hasta < ahora) {
      const bruto = await this.leer(CLAVE_ACTUAL, false);
      let valor: PunteroSitio | null = null;
      try {
        const p = bruto ? (JSON.parse(new TextDecoder().decode(bruto)) as Partial<PunteroSitio>) : null;
        valor = p && typeof p.version === 'number' ? { version: p.version, generadoEn: String(p.generadoEn ?? '') } : null;
      } catch {
        valor = null;
      }
      this.puntero = { valor, hasta: ahora + PLAZO_PUNTERO_MS };
    }
    return this.puntero.valor?.version ?? null;
  }

  async servir(pedido: Pedido | null): Promise<Respuesta | Redireccion301> {
    if (pedido?.tipo === 'fuente') {
      const f = leerFuente(pedido.archivo);
      return f ? { estado: 200, tipo: 'fuente', cuerpo: f } : this.noEncontrada(null);
    }
    if (pedido?.tipo === 'imagen') {
      const i = leerImagen(pedido.archivo);
      return i ? { estado: 200, tipo: 'imagen', cuerpo: i } : this.noEncontrada(null);
    }
    if (pedido?.tipo === 'marca') {
      const m = await this.leer(claveMarca(pedido.archivo), true);
      return m ? { estado: 200, tipo: 'marca', cuerpo: m, archivo: pedido.archivo } : this.noEncontrada(null);
    }
    // HU-1511 · La imagen destacada copiada de WordPress (su nombre es su hash: no cambia).
    if (pedido?.tipo === 'blog') {
      const b = await this.leer(claveBlog(pedido.archivo), true);
      return b ? { estado: 200, tipo: 'blog', cuerpo: b, archivo: pedido.archivo } : this.noEncontrada(null);
    }
    const version = await this.version();
    if (version === null) {
      this.avisar('sin-publicar', `El sitio no tiene una versión publicada (falta ${CLAVE_ACTUAL} en el bucket): publica desde Sitio comercial › Versiones`);
      return { ...(await this.noEncontrada(null)), motivo: 'sin-publicar' };
    }
    if (pedido) {
      const cuerpo = await this.leer(claveVersion(version, pedido.archivo), true);
      if (cuerpo) return { estado: 200, tipo: pedido.tipo, cuerpo, ...(pedido.tipo === 'pagina' ? { cookies: await this.cookies(version) } : {}) };
      // HU-1512 · CP-124 · Antes del 404, las redirecciones activas de la versión vigente (la página publicada manda).
      if (pedido.tipo === 'pagina') {
        const hacia = redireccionDe(await this.redirecciones(version), pedido.ruta);
        if (hacia) return { estado: 301, hacia };
      }
    }
    return this.noEncontrada(version);
  }

  /** HU-1606 · Las etiquetas publicadas con la versión (sin archivo: ninguna, y la CSP queda cerrada). */
  private async cookies(version: number): Promise<CookiesPublicadas | null> {
    const bruto = await this.leer(claveVersion(version, ARCHIVO_COOKIES_JSON), true);
    if (!bruto) return null;
    try {
      const c = JSON.parse(new TextDecoder().decode(bruto)) as Partial<CookiesPublicadas>;
      return c && typeof c.version === 'number' && c.etiquetas && typeof c.etiquetas === 'object' ? { version: c.version, etiquetas: c.etiquetas } : null;
    } catch {
      return null;
    }
  }

  /** Las redirecciones guardadas con la versión (sin archivo: ninguna). */
  private async redirecciones(version: number): Promise<{ desde: string; hacia: string }[]> {
    const bruto = await this.leer(claveVersion(version, ARCHIVO_REDIRECCIONES), true);
    if (!bruto) return [];
    try {
      const lista = JSON.parse(new TextDecoder().decode(bruto)) as unknown;
      return Array.isArray(lista) ? lista.filter((r): r is { desde: string; hacia: string } => typeof r?.desde === 'string' && typeof r?.hacia === 'string') : [];
    } catch {
      return [];
    }
  }

  /** HU-1509 · CP-121 · El aviso de mantenimiento (503), con la marca y el mensaje de los ajustes. */
  mantenimiento(ajustes: AjustesSitio): Respuesta {
    const html = renderizarMantenimiento({ sitio: ajustesPublicados(ajustes) }, opcionesRenderDesdeEnv(), ajustes.mantenimiento.mensaje);
    return { estado: 503, tipo: '503', cuerpo: new TextEncoder().encode(html) };
  }

  /** Cierre 2.4 · El almacén no se pudo leer: 503 con el aviso del sitio y la causa en el registro (nunca al visitante). */
  sinAlmacen(ajustes: AjustesSitio, e: AlmacenNoLegible): Respuesta {
    this.avisar('sin-almacen', `${e.message}. Revisa AWS_ENDPOINT, S3_BUCKET_NAME y los permisos de la llave del almacén`);
    const html = renderizarMantenimiento({ sitio: ajustesPublicados(ajustes) }, opcionesRenderDesdeEnv(), 'El sitio no está disponible en este momento. Vuelve a intentar en unos minutos.');
    return { estado: 503, tipo: '503', cuerpo: new TextEncoder().encode(html), motivo: 'sin-almacen' };
  }

  private avisar(motivo: string, mensaje: string): void {
    const ahora = Date.now();
    if ((this.avisado.get(motivo) ?? 0) > ahora - PLAZO_AVISO_MS) return;
    this.avisado.set(motivo, ahora);
    this.registro.warn(mensaje);
  }

  private async noEncontrada(version: number | null): Promise<Respuesta> {
    const guardada = version === null ? null : await this.leer(claveVersion(version, '404.html'), true);
    return { estado: 404, tipo: '404', cuerpo: guardada ?? new TextEncoder().encode(renderizar404(null, opcionesRenderDesdeEnv())) };
  }

  /** El objeto, o `null` si no existe. Con `guardar`, se recuerda (también que no existe): la versión no cambia. */
  private async leer(clave: string, guardar: boolean): Promise<Uint8Array | null> {
    if (guardar && this.objetos.has(clave)) return this.objetos.get(clave)!;
    let cuerpo: Uint8Array | null;
    try {
      cuerpo = await this.almacen.almacen.leer(clave);
    } catch (e) {
      if (!noExiste(e)) throw new AlmacenNoLegible(clave, (e as { name?: string }).name || (e instanceof Error ? e.message : 'error desconocido'));
      cuerpo = null;
    }
    if (guardar) {
      if (this.objetos.size >= MAX_OBJETOS) this.objetos.delete(this.objetos.keys().next().value!);
      this.objetos.set(clave, cuerpo);
    }
    return cuerpo;
  }
}
