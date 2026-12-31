-- HU-2025 (ADR-037) · «Dar movimiento» a una ilustración con Gemini Omni.
CREATE TABLE "MovimientoImagen" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "cursoId" UUID NOT NULL,
    "pantallaId" TEXT NOT NULL,
    "bloqueId" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "modelo" TEXT NOT NULL,
    "duracionS" INTEGER NOT NULL,
    "indicacion" TEXT,
    "costoEstimadoUsd" DECIMAL(10,4) NOT NULL,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "motivo" TEXT,
    "imagenRecursoId" UUID NOT NULL,
    "videoRecursoId" UUID,
    "bytes" INTEGER,
    "tomadoEn" TIMESTAMP(3),
    "creadoPorId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimientoImagen_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MovimientoImagen_cursoId_pantallaId_idx" ON "MovimientoImagen"("cursoId", "pantallaId");
ALTER TABLE "MovimientoImagen" ADD CONSTRAINT "MovimientoImagen_cursoId_fkey" FOREIGN KEY ("cursoId") REFERENCES "Curso"("id") ON DELETE CASCADE ON UPDATE CASCADE;
