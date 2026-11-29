-- Beleg: Klärungsbedarf (Status CLARIFY ist ein neuer Wert im Textfeld "status", keine Schemaänderung nötig)
ALTER TABLE "Receipt" ADD COLUMN "clarifyNote" TEXT;
-- Bewirtung: Pflichtangaben Anlass und Teilnehmer
ALTER TABLE "Receipt" ADD COLUMN "entertainmentOccasion" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "entertainmentGuests" TEXT;

-- Einstellungen: Spezialfunktionen einblenden
ALTER TABLE "CompanySettings" ADD COLUMN "advancedFeatures" BOOLEAN NOT NULL DEFAULT false;
-- Bestehende Installationen nutzen die Spezialfunktionen bereits: dort bleiben sie sichtbar.
-- Neue Installationen starten ohne, einschalten unter Einstellungen.
UPDATE "CompanySettings" SET "advancedFeatures" = true;
