-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "shortCode" TEXT;

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#6366F1',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "hourlyRate" DECIMAL,
    "budgetType" TEXT,
    "budget" DECIMAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Project_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ServiceItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "defaultRate" DECIMAL NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'HUR',
    "taxRate" DECIMAL NOT NULL DEFAULT 19,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TimeEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "projectId" TEXT,
    "serviceItemId" TEXT,
    "invoiceId" TEXT,
    "description" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "startTime" DATETIME,
    "endTime" DATETIME,
    "durationMinutes" INTEGER NOT NULL,
    "hourlyRate" DECIMAL NOT NULL,
    "billable" BOOLEAN NOT NULL DEFAULT true,
    "invoiced" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TimeEntry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TimeEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TimeEntry_serviceItemId_fkey" FOREIGN KEY ("serviceItemId") REFERENCES "ServiceItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TimeEntry_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Document" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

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
    "invoiceNumberFormat" TEXT NOT NULL DEFAULT 'YEAR_SEQUENCE',
    "defaultHourlyRate" DECIMAL NOT NULL DEFAULT 95,
    "logoPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CompanySettings" ("accountHolder", "bankName", "bic", "cancellationPrefix", "city", "companyName", "countryCode", "createdAt", "creditNotePrefix", "currency", "datevClientNumber", "datevConsultantNumber", "defaultTaxRate", "email", "iban", "id", "invoicePrefix", "isSmallBusiness", "legalForm", "logoPath", "ownerName", "paymentTermDays", "phone", "quotePrefix", "quoteValidityDays", "registerCourt", "registerNumber", "street", "taxNumber", "taxationMethod", "updatedAt", "vatId", "vatPeriod", "website", "zip") SELECT "accountHolder", "bankName", "bic", "cancellationPrefix", "city", "companyName", "countryCode", "createdAt", "creditNotePrefix", "currency", "datevClientNumber", "datevConsultantNumber", "defaultTaxRate", "email", "iban", "id", "invoicePrefix", "isSmallBusiness", "legalForm", "logoPath", "ownerName", "paymentTermDays", "phone", "quotePrefix", "quoteValidityDays", "registerCourt", "registerNumber", "street", "taxNumber", "taxationMethod", "updatedAt", "vatId", "vatPeriod", "website", "zip" FROM "CompanySettings";
DROP TABLE "CompanySettings";
ALTER TABLE "new_CompanySettings" RENAME TO "CompanySettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Project_customerId_status_idx" ON "Project"("customerId", "status");

-- CreateIndex
CREATE INDEX "TimeEntry_customerId_invoiced_idx" ON "TimeEntry"("customerId", "invoiced");

-- CreateIndex
CREATE INDEX "TimeEntry_projectId_idx" ON "TimeEntry"("projectId");

-- CreateIndex
CREATE INDEX "TimeEntry_date_idx" ON "TimeEntry"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_shortCode_key" ON "Customer"("shortCode");

