-- Angebote nachfassen: wann zuletzt nachgefasst (und wie oft), Grund und Notiz einer Absage.
-- Die Felder stehen nicht im GoBD-Trigger: Sie ändern den Inhalt des Angebots nicht, nur den Verlauf.
ALTER TABLE "Document" ADD COLUMN "followedUpAt" DATETIME;
ALTER TABLE "Document" ADD COLUMN "followUpCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Document" ADD COLUMN "rejectionReason" TEXT;
ALTER TABLE "Document" ADD COLUMN "rejectionNote" TEXT;
