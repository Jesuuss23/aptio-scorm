// HU-2002 (ADR-025) · Webhook de fal: verifica la firma Ed25519 sobre el cuerpo crudo (claves del JWKS de fal en caché
// 24 h, se recargan una vez si no verifica) y deja el resultado en la cola `fal` para que el worker copie los archivos y
// registre el costo. Responde enseguida: fal espera solo 15 s el primer envío. Nunca redirige: un 3xx es una falla
// permanente para fal. Una firma inválida responde 401 y no encola nada (fal reintentará y queda en el log).
import { CacheJwksFal, leerCabeceras, leerWebhookFal } from '@aptio/ai';
import { COLA_FAL, type DatosFalResultado, idFalResultado, opcionesRedis, prefijoColas, TAREA_FAL_RESULTADO } from '@aptio/colas';
import { Injectable, OnModuleDestroy, UnauthorizedException, UnprocessableEntityException } from '@nestjs/common';
import { Queue } from 'bullmq';
import type { IncomingHttpHeaders } from 'node:http';

@Injectable()
export class FalWebhookService implements OnModuleDestroy {
  /** Las claves de fal; las pruebas la reemplazan por una con claves propias. */
  jwks = new CacheJwksFal();
  /** Encola el resultado; las pruebas lo reemplazan por un doble. */
  encolar: (datos: DatosFalResultado) => Promise<void> = async (datos) => {
    this.cola ??= new Queue<DatosFalResultado>(COLA_FAL, { connection: opcionesRedis(), prefix: prefijoColas() });
    // Un id por request_id: si fal entrega el mismo resultado dos veces, la cola no lo repite (y el worker es idempotente).
    await this.cola.add(TAREA_FAL_RESULTADO, datos, { jobId: idFalResultado(datos.requestId), attempts: 5, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: { age: 24 * 3600 }, removeOnFail: { age: 7 * 24 * 3600 } });
  };
  private cola: Queue<DatosFalResultado> | undefined;

  async recibir(cuerpo: Buffer | undefined, cabeceras: IncomingHttpHeaders): Promise<{ recibido: true; requestId: string }> {
    const crudo = Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.alloc(0);
    const r = await this.jwks.verificar(leerCabeceras(cabeceras), crudo);
    if (!r.valida) throw new UnauthorizedException({ codigo: 'FIRMA_NO_VALIDA', mensaje: `La firma del webhook de fal no es válida: ${r.motivo}` });
    const texto = crudo.toString('utf8');
    const w = leerWebhookFal(texto);
    if (!w || w.requestId !== r.requestId) throw new UnprocessableEntityException({ codigo: 'EVENTO_NO_VALIDO', mensaje: 'El cuerpo no es un resultado de fal o su request_id no coincide con el firmado' });
    await this.encolar({ requestId: w.requestId, cuerpo: texto });
    return { recibido: true, requestId: w.requestId };
  }

  async onModuleDestroy(): Promise<void> {
    await this.cola?.close();
  }
}
