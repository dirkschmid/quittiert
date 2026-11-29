-- Zeilenabstand der Positionstabelle je Vorlage (COMFORTABLE | COMPACT)
ALTER TABLE "DocumentTemplate" ADD COLUMN "tableDensity" TEXT NOT NULL DEFAULT 'COMFORTABLE';
