-- Bóveda de llaves del superadmin (HU-1801, ADR-013), aditiva.
CREATE TABLE "Llave" (
    "id" UUID NOT NULL,
    "variable" TEXT NOT NULL,
    "cifrado" TEXT NOT NULL,
    "guardadaPorId" UUID,
    "guardadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pruebaEn" TIMESTAMP(3),
    "pruebaOk" BOOLEAN,
    "pruebaMensaje" TEXT,

    CONSTRAINT "Llave_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Llave_variable_key" ON "Llave"("variable");
