-- CreateTable
CREATE TABLE "CompanySettings" (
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
    "logoPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "NumberSequence" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerNumber" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'COMPANY',
    "companyName" TEXT,
    "contactName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "street" TEXT,
    "zip" TEXT,
    "city" TEXT,
    "countryCode" TEXT NOT NULL DEFAULT 'DE',
    "vatId" TEXT,
    "leitwegId" TEXT,
    "buyerReference" TEXT,
    "paymentTermDays" INTEGER,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "archivedAt" DATETIME
);

-- CreateTable
CREATE TABLE "DocumentTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "logoPath" TEXT,
    "logoPosition" TEXT NOT NULL DEFAULT 'RIGHT',
    "logoWidth" INTEGER NOT NULL DEFAULT 160,
    "primaryColor" TEXT NOT NULL DEFAULT '#0F172A',
    "secondaryColor" TEXT NOT NULL DEFAULT '#059669',
    "fontFamily" TEXT NOT NULL DEFAULT 'Inter',
    "showPositionNumber" BOOLEAN NOT NULL DEFAULT true,
    "showUnit" BOOLEAN NOT NULL DEFAULT true,
    "showDiscount" BOOLEAN NOT NULL DEFAULT false,
    "showTaxRate" BOOLEAN NOT NULL DEFAULT true,
    "showItemDescription" BOOLEAN NOT NULL DEFAULT true,
    "quoteIntroText" TEXT,
    "quoteClosingText" TEXT,
    "invoiceIntroText" TEXT,
    "invoiceClosingText" TEXT,
    "footerColumn1" TEXT,
    "footerColumn2" TEXT,
    "footerColumn3" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "number" TEXT,
    "issueDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serviceDateStart" DATETIME,
    "serviceDateEnd" DATETIME,
    "dueDate" DATETIME,
    "validUntil" DATETIME,
    "subject" TEXT,
    "introText" TEXT,
    "closingText" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "customerId" TEXT,
    "buyerName" TEXT,
    "buyerContact" TEXT,
    "buyerStreet" TEXT,
    "buyerZip" TEXT,
    "buyerCity" TEXT,
    "buyerCountryCode" TEXT,
    "buyerVatId" TEXT,
    "buyerEmail" TEXT,
    "templateId" TEXT,
    "netTotal" DECIMAL NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL NOT NULL DEFAULT 0,
    "grossTotal" DECIMAL NOT NULL DEFAULT 0,
    "paidAmount" DECIMAL NOT NULL DEFAULT 0,
    "paidAt" DATETIME,
    "taxExemptionReason" TEXT,
    "leitwegId" TEXT,
    "buyerReference" TEXT,
    "purchaseOrderReference" TEXT,
    "salesOrderReference" TEXT,
    "contractReference" TEXT,
    "paymentTermsText" TEXT,
    "paymentMeansCode" TEXT NOT NULL DEFAULT '58',
    "paymentReference" TEXT,
    "sellerIban" TEXT,
    "sellerBic" TEXT,
    "sellerAccountName" TEXT,
    "sourceDocumentId" TEXT,
    "finalizedAt" DATETIME,
    "sentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Document_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Document_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocumentTemplate" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Document_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "Document" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DocumentItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "quantity" DECIMAL NOT NULL DEFAULT 1,
    "unitCode" TEXT NOT NULL DEFAULT 'C62',
    "unitPrice" DECIMAL NOT NULL DEFAULT 0,
    "discountPercent" DECIMAL NOT NULL DEFAULT 0,
    "taxRate" DECIMAL NOT NULL DEFAULT 19,
    "taxCategory" TEXT NOT NULL DEFAULT 'S',
    "lineNet" DECIMAL NOT NULL DEFAULT 0,
    CONSTRAINT "DocumentItem_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "status" TEXT NOT NULL DEFAULT 'INBOX',
    "supplierName" TEXT,
    "receiptNumber" TEXT,
    "receiptDate" DATETIME,
    "description" TEXT,
    "netAmount" DECIMAL,
    "taxRate" DECIMAL,
    "taxAmount" DECIMAL,
    "grossAmount" DECIMAL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "skr03Account" TEXT,
    "skr03Label" TEXT,
    "paidAt" DATETIME,
    "fileName" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "fileSha256" TEXT NOT NULL,
    "ocrText" TEXT,
    "ocrConfidence" REAL,
    "bookedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_customerNumber_key" ON "Customer"("customerNumber");

-- CreateIndex
CREATE INDEX "Customer_companyName_idx" ON "Customer"("companyName");

-- CreateIndex
CREATE UNIQUE INDEX "Document_number_key" ON "Document"("number");

-- CreateIndex
CREATE INDEX "Document_type_status_idx" ON "Document"("type", "status");

-- CreateIndex
CREATE INDEX "Document_issueDate_idx" ON "Document"("issueDate");

-- CreateIndex
CREATE INDEX "Document_customerId_idx" ON "Document"("customerId");

-- CreateIndex
CREATE INDEX "DocumentItem_documentId_position_idx" ON "DocumentItem"("documentId", "position");

-- CreateIndex
CREATE INDEX "Receipt_receiptDate_idx" ON "Receipt"("receiptDate");

-- CreateIndex
CREATE INDEX "Receipt_status_idx" ON "Receipt"("status");
