-- Weiterberechneter Beleg an der Rechnungsposition. Nur eine neue Spalte: Die GoBD-Trigger bleiben unberührt.
ALTER TABLE "DocumentItem" ADD COLUMN "receiptId" TEXT;
CREATE INDEX "DocumentItem_receiptId_idx" ON "DocumentItem"("receiptId");
