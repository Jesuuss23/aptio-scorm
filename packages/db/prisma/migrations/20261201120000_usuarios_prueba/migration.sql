-- Usuarios de prueba (SUP-365): prueba gratuita por organización, aditiva.
CREATE TYPE "EstadoPrueba" AS ENUM ('ACTIVA', 'VENCIDA', 'CONVERTIDA');

CREATE TABLE "PruebaGratuita" (
    "id" UUID NOT NULL,
    "organizacionId" UUID NOT NULL,
    "correo" TEXT NOT NULL,
    "rol" "Rol" NOT NULL,
    "dias" INTEGER NOT NULL,
    "capsulas" INTEGER NOT NULL,
    "permiteDescarga" BOOLEAN NOT NULL DEFAULT false,
    "estado" "EstadoPrueba" NOT NULL DEFAULT 'ACTIVA',
    "iniciaEn" TIMESTAMP(3) NOT NULL,
    "venceEn" TIMESTAMP(3) NOT NULL,
    "invitadoPorId" UUID,
    "aviso3DiasEn" TIMESTAMP(3),
    "aviso1DiaEn" TIMESTAMP(3),
    "convertidaEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PruebaGratuita_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PruebaGratuita_organizacionId_key" ON "PruebaGratuita"("organizacionId");
CREATE INDEX "PruebaGratuita_estado_venceEn_idx" ON "PruebaGratuita"("estado", "venceEn");

ALTER TABLE "PruebaGratuita" ADD CONSTRAINT "PruebaGratuita_organizacionId_fkey" FOREIGN KEY ("organizacionId") REFERENCES "Organizacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
