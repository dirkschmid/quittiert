-- Jahresabschluss: abgehakte Punkte und Abschlussdatum je Jahr
CREATE TABLE "YearClose" (
    "year" INTEGER NOT NULL PRIMARY KEY,
    "manual" TEXT NOT NULL DEFAULT '[]',
    "closedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);
