-- Beauftragte Optionen eines Angebots. Nur eine neue Spalte, keine Neuanlage der Tabelle: Die GoBD-Trigger auf
-- "Document" bleiben unberührt, die Spalte bleibt nach dem Festschreiben änderbar (wie Status und acceptedAt).
ALTER TABLE "Document" ADD COLUMN "acceptedOptions" TEXT;
