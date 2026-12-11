-- HU-1808 (ADR-018, SUP-379) · Dirección de arte de las ilustraciones guardada en el kit del cliente.
ALTER TABLE "KitMarca" ADD COLUMN "direccionArte" JSONB;
