-- HU-2002 (ADR-025) · Peticiones a plataformas de IA multimedia (fal, OpenAI) que se resuelven por webhook o consulta.
CREATE TABLE "PeticionIA" (
    "id" UUID NOT NULL,
    "organizacionId" UUID,
    "proyectoId" UUID,
    "trabajoIAId" UUID,
    "plataforma" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "requestId" TEXT,
    "etapa" TEXT NOT NULL,
    "referencia" JSONB,
    "entrada" JSONB NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'ENVIADA',
    "esVideo" BOOLEAN NOT NULL DEFAULT false,
    "reintentos" INTEGER NOT NULL DEFAULT 0,
    "tipoError" TEXT,
    "error" TEXT,
    "salida" JSONB,
    "archivos" JSONB,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "costoEsEstimado" BOOLEAN NOT NULL DEFAULT true,
    "nivelCalidad" TEXT,
    "enviadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completadaEn" TIMESTAMP(3),

    CONSTRAINT "PeticionIA_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PeticionIA_requestId_key" ON "PeticionIA"("requestId");
CREATE INDEX "PeticionIA_estado_enviadaEn_idx" ON "PeticionIA"("estado", "enviadaEn");
CREATE INDEX "PeticionIA_organizacionId_enviadaEn_idx" ON "PeticionIA"("organizacionId", "enviadaEn");
