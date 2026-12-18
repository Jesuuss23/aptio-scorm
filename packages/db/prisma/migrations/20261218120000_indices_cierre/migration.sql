-- Cierre §6 · Claves foráneas sin índice: se listan y se borran en cascada por organización, proyecto o curso.
CREATE INDEX "Curso_organizacionId_idx" ON "Curso"("organizacionId");
CREATE INDEX "Generacion_proyectoId_idx" ON "Generacion"("proyectoId");
CREATE INDEX "Generacion_organizacionId_idx" ON "Generacion"("organizacionId");
CREATE INDEX "Exportacion_cursoId_idx" ON "Exportacion"("cursoId");
CREATE INDEX "Exportacion_organizacionId_idx" ON "Exportacion"("organizacionId");
CREATE INDEX "MaterialFuente_proyectoId_idx" ON "MaterialFuente"("proyectoId");
