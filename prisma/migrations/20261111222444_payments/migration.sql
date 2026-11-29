-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "amount" DECIMAL NOT NULL,
    "paymentDate" DATETIME NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "note" TEXT,
    "bankTransactionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_bankTransactionId_key" ON "Payment"("bankTransactionId");

-- CreateIndex
CREATE INDEX "Payment_documentId_idx" ON "Payment"("documentId");

-- CreateIndex
CREATE INDEX "Payment_paymentDate_idx" ON "Payment"("paymentDate");


-- Bestandsdaten: Bereits bezahlte Rechnungen erhalten einen Zahlungsdatensatz über den bisher
-- gespeicherten Betrag, damit die Summe der Zahlungen künftig die einzige Quelle für „bezahlt“ ist.
INSERT INTO "Payment" ("id", "documentId", "amount", "paymentDate", "method", "note", "createdAt")
SELECT
  'pm' || lower(hex(randomblob(11))),
  "id",
  CASE WHEN "paidAmount" > 0 THEN "paidAmount" ELSE "grossTotal" END,
  COALESCE("paidAt", "updatedAt"),
  'BANK_TRANSFER',
  'Übernommen aus Status „Bezahlt“',
  CURRENT_TIMESTAMP
FROM "Document"
WHERE "type" = 'INVOICE' AND ("status" = 'PAID' OR "paidAmount" > 0);
