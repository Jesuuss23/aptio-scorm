-- HU-2013 (ADR-025) · Ficha del personaje del cliente y sus 4 tomas.
CREATE TABLE "FichaPersonaje" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "clienteId" UUID NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "versionKit" INTEGER NOT NULL,
    "creadoPorId" UUID NOT NULL,
    "aprobadaPorId" UUID,
    "aprobadaEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichaPersonaje_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FichaPersonajeToma" (
    "id" UUID NOT NULL,
    "fichaId" UUID NOT NULL,
    "toma" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "prompt" TEXT NOT NULL,
    "motivo" TEXT,
    "peticionId" UUID,
    "requestId" TEXT,
    "recursoId" UUID,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,

    CONSTRAINT "FichaPersonajeToma_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FichaPersonaje_clienteId_creadoEn_idx" ON "FichaPersonaje"("clienteId", "creadoEn");

CREATE UNIQUE INDEX "FichaPersonajeToma_fichaId_toma_key" ON "FichaPersonajeToma"("fichaId", "toma");

ALTER TABLE "FichaPersonaje" ADD CONSTRAINT "FichaPersonaje_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "FichaPersonajeToma" ADD CONSTRAINT "FichaPersonajeToma_fichaId_fkey" FOREIGN KEY ("fichaId") REFERENCES "FichaPersonaje"("id") ON DELETE CASCADE ON UPDATE CASCADE;
