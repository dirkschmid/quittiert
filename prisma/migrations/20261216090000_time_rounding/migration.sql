-- Rundung erfasster Zeiten. Nur neue Spalten mit Standardwerten (keine Rundung), keine Neuanlage der Tabelle.
ALTER TABLE "CompanySettings" ADD COLUMN "timeRoundingStep" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "CompanySettings" ADD COLUMN "timeRoundingMode" TEXT NOT NULL DEFAULT 'nearest';
