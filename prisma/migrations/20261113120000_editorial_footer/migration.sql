-- Fußzeilen-Stil der Vorlage: COLUMNS (Spalten mit Linie, bisher) oder EDITORIAL (Akzentbalken, Mono-Raster)
ALTER TABLE "DocumentTemplate" ADD COLUMN "footerStyle" TEXT NOT NULL DEFAULT 'COLUMNS';

-- Finanzamt für die Fußzeile („FA Lichtenberg“)
ALTER TABLE "CompanySettings" ADD COLUMN "taxOffice" TEXT;
