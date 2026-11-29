-- Voreinstellung: neue Angebote starten gegliedert (Teil A, Abschnitt A1) statt als einfache Positionsliste
ALTER TABLE "CompanySettings" ADD COLUMN "quoteStartStructured" BOOLEAN NOT NULL DEFAULT false;
