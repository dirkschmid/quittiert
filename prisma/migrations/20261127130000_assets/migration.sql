-- Anlagenverzeichnis für Abschreibungen (AfA): gekaufte oder eingelegte Wirtschaftsgüter, optional mit Beleg.
-- Die AfA selbst wird aus den Feldern berechnet (src/lib/depreciation.ts), nicht gespeichert.
-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'PURCHASE',
    "acquiredAt" DATETIME NOT NULL,
    "cost" DECIMAL NOT NULL,
    "usefulLifeMonths" INTEGER NOT NULL,
    "fullFirstYear" BOOLEAN NOT NULL DEFAULT false,
    "category" TEXT NOT NULL DEFAULT 'custom',
    "receiptId" TEXT,
    "privateAcquiredAt" DATETIME,
    "privateCost" DECIMAL,
    "disposedAt" DATETIME,
    "disposalProceeds" DECIMAL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Asset_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "Receipt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Asset_receiptId_key" ON "Asset"("receiptId");

-- CreateIndex
CREATE INDEX "Asset_acquiredAt_idx" ON "Asset"("acquiredAt");

