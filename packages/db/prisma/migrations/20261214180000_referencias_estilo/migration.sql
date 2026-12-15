-- HU-2004 (ADR-025) · Referencias de estilo del kit para las ilustraciones de Nano Banana Pro.
ALTER TABLE "KitMarca" ADD COLUMN "referenciasEstilo" JSONB NOT NULL DEFAULT '[]';
