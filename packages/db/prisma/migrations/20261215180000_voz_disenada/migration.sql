-- CreateTable
CREATE TABLE "VozDisenada" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "clienteId" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'GENERANDO',
    "voiceId" TEXT,
    "semilla" INTEGER,
    "muestraRecursoId" UUID,
    "pruebaRecursoId" UUID,
    "costoEstimadoUsd" DECIMAL(10,4) NOT NULL,
    "costoUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "motivo" TEXT,
    "peticionId" UUID,
    "pruebaPeticionId" UUID,
    "creadoPorId" UUID NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VozDisenada_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VozDisenada_clienteId_creadoEn_idx" ON "VozDisenada"("clienteId", "creadoEn");

-- AddForeignKey
ALTER TABLE "VozDisenada" ADD CONSTRAINT "VozDisenada_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

