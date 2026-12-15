// HU-2016 (ADR-025) · Voz diseñada desde una descripción. La API crea la voz en GENERANDO y encola su id en la cola
// `fal`; aquí se envía al diseñador de voces de ElevenLabs (Eleven v3) con la descripción, la frase de muestra y el
// nombre. Al completar, la muestra queda como audio del cliente y la voz guardada (`voice_id`) se prueba con una frase
// corta en Eleven v4 (COMPROBANDO): solo si esa prueba sale, la voz queda LISTA y se puede elegir para el kit. Si fal no
// devuelve la voz guardada o Eleven v4 la rechaza, queda en ERROR con el motivo (SUP-428).
import { entradaElevenV4, MODELO_ELEVEN_V4 } from '@aptio/ai';
import { Prisma, type PrismaClient } from '@aptio/db';
import { ENDPOINT_DISENO_VOZ, entradaDisenoVoz, FRASE_PRUEBA_V4, resultadoDisenoVoz } from '@aptio/schema/voz-disenada';
import { type AlCompletarFal, type AlFallarFal, type ArchivoGuardado, type DependenciasFal, enviarPeticionFal } from './fal.js';

export const ETAPA_VOZ_DISENADA = 'VOZ_DISENADA';
export const ETAPA_VOZ_DISENADA_PRUEBA = 'VOZ_DISENADA_PRUEBA';
export const LICENCIA_VOZ_DISENADA = 'Voz diseñada con ElevenLabs en fal.ai · uso comercial (plan de pago); creada para el cliente';

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);
const vozDe = (p: { referencia: unknown }) => (p.referencia as { vozId?: string } | null)?.vozId;

/** Envía el diseño de la voz a fal (una sola vez). Devuelve el estado de la voz. */
export async function generarVoz(bd: PrismaClient, deps: DependenciasFal, vozId: string): Promise<string> {
  const voz = await bd.vozDisenada.findUnique({ where: { id: vozId } });
  if (!voz) return 'desconocida';
  if (voz.estado !== 'GENERANDO' || voz.peticionId) return voz.estado;
  try {
    const p = await enviarPeticionFal(bd, deps, {
      etapa: ETAPA_VOZ_DISENADA, endpoint: ENDPOINT_DISENO_VOZ, entrada: entradaDisenoVoz(voz),
      organizacionId: voz.organizacionId, referencia: { vozId },
    });
    await bd.vozDisenada.updateMany({ where: { id: vozId, peticionId: null }, data: { peticionId: p.id } });
  } catch (e) {
    await bd.vozDisenada.updateMany({ where: { id: vozId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: mensaje(e) } });
  }
  return (await bd.vozDisenada.findUniqueOrThrow({ where: { id: vozId } })).estado;
}

/** Guarda un audio de fal como recurso del cliente, con su procedencia. */
async function guardarAudio(bd: PrismaClient, voz: { id: string; organizacionId: string; clienteId: string; nombre: string }, archivo: ArchivoGuardado, peticion: { id: string; endpoint: string; requestId: string | null }, tipo: 'muestra' | 'prueba-v4'): Promise<string> {
  const r = await bd.recurso.create({
    data: {
      organizacionId: voz.organizacionId, clienteId: voz.clienteId, tipo: 'AUDIO', origen: 'GENERADO', claveS3: archivo.clave, mime: archivo.mime, bytes: BigInt(archivo.bytes),
      hash: archivo.hash ?? `fal:${peticion.requestId ?? peticion.id}`, nombre: `voz-${voz.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${tipo}.mp3`,
      proveedor: 'fal', modelo: peticion.endpoint, licencia: LICENCIA_VOZ_DISENADA, metadatos: { vozDisenadaId: voz.id, tipo, requestId: peticion.requestId },
    },
  });
  return r.id;
}

/**
 * Al completar el diseño: guarda la muestra y la voz, y la prueba en Eleven v4. `deps` es una función porque las
 * dependencias de fal incluyen este mismo manejador.
 */
export function crearAlCompletarVoz(deps: () => DependenciasFal): AlCompletarFal {
  return async (bd, peticion, archivos) => {
    const vozId = vozDe(peticion);
    if (!vozId) return;
    const voz = await bd.vozDisenada.findUnique({ where: { id: vozId } });
    if (!voz || voz.estado !== 'GENERANDO') return;
    const { voiceId, semilla } = resultadoDisenoVoz(peticion.salida);
    const audio = archivos.find((a) => a.tipo === 'audio');
    const muestraRecursoId = audio ? await guardarAudio(bd, voz, audio, peticion, 'muestra') : null;
    const costo = new Prisma.Decimal(peticion.costoUsd ?? 0);
    if (!voiceId) {
      await bd.vozDisenada.update({ where: { id: vozId }, data: { estado: 'ERROR', motivo: 'El diseñador no devolvió la voz guardada', semilla, muestraRecursoId, costoUsd: costo, peticionId: peticion.id } });
      return;
    }
    await bd.vozDisenada.update({ where: { id: vozId }, data: { estado: 'COMPROBANDO', voiceId, semilla, muestraRecursoId, costoUsd: costo, peticionId: peticion.id } });
    try {
      const prueba = await enviarPeticionFal(bd, deps(), {
        etapa: ETAPA_VOZ_DISENADA_PRUEBA, endpoint: MODELO_ELEVEN_V4, entrada: entradaElevenV4(FRASE_PRUEBA_V4, voiceId, 'es', 1),
        organizacionId: voz.organizacionId, referencia: { vozId },
      });
      await bd.vozDisenada.updateMany({ where: { id: vozId, pruebaPeticionId: null }, data: { pruebaPeticionId: prueba.id } });
    } catch (e) {
      await bd.vozDisenada.updateMany({ where: { id: vozId, estado: 'COMPROBANDO' }, data: { estado: 'ERROR', motivo: `No se pudo probar la voz en Eleven v4: ${mensaje(e)}` } });
    }
  };
}

/** Si el diseño falla, la voz queda en ERROR con el motivo. */
export const alFallarVoz: AlFallarFal = async (bd, peticion, motivo) => {
  const vozId = vozDe(peticion);
  if (!vozId) return;
  await bd.vozDisenada.updateMany({ where: { id: vozId, estado: 'GENERANDO' }, data: { estado: 'ERROR', motivo: motivo.error.slice(0, 500), peticionId: peticion.id } });
};

/** La prueba en Eleven v4 salió: la voz queda LISTA, con la frase de prueba para escucharla. */
export const alCompletarPruebaVoz: AlCompletarFal = async (bd, peticion, archivos) => {
  const vozId = vozDe(peticion);
  if (!vozId) return;
  const voz = await bd.vozDisenada.findUnique({ where: { id: vozId } });
  if (!voz || voz.estado !== 'COMPROBANDO') return;
  const audio = archivos.find((a) => a.tipo === 'audio');
  if (!audio) {
    await bd.vozDisenada.update({ where: { id: vozId }, data: { estado: 'ERROR', motivo: 'Eleven v4 no devolvió audio con esta voz', pruebaPeticionId: peticion.id } });
    return;
  }
  const pruebaRecursoId = await guardarAudio(bd, voz, audio, peticion, 'prueba-v4');
  await bd.vozDisenada.update({
    where: { id: vozId },
    data: { estado: 'LISTA', pruebaRecursoId, pruebaPeticionId: peticion.id, costoUsd: { increment: new Prisma.Decimal(peticion.costoUsd ?? 0) } },
  });
};

/** Eleven v4 rechazó la voz: queda en ERROR y no se ofrece para el kit. */
export const alFallarPruebaVoz: AlFallarFal = async (bd, peticion, motivo) => {
  const vozId = vozDe(peticion);
  if (!vozId) return;
  await bd.vozDisenada.updateMany({ where: { id: vozId, estado: 'COMPROBANDO' }, data: { estado: 'ERROR', motivo: `La voz no funciona en Eleven v4: ${motivo.error}`.slice(0, 500), pruebaPeticionId: peticion.id } });
};
