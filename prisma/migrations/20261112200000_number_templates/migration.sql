-- Nummern nach Vorlage mit eigenem Firmenkürzel: {COMPANY}-R-YYYYMMDD-{SEQ4} (Rechnung), -A- (Angebot), -S- (Storno).
-- Ersetzt Präfixe und das Format-Feld. Bereits vergebene Nummern bleiben unverändert (GoBD).
ALTER TABLE "CompanySettings" ADD COLUMN "companyShortCode" TEXT;
ALTER TABLE "CompanySettings" ADD COLUMN "invoiceNumberTemplate" TEXT NOT NULL DEFAULT '{COMPANY}-R-YYYYMMDD-{SEQ4}';
ALTER TABLE "CompanySettings" ADD COLUMN "quoteNumberTemplate" TEXT NOT NULL DEFAULT '{COMPANY}-A-YYYYMMDD-{SEQ4}';
ALTER TABLE "CompanySettings" ADD COLUMN "cancellationNumberTemplate" TEXT NOT NULL DEFAULT '{COMPANY}-S-YYYYMMDD-{SEQ4}';
ALTER TABLE "CompanySettings" DROP COLUMN "invoicePrefix";
ALTER TABLE "CompanySettings" DROP COLUMN "quotePrefix";
ALTER TABLE "CompanySettings" DROP COLUMN "creditNotePrefix";
ALTER TABLE "CompanySettings" DROP COLUMN "cancellationPrefix";
ALTER TABLE "CompanySettings" DROP COLUMN "invoiceNumberFormat";
