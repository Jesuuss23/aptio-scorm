-- ADR-017 · fase 3, parte 2: cambios a mano en los textos de la propuesta al aprobar una etapa.
-- AlterTable
ALTER TABLE "RevisionEtapa" ADD COLUMN "ediciones" JSONB;
