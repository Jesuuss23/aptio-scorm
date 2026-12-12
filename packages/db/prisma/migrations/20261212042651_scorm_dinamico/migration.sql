-- AlterEnum
ALTER TYPE "FormatoExportacion" ADD VALUE 'SCORM12_DINAMICO';

-- CreateTable
CREATE TABLE "PublicacionDinamica" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "cursoId" UUID NOT NULL,
    "modoIdioma" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "versionCurso" INTEGER NOT NULL,
    "exportacionId" UUID NOT NULL,
    "datos" JSONB NOT NULL,
    "recursos" JSONB NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PublicacionDinamica_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PublicacionDinamica_token_key" ON "PublicacionDinamica"("token");

-- CreateIndex
CREATE UNIQUE INDEX "PublicacionDinamica_cursoId_modoIdioma_key" ON "PublicacionDinamica"("cursoId", "modoIdioma");

-- AddForeignKey
ALTER TABLE "PublicacionDinamica" ADD CONSTRAINT "PublicacionDinamica_cursoId_fkey" FOREIGN KEY ("cursoId") REFERENCES "Curso"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicacionDinamica" ADD CONSTRAINT "PublicacionDinamica_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
