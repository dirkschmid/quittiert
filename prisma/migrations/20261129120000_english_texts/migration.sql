-- Englische Texte durchgehend: Schalter in den Firmendaten, Leistungskatalog und Vorlagen-Texte auf Englisch
-- AlterTable
ALTER TABLE "CompanySettings" ADD COLUMN "documentsEnglish" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "DocumentTemplate" ADD COLUMN "quoteIntroTextEn" TEXT;
ALTER TABLE "DocumentTemplate" ADD COLUMN "quoteClosingTextEn" TEXT;
ALTER TABLE "DocumentTemplate" ADD COLUMN "invoiceIntroTextEn" TEXT;
ALTER TABLE "DocumentTemplate" ADD COLUMN "invoiceClosingTextEn" TEXT;

-- AlterTable
ALTER TABLE "ServiceItem" ADD COLUMN "titleEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ServiceItem" ADD COLUMN "descriptionEn" TEXT;

-- Wer schon Englisch nutzt (Kunde oder Dokument auf Englisch, englische Textbausteine), behält die englischen Felder
UPDATE "CompanySettings" SET "documentsEnglish" = true
WHERE EXISTS (SELECT 1 FROM "Customer" WHERE "language" = 'EN')
   OR EXISTS (SELECT 1 FROM "Document" WHERE "language" = 'EN');
