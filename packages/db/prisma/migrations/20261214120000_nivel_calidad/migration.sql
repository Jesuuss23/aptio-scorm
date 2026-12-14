-- HU-2001 (ADR-026) · Nivel de calidad de la generación: el del kit del cliente, el propio del curso y el de cada trabajo de IA.
ALTER TABLE "KitMarca" ADD COLUMN "nivelCalidad" TEXT NOT NULL DEFAULT 'estandar';
ALTER TABLE "Proyecto" ADD COLUMN "nivelCalidad" TEXT;
ALTER TABLE "TrabajoIA" ADD COLUMN "nivelCalidad" TEXT;
