-- Abschlags- und Schlussrechnungen nach Zahlungsplan. Nur neue Spalten, keine Neuanlage der Tabelle: Die GoBD-Trigger
-- auf "Document" bleiben unberührt.
ALTER TABLE "Document" ADD COLUMN "installmentKind" TEXT;
ALTER TABLE "Document" ADD COLUMN "installmentNo" INTEGER;
