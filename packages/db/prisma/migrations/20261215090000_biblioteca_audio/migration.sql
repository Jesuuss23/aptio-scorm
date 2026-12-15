-- HU-2010 (ADR-025) · Biblioteca de música y efectos de la organización.
CREATE TABLE "PiezaAudio" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tono" TEXT,
    "uso" TEXT,
    "modelo" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "duracionSeg" INTEGER NOT NULL,
    "buclePerfecto" BOOLEAN NOT NULL DEFAULT false,
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "motivo" TEXT,
    "peticionId" UUID,
    "requestId" TEXT,
    "recursoId" UUID,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "creadoPorId" UUID NOT NULL,
    "aprobadaPorId" UUID,
    "aprobadaEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PiezaAudio_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PiezaAudio_organizacionId_tipo_estado_idx" ON "PiezaAudio"("organizacionId", "tipo", "estado");

ALTER TABLE "PiezaAudio" ADD CONSTRAINT "PiezaAudio_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
