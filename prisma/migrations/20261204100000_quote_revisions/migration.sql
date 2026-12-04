-- Angebote in neuen Fassungen: Verweis der neuen Fassung auf das ersetzte Angebot (Status SUPERSEDED).
-- Nur eine neue Spalte, keine Neuanlage der Tabelle: Die GoBD-Trigger auf "Document" bleiben unberührt.
-- Die Spalte steht bewusst nicht im Trigger, damit sich Fassungen auch nachträglich verknüpfen lassen.
ALTER TABLE "Document" ADD COLUMN "supersedesId" TEXT REFERENCES "Document" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "Document_supersedesId_key" ON "Document"("supersedesId");
