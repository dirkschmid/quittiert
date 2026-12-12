-- Projekt an Angebot und Rechnung: optionale Zuordnung, beim Umwandeln übernommen.
-- Nur eine neue Spalte, keine Neuanlage der Tabelle: Die GoBD-Trigger auf "Document" bleiben unberührt.
-- Die Spalte steht bewusst nicht im Trigger, damit sich ein Projekt auch nach dem Festschreiben zuordnen lässt.
ALTER TABLE "Document" ADD COLUMN "projectId" TEXT REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Document_projectId_idx" ON "Document"("projectId");
