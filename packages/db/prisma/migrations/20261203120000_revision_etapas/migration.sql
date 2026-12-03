-- ADR-017 · Revisión humana en cada etapa: estado EN_REVISION y rondas de revisión.
-- CreateEnum
CREATE TYPE "DecisionEtapa" AS ENUM ('APROBADA', 'REHACER');

-- AlterEnum
ALTER TYPE "EstadoTrabajo" ADD VALUE 'EN_REVISION' AFTER 'EN_CURSO';

-- CreateTable
CREATE TABLE "RevisionEtapa" (
    "id" UUID NOT NULL,
    "etapaId" UUID NOT NULL,
    "ronda" INTEGER NOT NULL,
    "decision" "DecisionEtapa" NOT NULL,
    "indicaciones" JSONB,
    "verificacion" JSONB,
    "autorId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevisionEtapa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RevisionEtapa_etapaId_ronda_key" ON "RevisionEtapa"("etapaId", "ronda");

-- AddForeignKey
ALTER TABLE "RevisionEtapa" ADD CONSTRAINT "RevisionEtapa_etapaId_fkey" FOREIGN KEY ("etapaId") REFERENCES "GeneracionEtapa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

