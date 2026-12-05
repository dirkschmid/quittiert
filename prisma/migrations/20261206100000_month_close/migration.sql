-- Monatsabschluss: Bestätigung „Alle Belege da“ je Monat
-- CreateTable
CREATE TABLE "MonthClose" (
    "month" TEXT NOT NULL PRIMARY KEY,
    "receiptsConfirmedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);

