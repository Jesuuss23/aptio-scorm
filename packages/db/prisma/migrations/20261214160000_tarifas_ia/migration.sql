-- HU-2003 (ADR-025) · Tarifas de IA leídas de la API de fal y topes de gasto de IA por plan.
ALTER TABLE "Plan" ADD COLUMN "limiteIaCursoUsd" DECIMAL(10,2),
ADD COLUMN "limiteIaVideoUsd" DECIMAL(10,2);

CREATE TABLE "TarifaIA" (
    "id" UUID NOT NULL,
    "plataforma" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "unidad" TEXT,
    "unidadOrigen" TEXT NOT NULL,
    "precioUsd" DECIMAL(12,6) NOT NULL,
    "factor4K" DECIMAL(6,2),
    "fuente" TEXT NOT NULL,
    "revisadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TarifaIA_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TarifaIA_plataforma_endpoint_key" ON "TarifaIA"("plataforma", "endpoint");
