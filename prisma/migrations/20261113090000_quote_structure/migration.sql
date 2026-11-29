-- Mehrteilige Angebote (Teile/Abschnitte, Richtwerte), Sätze für den YAML-Import, globaler Nummernzähler.
-- Nur ADD COLUMN: die Tabelle „Document“ darf wegen der GoBD-Trigger nicht neu angelegt werden.

-- Gliederung des Dokuments (JSON: Teile, Abschnitte, Anrede, Kostenhinweise, Konditionen, „nicht enthalten“)
ALTER TABLE "Document" ADD COLUMN "structure" TEXT;

-- Position: Abschnitt (Kennung, z. B. „A1“), unverbindlicher Richtwert, Obergrenze einer Mengenspanne („5-7“)
ALTER TABLE "DocumentItem" ADD COLUMN "section" TEXT;
ALTER TABLE "DocumentItem" ADD COLUMN "estimate" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DocumentItem" ADD COLUMN "quantityMax" DECIMAL;

-- Sätze für den YAML-Import (stundensatz_event, stundensatz_beratung, tagessatz)
ALTER TABLE "CompanySettings" ADD COLUMN "rateEventHourly" DECIMAL;
ALTER TABLE "CompanySettings" ADD COLUMN "rateConsultingHourly" DECIMAL;
ALTER TABLE "CompanySettings" ADD COLUMN "rateDaily" DECIMAL;

-- Nummern: ein globaler Zähler je Dokumentart (NUM:INVOICE …) statt je Tag. Die alten Tageszähler werden nicht
-- mehr gelesen; der neue Zähler übernimmt beim ersten Festschreiben den Stand aus den vergebenen Nummern.
DELETE FROM "NumberSequence" WHERE "key" LIKE 'NUM:%:%';

-- GoBD: Die Gliederung gehört zum Inhalt und ist nach dem Festschreiben ebenso gesperrt
DROP TRIGGER IF EXISTS "gobd_document_no_update";
CREATE TRIGGER "gobd_document_no_update"
BEFORE UPDATE ON "Document"
WHEN OLD."finalizedAt" IS NOT NULL AND (
     NEW."type" IS NOT OLD."type"
  OR NEW."number" IS NOT OLD."number"
  OR NEW."finalizedAt" IS NOT OLD."finalizedAt"
  OR NEW."issueDate" IS NOT OLD."issueDate"
  OR NEW."serviceDateStart" IS NOT OLD."serviceDateStart"
  OR NEW."serviceDateEnd" IS NOT OLD."serviceDateEnd"
  OR NEW."dueDate" IS NOT OLD."dueDate"
  OR NEW."validUntil" IS NOT OLD."validUntil"
  OR NEW."subject" IS NOT OLD."subject"
  OR NEW."introText" IS NOT OLD."introText"
  OR NEW."closingText" IS NOT OLD."closingText"
  OR NEW."currency" IS NOT OLD."currency"
  OR NEW."customerId" IS NOT OLD."customerId"
  OR NEW."buyerName" IS NOT OLD."buyerName"
  OR NEW."buyerContact" IS NOT OLD."buyerContact"
  OR NEW."buyerStreet" IS NOT OLD."buyerStreet"
  OR NEW."buyerZip" IS NOT OLD."buyerZip"
  OR NEW."buyerCity" IS NOT OLD."buyerCity"
  OR NEW."buyerCountryCode" IS NOT OLD."buyerCountryCode"
  OR NEW."buyerVatId" IS NOT OLD."buyerVatId"
  OR NEW."buyerEmail" IS NOT OLD."buyerEmail"
  OR NEW."buyerCustomerNumber" IS NOT OLD."buyerCustomerNumber"
  OR NEW."templateId" IS NOT OLD."templateId"
  OR NEW."netTotal" IS NOT OLD."netTotal"
  OR NEW."taxTotal" IS NOT OLD."taxTotal"
  OR NEW."grossTotal" IS NOT OLD."grossTotal"
  OR NEW."taxExemptionReason" IS NOT OLD."taxExemptionReason"
  OR NEW."leitwegId" IS NOT OLD."leitwegId"
  OR NEW."buyerReference" IS NOT OLD."buyerReference"
  OR NEW."purchaseOrderReference" IS NOT OLD."purchaseOrderReference"
  OR NEW."salesOrderReference" IS NOT OLD."salesOrderReference"
  OR NEW."contractReference" IS NOT OLD."contractReference"
  OR NEW."paymentTermsText" IS NOT OLD."paymentTermsText"
  OR NEW."paymentMeansCode" IS NOT OLD."paymentMeansCode"
  OR NEW."paymentReference" IS NOT OLD."paymentReference"
  OR NEW."sellerIban" IS NOT OLD."sellerIban"
  OR NEW."sellerBic" IS NOT OLD."sellerBic"
  OR NEW."sellerAccountName" IS NOT OLD."sellerAccountName"
  OR NEW."smallBusiness" IS NOT OLD."smallBusiness"
  OR NEW."structure" IS NOT OLD."structure"
  OR (OLD."archivedPdfSha256" IS NOT NULL AND (NEW."archivedPdfSha256" IS NOT OLD."archivedPdfSha256" OR NEW."archivedPdfPath" IS NOT OLD."archivedPdfPath"))
  OR (OLD."archivedXmlSha256" IS NOT NULL AND (NEW."archivedXmlSha256" IS NOT OLD."archivedXmlSha256" OR NEW."archivedXmlPath" IS NOT OLD."archivedXmlPath"))
)
BEGIN
  SELECT RAISE(ABORT, 'GoBD: Festgeschriebenes Dokument ist unveränderbar – Korrektur nur per Stornorechnung');
END;
