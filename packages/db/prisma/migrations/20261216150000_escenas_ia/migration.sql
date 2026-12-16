-- ADR-028 (entrega 2) · Escenas del kit generadas con IA.
CREATE TABLE "EscenaIa" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "clienteId" UUID NOT NULL,
    "descripcion" TEXT NOT NULL,
    "zona" JSONB NOT NULL,
    "personaje" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "resolucion" TEXT NOT NULL DEFAULT '2K',
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "motivo" TEXT,
    "peticionId" UUID,
    "requestId" TEXT,
    "recursoId" UUID,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "creadoPorId" UUID,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscenaIa_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EscenaIa_clienteId_creadoEn_idx" ON "EscenaIa"("clienteId", "creadoEn");

ALTER TABLE "EscenaIa" ADD CONSTRAINT "EscenaIa_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
