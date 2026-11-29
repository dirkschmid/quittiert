-- Dauerfristverlängerung als Einstellung; Zweck einer USt-Zahlung ohne Voranmeldungszeitraum
-- AlterTable
ALTER TABLE "CompanySettings" ADD COLUMN "vatDeadlineExtension" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "VatPayment" ADD COLUMN "purpose" TEXT;
