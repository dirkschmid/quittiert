/*
  Warnings:

  - You are about to drop the column `logoPath` on the `DocumentTemplate` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "DocumentItem" ADD COLUMN "articleNumber" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DocumentTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "logoDataUrl" TEXT,
    "logoPosition" TEXT NOT NULL DEFAULT 'RIGHT',
    "logoWidth" INTEGER NOT NULL DEFAULT 45,
    "primaryColor" TEXT NOT NULL DEFAULT '#0F172A',
    "secondaryColor" TEXT NOT NULL DEFAULT '#059669',
    "fontFamily" TEXT NOT NULL DEFAULT 'Inter',
    "showSenderLine" BOOLEAN NOT NULL DEFAULT true,
    "infoBlockPosition" TEXT NOT NULL DEFAULT 'RIGHT',
    "infoShowCustomerNumber" BOOLEAN NOT NULL DEFAULT true,
    "infoShowServiceDate" BOOLEAN NOT NULL DEFAULT true,
    "infoShowDueDate" BOOLEAN NOT NULL DEFAULT true,
    "infoShowContact" BOOLEAN NOT NULL DEFAULT true,
    "showFoldMarks" BOOLEAN NOT NULL DEFAULT true,
    "showPositionNumber" BOOLEAN NOT NULL DEFAULT true,
    "showArticleNumber" BOOLEAN NOT NULL DEFAULT false,
    "showUnit" BOOLEAN NOT NULL DEFAULT true,
    "showUnitPrice" BOOLEAN NOT NULL DEFAULT true,
    "showDiscount" BOOLEAN NOT NULL DEFAULT false,
    "showTaxRate" BOOLEAN NOT NULL DEFAULT true,
    "showItemDescription" BOOLEAN NOT NULL DEFAULT true,
    "quoteIntroText" TEXT,
    "quoteClosingText" TEXT,
    "invoiceIntroText" TEXT,
    "invoiceClosingText" TEXT,
    "footerAutoFill" BOOLEAN NOT NULL DEFAULT true,
    "footerColumnCount" INTEGER NOT NULL DEFAULT 3,
    "footerColumn1" TEXT,
    "footerColumn2" TEXT,
    "footerColumn3" TEXT,
    "footerColumn4" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_DocumentTemplate" ("createdAt", "fontFamily", "footerColumn1", "footerColumn2", "footerColumn3", "id", "invoiceClosingText", "invoiceIntroText", "isDefault", "logoPosition", "logoWidth", "name", "primaryColor", "quoteClosingText", "quoteIntroText", "secondaryColor", "showDiscount", "showItemDescription", "showPositionNumber", "showTaxRate", "showUnit", "updatedAt") SELECT "createdAt", "fontFamily", "footerColumn1", "footerColumn2", "footerColumn3", "id", "invoiceClosingText", "invoiceIntroText", "isDefault", "logoPosition", "logoWidth", "name", "primaryColor", "quoteClosingText", "quoteIntroText", "secondaryColor", "showDiscount", "showItemDescription", "showPositionNumber", "showTaxRate", "showUnit", "updatedAt" FROM "DocumentTemplate";
DROP TABLE "DocumentTemplate";
ALTER TABLE "new_DocumentTemplate" RENAME TO "DocumentTemplate";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- logoWidth wird ab jetzt in mm statt px gespeichert
UPDATE "DocumentTemplate" SET "logoWidth" = 45 WHERE "logoWidth" > 90;
