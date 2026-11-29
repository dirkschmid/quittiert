-- Layout-Varianten der Vorlagen: CLASSIC (bisher), HORIZON (Metadaten-Leiste), COLOR_HEADER (Farbkopf),
-- ACCENT_BANNER (Titel-Banner). Optional ein SEPA-GiroCode (EPC-QR) auf Rechnungen im Layout HORIZON.
ALTER TABLE "DocumentTemplate" ADD COLUMN "layout" TEXT NOT NULL DEFAULT 'CLASSIC';
ALTER TABLE "DocumentTemplate" ADD COLUMN "showGiroCode" BOOLEAN NOT NULL DEFAULT true;
