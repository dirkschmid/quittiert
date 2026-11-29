-- AlterTable
ALTER TABLE "CompanySettings" ADD COLUMN "taxReservePercent" DECIMAL NOT NULL DEFAULT 35;

-- CreateTable
CREATE TABLE "TaxReserveYear" (
    "year" INTEGER NOT NULL PRIMARY KEY,
    "savedAmount" DECIMAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);
