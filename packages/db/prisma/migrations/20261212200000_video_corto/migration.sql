-- HU-1901 · Videos cortos para redes (IA-24): nuevo formato de exportación y sus opciones (guion revisado y formato).
ALTER TYPE "FormatoExportacion" ADD VALUE 'VIDEO_CORTO';
ALTER TABLE "Exportacion" ADD COLUMN "opciones" JSONB;
