// HU-1801 (ADR-013) · El worker pone la bóveda de llaves sobre su entorno al arrancar y la vuelve a leer cada minuto:
// una llave guardada (o eliminada) en Configuración › Llaves vale en el siguiente trabajo, sin reiniciar. Los proveedores
// leen su llave de `process.env` en cada uso. Solo se descifra lo que cambió.
import { type Boveda, bovedaDesdeEnv, CapaLlaves } from '@aptio/almacen';
import type { PrismaClient } from '@aptio/db';

export const CADA_RECARGA_LLAVES_MS = 60_000;

export function crearRecargaLlaves(bd: Pick<PrismaClient, 'llave'>, env: NodeJS.ProcessEnv = process.env, boveda: Boveda | null = bovedaDesdeEnv(env)) {
  const capa = new CapaLlaves(env, (m) => console.warn(m));
  const recargar = async () => {
    try {
      await capa.aplicar(await bd.llave.findMany({ select: { variable: true, cifrado: true, guardadaEn: true } }), boveda);
    } catch (e) {
      console.warn(`[llaves] no se pudo leer la bóveda: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  return { capa, recargar };
}
