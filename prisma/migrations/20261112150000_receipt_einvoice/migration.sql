-- E-Rechnungen (XRechnung UBL/CII, ZUGFeRD) als Eingangsbelege
ALTER TABLE "Receipt" ADD COLUMN "supplierVatId" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "supplierIban" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "dueDate" DATETIME;
ALTER TABLE "Receipt" ADD COLUMN "einvoiceFormat" TEXT;
ALTER TABLE "Receipt" ADD COLUMN "einvoiceXml" TEXT;
