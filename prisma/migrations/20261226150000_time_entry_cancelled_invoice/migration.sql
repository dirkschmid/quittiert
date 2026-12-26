-- Zeiten einer stornierten Rechnung: Das Storno gibt sie frei und merkt sich hier die Rechnung, damit die korrigierte
-- Rechnung sie wieder belegen kann. Nur eine neue Spalte auf "TimeEntry"; bei früheren Stornos bleibt sie leer.
ALTER TABLE "TimeEntry" ADD COLUMN "cancelledInvoiceId" TEXT REFERENCES "Document" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "TimeEntry_cancelledInvoiceId_idx" ON "TimeEntry"("cancelledInvoiceId");
