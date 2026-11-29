-- Zahlungen ans Finanzamt und Erstattungen der Umsatzsteuer (EÜR Zeile 58 und 18)
-- CreateTable
CREATE TABLE "VatPayment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "paidAt" DATETIME NOT NULL,
    "periodKey" TEXT,
    "dueDate" DATETIME,
    "assignedYear" INTEGER,
    "note" TEXT,
    "bankTransactionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "VatPayment_bankTransactionId_key" ON "VatPayment"("bankTransactionId");

-- CreateIndex
CREATE INDEX "VatPayment_paidAt_idx" ON "VatPayment"("paidAt");

-- CreateIndex
CREATE INDEX "VatPayment_periodKey_idx" ON "VatPayment"("periodKey");
