-- HU-2024 · Enlace público de un paquete exportado (SCORM 1.2 o HTML).
CREATE TABLE "EnlaceMaterial" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "exportacionId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "aperturas" INTEGER NOT NULL DEFAULT 0,
    "creadoPorId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnlaceMaterial_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnlaceMaterial_exportacionId_key" ON "EnlaceMaterial"("exportacionId");
CREATE UNIQUE INDEX "EnlaceMaterial_token_key" ON "EnlaceMaterial"("token");
CREATE INDEX "EnlaceMaterial_organizacionId_idx" ON "EnlaceMaterial"("organizacionId");
ALTER TABLE "EnlaceMaterial" ADD CONSTRAINT "EnlaceMaterial_exportacionId_fkey" FOREIGN KEY ("exportacionId") REFERENCES "Exportacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnlaceMaterial" ADD CONSTRAINT "EnlaceMaterial_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
