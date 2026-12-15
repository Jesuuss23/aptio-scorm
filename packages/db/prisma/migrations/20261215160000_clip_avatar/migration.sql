-- HU-2015 (ADR-025) · Clips hablados del personaje del cliente.
CREATE TABLE "ClipAvatar" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "cursoId" UUID NOT NULL,
    "pantallaId" TEXT NOT NULL,
    "idioma" TEXT NOT NULL DEFAULT 'es',
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "modelo" TEXT NOT NULL,
    "respaldo" BOOLEAN NOT NULL DEFAULT false,
    "motivoRespaldo" TEXT,
    "duracionS" DOUBLE PRECISION NOT NULL,
    "costoEstimadoUsd" DECIMAL(10,4) NOT NULL,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "motivo" TEXT,
    "peticionId" UUID,
    "requestId" TEXT,
    "imagenRecursoId" UUID NOT NULL,
    "audioRecursoId" UUID NOT NULL,
    "subtitulosRecursoId" UUID,
    "videoRecursoId" UUID,
    "posterRecursoId" UUID,
    "bytes" INTEGER,
    "creadoPorId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClipAvatar_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClipAvatar_cursoId_pantallaId_idx" ON "ClipAvatar"("cursoId", "pantallaId");

ALTER TABLE "ClipAvatar" ADD CONSTRAINT "ClipAvatar_cursoId_fkey" FOREIGN KEY ("cursoId") REFERENCES "Curso"("id") ON DELETE CASCADE ON UPDATE CASCADE;
