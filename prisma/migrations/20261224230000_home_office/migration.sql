-- Homeoffice-Tage für die Tagespauschale (EÜR). Nur neue Tabellen: Die GoBD-Trigger bleiben unberührt.
CREATE TABLE "HomeOfficeDay" (
    "date" TEXT NOT NULL PRIMARY KEY,
    "atHome" BOOLEAN NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "HomeOfficeYear" (
    "year" INTEGER NOT NULL PRIMARY KEY,
    "otherJobDays" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);
