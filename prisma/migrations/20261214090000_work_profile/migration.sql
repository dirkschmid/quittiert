-- Arbeitsweise und Einrichtungsassistent: nur neue Spalten, keine Neuanlage der Tabelle.
ALTER TABLE "CompanySettings" ADD COLUMN "usesTime" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CompanySettings" ADD COLUMN "usesProjects" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CompanySettings" ADD COLUMN "usesTrips" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CompanySettings" ADD COLUMN "usesRecurring" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CompanySettings" ADD COLUMN "workProfileAt" DATETIME;
ALTER TABLE "CompanySettings" ADD COLUMN "setupCompletedAt" DATETIME;
