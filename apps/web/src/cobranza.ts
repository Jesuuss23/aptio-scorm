// HU-1708 · El estado de cobranza compartido por las vistas: el contexto con la solo lectura y el evento para volver a
// pedirlo tras pagar.
import { createContext, useContext } from 'react';
import type { Cobranza, PruebaOrg } from './api';

/** Avisa a la vista global que vuelva a pedir el estado de cobranza (por ejemplo, tras pagar). */
export const EVENTO_COBRANZA = 'aptio:cobranza';
export const avisarCobranza = () => window.dispatchEvent(new Event(EVENTO_COBRANZA));

export const CobranzaContexto = createContext<Cobranza | null>(null);
/** SUP-365 · La prueba gratuita de la organización (null si no es de prueba). */
export const PruebaContexto = createContext<PruebaOrg['prueba']>(null);
/** La cuenta está suspendida o su prueba venció: las vistas deshabilitan generar y editar. */
export function useSoloLectura(): boolean {
  const cobranza = useContext(CobranzaContexto);
  const prueba = useContext(PruebaContexto);
  return cobranza?.estado === 'SUSPENDIDA' || prueba?.vencida === true;
}
