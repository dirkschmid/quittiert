-- AlterTable
ALTER TABLE "Receipt" ADD COLUMN "ocrDetected" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "ocrSource" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "taxLines" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "thumbnailDataUrl" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CompanySettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "companyName" TEXT NOT NULL,
    "legalForm" TEXT,
    "ownerName" TEXT,
    "street" TEXT NOT NULL,
    "zip" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'DE',
    "email" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "vatId" TEXT,
    "taxNumber" TEXT,
    "isSmallBusiness" BOOLEAN NOT NULL DEFAULT false,
    "defaultTaxRate" DECIMAL NOT NULL DEFAULT 19,
    "registerCourt" TEXT,
    "registerNumber" TEXT,
    "bankName" TEXT,
    "accountHolder" TEXT,
    "iban" TEXT,
    "bic" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "paymentTermDays" INTEGER NOT NULL DEFAULT 14,
    "quoteValidityDays" INTEGER NOT NULL DEFAULT 30,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'RE',
    "quotePrefix" TEXT NOT NULL DEFAULT 'AN',
    "creditNotePrefix" TEXT NOT NULL DEFAULT 'GU',
    "cancellationPrefix" TEXT NOT NULL DEFAULT 'ST',
    "taxationMethod" TEXT NOT NULL DEFAULT 'IST',
    "vatPeriod" TEXT NOT NULL DEFAULT 'MONTHLY',
    "datevConsultantNumber" INTEGER,
    "datevClientNumber" INTEGER,
    "logoPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CompanySettings" ("accountHolder", "bankName", "bic", "cancellationPrefix", "city", "companyName", "countryCode", "createdAt", "creditNotePrefix", "currency", "defaultTaxRate", "email", "iban", "id", "invoicePrefix", "isSmallBusiness", "legalForm", "logoPath", "ownerName", "paymentTermDays", "phone", "quotePrefix", "quoteValidityDays", "registerCourt", "registerNumber", "street", "taxNumber", "updatedAt", "vatId", "website", "zip") SELECT "accountHolder", "bankName", "bic", "cancellationPrefix", "city", "companyName", "countryCode", "createdAt", "creditNotePrefix", "currency", "defaultTaxRate", "email", "iban", "id", "invoicePrefix", "isSmallBusiness", "legalForm", "logoPath", "ownerName", "paymentTermDays", "phone", "quotePrefix", "quoteValidityDays", "registerCourt", "registerNumber", "street", "taxNumber", "updatedAt", "vatId", "website", "zip" FROM "CompanySettings";
DROP TABLE "CompanySettings";
ALTER TABLE "new_CompanySettings" RENAME TO "CompanySettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
