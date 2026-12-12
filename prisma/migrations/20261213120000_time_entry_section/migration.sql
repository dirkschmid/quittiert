-- Zeiten auf einen Abschnitt eines Angebots erfassen (optional): Angebot und Kennung des Abschnitts.
-- Nur neue Spalten, keine Neuanlage der Tabelle.
ALTER TABLE "TimeEntry" ADD COLUMN "quoteId" TEXT REFERENCES "Document" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TimeEntry" ADD COLUMN "quoteSection" TEXT;
CREATE INDEX "TimeEntry_quoteId_idx" ON "TimeEntry"("quoteId");
