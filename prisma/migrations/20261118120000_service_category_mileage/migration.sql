-- AlterTable
ALTER TABLE "ServiceItem" ADD COLUMN "category" TEXT;

-- CreateTable
CREATE TABLE "MileageTrip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "purpose" TEXT NOT NULL,
    "startLocation" TEXT NOT NULL,
    "endLocation" TEXT NOT NULL,
    "kilometers" DECIMAL NOT NULL,
    "ratePerKm" DECIMAL NOT NULL DEFAULT 0.30,
    "totalAmount" DECIMAL NOT NULL,
    "receiptId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MileageTrip_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "Receipt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "MileageTrip_receiptId_key" ON "MileageTrip"("receiptId");

-- CreateIndex
CREATE INDEX "MileageTrip_date_idx" ON "MileageTrip"("date");


-- GoBD: Mit dem Eigenbeleg ist eine Fahrt festgeschrieben. Sie lässt sich danach weder ändern noch löschen,
-- und Betrag, Datum und Datei des Eigenbelegs bleiben so, wie das PDF sie ausweist.
CREATE TRIGGER "gobd_mileage_no_update"
BEFORE UPDATE ON "MileageTrip"
WHEN OLD."receiptId" IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Fahrt mit Eigenbeleg ist unveränderbar');
END;

CREATE TRIGGER "gobd_mileage_no_delete"
BEFORE DELETE ON "MileageTrip"
WHEN OLD."receiptId" IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Fahrt mit Eigenbeleg darf nicht gelöscht werden');
END;

CREATE TRIGGER "gobd_mileage_receipt_no_update"
BEFORE UPDATE OF "receiptDate", "netAmount", "taxAmount", "grossAmount", "taxRate", "taxLines", "filePath", "fileSha256", "fileSize", "mimeType", "status"
ON "Receipt"
WHEN EXISTS (SELECT 1 FROM "MileageTrip" WHERE "receiptId" = OLD."id")
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Eigenbeleg einer Fahrt ist unveränderbar');
END;
