-- Wiederkehrende Rechnungen (Abos) und Mahnwesen.
-- Von Hand: Document/CompanySettings per ADD COLUMN statt Tabellen-Neuaufbau (GoBD-Trigger, siehe README).

-- CreateTable
CREATE TABLE "RecurringInvoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "templateId" TEXT,
    "interval" TEXT NOT NULL DEFAULT 'MONTHLY',
    "nextRunDate" DATETIME NOT NULL,
    "endDate" DATETIME,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "autoFinalize" BOOLEAN NOT NULL DEFAULT false,
    "draft" TEXT NOT NULL,
    "netTotal" DECIMAL NOT NULL DEFAULT 0,
    "lastRunAt" DATETIME,
    "runCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RecurringInvoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RecurringInvoice_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocumentTemplate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DunningNotice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" DATETIME NOT NULL,
    "invoiceGross" DECIMAL NOT NULL,
    "paidAmount" DECIMAL NOT NULL,
    "openAmount" DECIMAL NOT NULL,
    "fee" DECIMAL NOT NULL DEFAULT 0,
    "totalDue" DECIMAL NOT NULL,
    "archivedPdfPath" TEXT,
    "archivedPdfSha256" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DunningNotice_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "CompanySettings" ADD COLUMN "dunningFeeLevel2" DECIMAL NOT NULL DEFAULT 5;
ALTER TABLE "CompanySettings" ADD COLUMN "dunningFeeLevel3" DECIMAL NOT NULL DEFAULT 5;
ALTER TABLE "CompanySettings" ADD COLUMN "dunningDays" INTEGER NOT NULL DEFAULT 7;

ALTER TABLE "Document" ADD COLUMN "recurringInvoiceId" TEXT REFERENCES "RecurringInvoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "RecurringInvoice_active_nextRunDate_idx" ON "RecurringInvoice"("active", "nextRunDate");
CREATE INDEX "DunningNotice_documentId_idx" ON "DunningNotice"("documentId");
