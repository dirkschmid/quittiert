-- Logos liegen jetzt als Datei in storage/uploads/logos; die Spalte hält nur noch den Dateinamen.
-- Vorhandene Data-URLs bleiben lesbar und werden beim nächsten Speichern der Vorlage zur Datei.
ALTER TABLE "DocumentTemplate" RENAME COLUMN "logoDataUrl" TO "logoPath";
