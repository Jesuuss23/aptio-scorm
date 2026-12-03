// ADR-017 · Variables de revisión para los prompts de las etapas 1 a 3: la propuesta anterior y las indicaciones del
// diseñador al rehacer. Ambas van neutralizadas (pueden traer texto copiado del documento del cliente) para que nada
// cierre los bloques <propuesta_anterior> ni <indicaciones_disenador>.
import { neutralizar } from '@aptio/ai';
import { indicacionesParaPrompt } from '@aptio/schema/generacion';
import type { ContextoEtapa } from '../generar.js';

export function variablesRevision(ctx: Pick<ContextoEtapa, 'indicaciones' | 'anterior'>, anterior: unknown = ctx.anterior) {
  const rehacer = ctx.indicaciones !== undefined;
  return {
    indicaciones: neutralizar(indicacionesParaPrompt(ctx.indicaciones)),
    propuestaAnterior: rehacer && anterior !== undefined ? neutralizar(JSON.stringify(anterior)) : '(ninguna)',
  };
}
